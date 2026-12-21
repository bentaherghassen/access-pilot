"""Tenant-scoped persistence repository for ApiKey records."""

import uuid
from datetime import datetime
from typing import Literal

from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import utc_now
from accesspilot.modules.api_keys.models import ApiKey

ApiKeyStatusFilter = Literal["all", "active", "revoked"]


class ApiKeyRepository:
    """Data-access methods for organization API keys."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def add(self, api_key: ApiKey) -> ApiKey:
        self._session.add(api_key)
        return api_key

    async def get_by_id(
        self, organization_id: uuid.UUID, api_key_id: uuid.UUID
    ) -> ApiKey | None:
        stmt = select(ApiKey).where(
            ApiKey.organization_id == organization_id,
            ApiKey.id == api_key_id,
        )
        return await self._session.scalar(stmt)

    async def get_by_hash(self, key_hash: str) -> ApiKey | None:
        stmt = select(ApiKey).where(ApiKey.key_hash == key_hash)
        return await self._session.scalar(stmt)

    async def list_for_organization(
        self,
        organization_id: uuid.UUID,
        *,
        status_filter: ApiKeyStatusFilter | None,
        offset: int,
        limit: int,
    ) -> tuple[list[ApiKey], int]:
        filters = [ApiKey.organization_id == organization_id]
        now = utc_now()

        if status_filter == "active":
            filters.append(ApiKey.revoked_at.is_(None))
            filters.append(or_(ApiKey.expires_at.is_(None), ApiKey.expires_at > now))
        elif status_filter == "revoked":
            filters.append(ApiKey.revoked_at.is_not(None))

        count_stmt = select(func.count(ApiKey.id)).where(*filters)
        total = int((await self._session.scalar(count_stmt)) or 0)

        stmt = (
            select(ApiKey)
            .where(*filters)
            .order_by(ApiKey.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.scalars(stmt)).all()
        return list(rows), total

    async def touch_last_used(self, api_key_id: uuid.UUID, used_at: datetime) -> None:
        stmt = (
            update(ApiKey).where(ApiKey.id == api_key_id).values(last_used_at=used_at)
        )
        await self._session.execute(stmt)
