from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response

from letta_assembly.admin import ADMIN_PATH, mount_admin
from letta_assembly.api import RateLimitedError, files_router, rate_limited_response, router
from letta_assembly.context import build_context
from letta_assembly.settings import MIN_SECRET_LENGTH, Settings

_ADMIN_HEADERS = {
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
}
_ADMIN_STATICS = f"{ADMIN_PATH}/statics/"


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    if len(settings.secret_key.get_secret_value()) < MIN_SECRET_LENGTH:
        raise RuntimeError(
            f"ASSEMBLY_SECRET_KEY не задан или короче {MIN_SECRET_LENGTH} символов — "
            "без него нельзя подписать сессию админки."
        )
    ctx = build_context(settings)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        yield
        ctx.engine.dispose()

    app = FastAPI(title="LETTA — схемы сборки", version="0.1.0", lifespan=lifespan)
    app.state.ctx = ctx
    app.include_router(router)
    if settings.files_url_prefix.startswith("/"):
        app.include_router(files_router(settings.files_url_prefix))
    app.add_exception_handler(RateLimitedError, rate_limited_response)

    @app.middleware("http")
    async def admin_headers(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        response = await call_next(request)
        path = request.url.path
        if path.startswith(ADMIN_PATH):
            for name, value in _ADMIN_HEADERS.items():
                response.headers.setdefault(name, value)
            if not path.startswith(_ADMIN_STATICS):
                response.headers.setdefault("Cache-Control", "no-store")
        return response

    mount_admin(app, ctx)
    return app
