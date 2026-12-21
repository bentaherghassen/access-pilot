"""HTTP endpoints for authentication, recovery, and session management."""

import uuid

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.config import Settings, get_settings
from accesspilot.core.database import get_db
from accesspilot.core.rate_limit import rate_limit
from accesspilot.modules.auth.dependencies import (
    get_current_user,
    get_email_dispatcher,
    get_optional_current_user,
)
from accesspilot.modules.auth.email import EmailDispatcher
from accesspilot.modules.auth.schemas import (
    AuthResponse,
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    PasswordResetConfirmRequest,
    PasswordResetRequest,
    RefreshRequest,
    RegisterRequest,
    SessionResponse,
    TokenPairResponse,
    VerifyEmailRequest,
)
from accesspilot.modules.auth.service import AuthService
from accesspilot.modules.users.models import User

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _client_metadata(request: Request) -> tuple[str | None, str | None]:
    ip_address = request.client.host if request.client else None
    user_agent = request.headers.get("User-Agent")
    if user_agent is not None:
        user_agent = user_agent[:512]
    return ip_address, user_agent


def _build_service(
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
    email_dispatcher: EmailDispatcher = Depends(get_email_dispatcher),
) -> AuthService:
    return AuthService(session=db, settings=settings, email_dispatcher=email_dispatcher)


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("auth:register"))],
)
async def register(
    payload: RegisterRequest,
    request: Request,
    service: AuthService = Depends(_build_service),
) -> AuthResponse:
    """Register a new user account and issue initial tokens."""
    ip_address, user_agent = _client_metadata(request)
    return await service.register(payload, ip_address=ip_address, user_agent=user_agent)


@router.post(
    "/login",
    response_model=AuthResponse,
    dependencies=[Depends(rate_limit("auth:login"))],
)
async def login(
    payload: LoginRequest,
    request: Request,
    service: AuthService = Depends(_build_service),
) -> AuthResponse:
    """Authenticate with email and password."""
    ip_address, user_agent = _client_metadata(request)
    return await service.login(payload, ip_address=ip_address, user_agent=user_agent)


@router.post(
    "/refresh",
    response_model=TokenPairResponse,
    dependencies=[Depends(rate_limit("auth:refresh"))],
)
async def refresh_tokens(
    payload: RefreshRequest,
    request: Request,
    service: AuthService = Depends(_build_service),
) -> TokenPairResponse:
    """Rotate a refresh token and issue a fresh token pair."""
    ip_address, user_agent = _client_metadata(request)
    return await service.refresh(
        payload.refresh_token,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.post("/logout", response_model=MessageResponse)
async def logout(
    payload: LogoutRequest,
    request: Request,
    current_user: User | None = Depends(get_optional_current_user),
    service: AuthService = Depends(_build_service),
) -> MessageResponse:
    """Revoke the supplied refresh token or all active sessions."""
    ip_address, user_agent = _client_metadata(request)
    await service.logout(
        payload,
        current_user=current_user,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    return MessageResponse(message="Session revoked.")


@router.post(
    "/verify-email",
    response_model=MessageResponse,
    dependencies=[Depends(rate_limit("auth:verify-email"))],
)
async def verify_email(
    payload: VerifyEmailRequest,
    request: Request,
    service: AuthService = Depends(_build_service),
) -> MessageResponse:
    """Verify a user's email address using a single-use token."""
    ip_address, user_agent = _client_metadata(request)
    await service.verify_email(
        payload.token, ip_address=ip_address, user_agent=user_agent
    )
    return MessageResponse(message="Email verified successfully.")


@router.post(
    "/verify-email/resend",
    response_model=MessageResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(rate_limit("auth:verify-resend"))],
)
async def resend_verification_email(
    current_user: User = Depends(get_current_user),
    service: AuthService = Depends(_build_service),
) -> MessageResponse:
    """Re-send email verification instructions to the authenticated user."""
    await service.resend_verification_email(current_user)
    return MessageResponse(
        message="If verification is pending, instructions have been sent."
    )


@router.post(
    "/password-reset/request",
    response_model=MessageResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(rate_limit("auth:password-reset-request"))],
)
async def request_password_reset(
    payload: PasswordResetRequest,
    request: Request,
    service: AuthService = Depends(_build_service),
) -> MessageResponse:
    """Initiate password recovery without revealing whether the account exists."""
    ip_address, user_agent = _client_metadata(request)
    await service.request_password_reset(
        payload.email,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    return MessageResponse(
        message="If an account with that email exists, password reset instructions have been sent."
    )


@router.post(
    "/password-reset/confirm",
    response_model=MessageResponse,
    dependencies=[Depends(rate_limit("auth:password-reset-confirm"))],
)
async def confirm_password_reset(
    payload: PasswordResetConfirmRequest,
    request: Request,
    service: AuthService = Depends(_build_service),
) -> MessageResponse:
    """Reset password using a valid recovery token and revoke active sessions."""
    ip_address, user_agent = _client_metadata(request)
    await service.confirm_password_reset(
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    return MessageResponse(message="Password has been reset.")


@router.get("/sessions", response_model=list[SessionResponse])
async def list_sessions(
    current_user: User = Depends(get_current_user),
    service: AuthService = Depends(_build_service),
) -> list[SessionResponse]:
    """List active refresh-token sessions for the current user."""
    sessions = await service.list_sessions(current_user)
    return [SessionResponse.model_validate(item) for item in sessions]


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
async def revoke_session(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    service: AuthService = Depends(_build_service),
) -> None:
    """Revoke a specific active session owned by the current user."""
    await service.revoke_session(current_user, session_id)
