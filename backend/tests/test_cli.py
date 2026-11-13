import io
from pathlib import Path

import pytest
from sqlalchemy import select

from letta_assembly.accounts import verify_login
from letta_assembly.cli import main
from letta_assembly.context import open_context
from letta_assembly.models import AssemblyGuide
from letta_assembly.settings import Settings
from letta_assembly.storage import file_name_for
from tests.helpers import TEST_SECRET, make_pdf


@pytest.fixture
def data_dir(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    path = tmp_path / "data"
    monkeypatch.setenv("ASSEMBLY_DATA_DIR", str(path))
    monkeypatch.setenv("ASSEMBLY_SECRET_KEY", TEST_SECRET)
    return path


@pytest.fixture
def folder(tmp_path: Path) -> Path:
    path = tmp_path / "pdf"
    path.mkdir()
    (path / "LT-1016.pdf").write_bytes(make_pdf("frame"))
    (path / "LT-1017+lt 1018.pdf").write_bytes(make_pdf("city"))
    (path / "readme.txt").write_text("не PDF", encoding="utf-8")
    return path


def _guides(data_dir: Path) -> dict[str, list[str]]:
    with open_context(Settings(data_dir=data_dir)) as ctx, ctx.sessions() as session:
        guides = session.scalars(select(AssemblyGuide).order_by(AssemblyGuide.id))
        return {guide.title: [row.sku for row in guide.skus] for guide in guides}


def test_import_folder(data_dir: Path, folder: Path, capsys: pytest.CaptureFixture[str]) -> None:
    (folder / "broken.pdf").write_bytes(b"%PDF-1.7\nbroken")

    code = main(["import", str(folder)])

    output = capsys.readouterr().out
    assert code == 1
    assert "broken.pdf" in output
    assert "Новых схем: 2" in output
    assert _guides(data_dir) == {
        "Схема сборки LT-1016": ["LT-1016"],
        "Схема сборки LT-1017, lt 1018": ["LT-1017", "lt 1018"],
    }
    stored = sorted(path.name for path in (data_dir / "files").iterdir())
    assert len(stored) == 2
    assert all(len(name) == len(file_name_for("0" * 64)) for name in stored)


def test_import_is_idempotent(
    data_dir: Path, folder: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["import", str(folder)]) == 0
    capsys.readouterr()

    assert main(["import", str(folder)]) == 0

    assert "без изменений: 2" in capsys.readouterr().out
    assert len(_guides(data_dir)) == 2


def test_dry_run_writes_nothing(
    data_dir: Path, folder: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["import", "--dry-run", str(folder)]) == 0
    assert "Проверка без записи. Новых схем: 2" in capsys.readouterr().out
    assert _guides(data_dir) == {}
    assert list((data_dir / "files").iterdir()) == []


def test_busy_sku_is_skipped_unless_rebind(
    data_dir: Path, tmp_path: Path, folder: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["import", str(folder)]) == 0
    update = tmp_path / "update"
    update.mkdir()
    (update / "LT-1017.pdf").write_bytes(make_pdf("city-v2"))

    assert main(["import", str(update)]) == 1
    assert "все артикулы уже заняты" in capsys.readouterr().out

    assert main(["import", "--rebind", str(update)]) == 0
    assert _guides(data_dir) == {
        "Схема сборки LT-1016": ["LT-1016"],
        "Схема сборки LT-1017, lt 1018": ["lt 1018"],
        "Схема сборки LT-1017": ["LT-1017"],
    }


def test_manifest_sets_titles(data_dir: Path, folder: Path) -> None:
    manifest = folder / "index.csv"
    manifest.write_text(
        "file;title;skus\n"
        "LT-1016.pdf;Шкаф-комод LETTA Frame;LT-1016, 2081922\n"
        "LT-1017+lt 1018.pdf;Комод City;LT-1017\n",
        encoding="utf-8-sig",
    )

    assert main(["import", "--manifest", str(manifest), str(folder)]) == 0

    assert _guides(data_dir) == {
        "Шкаф-комод LETTA Frame": ["2081922", "LT-1016"],
        "Комод City": ["LT-1017"],
    }


def test_manifest_cannot_point_outside_folder(data_dir: Path, folder: Path) -> None:
    manifest = folder / "index.csv"
    manifest.write_text("file,skus\n../secret.pdf,LT-1\n", encoding="utf-8")
    assert main(["import", "--manifest", str(manifest), str(folder)]) == 1


def test_create_admin_from_stdin(data_dir: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("sys.stdin", io.StringIO("long-enough-password\n"))

    assert main(["create-admin", "manager", "--password-stdin"]) == 0

    with open_context(Settings(data_dir=data_dir)) as ctx, ctx.sessions() as session:
        assert verify_login(session, "manager", "long-enough-password") is not None
        assert verify_login(session, "manager", "wrong-password") is None


def test_short_password_is_refused(data_dir: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("sys.stdin", io.StringIO("short\n"))
    assert main(["create-admin", "manager", "--password-stdin"]) == 1


def test_prune_removes_orphan_files(data_dir: Path, folder: Path) -> None:
    assert main(["import", str(folder)]) == 0
    orphan = data_dir / "files" / file_name_for("f" * 64)
    orphan.write_bytes(b"%PDF-orphan")

    assert main(["prune-files"]) == 0

    assert not orphan.exists()
    assert len(list((data_dir / "files").iterdir())) == 2
