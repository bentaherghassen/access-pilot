"""HTTP routes for organizations, memberships, and invitations."""

import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.config import Settings, get_settings
from accesspilot.core.database import get_db
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.modules.auth.dependencies import get_current_user, get_email_dispatcher
from accesspilot.modules.auth.email import EmailDispatcher
from accesspilot.modules.organizations.dependencies import (
    OrganizationContext,
    get_org_context_from_path,
    require_org_permission,
)
from accesspilot.modules.organizations.permissions import Permission
from accesspilot.modules.organizations.schemas import (
    InvitationAcceptRequest,
    InvitationCreateRequest,
    InvitationResponse,
    MembershipResponse,
    MembershipUpdateRequest,
    OrganizationCreateRequest,
    OrganizationResponse,
    OrganizationUpdateRequest,
)
from accesspilot.modules.organizations.service import OrganizationService
from accesspilot.modules.users.models import User

router = APIRouter(prefix="/organizations", tags=["Organizations"])


def _build_service(
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
    email_dispatcher: EmailDispatcher = Depends(get_email_dispatcher),
) -> OrganizationService:
    return OrganizationService(
        session=db, settings=settings, email_dispatcher=email_dispatcher
    )


@router.post(
    "", response_model=OrganizationResponse, status_code=status.HTTP_201_CREATED
)
async def create_organization(
    payload: OrganizationCreateRequest,
    current_user: User = Depends(get_current_user),
    service: OrganizationService = Depends(_build_service),
) -> OrganizationResponse:
    """Create a new organization with the current user as owner."""
    return await service.create_organization(current_user, payload)


@router.get("", response_model=PaginatedResponse[OrganizationResponse])
async def list_organizations(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(get_current_user),
    service: OrganizationService = Depends(_build_service),
) -> PaginatedResponse[OrganizationResponse]:
    """List organizations the current user belongs to."""
    return await service.list_user_organizations(current_user, pagination)


@router.post("/invitations/accept", response_model=MembershipResponse)
async def accept_invitation(
    payload: InvitationAcceptRequest,
    current_user: User = Depends(get_current_user),
    service: OrganizationService = Depends(_build_service),
) -> MembershipResponse:
    """Accept an organization invitation addressed to the current user's email."""
    return await service.accept_invitation(current_user, payload.token)


@router.get("/{organization_id}", response_model=OrganizationResponse)
async def get_organization(
    ctx: OrganizationContext = Depends(require_org_permission(Permission.ORG_READ)),
    service: OrganizationService = Depends(_build_service),
) -> OrganizationResponse:
    """Retrieve details for an organization the user belongs to."""
    return service.get_organization(ctx)


@router.patch("/{organization_id}", response_model=OrganizationResponse)
async def update_organization(
    payload: OrganizationUpdateRequest,
    ctx: OrganizationContext = Depends(require_org_permission(Permission.ORG_UPDATE)),
    service: OrganizationService = Depends(_build_service),
) -> OrganizationResponse:
    """Update organization metadata (requires org:update permission)."""
    return await service.update_organization(ctx, payload)


@router.get(
    "/{organization_id}/memberships",
    response_model=PaginatedResponse[MembershipResponse],
)
async def list_memberships(
    pagination: PaginationParams = Depends(),
    ctx: OrganizationContext = Depends(
        require_org_permission(Permission.MEMBERSHIP_READ)
    ),
    service: OrganizationService = Depends(_build_service),
) -> PaginatedResponse[MembershipResponse]:
    """List members belonging to the organization."""
    return await service.list_memberships(ctx, pagination)


@router.patch(
    "/{organization_id}/memberships/{membership_id}",
    response_model=MembershipResponse,
)
async def update_membership_role(
    membership_id: uuid.UUID,
    payload: MembershipUpdateRequest,
    ctx: OrganizationContext = Depends(
        require_org_permission(Permission.MEMBERSHIP_MANAGE)
    ),
    service: OrganizationService = Depends(_build_service),
) -> MembershipResponse:
    """Update a member's role within the organization."""
    return await service.update_membership_role(ctx, membership_id, payload)


@router.delete(
    "/{organization_id}/memberships/{membership_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def remove_membership(
    membership_id: uuid.UUID,
    ctx: OrganizationContext = Depends(get_org_context_from_path),
    service: OrganizationService = Depends(_build_service),
) -> None:
    """Remove a member (or allow a member to leave) an organization."""
    await service.remove_membership(ctx, membership_id)


@router.post(
    "/{organization_id}/invitations",
    response_model=InvitationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_invitation(
    payload: InvitationCreateRequest,
    ctx: OrganizationContext = Depends(
        require_org_permission(Permission.INVITATION_MANAGE)
    ),
    service: OrganizationService = Depends(_build_service),
) -> InvitationResponse:
    """Invite an email address to join the organization."""
    invitation = await service.create_invitation(ctx, payload)
    return InvitationResponse.model_validate(invitation)


@router.get(
    "/{organization_id}/invitations",
    response_model=PaginatedResponse[InvitationResponse],
)
async def list_invitations(
    pagination: PaginationParams = Depends(),
    ctx: OrganizationContext = Depends(
        require_org_permission(Permission.INVITATION_READ)
    ),
    service: OrganizationService = Depends(_build_service),
) -> PaginatedResponse[InvitationResponse]:
    """List invitations for the organization."""
    page = await service.list_invitations(ctx, pagination)
    return PaginatedResponse.create(
        items=[InvitationResponse.model_validate(item) for item in page.items],
        total=page.total,
        page=page.page,
        page_size=page.page_size,
    )


@router.delete(
    "/{organization_id}/invitations/{invitation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def revoke_invitation(
    invitation_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_org_permission(Permission.INVITATION_MANAGE)
    ),
    service: OrganizationService = Depends(_build_service),
) -> None:
    """Revoke a pending organization invitation."""
    await service.revoke_invitation(ctx, invitation_id)
