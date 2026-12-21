"""Tenant-scoped persistence repository for Website records."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.modules.websites.models import Website


class WebsiteRepository:
    """Data-access methods for websites, strictly scoped by organization_id."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def add(self, website: Website) -> Website:
        self._session.add(website)
        return website

    async def get_by_id(
        self, organization_id: uuid.UUID, website_id: uuid.UUID
    ) -> Website | None:
        stmt = select(Website).where(
            Website.organization_id == organization_id,
            Website.id == website_id,
        )
        return await self._session.scalar(stmt)

    async def get_by_project_and_url(
        self,
        organization_id: uuid.UUID,
        project_id: uuid.UUID,
        base_url: str,
    ) -> Website | None:
        stmt = select(Website).where(
            Website.organization_id == organization_id,
            Website.project_id == project_id,
            Website.base_url == base_url,
        )
        return await self._session.scalar(stmt)

    async def list_for_organization(
        self,
        organization_id: uuid.UUID,
        *,
        project_id: uuid.UUID | None,
        offset: int,
        limit: int,
    ) -> tuple[list[Website], int]:
        filters = [Website.organization_id == organization_id]
        if project_id is not None:
            filters.append(Website.project_id == project_id)

        count_stmt = select(func.count(Website.id)).where(*filters)
        total = int((await self._session.scalar(count_stmt)) or 0)

        stmt = (
            select(Website)
            .where(*filters)
            .order_by(Website.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.scalars(stmt)).all()
        return list(rows), total

    async def delete(self, website: Website) -> None:
        await self._session.delete(website)
