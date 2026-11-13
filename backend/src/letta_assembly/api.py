import logging
import math
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel
from sqlalchemy import text

from letta_assembly.context import AppContext, client_ip, context_of
from letta_assembly.services import GuideMatch, find_guides, record_miss
from letta_assembly.sku import Sku, SkuError, parse_sku
from letta_assembly.storage import FILE_NAME

logger = logging.getLogger(__name__)

LOOKUP_MAX_SKUS = 100


class ApiModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel, validate_by_name=True, serialize_by_alias=True
    )


class AssemblyGuideOut(ApiModel):
    sku: str
    title: str
    url: str
    size_kb: int


class AssemblyGuideList(ApiModel):
    items: list[AssemblyGuideOut]


class ApiError(ApiModel):
    message: str
    code: str | None = None


class RateLimitedError(Exception):
    def __init__(self, retry_after: int) -> None:
        super().__init__(retry_after)
        self.retry_after = retry_after


def get_ctx(request: Request) -> AppContext:
    return context_of(request)


Ctx = Annotated[AppContext, Depends(get_ctx)]

router = APIRouter()


@router.get(
    "/api/v1/assembly-guides",
    response_model=AssemblyGuideList,
    responses={429: {"model": ApiError}},
    tags=["public"],
    summary="Поиск схемы сборки по артикулу",
)
def find_assembly_guides(
    request: Request,
    background: BackgroundTasks,
    ctx: Ctx,
    sku: Annotated[str, Query(description="Артикул модуля, как он напечатан на упаковке")] = "",
) -> AssemblyGuideList:
    retry_after = ctx.search_limiter.hit(client_ip(request))
    if retry_after:
        raise RateLimitedError(retry_after)

    try:
        query = parse_sku(sku)
    except SkuError:
        return AssemblyGuideList(items=[])

    with ctx.sessions() as session:
        match = find_guides(session, [query.key]).get(query.key)
    if match is None:
        background.add_task(_log_miss, ctx, query)
        return AssemblyGuideList(items=[])
    return AssemblyGuideList(items=[_to_out(match, match.sku, ctx)])


@router.get(
    "/internal/assembly-guides",
    response_model=AssemblyGuideList,
    tags=["internal"],
    summary="Схемы для карточек товаров",
    description=(
        "Для сервера сайта: без ограничения частоты и без журнала промахов. "
        "В `sku` ответа — артикул из запроса как есть."
    ),
)
def lookup_assembly_guides(
    ctx: Ctx,
    sku: Annotated[list[str] | None, Query(max_length=LOOKUP_MAX_SKUS)] = None,
) -> AssemblyGuideList:
    requested: dict[str, str] = {}
    for raw in sku or []:
        try:
            requested.setdefault(raw, parse_sku(raw).key)
        except SkuError:
            continue

    with ctx.sessions() as session:
        matches = find_guides(session, requested.values())
    items = [_to_out(matches[key], raw, ctx) for raw, key in requested.items() if key in matches]
    return AssemblyGuideList(items=items)


@router.get("/healthz", include_in_schema=False)
def healthz(ctx: Ctx) -> dict[str, str]:
    with ctx.sessions() as session:
        session.execute(text("SELECT 1"))
    return {"status": "ok"}


def files_router(url_prefix: str) -> APIRouter:
    """Раздача PDF для разработки. В проде их отдаёт прокси прямо с тома."""
    files = APIRouter()

    @files.get(url_prefix.rstrip("/") + "/{name}", include_in_schema=False)
    def get_file(name: str, ctx: Ctx) -> FileResponse:
        if not FILE_NAME.fullmatch(name):
            raise HTTPException(status_code=404)
        path = ctx.storage.path(name)
        if not path.is_file():
            raise HTTPException(status_code=404)
        return FileResponse(
            path,
            media_type="application/pdf",
            headers={
                # Имя — хэш содержимого: по одному адресу всегда один и тот же файл
                "Cache-Control": "public, max-age=31536000, immutable",
                "X-Content-Type-Options": "nosniff",
            },
        )

    return files


def rate_limited_response(_request: Request, error: Exception) -> JSONResponse:
    retry_after = error.retry_after if isinstance(error, RateLimitedError) else 60
    body = ApiError(
        message="Слишком много запросов. Подождите минуту и попробуйте снова.",
        code="rate_limited",
    )
    return JSONResponse(
        body.model_dump(exclude_none=True),
        status_code=429,
        headers={"Retry-After": str(retry_after)},
    )


def _to_out(match: GuideMatch, sku: str, ctx: AppContext) -> AssemblyGuideOut:
    return AssemblyGuideOut(
        sku=sku,
        title=match.title,
        url=ctx.storage.url(match.file_name),
        size_kb=max(1, math.ceil(match.size_bytes / 1024)),
    )


def _log_miss(ctx: AppContext, sku: Sku) -> None:
    try:
        with ctx.sessions() as session:
            record_miss(session, sku, ctx.settings.miss_log_limit)
    except Exception:
        logger.exception("Не удалось записать промах поиска %s", sku.key)
