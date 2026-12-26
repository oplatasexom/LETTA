import shutil
import sqlite3
from collections.abc import Callable
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from letta_assembly.backup import snapshot, verify_backup
from letta_assembly.context import AppContext
from tests.helpers import add_guide


@pytest.fixture
def backup(ctx: AppContext, tmp_path: Path) -> Path:
    add_guide(ctx, skus="LT-1001, LT-1002")
    root = tmp_path / "copy"
    shutil.copytree(ctx.settings.storage_dir, root / "files")
    snapshot(ctx.settings.database_path, root / "assembly.sqlite3")
    return root


def test_restore_in_separate_directory(
    ctx: AppContext, backup: Path, make_client: Callable[..., TestClient], tmp_path: Path
) -> None:
    add_guide(ctx, skus="LT-1003", label="later")
    assert verify_backup(backup) == 1
    target = shutil.copytree(backup, tmp_path / "restored")
    restored = make_client(data_dir=target)
    original = next((backup / "files").glob("*.pdf")).read_bytes()
    for sku in ("1001", "LT-1002"):
        guide = restored.get("/api/v1/assembly-guides", params={"sku": sku}).json()["items"][0]
        assert restored.get(guide["url"]).content == original
    assert restored.get("/api/v1/assembly-guides?sku=1003").json()["items"] == []


def test_missing_pdf(backup: Path) -> None:
    next((backup / "files").glob("*.pdf")).unlink()
    with pytest.raises(ValueError, match="Нет PDF"):
        verify_backup(backup)


def test_corrupt_pdf_same_size(backup: Path) -> None:
    pdf = next((backup / "files").glob("*.pdf"))
    pdf.write_bytes(b"!" + pdf.read_bytes()[1:])
    with pytest.raises(ValueError, match="Поврежден PDF"):
        verify_backup(backup)


def test_corrupt_database(backup: Path) -> None:
    (backup / "assembly.sqlite3").write_bytes(b"broken")
    with pytest.raises(sqlite3.DatabaseError):
        verify_backup(backup)
