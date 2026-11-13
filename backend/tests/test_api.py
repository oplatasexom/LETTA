from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from letta_assembly.context import AppContext
from letta_assembly.models import SkuMiss
from tests.helpers import add_guide, context_of, make_pdf

SEARCH = "/api/v1/assembly-guides"


def _misses(ctx: AppContext) -> list[tuple[str, str, int]]:
    with ctx.sessions() as session:
        rows = session.scalars(select(SkuMiss).order_by(SkuMiss.sku_key))
        return [(row.sku_key, row.sku, row.count) for row in rows]


@pytest.mark.parametrize(
    "query", ["2081922", "208 19 22", "Арт. 208-19-22", "2О81922", "２０８１９２２"]
)
def test_search_finds_guide_by_any_spelling(
    client: TestClient, ctx: AppContext, query: str
) -> None:
    guide = add_guide(ctx, skus="2081922")

    response = client.get(SEARCH, params={"sku": query})

    assert response.status_code == 200
    assert response.json() == {
        "items": [
            {
                "sku": "2081922",
                "title": "Шкаф-комод LETTA Frame",
                "url": f"/files/assembly/{guide.sha256}.pdf",
                "sizeKb": -(-guide.size_bytes // 1024),
            }
        ]
    }


def test_one_pdf_serves_several_skus(client: TestClient, ctx: AppContext) -> None:
    guide = add_guide(ctx, skus="2081922, 2081923")
    urls = {
        client.get(SEARCH, params={"sku": sku}).json()["items"][0]["url"]
        for sku in ("2081922", "2081923")
    }
    assert urls == {f"/files/assembly/{guide.file_name}"}


def test_unknown_sku_is_empty_list_and_goes_to_journal(client: TestClient, ctx: AppContext) -> None:
    first = client.get(SEARCH, params={"sku": "XX-404"})
    client.get(SEARCH, params={"sku": "xx 404"})

    assert first.status_code == 200
    assert first.json() == {"items": []}
    assert _misses(ctx) == [("404", "xx 404", 2)]


@pytest.mark.parametrize("query", ["", "   ", "!!!", "Арт.", "1" * 41])
def test_junk_query_is_empty_and_not_logged(
    client: TestClient, ctx: AppContext, query: str
) -> None:
    response = client.get(SEARCH, params={"sku": query})
    assert response.status_code == 200
    assert response.json() == {"items": []}
    assert _misses(ctx) == []


def test_missing_parameter_is_not_an_error(client: TestClient) -> None:
    response = client.get(SEARCH)
    assert response.status_code == 200
    assert response.json() == {"items": []}


def test_binding_sku_removes_it_from_journal(client: TestClient, ctx: AppContext) -> None:
    client.get(SEARCH, params={"sku": "LT-2000"})
    client.get(SEARCH, params={"sku": "LT-3000"})
    add_guide(ctx, skus="lt 2000")
    assert [key for key, _, _ in _misses(ctx)] == ["3000"]


def test_journal_stops_growing_at_limit(make_client: Callable[..., TestClient]) -> None:
    client = make_client(miss_log_limit=2)
    for sku in ("A-1", "A-2", "A-3", "A-1"):
        client.get(SEARCH, params={"sku": sku})
    assert _misses(context_of(client)) == [("1", "A-1", 2), ("2", "A-2", 1)]


def test_search_is_rate_limited(make_client: Callable[..., TestClient]) -> None:
    client = make_client(search_rate_limit=3)
    statuses = [client.get(SEARCH, params={"sku": "LT-1016"}).status_code for _ in range(4)]

    limited = client.get(SEARCH, params={"sku": "LT-1016"})
    assert statuses == [200, 200, 200, 429]
    assert limited.status_code == 429
    assert int(limited.headers["Retry-After"]) >= 1
    assert limited.json() == {
        "message": "Слишком много запросов. Подождите минуту и попробуйте снова.",
        "code": "rate_limited",
    }


def test_internal_lookup_echoes_requested_skus(make_client: Callable[..., TestClient]) -> None:
    client = make_client(search_rate_limit=1)
    ctx = context_of(client)
    guide = add_guide(ctx, skus="LT-1016")

    for _ in range(3):
        response = client.get(
            "/internal/assembly-guides",
            params=[("sku", "lt 1016"), ("sku", "LT-9999"), ("sku", ""), ("sku", "lt 1016")],
        )
        assert response.status_code == 200

    assert response.json() == {
        "items": [
            {
                "sku": "lt 1016",
                "title": guide.title,
                "url": f"/files/assembly/{guide.file_name}",
                "sizeKb": -(-guide.size_bytes // 1024),
            }
        ]
    }
    assert _misses(ctx) == []


def test_file_is_served_with_immutable_cache(client: TestClient, ctx: AppContext) -> None:
    guide = add_guide(ctx, label="served")

    response = client.get(f"/files/assembly/{guide.file_name}")

    assert response.status_code == 200
    assert response.content == make_pdf("served")
    assert response.headers["content-type"] == "application/pdf"
    assert "immutable" in response.headers["cache-control"]
    assert response.headers["x-content-type-options"] == "nosniff"


@pytest.mark.parametrize(
    "path",
    [
        "/files/assembly/" + "0" * 64 + ".pdf",
        "/files/assembly/sample.pdf",
        "/files/assembly/..%2Fassembly.sqlite3",
        "/files/assembly/%2E%2E%2Fassembly.sqlite3",
    ],
)
def test_file_route_serves_only_existing_hashes(client: TestClient, path: str) -> None:
    assert client.get(path).status_code == 404


def test_healthz(client: TestClient) -> None:
    assert client.get("/healthz").json() == {"status": "ok"}
