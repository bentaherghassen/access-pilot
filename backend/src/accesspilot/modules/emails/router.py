"""HTTP endpoints for organization-scoped editable email templates and delivery logs."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.config import Settings, get_settings
from accesspilot.core.database import get_db
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.modules.auth.dependencies import get_email_dispatcher
from accesspilot.modules.auth.email import EmailDispatcher
from accesspilot.modules.emails.models import EmailTemplateType
from accesspilot.modules.emails.schemas import (
    EmailDeliveryLogResponse,
    EmailTemplatePreviewRequest,
    EmailTemplatePreviewResponse,
    EmailTemplateResponse,
    EmailTemplateTestRequest,
    EmailTemplateTestResponse,
    EmailTemplateUpdateRequest,
)
from accesspilot.modules.emails.service import EmailTemplateService
from accesspilot.modules.organizations.dependencies import (
    OrganizationContext,
    require_header_permission,
)
from accesspilot.modules.organizations.permissions import Permission

router = APIRouter(prefix="/email-templates", tags=["Email Templates"])


def _build_service(
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> EmailTemplateService:
    return EmailTemplateService(db, settings)


@router.get("", response_model=list[EmailTemplateResponse])
async def list_email_templates(
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.EMAIL_TEMPLATE_READ)
    ),
    service: EmailTemplateService = Depends(_build_service),
) -> list[EmailTemplateResponse]:
    """List all transactional email templates for the active organization."""
    return await service.list_templates(ctx)


@router.get("/logs", response_model=PaginatedResponse[EmailDeliveryLogResponse])
async def list_email_delivery_logs(
    pagination: PaginationParams = Depends(),
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.EMAIL_TEMPLATE_READ)
    ),
    service: EmailTemplateService = Depends(_build_service),
) -> PaginatedResponse[EmailDeliveryLogResponse]:
    """List recent transactional email dispatches for the active organization."""
    return await service.list_delivery_logs(ctx, pagination)


@router.get("/{template_key}", response_model=EmailTemplateResponse)
async def get_email_template(
    template_key: EmailTemplateType,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.EMAIL_TEMPLATE_READ)
    ),
    service: EmailTemplateService = Depends(_build_service),
) -> EmailTemplateResponse:
    """Retrieve a specific email template (edited override or default)."""
    return await service.get_template(ctx, template_key)


@router.put("/{template_key}", response_model=EmailTemplateResponse)
async def update_email_template(
    template_key: EmailTemplateType,
    payload: EmailTemplateUpdateRequest,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.EMAIL_TEMPLATE_MANAGE)
    ),
    service: EmailTemplateService = Depends(_build_service),
) -> EmailTemplateResponse:
    """Save an edited email template override for the active organization."""
    return await service.update_template(ctx, template_key, payload)


@router.delete(
    "/{template_key}",
    response_model=EmailTemplateResponse,
    status_code=status.HTTP_200_OK,
)
async def reset_email_template(
    template_key: EmailTemplateType,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.EMAIL_TEMPLATE_MANAGE)
    ),
    service: EmailTemplateService = Depends(_build_service),
) -> EmailTemplateResponse:
    """Reset a customized email template back to the built-in default."""
    return await service.reset_template(ctx, template_key)


@router.post("/{template_key}/preview", response_model=EmailTemplatePreviewResponse)
async def preview_email_template(
    template_key: EmailTemplateType,
    payload: EmailTemplatePreviewRequest,
    _ctx: OrganizationContext = Depends(
        require_header_permission(Permission.EMAIL_TEMPLATE_READ)
    ),
    service: EmailTemplateService = Depends(_build_service),
) -> EmailTemplatePreviewResponse:
    """Render a sanitized live preview with realistic sample variables."""
    return service.preview_template(template_key, payload)


@router.post("/{template_key}/test", response_model=EmailTemplateTestResponse)
async def send_test_email_template(
    template_key: EmailTemplateType,
    payload: EmailTemplateTestRequest,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.EMAIL_TEMPLATE_MANAGE)
    ),
    dispatcher: EmailDispatcher = Depends(get_email_dispatcher),
    service: EmailTemplateService = Depends(_build_service),
) -> EmailTemplateTestResponse:
    """Send a test email rendered from the active/edited template."""
    return await service.send_test_email(ctx, template_key, payload, dispatcher)
