"""Business logic for editing, previewing, resetting, and testing email templates."""

from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.config import Settings
from accesspilot.core.errors import AuthorizationError, NotFoundError
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.modules.auth.email import EmailDispatcher
from accesspilot.modules.emails.defaults import DEFAULT_EMAIL_TEMPLATES
from accesspilot.modules.emails.models import EmailTemplate, EmailTemplateType
from accesspilot.modules.emails.renderer import (
    render_template_bundle,
    sanitize_email_html,
    sanitize_subject,
)
from accesspilot.modules.emails.repository import EmailTemplateRepository
from accesspilot.modules.emails.schemas import (
    EmailDeliveryLogResponse,
    EmailTemplatePreviewRequest,
    EmailTemplatePreviewResponse,
    EmailTemplateResponse,
    EmailTemplateTestRequest,
    EmailTemplateTestResponse,
    EmailTemplateUpdateRequest,
)
from accesspilot.modules.organizations.dependencies import OrganizationContext


class EmailTemplateService:
    """Manage organization-scoped transactional email templates and activity logs."""

    def __init__(self, session: AsyncSession, settings: Settings) -> None:
        self._session = session
        self._settings = settings
        self._repo = EmailTemplateRepository(session)

    @staticmethod
    def _to_response(
        template_key: EmailTemplateType,
        override: EmailTemplate | None,
    ) -> EmailTemplateResponse:
        default = DEFAULT_EMAIL_TEMPLATES[template_key]
        if override is None:
            return EmailTemplateResponse(
                template_key=template_key,
                name=default.name,
                description=default.description,
                subject=default.subject,
                html_body=default.html_body,
                text_body=default.text_body,
                is_active=True,
                is_customized=False,
                variables=list(default.variables),
                updated_at=None,
            )
        return EmailTemplateResponse(
            template_key=template_key,
            name=override.name,
            description=override.description,
            subject=override.subject,
            html_body=override.html_body,
            text_body=override.text_body,
            is_active=override.is_active,
            is_customized=True,
            variables=list(default.variables),
            updated_at=override.updated_at,
        )

    async def list_templates(
        self, ctx: OrganizationContext
    ) -> list[EmailTemplateResponse]:
        overrides = await self._repo.list_org_templates(ctx.organization.id)
        return [
            self._to_response(key, overrides.get(key.value))
            for key in EmailTemplateType
        ]

    async def get_template(
        self,
        ctx: OrganizationContext,
        template_key: EmailTemplateType,
    ) -> EmailTemplateResponse:
        override = await self._repo.get_org_template(
            ctx.organization.id, template_key.value
        )
        return self._to_response(template_key, override)

    async def update_template(
        self,
        ctx: OrganizationContext,
        template_key: EmailTemplateType,
        payload: EmailTemplateUpdateRequest,
    ) -> EmailTemplateResponse:
        if ctx.user is None:
            raise AuthorizationError("User authentication is required.")

        default = DEFAULT_EMAIL_TEMPLATES[template_key]
        clean_subject = sanitize_subject(payload.subject)
        clean_html = sanitize_email_html(payload.html_body)
        clean_text = payload.text_body.strip()

        existing = await self._repo.get_org_template(
            ctx.organization.id, template_key.value
        )
        if existing is None:
            existing = EmailTemplate(
                organization_id=ctx.organization.id,
                template_key=template_key.value,
                name=default.name,
                description=default.description,
                subject=clean_subject,
                html_body=clean_html,
                text_body=clean_text,
                is_active=payload.is_active,
                updated_by_user_id=ctx.user.id,
            )
            self._repo.add_template(existing)
        else:
            existing.subject = clean_subject
            existing.html_body = clean_html
            existing.text_body = clean_text
            existing.is_active = payload.is_active
            existing.updated_by_user_id = ctx.user.id

        await self._session.commit()
        await self._session.refresh(existing)
        return self._to_response(template_key, existing)

    async def reset_template(
        self,
        ctx: OrganizationContext,
        template_key: EmailTemplateType,
    ) -> EmailTemplateResponse:
        existing = await self._repo.get_org_template(
            ctx.organization.id, template_key.value
        )
        if existing is None:
            raise NotFoundError("Custom template override not found.")
        await self._repo.delete_template(existing)
        await self._session.commit()
        return self._to_response(template_key, None)

    def preview_template(
        self,
        template_key: EmailTemplateType,
        payload: EmailTemplatePreviewRequest,
    ) -> EmailTemplatePreviewResponse:
        default = DEFAULT_EMAIL_TEMPLATES[template_key]
        sample_context = {
            **default.sample_context,
            "app_name": self._settings.app_name,
        }
        rendered = render_template_bundle(
            subject=payload.subject,
            html_body=payload.html_body,
            text_body=payload.text_body,
            context=sample_context,
        )
        return EmailTemplatePreviewResponse(
            template_key=template_key,
            subject=rendered.subject,
            html_body=rendered.html_body,
            text_body=rendered.text_body,
        )

    async def send_test_email(
        self,
        ctx: OrganizationContext,
        template_key: EmailTemplateType,
        payload: EmailTemplateTestRequest,
        dispatcher: EmailDispatcher,
    ) -> EmailTemplateTestResponse:
        effective = await self.get_template(ctx, template_key)
        default = DEFAULT_EMAIL_TEMPLATES[template_key]
        public_url = self._settings.app_public_url.rstrip("/")
        sample_context = {
            **default.sample_context,
            "app_name": self._settings.app_name,
            "organization_name": ctx.organization.name,
            "email": str(payload.recipient_email),
            "sessions_url": f"{public_url}/settings",
            "login_url": f"{public_url}/login",
        }
        rendered = render_template_bundle(
            subject=f"[Test] {effective.subject}",
            html_body=effective.html_body,
            text_body=effective.text_body,
            context=sample_context,
        )

        provider = "local_outbox"
        status_label = "queued_local"
        if hasattr(dispatcher, "send_rendered_email"):
            result = await dispatcher.send_rendered_email(
                recipient_email=str(payload.recipient_email),
                template_key=template_key.value,
                rendered=rendered,
                organization_id=ctx.organization.id,
                user_id=ctx.user.id if ctx.user else None,
                session=self._session,
            )
            if isinstance(result, tuple) and len(result) == 2:
                provider, status_label = result

        return EmailTemplateTestResponse(
            message=f"Test email dispatched to {payload.recipient_email}.",
            template_key=template_key,
            recipient_email=payload.recipient_email,
            provider=provider,
            status=status_label,
        )

    async def list_delivery_logs(
        self,
        ctx: OrganizationContext,
        pagination: PaginationParams,
    ) -> PaginatedResponse[EmailDeliveryLogResponse]:
        rows, total = await self._repo.list_delivery_logs(
            ctx.organization.id,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        items = [EmailDeliveryLogResponse.model_validate(row) for row in rows]
        return PaginatedResponse.create(
            items=items,
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )
