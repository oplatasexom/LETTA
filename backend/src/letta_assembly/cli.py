"""Командная строка сервиса схем сборки"""

import argparse
import csv
import getpass
import logging
import sys
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path

import uvicorn

from letta_assembly import accounts, services
from letta_assembly.context import AppContext, open_context
from letta_assembly.db import migrate
from letta_assembly.pdf import InvalidPdfError, check_pdf
from letta_assembly.settings import Settings
from letta_assembly.sku import Sku, SkuError, parse_sku_list


def main(argv: Sequence[str] | None = None) -> int:
    args = _build_parser().parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    try:
        code: int = args.handler(args, Settings())
    except (ValueError, OSError) as error:
        print(f"Ошибка: {error}", file=sys.stderr)
        return 1
    return code


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="letta-assembly", description=__doc__)
    commands = parser.add_subparsers(required=True, metavar="КОМАНДА")

    serve = commands.add_parser("serve", help="применить миграции и запустить сервис")
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=8000)
    serve.add_argument("--reload", action="store_true", help="перезапуск при правке кода")
    serve.set_defaults(handler=_serve)

    migrate_cmd = commands.add_parser("migrate", help="применить миграции базы")
    migrate_cmd.set_defaults(handler=_migrate)

    admin = commands.add_parser("create-admin", help="создать менеджера или сменить ему пароль")
    admin.add_argument("username")
    admin.add_argument(
        "--password-stdin", action="store_true", help="прочитать пароль из stdin (для скриптов)"
    )
    admin.set_defaults(handler=_create_admin)

    importer = commands.add_parser(
        "import",
        help="загрузить папку с PDF",
        description=(
            "Артикулы берутся из имени файла: «2081922.pdf», «2081922, 2081923.pdf», "
            "«2081922+2081923.pdf». Либо из CSV с колонками file, title, skus."
        ),
    )
    importer.add_argument("folder", type=Path)
    importer.add_argument("--manifest", type=Path, help="CSV с колонками file, title, skus")
    importer.add_argument(
        "--rebind", action="store_true", help="перепривязать артикулы, занятые другими схемами"
    )
    importer.add_argument("--dry-run", action="store_true", help="только показать, что будет")
    importer.set_defaults(handler=_import)

    prune = commands.add_parser("prune-files", help="удалить файлы, не привязанные к схемам")
    prune.add_argument("--dry-run", action="store_true")
    prune.set_defaults(handler=_prune)
    return parser


def _serve(args: argparse.Namespace, settings: Settings) -> int:
    migrate(settings)
    # X-Forwarded-For учитывается только от прокси из FORWARDED_ALLOW_IPS (по умолчанию localhost)
    uvicorn.run(
        "letta_assembly.main:create_app",
        factory=True,
        host=args.host,
        port=args.port,
        reload=args.reload,
        proxy_headers=True,
        server_header=False,
    )
    return 0


def _migrate(_args: argparse.Namespace, settings: Settings) -> int:
    migrate(settings)
    print("База в актуальном состоянии.")
    return 0


def _create_admin(args: argparse.Namespace, settings: Settings) -> int:
    if args.password_stdin:
        password = sys.stdin.readline().rstrip("\r\n")
    else:
        password = getpass.getpass("Пароль: ")
        if getpass.getpass("Ещё раз: ") != password:
            print("Пароли не совпадают.", file=sys.stderr)
            return 1
    migrate(settings)
    with open_context(settings) as ctx, ctx.sessions() as session:
        created = accounts.set_password(session, args.username, password)
    print(f"Менеджер {args.username} {'создан' if created else 'получил новый пароль'}.")
    return 0


@dataclass(slots=True)
class _ImportItem:
    path: Path
    title: str
    skus: str


@dataclass(slots=True)
class _ImportReport:
    created: int = 0
    extended: int = 0
    unchanged: int = 0
    errors: list[str] = field(default_factory=list)


def _import(args: argparse.Namespace, settings: Settings) -> int:
    folder: Path = args.folder
    if not folder.is_dir():
        raise ValueError(f"папка {folder} не найдена.")
    items = _read_manifest(folder, args.manifest) if args.manifest else _scan_folder(folder)
    if not items:
        print("PDF-файлов не найдено.")
        return 0

    migrate(settings)
    report = _ImportReport()
    with open_context(settings) as ctx:
        for item in items:
            try:
                _import_one(ctx, item, report, rebind=args.rebind, dry_run=args.dry_run)
            except (InvalidPdfError, SkuError, services.GuideError, OSError) as error:
                report.errors.append(f"{item.path.name}: {error}")
                print(f"  ошибка    {item.path.name}: {error}")

    prefix = "Проверка без записи. " if args.dry_run else ""
    print(
        f"{prefix}Новых схем: {report.created}, дополнено артикулами: {report.extended}, "
        f"без изменений: {report.unchanged}, ошибок: {len(report.errors)}."
    )
    return 1 if report.errors else 0


def _import_one(
    ctx: AppContext, item: _ImportItem, report: _ImportReport, *, rebind: bool, dry_run: bool
) -> None:
    name = item.path.name
    pdf = check_pdf(item.path.read_bytes(), ctx.settings.max_upload_bytes)
    skus = parse_sku_list(item.skus)
    if not skus:
        raise SkuError("не указано ни одного артикула.")

    with ctx.sessions() as session:
        existing = services.guide_by_sha(session, pdf.sha256)
        taken = services.busy_skus(session, skus, existing.id if existing else None)
        if taken and not rebind:
            for row in taken:
                print(f"  пропуск   {name}: {row.sku} уже в схеме «{row.guide.title}»")
            busy = {row.sku_key for row in taken}
            skus = [sku for sku in skus if sku.key not in busy]

        if existing is not None:
            bound = {row.sku_key for row in existing.skus}
            new = [sku for sku in skus if sku.key not in bound]
            if not new:
                report.unchanged += 1
                print(f"  без изм.  {name}: уже загружен в схему № {existing.id}")
                return
            if not dry_run:
                services.bind_skus(session, existing, new, rebind=rebind)
            report.extended += 1
            print(f"  дополнен  {name}: схема № {existing.id} + {_joined(new)}")
            return

        if not skus:
            raise services.GuideError("все артикулы уже заняты, файл не загружен.")
        if not dry_run:
            guide = services.create_guide(
                session,
                ctx.storage,
                title=item.title or f"Схема сборки {_joined(skus)}",
                pdf=pdf,
                source_name=name,
                skus=skus,
                rebind=rebind,
            )
            print(f"  создана   {name}: схема № {guide.id}, артикулы {_joined(skus)}")
        else:
            print(f"  создана   {name}: артикулы {_joined(skus)}")
        report.created += 1


def _scan_folder(folder: Path) -> list[_ImportItem]:
    return [
        _ImportItem(path=path, title="", skus=path.stem.replace("+", ","))
        for path in sorted(folder.iterdir())
        if path.is_file() and path.suffix.lower() == ".pdf"
    ]


def _read_manifest(folder: Path, manifest: Path) -> list[_ImportItem]:
    lines = manifest.read_text(encoding="utf-8-sig").splitlines()
    header = lines[0] if lines else ""
    delimiter = ";" if header.count(";") > header.count(",") else ","
    reader = csv.DictReader(lines, delimiter=delimiter)
    missing = {"file", "skus"} - set(reader.fieldnames or [])
    if missing:
        raise ValueError(f"в {manifest.name} нет колонок: {', '.join(sorted(missing))}.")

    root = folder.resolve()
    items: list[_ImportItem] = []
    for row in reader:
        file_name = (row.get("file") or "").strip()
        if not file_name:
            continue
        path = (root / file_name).resolve()
        if not path.is_relative_to(root):
            raise ValueError(f"файл {file_name} лежит вне папки импорта.")
        items.append(
            _ImportItem(
                path=path, title=(row.get("title") or "").strip(), skus=row.get("skus") or ""
            )
        )
    return items


def _joined(skus: list[Sku]) -> str:
    return ", ".join(sku.raw for sku in skus)


def _prune(args: argparse.Namespace, settings: Settings) -> int:
    with open_context(settings) as ctx, ctx.sessions() as session:
        stale = 0 if args.dry_run else ctx.storage.remove_stale_uploads()
        orphans = services.prune_files(session, ctx.storage, dry_run=args.dry_run)
    for name in orphans:
        print(f"  {'лишний' if args.dry_run else 'удалён'}: {name}")
    print(f"Лишних файлов: {len(orphans)}, недописанных загрузок убрано: {stale}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
