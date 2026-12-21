"""HTTP routes for organization-scoped integration API keys."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import get_db
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.modules.api_keys.repository import ApiKeyStatusFilter
from accesspilot.modules.api_keys.schemas import (
    ApiKeyCreatedResponse,
    ApiKeyCreateRequest,
    ApiKeyResponse,
)
from accesspilot.modules.api_keys.service import ApiKeyService
from accesspilot.modules.organizations.dependencies import (
    OrganizationContext,
    require_header_permission,
)
from accesspilot.modules.organizations.permissions import Permission

router = APIRouter(prefix="/api-keys", tags=["API Keys"])


def _build_service(db: AsyncSession = Depends(get_db)) -> ApiKeyService:
    return ApiKeyService(db)


@router.post(
    "", response_model=ApiKeyCreatedResponse, status_code=status.HTTP_201_CREATED
)
async def create_api_key(
    payload: ApiKeyCreateRequest,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.API_KEY_MANAGE)
    ),
    service: ApiKeyService = Depends(_build_service),
) -> ApiKeyCreatedResponse:
    """Generate a scoped API key for the active organization."""
    return await service.create_api_key(ctx, payload)


@router.get("", response_model=PaginatedResponse[ApiKeyResponse])
async def list_api_keys(
    status_filter: ApiKeyStatusFilter | None = Query(default=None, alias="status"),
    pagination: PaginationParams = Depends(),
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.API_KEY_READ)
    ),
    service: ApiKeyService = Depends(_build_service),
) -> PaginatedResponse[ApiKeyResponse]:
    """List integration API keys belonging to the active organization."""
    return await service.list_api_keys(ctx, pagination, status_filter=status_filter)


@router.delete("/{api_key_id}", status_code=status.HTTP_204_NO_CONTENT)
async def revoke_api_key(
    api_key_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.API_KEY_MANAGE)
    ),
    service: ApiKeyService = Depends(_build_service),
) -> None:
    """Revoke an organization API key immediately."""
    await service.revoke_api_key(ctx, api_key_id)


@router.post("/{api_key_id}/revoke", status_code=status.HTTP_204_NO_CONTENT)
async def revoke_api_key_post(
    api_key_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.API_KEY_MANAGE)
    ),
    service: ApiKeyService = Depends(_build_service),
) -> None:
    """Revoke an organization API key immediately (POST alias)."""
    await service.revoke_api_key(ctx, api_key_id)
