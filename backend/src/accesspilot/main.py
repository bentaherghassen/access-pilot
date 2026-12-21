"""FastAPI application factory and lifespan management."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from redis.asyncio import Redis

from accesspilot.core.config import Settings, get_settings
from accesspilot.core.database import db_manager
from accesspilot.core.errors import register_exception_handlers
from accesspilot.core.logging import configure_logging
from accesspilot.core.middleware import RequestContextMiddleware
from accesspilot.core.rate_limit import InMemoryRateLimiter, RedisRateLimiter
from accesspilot.modules.api_keys.router import router as api_keys_router
from accesspilot.modules.audits.router import (
    audits_router,
    crawl_jobs_router,
    findings_router,
)
from accesspilot.modules.auth.email import (
    ConfiguredEmailDispatcher,
    LoggingEmailDispatcher,
)
from accesspilot.modules.auth.router import router as auth_router
from accesspilot.modules.emails.router import router as emails_router
from accesspilot.modules.health.router import router as health_router
from accesspilot.modules.organizations.router import router as organizations_router
from accesspilot.modules.projects.router import router as projects_router
from accesspilot.modules.users.router import router as users_router
from accesspilot.modules.websites.router import router as websites_router

logger = logging.getLogger(__name__)


@asynccontextmanager
async def _lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings: Settings = app.state.settings
    redis_client: Redis | None = None
    in_memory_fallback = InMemoryRateLimiter()

    if settings.app_env != "test":
        try:
            redis_client = Redis.from_url(settings.redis_url, decode_responses=True)
            app.state.redis = redis_client
            app.state.rate_limiter = RedisRateLimiter(redis_client, in_memory_fallback)
        except Exception:
            logger.warning(
                "Failed to initialize Redis client; falling back to in-memory limiter."
            )
            app.state.redis = None
            app.state.rate_limiter = in_memory_fallback
    else:
        app.state.redis = None
        app.state.rate_limiter = in_memory_fallback

    if not hasattr(app.state, "email_dispatcher"):
        if settings.app_env == "test":
            app.state.email_dispatcher = LoggingEmailDispatcher()
        else:
            app.state.email_dispatcher = ConfiguredEmailDispatcher(
                settings=settings,
                session_factory=db_manager.session_factory,
            )

    try:
        yield
    finally:
        if redis_client is not None:
            await redis_client.aclose()
        if settings.app_env != "test":
            await db_manager.close()


def create_app(settings: Settings | None = None) -> FastAPI:
    """Construct and configure the AccessPilot FastAPI application."""
    cfg = settings or get_settings()
    configure_logging(cfg.log_level)

    app = FastAPI(
        title=cfg.app_name,
        version="0.1.0",
        docs_url="/docs" if cfg.app_env != "production" else None,
        redoc_url="/redoc" if cfg.app_env != "production" else None,
        openapi_url=(
            f"{cfg.api_v1_prefix}/openapi.json" if cfg.app_env != "production" else None
        ),
        lifespan=_lifespan,
    )
    app.state.settings = cfg

    app.add_middleware(RequestContextMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "X-API-Key",
            "X-Organization-Id",
            "X-Request-ID",
        ],
    )

    register_exception_handlers(app)

    api_v1 = APIRouter(prefix=cfg.api_v1_prefix)
    api_v1.include_router(health_router)
    api_v1.include_router(auth_router)
    api_v1.include_router(users_router)
    api_v1.include_router(organizations_router)
    api_v1.include_router(api_keys_router)
    api_v1.include_router(projects_router)
    api_v1.include_router(websites_router)
    api_v1.include_router(audits_router)
    api_v1.include_router(crawl_jobs_router)
    api_v1.include_router(findings_router)
    api_v1.include_router(emails_router)
    app.include_router(api_v1)

    return app


app = create_app()
