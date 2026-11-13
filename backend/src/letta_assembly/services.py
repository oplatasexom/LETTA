"""Операции над схемами. Ошибки GuideError понятны менеджеру и показываются как есть."""

import logging
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from letta_assembly.models import AssemblyGuide, GuideSku, SkuMiss, utcnow
from letta_assembly.pdf import PdfFile
from letta_assembly.sku import Sku
from letta_assembly.storage import Storage, file_name_for

logger = logging.getLogger(__name__)

TITLE_MAX_LENGTH = 200


class GuideError(Exception):
    pass


@dataclass(frozen=True, slots=True)
class GuideMatch:
    sku: str
    title: str
    file_name: str
    size_bytes: int


def find_guides(session: Session, keys: Iterable[str]) -> dict[str, GuideMatch]:
    """Схемы по нормализованным артикулам: ключ → найденная схема."""
    unique_keys = set(keys)
    if not unique_keys:
        return {}
    rows = session.scalars(
        select(GuideSku)
        .options(joinedload(GuideSku.guide))
        .where(GuideSku.sku_key.in_(unique_keys))
    )
    return {
        row.sku_key: GuideMatch(
            sku=row.sku,
            title=row.guide.title,
            file_name=row.guide.file_name,
            size_bytes=row.guide.size_bytes,
        )
        for row in rows
    }


def guide_by_sha(session: Session, sha256: str) -> AssemblyGuide | None:
    return session.scalar(select(AssemblyGuide).where(AssemblyGuide.sha256 == sha256))


def busy_skus(session: Session, skus: Iterable[Sku], guide_id: int | None) -> list[GuideSku]:
    """Артикулы из списка, уже привязанные к другим схемам."""
    keys = [sku.key for sku in skus]
    if not keys:
        return []
    stmt = (
        select(GuideSku)
        .options(joinedload(GuideSku.guide))
        .where(GuideSku.sku_key.in_(keys))
        .order_by(GuideSku.sku)
    )
    if guide_id is not None:
        stmt = stmt.where(GuideSku.guide_id != guide_id)
    return list(session.scalars(stmt))


def create_guide(
    session: Session,
    storage: Storage,
    *,
    title: str,
    pdf: PdfFile,
    source_name: str,
    skus: list[Sku],
    rebind: bool = False,
) -> AssemblyGuide:
    title = _clean_title(title)
    _require_skus(skus)
    _ensure_file_is_new(session, pdf)
    taken = _taken_rows(session, skus, guide_id=None, rebind=rebind)

    written = storage.save(pdf.name, pdf.data)
    guide = AssemblyGuide(
        title=title,
        sha256=pdf.sha256,
        size_bytes=pdf.size,
        source_name=_clean_source_name(source_name),
    )
    session.add(guide)
    _attach(guide, skus, taken)
    _commit(session, storage if written else None, new_file=pdf.name, skus=skus)
    return guide


def update_guide(
    session: Session,
    storage: Storage,
    guide_id: int,
    *,
    title: str,
    pdf: PdfFile | None,
    source_name: str,
    skus: list[Sku],
) -> AssemblyGuide:
    guide = session.get(AssemblyGuide, guide_id)
    if guide is None:
        raise GuideError("Схема не найдена: возможно, её уже удалили.")
    title = _clean_title(title)
    _require_skus(skus)
    _taken_rows(session, skus, guide_id=guide.id, rebind=False)

    old_file = guide.file_name
    written = False
    if pdf is not None and pdf.sha256 != guide.sha256:
        _ensure_file_is_new(session, pdf)
        written = storage.save(pdf.name, pdf.data)
        guide.sha256 = pdf.sha256
        guide.size_bytes = pdf.size
        guide.source_name = _clean_source_name(source_name)

    guide.title = title
    _replace_skus(guide, skus)
    _commit(session, storage if written else None, new_file=guide.file_name, skus=skus)

    if guide.file_name != old_file:
        _delete_file(storage, old_file)
    return guide


def delete_guide(session: Session, storage: Storage, guide_id: int) -> None:
    guide = session.get(AssemblyGuide, guide_id)
    if guide is None:
        return
    file_name = guide.file_name
    session.delete(guide)
    session.commit()
    _delete_file(storage, file_name)


def bind_skus(
    session: Session, guide: AssemblyGuide, skus: list[Sku], *, rebind: bool = False
) -> list[Sku]:
    """Добавляет к схеме недостающие артикулы и возвращает добавленные."""
    current = {row.sku_key for row in guide.skus}
    added = [sku for sku in skus if sku.key not in current]
    if not added:
        return []
    taken = _taken_rows(session, added, guide_id=guide.id, rebind=rebind)
    _attach(guide, added, taken)
    _commit(session, None, new_file=None, skus=added)
    return added


def record_miss(session: Session, sku: Sku, limit: int) -> None:
    """Пишет промах поиска в журнал. Новые ключи сверх лимита не добавляются."""
    known = session.scalar(select(SkuMiss.id).where(SkuMiss.sku_key == sku.key))
    if known is None and (session.scalar(select(func.count(SkuMiss.id))) or 0) >= limit:
        return
    now = utcnow()
    stmt = sqlite_insert(SkuMiss).values(
        sku_key=sku.key, sku=sku.raw, count=1, first_seen_at=now, last_seen_at=now
    )
    session.execute(
        stmt.on_conflict_do_update(
            index_elements=[SkuMiss.sku_key],
            set_={"count": SkuMiss.count + 1, "sku": sku.raw, "last_seen_at": now},
        )
    )
    session.commit()


def prune_files(session: Session, storage: Storage, *, dry_run: bool = False) -> list[str]:
    """Удаляет из хранилища файлы, на которые не ссылается ни одна схема."""
    used = {file_name_for(sha) for sha in session.scalars(select(AssemblyGuide.sha256))}
    orphans = sorted(name for name in storage.names() if name not in used)
    if not dry_run:
        for name in orphans:
            storage.delete(name)
    return orphans


def _clean_title(title: str) -> str:
    title = " ".join(title.split())
    if not title:
        raise GuideError("Укажите название схемы.")
    if len(title) > TITLE_MAX_LENGTH:
        raise GuideError(f"Название длиннее {TITLE_MAX_LENGTH} символов.")
    return title


def _clean_source_name(name: str) -> str:
    return Path(name.replace("\\", "/")).name[:255]


def _require_skus(skus: list[Sku]) -> None:
    if not skus:
        raise GuideError("Укажите хотя бы один артикул.")


def _ensure_file_is_new(session: Session, pdf: PdfFile) -> None:
    existing = guide_by_sha(session, pdf.sha256)
    if existing is not None:
        raise GuideError(
            f"Этот файл уже загружен в схему «{existing.title}» (№ {existing.id}). "
            "Добавьте артикулы туда."
        )


def _taken_rows(
    session: Session, skus: list[Sku], *, guide_id: int | None, rebind: bool
) -> dict[str, GuideSku]:
    rows = busy_skus(session, skus, guide_id)
    if rows and not rebind:
        listed = "; ".join(
            f"{row.sku} — в схеме «{row.guide.title}» (№ {row.guide_id})" for row in rows
        )
        raise GuideError(f"Артикулы уже привязаны к другим схемам: {listed}.")
    return {row.sku_key: row for row in rows}


def _attach(guide: AssemblyGuide, skus: list[Sku], taken: dict[str, GuideSku]) -> None:
    for sku in skus:
        row = taken.get(sku.key)
        if row is None:
            guide.skus.append(GuideSku(sku=sku.raw, sku_key=sku.key))
        else:
            row.sku = sku.raw
            guide.skus.append(row)


def _replace_skus(guide: AssemblyGuide, skus: list[Sku]) -> None:
    wanted = {sku.key: sku for sku in skus}
    for stale in [row for row in guide.skus if row.sku_key not in wanted]:
        guide.skus.remove(stale)
    current = {row.sku_key: row for row in guide.skus}
    for key, sku in wanted.items():
        existing = current.get(key)
        if existing is None:
            guide.skus.append(GuideSku(sku=sku.raw, sku_key=key))
        elif existing.sku != sku.raw:
            existing.sku = sku.raw


def _commit(
    session: Session, storage: Storage | None, *, new_file: str | None, skus: list[Sku]
) -> None:
    """Фиксирует изменения; при ошибке убирает только что записанный файл."""
    try:
        session.flush()
        # Привязанный артикул больше не «не найден»
        session.execute(delete(SkuMiss).where(SkuMiss.sku_key.in_([sku.key for sku in skus])))
        session.commit()
    except BaseException as error:
        session.rollback()
        if storage is not None and new_file is not None:
            _delete_file(storage, new_file)
        if isinstance(error, IntegrityError):
            raise GuideError(
                "Артикул или файл только что занял кто-то другой. Обновите страницу и повторите."
            ) from error
        raise


def _delete_file(storage: Storage, name: str) -> None:
    try:
        storage.delete(name)
    except OSError:
        logger.warning("Не удалось удалить файл %s", name, exc_info=True)
