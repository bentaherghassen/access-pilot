"""Application service for organization-scoped integration API keys."""

import secrets
import uuid
from datetime import timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import utc_now
from accesspilot.core.errors import NotFoundError
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.core.security import hash_token
from accesspilot.modules.api_keys.models import ApiKey
from accesspilot.modules.api_keys.repository import ApiKeyRepository, ApiKeyStatusFilter
from accesspilot.modules.api_keys.schemas import (
    ApiKeyCreatedResponse,
    ApiKeyCreateRequest,
    ApiKeyResponse,
)
from accesspilot.modules.organizations.dependencies import OrganizationContext

API_KEY_TOKEN_PREFIX = "ap_live_"  # noqa: S105


class ApiKeyService:
    """Use cases for generating, listing, and revoking integration API keys."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._api_keys = ApiKeyRepository(session)

    async def create_api_key(
        self,
        ctx: OrganizationContext,
        payload: ApiKeyCreateRequest,
    ) -> ApiKeyCreatedResponse:
        raw_secret = f"{API_KEY_TOKEN_PREFIX}{secrets.token_urlsafe(32)}"
        key_prefix = raw_secret[:12]
        now = utc_now()
        if payload.expires_at is not None:
            expires_at = payload.expires_at
        elif payload.expires_in_days is not None:
            expires_at = now + timedelta(days=payload.expires_in_days)
        else:
            expires_at = None

        api_key = ApiKey(
            organization_id=ctx.organization.id,
            created_by_user_id=ctx.user.id if ctx.user is not None else None,
            name=payload.name,
            key_prefix=key_prefix,
            key_hash=hash_token(raw_secret),
            scopes=list(payload.scopes),
            expires_at=expires_at,
        )
        self._api_keys.add(api_key)
        await self._session.commit()
        await self._session.refresh(api_key)

        base = ApiKeyResponse.model_validate(api_key)
        return ApiKeyCreatedResponse(**base.model_dump(), plaintext_key=raw_secret)

    async def list_api_keys(
        self,
        ctx: OrganizationContext,
        pagination: PaginationParams,
        *,
        status_filter: ApiKeyStatusFilter | None = None,
    ) -> PaginatedResponse[ApiKeyResponse]:
        rows, total = await self._api_keys.list_for_organization(
            ctx.organization.id,
            status_filter=status_filter,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        return PaginatedResponse.create(
            items=[ApiKeyResponse.model_validate(item) for item in rows],
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )

    async def revoke_api_key(
        self,
        ctx: OrganizationContext,
        api_key_id: uuid.UUID,
    ) -> None:
        api_key = await self._api_keys.get_by_id(ctx.organization.id, api_key_id)
        if api_key is None:
            raise NotFoundError("API key not found.")

        if api_key.revoked_at is None:
            api_key.revoked_at = utc_now()
            await self._session.commit()
