import os
import stat
from pathlib import Path

import pytest

from letta_assembly.storage import LocalStorage, file_name_for

NAME = file_name_for("a" * 64)


def test_save_is_idempotent_and_atomic(tmp_path: Path) -> None:
    storage = LocalStorage(tmp_path / "files", "/files/assembly/")
    assert storage.save(NAME, b"%PDF-1") is True
    assert storage.save(NAME, b"%PDF-1") is False
    assert storage.exists(NAME)
    assert (tmp_path / "files" / NAME).read_bytes() == b"%PDF-1"
    assert [path.name for path in (tmp_path / "files").iterdir()] == [NAME]


def test_url_and_listing(tmp_path: Path) -> None:
    storage = LocalStorage(tmp_path, "/files/assembly/")
    storage.save(NAME, b"x")
    (tmp_path / "notes.txt").write_text("не PDF", encoding="utf-8")
    assert storage.url(NAME) == f"/files/assembly/{NAME}"
    assert list(storage.names()) == [NAME]
    storage.delete(NAME)
    storage.delete(NAME)
    assert list(storage.names()) == []


@pytest.mark.parametrize(
    "name",
    ["../assembly.sqlite3", "a.pdf", "A" * 64 + ".pdf", "a" * 64 + ".PDF", f"x/{NAME}", ""],
)
def test_rejects_names_not_made_from_hash(tmp_path: Path, name: str) -> None:
    storage = LocalStorage(tmp_path, "/files/assembly")
    with pytest.raises(ValueError, match="Недопустимое имя"):
        storage.save(name, b"x")
    with pytest.raises(ValueError, match="Недопустимое имя"):
        storage.url(name)


@pytest.mark.skipif(os.name == "nt", reason="права доступа POSIX")
def test_saved_file_is_readable_by_proxy(tmp_path: Path) -> None:
    storage = LocalStorage(tmp_path, "/files/assembly")
    storage.save(NAME, b"x")
    assert stat.S_IMODE((tmp_path / NAME).stat().st_mode) == 0o644


def test_stale_uploads_are_removed(tmp_path: Path) -> None:
    storage = LocalStorage(tmp_path, "/files/assembly")
    stale = tmp_path / ".upload-1.tmp"
    stale.write_bytes(b"x")
    os.utime(stale, (0, 0))
    fresh = tmp_path / ".upload-2.tmp"
    fresh.write_bytes(b"x")
    assert storage.remove_stale_uploads() == 1
    assert not stale.exists()
    assert fresh.exists()
