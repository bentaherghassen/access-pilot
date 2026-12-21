"""HTTP routes for organization-scoped projects."""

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
from accesspilot.modules.projects.schemas import (
    ProjectCreateRequest,
    ProjectResponse,
    ProjectUpdateRequest,
)
from accesspilot.modules.projects.service import ProjectService

router = APIRouter(prefix="/projects", tags=["Projects"])


def _build_service(db: AsyncSession = Depends(get_db)) -> ProjectService:
    return ProjectService(db)


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    payload: ProjectCreateRequest,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.PROJECT_WRITE)
    ),
    service: ProjectService = Depends(_build_service),
) -> ProjectResponse:
    """Create a project in the active organization."""
    project = await service.create_project(ctx, payload)
    return ProjectResponse.model_validate(project)


@router.get("", response_model=PaginatedResponse[ProjectResponse])
async def list_projects(
    include_archived: bool = Query(default=False),
    pagination: PaginationParams = Depends(),
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.PROJECT_READ)
    ),
    service: ProjectService = Depends(_build_service),
) -> PaginatedResponse[ProjectResponse]:
    """List projects belonging to the active organization."""
    return await service.list_projects(
        ctx, pagination, include_archived=include_archived
    )


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.PROJECT_READ)
    ),
    service: ProjectService = Depends(_build_service),
) -> ProjectResponse:
    """Retrieve a single project scoped to the active organization."""
    project = await service.get_project(ctx, project_id)
    return ProjectResponse.model_validate(project)


@router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: uuid.UUID,
    payload: ProjectUpdateRequest,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.PROJECT_WRITE)
    ),
    service: ProjectService = Depends(_build_service),
) -> ProjectResponse:
    """Update a project scoped to the active organization."""
    project = await service.update_project(ctx, project_id, payload)
    return ProjectResponse.model_validate(project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.PROJECT_WRITE)
    ),
    service: ProjectService = Depends(_build_service),
) -> None:
    """Delete a project (and its websites) scoped to the active organization."""
    await service.delete_project(ctx, project_id)
