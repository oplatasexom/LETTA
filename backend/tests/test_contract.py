"""Ответы сервиса сверяются с общим контрактом сайта openapi/letta.yaml."""

from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
import yaml
from fastapi.testclient import TestClient
from jsonschema import Draft202012Validator
from referencing import Registry, Resource
from referencing.jsonschema import DRAFT202012

from letta_assembly.context import AppContext
from letta_assembly.sku import SKU_MAX_LENGTH
from tests.helpers import add_guide, context_of

SPEC_PATH = Path(__file__).resolve().parents[2] / "openapi" / "letta.yaml"
SPEC_URI = "urn:letta:openapi"
OPERATION = "/paths/~1assembly-guides/get"
JSON = "content/application~1json/schema"

pytestmark = pytest.mark.skipif(
    not SPEC_PATH.exists(), reason="контракт лежит в репозитории сайта, рядом с backend/"
)


@pytest.fixture(scope="module")
def spec() -> dict[str, Any]:
    loaded: dict[str, Any] = yaml.safe_load(SPEC_PATH.read_text(encoding="utf-8"))
    return loaded


def _resolve(spec: dict[str, Any], pointer: str) -> Any:
    node: Any = spec
    for part in pointer.strip("/").split("/"):
        node = node[part.replace("~1", "/").replace("~0", "~")]
    while isinstance(node, dict) and set(node) == {"$ref"}:
        node = _resolve(spec, node["$ref"].removeprefix("#"))
    return node


def _assert_matches(spec: dict[str, Any], pointer: str, instance: Any) -> None:
    registry: Registry[Any] = Registry().with_resource(
        SPEC_URI, Resource.from_contents(spec, default_specification=DRAFT202012)
    )
    validator = Draft202012Validator({"$ref": f"{SPEC_URI}#{pointer}"}, registry=registry)
    errors = [error.message for error in validator.iter_errors(instance)]
    assert errors == []


def _response_pointer(spec: dict[str, Any], status: int) -> str:
    response = _resolve(spec, f"{OPERATION}/responses")[str(status)]
    ref: str = response.get("$ref", f"#{OPERATION}/responses/{status}").removeprefix("#")
    return f"{ref}/{JSON}"


def _assert_no_extra_fields(spec: dict[str, Any], items: list[dict[str, Any]]) -> None:
    # В контракте нет additionalProperties: false, а опечатку в имени поля ловить нужно
    allowed = set(_resolve(spec, "/components/schemas/AssemblyGuide")["properties"])
    for item in items:
        assert set(item) <= allowed


def test_found_guide_matches_contract(
    spec: dict[str, Any], client: TestClient, ctx: AppContext
) -> None:
    add_guide(ctx, skus="2081922, LT-1016")
    response = client.get("/api/v1/assembly-guides", params={"sku": "2081922"})

    assert response.status_code == 200
    body = response.json()
    _assert_matches(spec, _response_pointer(spec, 200), body)
    _assert_no_extra_fields(spec, body["items"])
    assert body["items"]


def test_not_found_matches_contract(spec: dict[str, Any], client: TestClient) -> None:
    response = client.get("/api/v1/assembly-guides", params={"sku": "XX-404"})
    assert response.status_code == 200
    _assert_matches(spec, _response_pointer(spec, 200), response.json())


def test_rate_limit_matches_contract(
    spec: dict[str, Any], make_client: Callable[..., TestClient]
) -> None:
    client = make_client(search_rate_limit=1)
    client.get("/api/v1/assembly-guides", params={"sku": "LT-1016"})
    response = client.get("/api/v1/assembly-guides", params={"sku": "LT-1016"})

    assert response.status_code == 429
    _assert_matches(spec, _response_pointer(spec, 429), response.json())
    header = _resolve(spec, "/components/responses/TooManyRequests/headers/Retry-After")
    assert header["schema"]["type"] == "integer"
    assert int(response.headers["Retry-After"]) > 0


def test_internal_lookup_returns_contract_items(
    spec: dict[str, Any], make_client: Callable[..., TestClient]
) -> None:
    client = make_client()
    add_guide(context_of(client), skus="LT-1016")
    response = client.get("/internal/assembly-guides", params={"sku": "LT-1016"})
    _assert_matches(spec, _response_pointer(spec, 200), response.json())
    _assert_no_extra_fields(spec, response.json()["items"])


def test_query_parameter_matches_service(spec: dict[str, Any]) -> None:
    parameters = _resolve(spec, f"{OPERATION}/parameters")
    [sku] = [item for item in parameters if item["name"] == "sku"]
    assert sku["in"] == "query"
    assert sku["schema"]["maxLength"] == SKU_MAX_LENGTH
