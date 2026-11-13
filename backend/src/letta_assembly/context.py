from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from typing import cast

from sqlalchemy import Engine
from sqlalchemy.orm import Session, sessionmaker
from starlette.requests import HTTPConnection

from letta_assembly.db import create_db_engine, create_session_factory
from letta_assembly.ratelimit import RateLimiter
from letta_assembly.settings import Settings
from letta_assembly.storage import LocalStorage


@dataclass(frozen=True, slots=True)
class AppContext:
    settings: Settings
    engine: Engine
    sessions: sessionmaker[Session]
    storage: LocalStorage
    search_limiter: RateLimiter
    login_limiter: RateLimiter


def build_context(settings: Settings) -> AppContext:
    settings.ensure_dirs()
    engine = create_db_engine(settings.database_url)
    return AppContext(
        settings=settings,
        engine=engine,
        sessions=create_session_factory(engine),
        storage=LocalStorage(settings.storage_dir, settings.files_url_prefix),
        search_limiter=RateLimiter(settings.search_rate_limit, settings.search_rate_window_s),
        login_limiter=RateLimiter(settings.login_rate_limit, settings.login_rate_window_s),
    )


@contextmanager
def open_context(settings: Settings) -> Iterator[AppContext]:
    """Контекст для разовых задач вне веб-сервера: CLI, тесты."""
    ctx = build_context(settings)
    try:
        yield ctx
    finally:
        ctx.engine.dispose()


def context_of(connection: HTTPConnection) -> AppContext:
    return cast(AppContext, connection.app.state.ctx)


def client_ip(connection: HTTPConnection) -> str:
    return connection.client.host if connection.client else "unknown"
