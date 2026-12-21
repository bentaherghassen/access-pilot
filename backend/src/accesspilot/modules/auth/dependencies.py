"""FastAPI dependencies for authentication and email dispatch."""

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.config import Settings, get_settings
from accesspilot.core.database import get_db
from accesspilot.core.errors import AuthenticationError
from accesspilot.core.security import decode_access_token
from accesspilot.modules.auth.email import EmailDispatcher, LoggingEmailDispatcher
from accesspilot.modules.users.models import User
from accesspilot.modules.users.repository import UserRepository

_bearer_scheme = HTTPBearer(auto_error=False)
_default_email_dispatcher = LoggingEmailDispatcher()


def get_email_dispatcher(request: Request) -> EmailDispatcher:
    """Resolve the configured email dispatcher from app state or default logger."""
    dispatcher = getattr(request.app.state, "email_dispatcher", None)
    if dispatcher is not None:
        return dispatcher  # type: ignore[no-any-return]
    return _default_email_dispatcher


async def get_optional_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> User | None:
    """Return the authenticated user if a valid Bearer token is present, else None."""
    if credentials is None:
        return None
    if credentials.scheme.lower() != "bearer":
        raise AuthenticationError("Unsupported authentication scheme.")
    claims = decode_access_token(credentials.credentials, settings)
    user = await UserRepository(db).get_by_id(claims.user_id)
    if user is None or not user.is_active:
        raise AuthenticationError("Authentication failed.")
    return user


async def get_current_user(
    user: User | None = Depends(get_optional_current_user),
) -> User:
    """Require an authenticated, active user."""
    if user is None:
        raise AuthenticationError("Authentication credentials were not provided.")
    return user


async def get_verified_user(
    user: User = Depends(get_current_user),
) -> User:
    """Require an authenticated user whose email address has been verified."""
    if not user.is_email_verified:
        raise AuthenticationError(
            "Email verification is required for this operation.",
            code="EMAIL_NOT_VERIFIED",
        )
    return user
