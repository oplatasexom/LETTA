import hashlib
from collections.abc import Callable

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from letta_assembly.accounts import set_password
from letta_assembly.context import AppContext
from letta_assembly.models import AssemblyGuide
from tests.helpers import ADMIN_PASSWORD, ADMIN_USER, add_guide, context_of, make_pdf

CREATE = "/admin/assembly-guide/create"


def _login(client: TestClient, password: str = ADMIN_PASSWORD) -> httpx2.Response:
    response: httpx2.Response = client.post(
        "/admin/login",
        data={"username": ADMIN_USER, "password": password},
        follow_redirects=False,
    )
    return response


def _guides(ctx: AppContext) -> list[AssemblyGuide]:
    with ctx.sessions() as session:
        return list(session.scalars(select(AssemblyGuide).order_by(AssemblyGuide.id)))


def _stored(ctx: AppContext) -> list[str]:
    return sorted(ctx.storage.names())


@pytest.fixture
def admin(client: TestClient, ctx: AppContext) -> TestClient:
    with ctx.sessions() as session:
        set_password(session, ADMIN_USER, ADMIN_PASSWORD)
    assert _login(client).status_code == 302
    return client


def test_admin_requires_login(client: TestClient) -> None:
    response = client.get("/admin/assembly-guide/list", follow_redirects=False)
    assert response.status_code == 302
    assert response.headers["location"].endswith("/admin/login")


def test_wrong_password_is_rejected(client: TestClient, ctx: AppContext) -> None:
    with ctx.sessions() as session:
        set_password(session, ADMIN_USER, ADMIN_PASSWORD)
    response = _login(client, password="not-the-password")
    assert response.status_code == 400
    assert "Неверный логин или пароль" in response.text


def test_login_attempts_are_limited(make_client: Callable[..., TestClient]) -> None:
    client = make_client(login_rate_limit=2)
    with context_of(client).sessions() as session:
        set_password(session, ADMIN_USER, ADMIN_PASSWORD)
    assert [_login(client, "wrong-password").status_code for _ in range(2)] == [400, 400]

    blocked = _login(client)
    assert blocked.status_code == 429
    assert "Слишком много попыток входа" in blocked.text


def test_session_ends_when_password_changes(admin: TestClient, ctx: AppContext) -> None:
    assert admin.get("/admin/assembly-guide/list").status_code == 200
    with ctx.sessions() as session:
        set_password(session, ADMIN_USER, "another-long-password")
    response = admin.get("/admin/assembly-guide/list", follow_redirects=False)
    assert response.status_code == 302


def test_admin_cookie_is_strict(client: TestClient, ctx: AppContext) -> None:
    with ctx.sessions() as session:
        set_password(session, ADMIN_USER, ADMIN_PASSWORD)
    cookie = _login(client).headers["set-cookie"].lower()
    assert "letta_admin=" in cookie
    assert "httponly" in cookie
    assert "samesite=strict" in cookie
    assert "path=/admin" in cookie


def test_pages_render_in_russian(admin: TestClient) -> None:
    page = admin.get(CREATE)
    assert page.status_code == 200
    assert 'type="file"' in page.text
    assert "Артикулы" in page.text
    assert page.headers["x-frame-options"] == "DENY"
    assert page.headers["cache-control"] == "no-store"
    assert admin.get("/admin/sku-miss/list").status_code == 200


def test_upload_creates_guide(admin: TestClient, ctx: AppContext) -> None:
    data = make_pdf("uploaded")

    response = admin.post(
        CREATE,
        data={"title": "  Шкаф-комод  Frame ", "skus": "LT-1016\nlt 1017, LT-1016"},
        files={"pdf": ("../../Инструкция Frame.pdf", data, "application/pdf")},
        follow_redirects=False,
    )

    assert response.status_code == 302
    [guide] = _guides(ctx)
    assert guide.title == "Шкаф-комод Frame"
    assert guide.sha256 == hashlib.sha256(data).hexdigest()
    assert guide.source_name == "Инструкция Frame.pdf"
    assert [row.sku for row in guide.skus] == ["LT-1016", "lt 1017"]
    assert _stored(ctx) == [guide.file_name]
    assert ctx.storage.path(guide.file_name).read_bytes() == data
    found = admin.get("/api/v1/assembly-guides", params={"sku": "LT1017"}).json()
    assert found["items"][0]["url"] == f"/files/assembly/{guide.file_name}"


@pytest.mark.parametrize(
    ("files", "skus", "message"),
    [
        ({"pdf": ("x.pdf", b"not a pdf at all", "application/pdf")}, "LT-1", "нет сигнатуры"),
        ({"pdf": ("x.pdf", b"%PDF-1.7\ngarbage", "application/pdf")}, "LT-1", "повреждён"),
        ({"pdf": ("", b"", "application/octet-stream")}, "LT-1", "Выберите PDF-файл"),
        ({"pdf": ("x.pdf", make_pdf("bad-sku"), "application/pdf")}, "Арт.", "нет цифр"),
    ],
)
def test_upload_rejects_bad_input(
    admin: TestClient,
    ctx: AppContext,
    files: dict[str, tuple[str, bytes, str]],
    skus: str,
    message: str,
) -> None:
    response = admin.post(CREATE, data={"title": "Схема", "skus": skus}, files=files)
    assert response.status_code == 400
    assert message in response.text
    assert _guides(ctx) == []
    assert _stored(ctx) == []


def test_upload_rejects_sku_of_another_guide(admin: TestClient, ctx: AppContext) -> None:
    existing = add_guide(ctx, skus="LT-1016", label="first")

    response = admin.post(
        CREATE,
        data={"title": "Другая схема", "skus": "lt1016"},
        files={"pdf": ("second.pdf", make_pdf("second"), "application/pdf")},
    )

    assert response.status_code == 400
    assert "уже привязаны" in response.text
    assert _stored(ctx) == [existing.file_name]


def test_upload_rejects_same_file_twice(admin: TestClient, ctx: AppContext) -> None:
    add_guide(ctx, skus="LT-1016", label="same")
    response = admin.post(
        CREATE,
        data={"title": "Копия", "skus": "LT-2000"},
        files={"pdf": ("copy.pdf", make_pdf("same"), "application/pdf")},
    )
    assert response.status_code == 400
    assert "уже загружен" in response.text


def test_edit_replaces_file_and_skus(admin: TestClient, ctx: AppContext) -> None:
    guide = add_guide(ctx, skus="LT-1016, LT-1017", label="old")
    new_data = make_pdf("new")

    response = admin.post(
        f"/admin/assembly-guide/edit/{guide.id}",
        data={"title": "Новая редакция", "skus": "lt-1016\nLT-1018"},
        files={"pdf": ("new.pdf", new_data, "application/pdf")},
        follow_redirects=False,
    )

    assert response.status_code == 302
    [updated] = _guides(ctx)
    assert updated.title == "Новая редакция"
    assert [row.sku for row in updated.skus] == ["LT-1018", "lt-1016"]
    assert updated.sha256 == hashlib.sha256(new_data).hexdigest()
    assert _stored(ctx) == [updated.file_name]


def test_edit_without_file_keeps_it(admin: TestClient, ctx: AppContext) -> None:
    guide = add_guide(ctx, skus="LT-1016", label="kept")
    form = admin.get(f"/admin/assembly-guide/edit/{guide.id}")
    assert "LT-1016" in form.text

    response = admin.post(
        f"/admin/assembly-guide/edit/{guide.id}",
        data={"title": "Переименована", "skus": "LT-1016"},
        files={"pdf": ("", b"", "application/octet-stream")},
        follow_redirects=False,
    )

    assert response.status_code == 302
    [updated] = _guides(ctx)
    assert (updated.title, updated.sha256) == ("Переименована", guide.sha256)
    assert _stored(ctx) == [guide.file_name]


def test_delete_removes_file(admin: TestClient, ctx: AppContext) -> None:
    keep = add_guide(ctx, skus="LT-1", label="keep")
    drop = add_guide(ctx, skus="LT-2", label="drop")

    response = admin.delete(f"/admin/assembly-guide/delete?pks={drop.id}")

    assert response.status_code == 200
    assert [guide.id for guide in _guides(ctx)] == [keep.id]
    assert _stored(ctx) == [keep.file_name]
    assert admin.get("/api/v1/assembly-guides", params={"sku": "LT-2"}).json() == {"items": []}


def test_list_search_by_title_and_sku(admin: TestClient, ctx: AppContext) -> None:
    add_guide(ctx, skus="LT-1016", title="Шкаф-комод Frame", label="frame")
    add_guide(ctx, skus="2081922", title="Тумба Tokyo", label="tokyo")

    by_title = admin.get("/admin/assembly-guide/list", params={"search": "шкаф"}).text
    by_sku = admin.get("/admin/assembly-guide/list", params={"search": "lt 10"}).text

    assert "Шкаф-комод Frame" in by_title
    assert "Тумба Tokyo" not in by_title
    assert "Шкаф-комод Frame" in by_sku
    assert "Тумба Tokyo" not in by_sku


def test_journal_shows_missed_skus(admin: TestClient) -> None:
    admin.get("/api/v1/assembly-guides", params={"sku": "XX-404"})
    page = admin.get("/admin/sku-miss/list")
    assert "XX-404" in page.text


def test_journal_search_by_digits_and_by_text(admin: TestClient) -> None:
    for sku in ("Арт. 2081999", "3055000"):
        admin.get("/api/v1/assembly-guides", params={"sku": sku})

    by_digits = admin.get("/admin/sku-miss/list", params={"search": "208-19"}).text
    by_text = admin.get("/admin/sku-miss/list", params={"search": "арт"}).text

    assert "Арт. 2081999" in by_digits
    assert "3055000" not in by_digits
    assert "Арт. 2081999" in by_text
    assert "3055000" not in by_text
