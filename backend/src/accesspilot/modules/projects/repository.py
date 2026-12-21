"""Tenant-scoped persistence repository for Project records."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.modules.projects.models import Project


class ProjectRepository:
    """Data-access methods for projects, strictly scoped by organization_id."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def add(self, project: Project) -> Project:
        self._session.add(project)
        return project

    async def get_by_id(
        self, organization_id: uuid.UUID, project_id: uuid.UUID
    ) -> Project | None:
        stmt = select(Project).where(
            Project.organization_id == organization_id,
            Project.id == project_id,
        )
        return await self._session.scalar(stmt)

    async def get_by_slug(
        self, organization_id: uuid.UUID, slug: str
    ) -> Project | None:
        stmt = select(Project).where(
            Project.organization_id == organization_id,
            Project.slug == slug,
        )
        return await self._session.scalar(stmt)

    async def list_for_organization(
        self,
        organization_id: uuid.UUID,
        *,
        include_archived: bool,
        offset: int,
        limit: int,
    ) -> tuple[list[Project], int]:
        filters = [Project.organization_id == organization_id]
        if not include_archived:
            filters.append(Project.is_archived.is_(False))

        count_stmt = select(func.count(Project.id)).where(*filters)
        total = int((await self._session.scalar(count_stmt)) or 0)

        stmt = (
            select(Project)
            .where(*filters)
            .order_by(Project.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.scalars(stmt)).all()
        return list(rows), total

    async def delete(self, project: Project) -> None:
        await self._session.delete(project)
