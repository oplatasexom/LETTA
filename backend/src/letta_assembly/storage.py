"""Хранилище PDF. Сейчас — каталог на томе; интерфейс рассчитан на замену S3."""

import os
import re
import tempfile
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Protocol

FILE_NAME = re.compile(r"[0-9a-f]{64}\.pdf")
_STALE_UPLOAD_S = 3600


def file_name_for(sha256: str) -> str:
    return f"{sha256}.pdf"


class Storage(Protocol):
    def save(self, name: str, data: bytes) -> bool:
        """Сохраняет файл; False — такой файл уже был."""
        ...

    def delete(self, name: str) -> None: ...

    def exists(self, name: str) -> bool: ...

    def url(self, name: str) -> str: ...

    def names(self) -> Iterator[str]: ...


class LocalStorage:
    def __init__(self, root: Path, url_prefix: str) -> None:
        self.root = root
        self.url_prefix = url_prefix.rstrip("/")

    def path(self, name: str) -> Path:
        if not FILE_NAME.fullmatch(name):
            raise ValueError(f"Недопустимое имя файла: {name!r}")
        return self.root / name

    def save(self, name: str, data: bytes) -> bool:
        target = self.path(name)
        if target.exists():
            return False
        self.root.mkdir(parents=True, exist_ok=True)
        fd, temp_name = tempfile.mkstemp(dir=self.root, prefix=".upload-", suffix=".tmp")
        temp = Path(temp_name)
        try:
            with os.fdopen(fd, "wb") as file:
                file.write(data)
                file.flush()
                os.fsync(file.fileno())

            temp.chmod(0o644)
            temp.replace(target)
        except BaseException:
            temp.unlink(missing_ok=True)
            raise
        return True

    def delete(self, name: str) -> None:
        self.path(name).unlink(missing_ok=True)

    def exists(self, name: str) -> bool:
        return self.path(name).is_file()

    def url(self, name: str) -> str:
        self.path(name)
        return f"{self.url_prefix}/{name}"

    def names(self) -> Iterator[str]:
        if not self.root.is_dir():
            return
        for entry in self.root.iterdir():
            if FILE_NAME.fullmatch(entry.name):
                yield entry.name

    def remove_stale_uploads(self) -> int:
        """Убирает недописанные временные файлы, оставшиеся после сбоя."""
        if not self.root.is_dir():
            return 0
        removed = 0
        threshold = time.time() - _STALE_UPLOAD_S
        for entry in self.root.glob(".upload-*.tmp"):
            if entry.stat().st_mtime < threshold:
                entry.unlink(missing_ok=True)
                removed += 1
        return removed
