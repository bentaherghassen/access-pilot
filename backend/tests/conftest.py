"""Shared pytest fixtures for async FastAPI and SQLAlchemy tests."""

import ipaddress
import uuid
from collections.abc import AsyncGenerator
from dataclasses import dataclass

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from accesspilot.core.config import DevSettings, Settings, get_settings
from accesspilot.core.database import get_db
from accesspilot.core.rate_limit import InMemoryRateLimiter, get_rate_limiter
from accesspilot.main import create_app
from accesspilot.models import Base
from accesspilot.modules.audits.dependencies import get_audit_dispatcher
from accesspilot.modules.auth.dependencies import get_email_dispatcher
from accesspilot.modules.websites.dependencies import get_url_policy_validator
from accesspilot.modules.websites.url_validator import (
    IPAddress,
    UrlPolicyError,
    UrlPolicyValidator,
)


@dataclass
class DispatchedEmail:
    """Recorded transactional email payload for test assertions."""

    kind: str
    recipient_email: str
    raw_token: str = ""
    organization_name: str | None = None
    full_name: str | None = None
    ip_address: str | None = None
    user_agent: str | None = None


class RecordingEmailDispatcher:
    """In-memory email dispatcher capturing tokens and notifications during tests."""

    def __init__(self) -> None:
        self.sent: list[DispatchedEmail] = []

    async def send_verification_email(
        self,
        *,
        recipient_email: str,
        raw_token: str,
        full_name: str | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        _ = (user_id, session)
        self.sent.append(
            DispatchedEmail(
                kind="verification",
                recipient_email=recipient_email,
                raw_token=raw_token,
                full_name=full_name,
            )
        )

    async def send_password_reset_email(
        self,
        *,
        recipient_email: str,
        raw_token: str,
        full_name: str | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        _ = (user_id, session)
        self.sent.append(
            DispatchedEmail(
                kind="password_reset",
                recipient_email=recipient_email,
                raw_token=raw_token,
                full_name=full_name,
            )
        )

    async def send_password_changed_email(
        self,
        *,
        recipient_email: str,
        full_name: str,
        ip_address: str | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        _ = (user_id, session)
        self.sent.append(
            DispatchedEmail(
                kind="password_changed",
                recipient_email=recipient_email,
                full_name=full_name,
                ip_address=ip_address,
            )
        )

    async def send_login_alert_email(
        self,
        *,
        recipient_email: str,
        full_name: str,
        ip_address: str | None = None,
        user_agent: str | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        _ = (user_id, session)
        self.sent.append(
            DispatchedEmail(
                kind="login_alert",
                recipient_email=recipient_email,
                full_name=full_name,
                ip_address=ip_address,
                user_agent=user_agent,
            )
        )

    async def send_invitation_email(
        self,
        *,
        recipient_email: str,
        organization_name: str,
        raw_token: str,
        role: str = "member",
        organization_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        _ = (role, organization_id, session)
        self.sent.append(
            DispatchedEmail(
                kind="invitation",
                recipient_email=recipient_email,
                raw_token=raw_token,
                organization_name=organization_name,
            )
        )


class StubDnsResolver:
    """Deterministic DNS resolver avoiding external network queries in tests."""

    def __init__(self, mapping: dict[str, list[IPAddress]] | None = None) -> None:
        self.mapping: dict[str, list[IPAddress]] = mapping or {
            "example.com": [ipaddress.ip_address("93.184.216.34")],
            "www.example.com": [ipaddress.ip_address("93.184.216.34")],
            "app.example.org": [ipaddress.ip_address("93.184.216.35")],
            "internal-rebind.example": [ipaddress.ip_address("10.0.0.5")],
        }

    async def resolve(self, host: str, port: int) -> list[IPAddress]:
        _ = port
        if host in self.mapping:
            return self.mapping[host]
        raise UrlPolicyError(
            f"Hostname '{host}' could not be resolved.",
            code="DNS_RESOLUTION_FAILED",
        )


@pytest.fixture
def test_settings() -> Settings:
    """Provide deterministic test settings."""
    return DevSettings(
        _env_file=None,
        app_env="test",
        debug=False,
        log_level="WARNING",
        database_url="sqlite+aiosqlite:///:memory:",
        redis_url="redis://localhost:6379/0",
        jwt_secret_key="test-only-jwt-secret-key-at-least-32-characters-long",
        auth_rate_limit_requests=100,
        auth_rate_limit_window_seconds=60,
    )


@pytest.fixture
async def db_session_factory() -> AsyncGenerator[async_sessionmaker[AsyncSession]]:
    """Create a fresh in-memory SQLite schema per test."""
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )
    try:
        yield factory
    finally:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.drop_all)
        await engine.dispose()


@pytest.fixture
def email_dispatcher() -> RecordingEmailDispatcher:
    """Provide a fresh recording email dispatcher per test."""
    return RecordingEmailDispatcher()


@pytest.fixture
def rate_limiter() -> InMemoryRateLimiter:
    """Provide a fresh in-memory rate limiter per test."""
    return InMemoryRateLimiter()


class RecordingAuditDispatcher:
    """In-memory audit job dispatcher capturing enqueued jobs during API tests."""

    def __init__(self) -> None:
        self.enqueued: list[tuple[uuid.UUID, uuid.UUID]] = []

    async def enqueue_audit(
        self,
        *,
        organization_id: uuid.UUID,
        audit_id: uuid.UUID,
    ) -> None:
        self.enqueued.append((organization_id, audit_id))


@pytest.fixture
def audit_dispatcher() -> RecordingAuditDispatcher:
    """Provide a fresh recording audit dispatcher per test."""
    return RecordingAuditDispatcher()


@pytest.fixture
def url_validator(test_settings: Settings) -> UrlPolicyValidator:
    """Provide a deterministic URL policy validator backed by StubDnsResolver."""
    return UrlPolicyValidator(
        dns_resolver=StubDnsResolver(),
        allowed_ports=test_settings.crawler_allowed_ports,
    )


@pytest.fixture
async def app(
    test_settings: Settings,
    db_session_factory: async_sessionmaker[AsyncSession],
    email_dispatcher: RecordingEmailDispatcher,
    rate_limiter: InMemoryRateLimiter,
    url_validator: UrlPolicyValidator,
    audit_dispatcher: RecordingAuditDispatcher,
):
    """Create a FastAPI app wired to isolated test dependencies."""
    application = create_app(test_settings)
    application.state.email_dispatcher = email_dispatcher
    application.state.rate_limiter = rate_limiter
    application.state.url_validator = url_validator
    application.state.audit_dispatcher = audit_dispatcher

    async def _override_get_db() -> AsyncGenerator[AsyncSession]:
        async with db_session_factory() as session:
            try:
                yield session
            except Exception:
                await session.rollback()
                raise

    application.dependency_overrides[get_db] = _override_get_db
    application.dependency_overrides[get_settings] = lambda: test_settings
    application.dependency_overrides[get_email_dispatcher] = lambda: email_dispatcher
    application.dependency_overrides[get_rate_limiter] = lambda: rate_limiter
    application.dependency_overrides[get_url_policy_validator] = lambda: url_validator
    application.dependency_overrides[get_audit_dispatcher] = lambda: audit_dispatcher
    return application


@pytest.fixture
async def client(app) -> AsyncGenerator[AsyncClient]:
    """Provide an HTTPX AsyncClient against the test ASGI app."""
    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as async_client:
        yield async_client


async def register_user(
    client: AsyncClient,
    *,
    email: str,
    password: str = "StrongPass123!",
    full_name: str = "Test User",
) -> dict:
    """Register a user and return the parsed auth JSON payload."""
    response = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": full_name},
    )
    assert response.status_code == 201, response.text
    return response.json()


def auth_headers(
    access_token: str, *, organization_id: str | None = None
) -> dict[str, str]:
    """Build Authorization (and optional X-Organization-Id) headers."""
    headers = {"Authorization": f"Bearer {access_token}"}
    if organization_id is not None:
        headers["X-Organization-Id"] = organization_id
    return headers
