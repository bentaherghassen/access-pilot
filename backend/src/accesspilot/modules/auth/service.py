"""Authentication business logic: registration, login, token rotation, and recovery."""

from datetime import timedelta
import logging
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.config import Settings
from accesspilot.core.database import utc_now
from accesspilot.core.errors import (
    AppError,
    AuthenticationError,
    ConflictError,
    NotFoundError,
)
from accesspilot.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
)
from accesspilot.modules.auth.email import EmailDispatcher
from accesspilot.modules.auth.models import (
    ActionToken,
    ActionTokenPurpose,
    RefreshToken,
    SecurityEvent,
)
from accesspilot.modules.auth.repository import AuthRepository
from accesspilot.modules.auth.schemas import (
    AuthResponse,
    LoginRequest,
    LogoutRequest,
    PasswordResetConfirmRequest,
    RegisterRequest,
    TokenPairResponse,
)
from accesspilot.modules.users.models import User
from accesspilot.modules.users.repository import UserRepository
from accesspilot.modules.users.schemas import UserPublic

logger = logging.getLogger("accesspilot.auth.service")

# Constant-time mitigation hash used when login email is not found.
_DUMMY_PASSWORD_HASH = hash_password("AccessPilot-Dummy-Timing-Mitigation-12345")


class AuthService:
    """Handles account registration, authentication, session rotation, and recovery."""

    def __init__(
        self,
        *,
        session: AsyncSession,
        settings: Settings,
        email_dispatcher: EmailDispatcher,
    ) -> None:
        self._session = session
        self._settings = settings
        self._email_dispatcher = email_dispatcher
        self._users = UserRepository(session)
        self._auth = AuthRepository(session)

    async def register(
        self,
        payload: RegisterRequest,
        *,
        ip_address: str | None,
        user_agent: str | None,
    ) -> AuthResponse:
        normalized_email = payload.email.strip().lower()
        existing = await self._users.get_by_email(normalized_email)
        if existing is not None:
            raise ConflictError(
                "An account with this email already exists.",
                code="EMAIL_ALREADY_REGISTERED",
            )

        user = User(
            email=normalized_email,
            password_hash=hash_password(payload.password),
            full_name=payload.full_name.strip(),
            is_active=True,
            is_email_verified=False,
        )
        self._users.add(user)
        await self._session.flush()

        raw_verify_token = generate_opaque_token()
        verify_token = ActionToken(
            user_id=user.id,
            purpose=ActionTokenPurpose.EMAIL_VERIFICATION,
            token_hash=hash_token(raw_verify_token),
            expires_at=utc_now()
            + timedelta(hours=self._settings.email_verification_token_expire_hours),
        )
        self._auth.add_action_token(verify_token)

        tokens, _ = self._issue_token_pair(
            user_id=user.id,
            token_family=uuid.uuid4(),
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self._auth.add_security_event(
            SecurityEvent(
                user_id=user.id,
                event_type="user.registered",
                ip_address=ip_address,
                user_agent=user_agent,
            )
        )
        await self._session.commit()
        await self._session.refresh(user)

        await self._email_dispatcher.send_verification_email(
            recipient_email=user.email,
            raw_token=raw_verify_token,
            full_name=user.full_name,
            user_id=user.id,
            session=self._session,
        )
        return AuthResponse(user=UserPublic.model_validate(user), tokens=tokens)

    async def login(
        self,
        payload: LoginRequest,
        *,
        ip_address: str | None,
        user_agent: str | None,
    ) -> AuthResponse:
        normalized_email = payload.email.strip().lower()
        user = await self._users.get_by_email(normalized_email)

        if user is None:
            verify_password(payload.password, _DUMMY_PASSWORD_HASH)
            self._auth.add_security_event(
                SecurityEvent(
                    user_id=None,
                    event_type="auth.login.failed",
                    ip_address=ip_address,
                    user_agent=user_agent,
                    metadata_json={"reason": "invalid_credentials"},
                )
            )
            await self._session.commit()
            raise AuthenticationError("Invalid email or password.")

        if (
            not verify_password(payload.password, user.password_hash)
            or not user.is_active
        ):
            self._auth.add_security_event(
                SecurityEvent(
                    user_id=user.id,
                    event_type="auth.login.failed",
                    ip_address=ip_address,
                    user_agent=user_agent,
                    metadata_json={
                        "reason": (
                            "inactive" if not user.is_active else "invalid_credentials"
                        )
                    },
                )
            )
            await self._session.commit()
            raise AuthenticationError("Invalid email or password.")

        tokens, _ = self._issue_token_pair(
            user_id=user.id,
            token_family=uuid.uuid4(),
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self._auth.add_security_event(
            SecurityEvent(
                user_id=user.id,
                event_type="auth.login.succeeded",
                ip_address=ip_address,
                user_agent=user_agent,
            )
        )
        await self._session.commit()
        try:
            await self._email_dispatcher.send_login_alert_email(
                recipient_email=user.email,
                full_name=user.full_name,
                ip_address=ip_address,
                user_agent=user_agent,
                user_id=user.id,
                session=self._session,
            )
        except Exception as exc:
            logger.warning(
                "Login alert email dispatch failed",
                extra={"extra_data": {"error": str(exc)}},
            )
        return AuthResponse(user=UserPublic.model_validate(user), tokens=tokens)

    async def refresh(
        self,
        raw_refresh_token: str,
        *,
        ip_address: str | None,
        user_agent: str | None,
    ) -> TokenPairResponse:
        now = utc_now()
        stored = await self._auth.get_refresh_token_by_hash(
            hash_token(raw_refresh_token)
        )
        if stored is None:
            raise AuthenticationError("Invalid refresh token.")

        if stored.revoked_at is not None:
            # Refresh token reuse detected: revoke the entire session family.
            await self._auth.revoke_token_family(stored.token_family, now)
            self._auth.add_security_event(
                SecurityEvent(
                    user_id=stored.user_id,
                    event_type="auth.refresh.reuse_detected",
                    ip_address=ip_address,
                    user_agent=user_agent,
                    metadata_json={"token_family": str(stored.token_family)},
                )
            )
            await self._session.commit()
            raise AuthenticationError("Refresh token has been revoked.")

        if stored.expires_at <= now:
            raise AuthenticationError("Refresh token has expired.")

        user = await self._users.get_by_id(stored.user_id)
        if user is None or not user.is_active:
            raise AuthenticationError("Authentication failed.")

        tokens, new_refresh = self._issue_token_pair(
            user_id=user.id,
            token_family=stored.token_family,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        await self._session.flush()
        stored.revoked_at = now
        stored.replaced_by_id = new_refresh.id
        await self._session.commit()
        return tokens

    async def logout(
        self,
        payload: LogoutRequest,
        *,
        current_user: User | None,
        ip_address: str | None,
        user_agent: str | None,
    ) -> None:
        now = utc_now()
        if payload.all_sessions:
            if current_user is None:
                raise AuthenticationError(
                    "Authentication required to revoke all sessions."
                )
            await self._auth.revoke_all_user_tokens(current_user.id, now)
            self._auth.add_security_event(
                SecurityEvent(
                    user_id=current_user.id,
                    event_type="auth.logout.all_sessions",
                    ip_address=ip_address,
                    user_agent=user_agent,
                )
            )
            await self._session.commit()
            return

        if payload.refresh_token:
            stored = await self._auth.get_refresh_token_by_hash(
                hash_token(payload.refresh_token)
            )
            if stored is not None and stored.revoked_at is None:
                stored.revoked_at = now
                self._auth.add_security_event(
                    SecurityEvent(
                        user_id=stored.user_id,
                        event_type="auth.logout",
                        ip_address=ip_address,
                        user_agent=user_agent,
                    )
                )
                await self._session.commit()

    async def verify_email(
        self,
        raw_token: str,
        *,
        ip_address: str | None,
        user_agent: str | None,
    ) -> None:
        now = utc_now()
        action_token = await self._auth.get_action_token_by_hash(
            hash_token(raw_token),
            ActionTokenPurpose.EMAIL_VERIFICATION,
        )
        if (
            action_token is None
            or action_token.used_at is not None
            or action_token.expires_at <= now
        ):
            raise AppError(
                code="INVALID_TOKEN",
                message="Invalid or expired verification token.",
                status_code=400,
            )

        user = await self._users.get_by_id(action_token.user_id)
        if user is None or not user.is_active:
            raise AppError(
                code="INVALID_TOKEN",
                message="Invalid or expired verification token.",
                status_code=400,
            )

        action_token.used_at = now
        user.is_email_verified = True
        self._auth.add_security_event(
            SecurityEvent(
                user_id=user.id,
                event_type="auth.email.verified",
                ip_address=ip_address,
                user_agent=user_agent,
            )
        )
        await self._session.commit()

    async def resend_verification_email(self, user: User) -> None:
        if user.is_email_verified:
            return
        now = utc_now()
        await self._auth.invalidate_unused_action_tokens(
            user.id,
            ActionTokenPurpose.EMAIL_VERIFICATION,
            now,
        )
        raw_token = generate_opaque_token()
        self._auth.add_action_token(
            ActionToken(
                user_id=user.id,
                purpose=ActionTokenPurpose.EMAIL_VERIFICATION,
                token_hash=hash_token(raw_token),
                expires_at=now
                + timedelta(hours=self._settings.email_verification_token_expire_hours),
            )
        )
        await self._session.commit()
        await self._email_dispatcher.send_verification_email(
            recipient_email=user.email,
            raw_token=raw_token,
            full_name=user.full_name,
            user_id=user.id,
            session=self._session,
        )

    async def request_password_reset(
        self,
        email: str,
        *,
        ip_address: str | None,
        user_agent: str | None,
    ) -> None:
        normalized_email = email.strip().lower()
        user = await self._users.get_by_email(normalized_email)
        if user is None or not user.is_active:
            return

        now = utc_now()
        await self._auth.invalidate_unused_action_tokens(
            user.id,
            ActionTokenPurpose.PASSWORD_RESET,
            now,
        )
        raw_token = generate_opaque_token()
        self._auth.add_action_token(
            ActionToken(
                user_id=user.id,
                purpose=ActionTokenPurpose.PASSWORD_RESET,
                token_hash=hash_token(raw_token),
                expires_at=now
                + timedelta(minutes=self._settings.password_reset_token_expire_minutes),
            )
        )
        self._auth.add_security_event(
            SecurityEvent(
                user_id=user.id,
                event_type="auth.password_reset.requested",
                ip_address=ip_address,
                user_agent=user_agent,
            )
        )
        await self._session.commit()
        await self._email_dispatcher.send_password_reset_email(
            recipient_email=user.email,
            raw_token=raw_token,
            full_name=user.full_name,
            user_id=user.id,
            session=self._session,
        )

    async def confirm_password_reset(
        self,
        payload: PasswordResetConfirmRequest,
        *,
        ip_address: str | None,
        user_agent: str | None,
    ) -> None:
        now = utc_now()
        action_token = await self._auth.get_action_token_by_hash(
            hash_token(payload.token),
            ActionTokenPurpose.PASSWORD_RESET,
        )
        if (
            action_token is None
            or action_token.used_at is not None
            or action_token.expires_at <= now
        ):
            raise AppError(
                code="INVALID_TOKEN",
                message="Invalid or expired password reset token.",
                status_code=400,
            )

        user = await self._users.get_by_id(action_token.user_id)
        if user is None or not user.is_active:
            raise AppError(
                code="INVALID_TOKEN",
                message="Invalid or expired password reset token.",
                status_code=400,
            )

        action_token.used_at = now
        user.password_hash = hash_password(payload.new_password)
        await self._auth.revoke_all_user_tokens(user.id, now)
        self._auth.add_security_event(
            SecurityEvent(
                user_id=user.id,
                event_type="auth.password_reset.completed",
                ip_address=ip_address,
                user_agent=user_agent,
            )
        )
        await self._session.commit()
        try:
            await self._email_dispatcher.send_password_changed_email(
                recipient_email=user.email,
                full_name=user.full_name,
                ip_address=ip_address,
                user_id=user.id,
                session=self._session,
            )
        except Exception as exc:
            logger.warning(
                "Password changed notification dispatch failed",
                extra={"extra_data": {"error": str(exc)}},
            )

    async def list_sessions(self, user: User) -> list[RefreshToken]:
        return await self._auth.list_active_sessions(user.id, utc_now())

    async def revoke_session(self, user: User, session_id: uuid.UUID) -> None:
        token = await self._auth.get_user_session(session_id, user.id)
        if token is None:
            raise NotFoundError("Session not found.")
        if token.revoked_at is None:
            token.revoked_at = utc_now()
            await self._session.commit()

    def _issue_token_pair(
        self,
        *,
        user_id: uuid.UUID,
        token_family: uuid.UUID,
        ip_address: str | None,
        user_agent: str | None,
    ) -> tuple[TokenPairResponse, RefreshToken]:
        access_token, expires_in = create_access_token(user_id, self._settings)
        raw_refresh = generate_opaque_token()
        refresh_model = RefreshToken(
            user_id=user_id,
            token_hash=hash_token(raw_refresh),
            token_family=token_family,
            expires_at=utc_now()
            + timedelta(days=self._settings.refresh_token_expire_days),
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self._auth.add_refresh_token(refresh_model)
        return (
            TokenPairResponse(
                access_token=access_token,
                refresh_token=raw_refresh,
                expires_in=expires_in,
            ),
            refresh_model,
        )
