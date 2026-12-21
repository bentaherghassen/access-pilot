"""Application service for organization-scoped projects."""

import re
import secrets
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.errors import ConflictError, NotFoundError
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.modules.organizations.dependencies import OrganizationContext
from accesspilot.modules.projects.models import Project
from accesspilot.modules.projects.repository import ProjectRepository
from accesspilot.modules.projects.schemas import (
    ProjectCreateRequest,
    ProjectResponse,
    ProjectUpdateRequest,
)

_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


def _slugify(name: str) -> str:
    slug = _NON_ALNUM_RE.sub("-", name.strip().lower()).strip("-")
    if len(slug) < 2:
        slug = f"project-{secrets.token_hex(3)}"
    return slug[:90]


class ProjectService:
    """Use cases for managing projects within an organization."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._projects = ProjectRepository(session)

    async def create_project(
        self,
        ctx: OrganizationContext,
        payload: ProjectCreateRequest,
    ) -> Project:
        if payload.slug is not None:
            existing = await self._projects.get_by_slug(
                ctx.organization.id, payload.slug
            )
            if existing is not None:
                raise ConflictError(
                    "A project with this slug already exists in the organization.",
                    code="PROJECT_SLUG_CONFLICT",
                )
            slug = payload.slug
        else:
            candidate = _slugify(payload.name)
            existing = await self._projects.get_by_slug(ctx.organization.id, candidate)
            slug = (
                f"{candidate}-{secrets.token_hex(2)}"
                if existing is not None
                else candidate
            )

        project = Project(
            organization_id=ctx.organization.id,
            name=payload.name.strip(),
            slug=slug,
            description=payload.description.strip() if payload.description else None,
        )
        self._projects.add(project)
        await self._session.commit()
        await self._session.refresh(project)
        return project

    async def list_projects(
        self,
        ctx: OrganizationContext,
        pagination: PaginationParams,
        *,
        include_archived: bool = False,
    ) -> PaginatedResponse[ProjectResponse]:
        rows, total = await self._projects.list_for_organization(
            ctx.organization.id,
            include_archived=include_archived,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        return PaginatedResponse.create(
            items=[ProjectResponse.model_validate(item) for item in rows],
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )

    async def get_project(
        self,
        ctx: OrganizationContext,
        project_id: uuid.UUID,
    ) -> Project:
        project = await self._projects.get_by_id(ctx.organization.id, project_id)
        if project is None:
            raise NotFoundError("Project not found.")
        return project

    async def update_project(
        self,
        ctx: OrganizationContext,
        project_id: uuid.UUID,
        payload: ProjectUpdateRequest,
    ) -> Project:
        project = await self.get_project(ctx, project_id)
        if payload.name is not None:
            project.name = payload.name.strip()
        if payload.description is not None:
            project.description = payload.description.strip() or None
        if payload.is_archived is not None:
            project.is_archived = payload.is_archived

        await self._session.commit()
        await self._session.refresh(project)
        return project

    async def delete_project(
        self,
        ctx: OrganizationContext,
        project_id: uuid.UUID,
    ) -> None:
        project = await self.get_project(ctx, project_id)
        await self._projects.delete(project)
        await self._session.commit()
