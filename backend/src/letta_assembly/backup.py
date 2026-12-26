"""Снимок SQLite и проверка копии перед восстановлением."""

import hashlib
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

from letta_assembly.settings import Settings
from letta_assembly.storage import FILE_NAME, file_name_for


def snapshot(source: Path, target: Path) -> None:
    if not source.is_file():
        raise FileNotFoundError(source)
    if target.exists():
        raise FileExistsError(target)
    with (
        closing(sqlite3.connect(source)) as live,
        closing(sqlite3.connect(target)) as copy,
    ):
        live.backup(copy)
        copy.execute("PRAGMA journal_mode=DELETE")


def verify_backup(root: Path) -> int:
    database = root / "assembly.sqlite3"
    files = root / "files"
    if database.is_symlink() or files.is_symlink() or not files.is_dir():
        raise ValueError("Нужны база и каталог PDF без символьных ссылок")
    if any(root.glob("assembly.sqlite3-*")):
        raise ValueError("Ожидается автономный снимок SQLite без файлов журнала")
    with closing(sqlite3.connect(database.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise ValueError("Повреждена база SQLite")
        if db.execute("PRAGMA foreign_key_check").fetchone():
            raise ValueError("Нарушены связи в базе")
        db.execute("SELECT sku_key, guide_id FROM assembly_guide_sku LIMIT 0")
        expected = {
            file_name_for(digest): size
            for digest, size in db.execute("SELECT sha256, size_bytes FROM assembly_guide")
        }
    for path in files.iterdir():
        if path.is_symlink() or not path.is_file() or not FILE_NAME.fullmatch(path.name):
            raise ValueError(f"Недопустимый файл в копии: {path.name}")
        if path.name in expected and path.stat().st_size != expected[path.name]:
            raise ValueError(f"Неверный размер: {path.name}")
        with path.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != path.stem:
                raise ValueError(f"Поврежден PDF: {path.name}")
    for name in expected:
        if not FILE_NAME.fullmatch(name) or not (files / name).is_file():
            raise ValueError(f"Нет PDF из базы: {name}")
    return len(expected)


if __name__ == "__main__":
    action, location = sys.argv[1:]
    if action == "snapshot":
        snapshot(Settings().database_path, Path(location))
    elif action == "verify":
        print(f"Копия проверена. Схем в базе: {verify_backup(Path(location))}")
    else:
        sys.exit("Укажите snapshot или verify")
