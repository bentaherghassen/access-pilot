"""Email notification abstraction, template resolution, and SMTP/local dispatch."""

import asyncio
from datetime import UTC, datetime
from email.message import EmailMessage
from email.utils import formataddr
import logging
import smtplib
from typing import Protocol
from urllib.parse import quote
import uuid

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from accesspilot.core.config import Settings
from accesspilot.modules.emails.defaults import DEFAULT_EMAIL_TEMPLATES
from accesspilot.modules.emails.models import EmailDeliveryLog, EmailTemplateType
from accesspilot.modules.emails.renderer import RenderedEmail, render_template_bundle
from accesspilot.modules.emails.repository import EmailTemplateRepository

logger = logging.getLogger("accesspilot.auth.email")


class EmailDispatcher(Protocol):
    """Port for sending transactional authentication and workspace emails."""

    async def send_verification_email(
        self,
        *,
        recipient_email: str,
        raw_token: str,
        full_name: str | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        """Dispatch an email verification message."""

    async def send_password_reset_email(
        self,
        *,
        recipient_email: str,
        raw_token: str,
        full_name: str | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        """Dispatch a password reset message."""

    async def send_password_changed_email(
        self,
        *,
        recipient_email: str,
        full_name: str,
        ip_address: str | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        """Dispatch a confirmation email after password reset succeeds."""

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
        """Dispatch a security notification email on account login."""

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
        """Dispatch an organization invitation message."""


class LoggingEmailDispatcher:
    """Fallback logger-only email dispatcher used when no template DB/SMTP is attached."""

    async def send_verification_email(
        self,
        *,
        recipient_email: str,
        raw_token: str,
        full_name: str | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        _ = (raw_token, full_name, user_id, session)
        logger.info(
            "Verification email queued (no SMTP provider configured)",
            extra={"extra_data": {"recipient_domain": recipient_email.split("@")[-1]}},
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
        _ = (raw_token, full_name, user_id, session)
        logger.info(
            "Password reset email queued (no SMTP provider configured)",
            extra={"extra_data": {"recipient_domain": recipient_email.split("@")[-1]}},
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
        _ = (full_name, ip_address, user_id, session)
        logger.info(
            "Password changed email queued (no SMTP provider configured)",
            extra={"extra_data": {"recipient_domain": recipient_email.split("@")[-1]}},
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
        _ = (full_name, ip_address, user_agent, user_id, session)
        logger.info(
            "Login alert email queued (no SMTP provider configured)",
            extra={"extra_data": {"recipient_domain": recipient_email.split("@")[-1]}},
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
        _ = (raw_token, role, organization_id, session)
        logger.info(
            "Organization invitation email queued (no SMTP provider configured)",
            extra={
                "extra_data": {
                    "recipient_domain": recipient_email.split("@")[-1],
                    "organization_name": organization_name,
                }
            },
        )


def _send_smtp_message_sync(
    *,
    settings: Settings,
    recipient_email: str,
    rendered: RenderedEmail,
) -> None:
    if not settings.smtp_host:
        raise RuntimeError("SMTP_HOST is not configured.")

    message = EmailMessage()
    message["Subject"] = rendered.subject
    message["From"] = formataddr((settings.smtp_from_name, settings.smtp_from_email))
    message["To"] = recipient_email
    message.set_content(rendered.text_body)
    message.add_alternative(rendered.html_body, subtype="html")

    if settings.smtp_use_ssl:
        with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
            if settings.smtp_username and settings.smtp_password:
                smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
        return

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
        if settings.smtp_use_tls:
            smtp.starttls()
        if settings.smtp_username and settings.smtp_password:
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)


class ConfiguredEmailDispatcher:
    """Template-aware dispatcher using edited DB templates and SMTP or local delivery logs."""

    def __init__(
        self,
        *,
        settings: Settings,
        session_factory: async_sessionmaker[AsyncSession] | None = None,
    ) -> None:
        self._settings = settings
        self._session_factory = session_factory

    def _smtp_enabled(self) -> bool:
        if self._settings.email_provider == "log":
            return False
        if self._settings.email_provider == "smtp":
            return bool(self._settings.smtp_host)
        return bool(self._settings.smtp_host)

    @staticmethod
    def _utc_stamp() -> str:
        return datetime.now(UTC).strftime("%Y-%m-%d %H:%M:%S UTC")

    async def _resolve_and_render(
        self,
        *,
        template_key: EmailTemplateType,
        context: dict[str, str],
        raw_token: str | None,
        organization_id: uuid.UUID | None,
        user_id: uuid.UUID | None,
        session: AsyncSession | None,
    ) -> tuple[RenderedEmail, uuid.UUID | None]:
        default = DEFAULT_EMAIL_TEMPLATES[template_key]
        subject = default.subject
        html_body = default.html_body
        text_body = default.text_body
        resolved_org_id = organization_id

        active_session = session
        owns_session = False
        if active_session is None and self._session_factory is not None:
            active_session = self._session_factory()
            owns_session = True

        try:
            if active_session is not None:
                repo = EmailTemplateRepository(active_session)
                override, matched_org_id = await repo.resolve_effective_template(
                    template_key.value,
                    organization_id=organization_id,
                    user_id=user_id,
                )
                if matched_org_id is not None:
                    resolved_org_id = matched_org_id
                if override is not None:
                    subject = override.subject
                    html_body = override.html_body
                    text_body = override.text_body
        finally:
            if owns_session and active_session is not None:
                await active_session.close()

        rendered = render_template_bundle(
            subject=subject,
            html_body=html_body,
            text_body=text_body,
            context=context,
            raw_token=raw_token,
        )
        return rendered, resolved_org_id

    async def _record_log(
        self,
        *,
        organization_id: uuid.UUID | None,
        user_id: uuid.UUID | None,
        template_key: str,
        recipient_email: str,
        subject: str,
        provider: str,
        status: str,
        preview_text: str,
        error_message: str | None,
        session: AsyncSession | None,
    ) -> None:
        active_session = session
        owns_session = False
        if active_session is None and self._session_factory is not None:
            active_session = self._session_factory()
            owns_session = True

        if active_session is None:
            return

        try:
            log = EmailDeliveryLog(
                organization_id=organization_id,
                user_id=user_id,
                template_key=template_key,
                recipient_email=recipient_email,
                subject=subject[:250],
                provider=provider,
                status=status,
                preview_text=preview_text,
                error_message=error_message[:500] if error_message else None,
            )
            EmailTemplateRepository(active_session).add_delivery_log(log)
            await active_session.commit()
        except Exception as exc:
            logger.warning(
                "Failed to persist email delivery log",
                extra={"extra_data": {"error": str(exc), "template_key": template_key}},
            )
        finally:
            if owns_session:
                await active_session.close()

    async def send_rendered_email(
        self,
        *,
        recipient_email: str,
        template_key: str,
        rendered: RenderedEmail,
        organization_id: uuid.UUID | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> tuple[str, str]:
        """Deliver a pre-rendered email via SMTP or local log and record an audit row."""
        provider = "smtp" if self._smtp_enabled() else "local_outbox"
        status_label = "sent" if provider == "smtp" else "queued_local"
        error_message: str | None = None

        if provider == "smtp":
            try:
                await asyncio.to_thread(
                    _send_smtp_message_sync,
                    settings=self._settings,
                    recipient_email=recipient_email,
                    rendered=rendered,
                )
            except Exception as exc:
                status_label = "failed"
                error_message = str(exc)
                logger.warning(
                    "SMTP email delivery failed",
                    extra={
                        "extra_data": {
                            "recipient_domain": recipient_email.split("@")[-1],
                            "template_key": template_key,
                            "error": error_message,
                        }
                    },
                )
        else:
            logger.info(
                "Transactional email rendered for local outbox",
                extra={
                    "extra_data": {
                        "recipient_domain": recipient_email.split("@")[-1],
                        "template_key": template_key,
                        "subject": rendered.subject,
                    }
                },
            )

        await self._record_log(
            organization_id=organization_id,
            user_id=user_id,
            template_key=template_key,
            recipient_email=recipient_email,
            subject=rendered.subject,
            provider=provider,
            status=status_label,
            preview_text=rendered.redacted_preview_text,
            error_message=error_message,
            session=session,
        )
        return provider, status_label

    async def _dispatch_templated(
        self,
        *,
        template_key: EmailTemplateType,
        recipient_email: str,
        context: dict[str, str],
        raw_token: str | None = None,
        organization_id: uuid.UUID | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        rendered, resolved_org_id = await self._resolve_and_render(
            template_key=template_key,
            context=context,
            raw_token=raw_token,
            organization_id=organization_id,
            user_id=user_id,
            session=session,
        )
        await self.send_rendered_email(
            recipient_email=recipient_email,
            template_key=template_key.value,
            rendered=rendered,
            organization_id=resolved_org_id,
            user_id=user_id,
            session=session,
        )

    async def send_verification_email(
        self,
        *,
        recipient_email: str,
        raw_token: str,
        full_name: str | None = None,
        user_id: uuid.UUID | None = None,
        session: AsyncSession | None = None,
    ) -> None:
        public_url = self._settings.app_public_url.rstrip("/")
        await self._dispatch_templated(
            template_key=EmailTemplateType.EMAIL_VERIFICATION,
            recipient_email=recipient_email,
            raw_token=raw_token,
            user_id=user_id,
            session=session,
            context={
                "app_name": self._settings.app_name,
                "full_name": full_name or "there",
                "email": recipient_email,
                "token": raw_token,
                "action_url": f"{public_url}/verify-email?token={quote(raw_token)}",
                "expires_hours": str(
                    self._settings.email_verification_token_expire_hours
                ),
            },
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
        public_url = self._settings.app_public_url.rstrip("/")
        await self._dispatch_templated(
            template_key=EmailTemplateType.PASSWORD_RESET,
            recipient_email=recipient_email,
            raw_token=raw_token,
            user_id=user_id,
            session=session,
            context={
                "app_name": self._settings.app_name,
                "full_name": full_name or "there",
                "email": recipient_email,
                "token": raw_token,
                "action_url": f"{public_url}/reset-password?token={quote(raw_token)}",
                "expires_minutes": str(
                    self._settings.password_reset_token_expire_minutes
                ),
            },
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
        public_url = self._settings.app_public_url.rstrip("/")
        await self._dispatch_templated(
            template_key=EmailTemplateType.PASSWORD_CHANGED,
            recipient_email=recipient_email,
            user_id=user_id,
            session=session,
            context={
                "app_name": self._settings.app_name,
                "full_name": full_name or "there",
                "email": recipient_email,
                "changed_time": self._utc_stamp(),
                "ip_address": ip_address or "Unknown",
                "login_url": f"{public_url}/login",
            },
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
        if not self._settings.email_login_alerts_enabled:
            return
        public_url = self._settings.app_public_url.rstrip("/")
        await self._dispatch_templated(
            template_key=EmailTemplateType.LOGIN_ALERT,
            recipient_email=recipient_email,
            user_id=user_id,
            session=session,
            context={
                "app_name": self._settings.app_name,
                "full_name": full_name or "there",
                "email": recipient_email,
                "login_time": self._utc_stamp(),
                "ip_address": ip_address or "Unknown",
                "user_agent": user_agent or "Unknown client",
                "sessions_url": f"{public_url}/settings",
            },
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
        public_url = self._settings.app_public_url.rstrip("/")
        await self._dispatch_templated(
            template_key=EmailTemplateType.ORGANIZATION_INVITATION,
            recipient_email=recipient_email,
            raw_token=raw_token,
            organization_id=organization_id,
            session=session,
            context={
                "app_name": self._settings.app_name,
                "organization_name": organization_name,
                "role": role,
                "token": raw_token,
                "action_url": f"{public_url}/dashboard?invite_token={quote(raw_token)}",
                "expires_days": str(self._settings.invitation_token_expire_days),
            },
        )
