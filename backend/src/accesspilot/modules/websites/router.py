"""HTTP routes for organization-scoped websites, authorization, and target validation."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import get_db
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.modules.organizations.dependencies import (
    OrganizationContext,
    require_header_permission,
)
from accesspilot.modules.organizations.permissions import Permission
from accesspilot.modules.websites.dependencies import get_url_policy_validator
from accesspilot.modules.websites.schemas import (
    ValidateTargetRequest,
    ValidateTargetResponse,
    WebsiteAuthorizationConfirmRequest,
    WebsiteCreateRequest,
    WebsiteResponse,
    WebsiteUpdateRequest,
)
from accesspilot.modules.websites.service import WebsiteService
from accesspilot.modules.websites.url_validator import UrlPolicyValidator

router = APIRouter(prefix="/websites", tags=["Websites"])


def _build_service(
    db: AsyncSession = Depends(get_db),
    url_validator: UrlPolicyValidator = Depends(get_url_policy_validator),
) -> WebsiteService:
    return WebsiteService(session=db, url_validator=url_validator)


@router.post("", response_model=WebsiteResponse, status_code=status.HTTP_201_CREATED)
async def create_website(
    payload: WebsiteCreateRequest,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.WEBSITE_WRITE)
    ),
    service: WebsiteService = Depends(_build_service),
) -> WebsiteResponse:
    """Register a website under a project after validating URL & SSRF policy."""
    website = await service.create_website(ctx, payload)
    return WebsiteResponse.model_validate(website)


@router.get("", response_model=PaginatedResponse[WebsiteResponse])
async def list_websites(
    project_id: uuid.UUID | None = Query(default=None),
    pagination: PaginationParams = Depends(),
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.WEBSITE_READ)
    ),
    service: WebsiteService = Depends(_build_service),
) -> PaginatedResponse[WebsiteResponse]:
    """List websites belonging to the active organization."""
    return await service.list_websites(ctx, pagination, project_id=project_id)


@router.get("/{website_id}", response_model=WebsiteResponse)
async def get_website(
    website_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.WEBSITE_READ)
    ),
    service: WebsiteService = Depends(_build_service),
) -> WebsiteResponse:
    """Retrieve a single website scoped to the active organization."""
    website = await service.get_website(ctx, website_id)
    return WebsiteResponse.model_validate(website)


@router.patch("/{website_id}", response_model=WebsiteResponse)
async def update_website(
    website_id: uuid.UUID,
    payload: WebsiteUpdateRequest,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.WEBSITE_WRITE)
    ),
    service: WebsiteService = Depends(_build_service),
) -> WebsiteResponse:
    """Update a website's metadata or bounded crawl policy."""
    website = await service.update_website(ctx, website_id, payload)
    return WebsiteResponse.model_validate(website)


@router.post("/{website_id}/confirm-authorization", response_model=WebsiteResponse)
async def confirm_website_authorization(
    website_id: uuid.UUID,
    payload: WebsiteAuthorizationConfirmRequest,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.WEBSITE_WRITE)
    ),
    service: WebsiteService = Depends(_build_service),
) -> WebsiteResponse:
    """Record explicit customer confirmation of authorization to test this website."""
    website = await service.confirm_authorization(ctx, website_id, payload)
    return WebsiteResponse.model_validate(website)


@router.post("/{website_id}/revoke-authorization", response_model=WebsiteResponse)
async def revoke_website_authorization(
    website_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.WEBSITE_WRITE)
    ),
    service: WebsiteService = Depends(_build_service),
) -> WebsiteResponse:
    """Revoke crawling authorization for a registered website."""
    website = await service.revoke_authorization(ctx, website_id)
    return WebsiteResponse.model_validate(website)


@router.post("/{website_id}/validate-target", response_model=ValidateTargetResponse)
async def validate_website_target(
    website_id: uuid.UUID,
    payload: ValidateTargetRequest,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.WEBSITE_READ)
    ),
    service: WebsiteService = Depends(_build_service),
) -> ValidateTargetResponse:
    """Validate a candidate crawl URL against SSRF and website scope rules."""
    return await service.validate_target_url(ctx, website_id, payload.url)


@router.delete("/{website_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_website(
    website_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.WEBSITE_WRITE)
    ),
    service: WebsiteService = Depends(_build_service),
) -> None:
    """Delete a website scoped to the active organization."""
    await service.delete_website(ctx, website_id)
