"""Business logic for organizations, memberships, and invitations."""

import re
import secrets
import uuid
from datetime import timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.config import Settings
from accesspilot.core.database import utc_now
from accesspilot.core.errors import (
    AppError,
    AuthorizationError,
    ConflictError,
    NotFoundError,
)
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.core.security import generate_opaque_token, hash_token
from accesspilot.modules.auth.email import EmailDispatcher
from accesspilot.modules.organizations.dependencies import OrganizationContext
from accesspilot.modules.organizations.models import (
    Invitation,
    Membership,
    Organization,
)
from accesspilot.modules.organizations.permissions import OrganizationRole, Permission
from accesspilot.modules.organizations.repository import OrganizationRepository
from accesspilot.modules.organizations.schemas import (
    InvitationCreateRequest,
    MembershipResponse,
    MembershipUpdateRequest,
    OrganizationCreateRequest,
    OrganizationResponse,
    OrganizationUpdateRequest,
)
from accesspilot.modules.users.models import User
from accesspilot.modules.users.repository import UserRepository

_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


def _slugify(name: str) -> str:
    slug = _NON_ALNUM_RE.sub("-", name.strip().lower()).strip("-")
    if len(slug) < 2:
        slug = f"org-{secrets.token_hex(3)}"
    return slug[:90]


class OrganizationService:
    """Use cases for organizations, memberships, and invitations."""

    def __init__(
        self,
        *,
        session: AsyncSession,
        settings: Settings,
        email_dispatcher: EmailDispatcher,
    ) -> None:
        self._session = session
        self._settings = settings
        self._email_dispatcher = email_dispatcher
        self._orgs = OrganizationRepository(session)
        self._users = UserRepository(session)

    async def create_organization(
        self,
        user: User,
        payload: OrganizationCreateRequest,
    ) -> OrganizationResponse:
        if payload.slug is not None:
            existing = await self._orgs.get_by_slug(payload.slug)
            if existing is not None:
                raise ConflictError(
                    "An organization with this slug already exists.",
                    code="ORGANIZATION_SLUG_CONFLICT",
                )
            slug = payload.slug
        else:
            candidate = _slugify(payload.name)
            existing = await self._orgs.get_by_slug(candidate)
            slug = (
                f"{candidate}-{secrets.token_hex(2)}"
                if existing is not None
                else candidate
            )

        org = Organization(name=payload.name.strip(), slug=slug)
        self._orgs.add_organization(org)
        await self._session.flush()

        membership = Membership(
            organization_id=org.id,
            user_id=user.id,
            role=OrganizationRole.OWNER.value,
        )
        self._orgs.add_membership(membership)
        await self._session.commit()
        await self._session.refresh(org)

        return OrganizationResponse(
            id=org.id,
            name=org.name,
            slug=org.slug,
            role=OrganizationRole.OWNER,
            created_at=org.created_at,
            updated_at=org.updated_at,
        )

    async def list_user_organizations(
        self,
        user: User,
        pagination: PaginationParams,
    ) -> PaginatedResponse[OrganizationResponse]:
        rows, total = await self._orgs.list_user_organizations(
            user.id,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        items = [
            OrganizationResponse(
                id=org.id,
                name=org.name,
                slug=org.slug,
                role=OrganizationRole(membership.role),
                created_at=org.created_at,
                updated_at=org.updated_at,
            )
            for org, membership in rows
        ]
        return PaginatedResponse.create(
            items=items,
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )

    def get_organization(self, ctx: OrganizationContext) -> OrganizationResponse:
        return OrganizationResponse(
            id=ctx.organization.id,
            name=ctx.organization.name,
            slug=ctx.organization.slug,
            role=ctx.role,
            created_at=ctx.organization.created_at,
            updated_at=ctx.organization.updated_at,
        )

    async def update_organization(
        self,
        ctx: OrganizationContext,
        payload: OrganizationUpdateRequest,
    ) -> OrganizationResponse:
        ctx.organization.name = payload.name.strip()
        await self._session.commit()
        await self._session.refresh(ctx.organization)
        return self.get_organization(ctx)

    async def list_memberships(
        self,
        ctx: OrganizationContext,
        pagination: PaginationParams,
    ) -> PaginatedResponse[MembershipResponse]:
        rows, total = await self._orgs.list_memberships(
            ctx.organization.id,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        items = [
            MembershipResponse(
                id=membership.id,
                organization_id=membership.organization_id,
                user_id=membership.user_id,
                user_email=user.email,
                user_full_name=user.full_name,
                role=OrganizationRole(membership.role),
                created_at=membership.created_at,
                updated_at=membership.updated_at,
            )
            for membership, user in rows
        ]
        return PaginatedResponse.create(
            items=items,
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )

    async def update_membership_role(
        self,
        ctx: OrganizationContext,
        membership_id: uuid.UUID,
        payload: MembershipUpdateRequest,
    ) -> MembershipResponse:
        target = await self._orgs.get_membership_by_id(
            ctx.organization.id, membership_id
        )
        if target is None:
            raise NotFoundError("Membership not found.")

        target_current_role = OrganizationRole(target.role)
        if ctx.role != OrganizationRole.OWNER and (
            target_current_role == OrganizationRole.OWNER
            or payload.role == OrganizationRole.OWNER
        ):
            raise AuthorizationError("Only organization owners can manage owner roles.")

        if (
            target_current_role == OrganizationRole.OWNER
            and payload.role != OrganizationRole.OWNER
            and await self._orgs.count_owners(ctx.organization.id) <= 1
        ):
            raise AppError(
                code="LAST_OWNER",
                message="Cannot demote the last organization owner.",
                status_code=400,
            )

        target.role = payload.role.value
        await self._session.commit()
        await self._session.refresh(target)

        member_user = await self._users.get_by_id(target.user_id)
        if member_user is None:
            raise NotFoundError("Member user not found.")

        return MembershipResponse(
            id=target.id,
            organization_id=target.organization_id,
            user_id=target.user_id,
            user_email=member_user.email,
            user_full_name=member_user.full_name,
            role=OrganizationRole(target.role),
            created_at=target.created_at,
            updated_at=target.updated_at,
        )

    async def remove_membership(
        self,
        ctx: OrganizationContext,
        membership_id: uuid.UUID,
    ) -> None:
        target = await self._orgs.get_membership_by_id(
            ctx.organization.id, membership_id
        )
        if target is None:
            raise NotFoundError("Membership not found.")

        if ctx.user is None:
            raise AuthorizationError("User authentication is required.")
        is_self = target.user_id == ctx.user.id
        if not is_self and Permission.MEMBERSHIP_MANAGE not in ctx.permissions:
            raise AuthorizationError(
                "You do not have permission to remove this member."
            )

        target_role = OrganizationRole(target.role)
        if (
            not is_self
            and target_role == OrganizationRole.OWNER
            and ctx.role != OrganizationRole.OWNER
        ):
            raise AuthorizationError(
                "Only organization owners can remove another owner."
            )

        if (
            target_role == OrganizationRole.OWNER
            and await self._orgs.count_owners(ctx.organization.id) <= 1
        ):
            raise AppError(
                code="LAST_OWNER",
                message="Cannot remove the last organization owner.",
                status_code=400,
            )

        await self._orgs.delete_membership(target)
        await self._session.commit()

    async def create_invitation(
        self,
        ctx: OrganizationContext,
        payload: InvitationCreateRequest,
    ) -> Invitation:
        if (
            payload.role == OrganizationRole.OWNER
            and ctx.role != OrganizationRole.OWNER
        ):
            raise AuthorizationError(
                "Only organization owners can invite another owner."
            )

        normalized_email = payload.email.strip().lower()
        existing_user = await self._users.get_by_email(normalized_email)
        if existing_user is not None:
            existing_membership = await self._orgs.get_membership(
                ctx.organization.id,
                existing_user.id,
            )
            if existing_membership is not None:
                raise ConflictError(
                    "User is already a member of this organization.",
                    code="ALREADY_MEMBER",
                )

        now = utc_now()
        pending = await self._orgs.get_pending_invitation_for_email(
            ctx.organization.id,
            normalized_email,
        )
        if pending is not None:
            pending.revoked_at = now

        if ctx.user is None:
            raise AuthorizationError("User authentication is required.")
        raw_token = generate_opaque_token()
        invitation = Invitation(
            organization_id=ctx.organization.id,
            email=normalized_email,
            role=payload.role.value,
            token_hash=hash_token(raw_token),
            invited_by_user_id=ctx.user.id,
            expires_at=now
            + timedelta(days=self._settings.invitation_token_expire_days),
        )
        self._orgs.add_invitation(invitation)
        await self._session.commit()
        await self._session.refresh(invitation)

        await self._email_dispatcher.send_invitation_email(
            recipient_email=normalized_email,
            organization_name=ctx.organization.name,
            raw_token=raw_token,
            role=payload.role.value,
            organization_id=ctx.organization.id,
            session=self._session,
        )
        return invitation

    async def list_invitations(
        self,
        ctx: OrganizationContext,
        pagination: PaginationParams,
    ) -> PaginatedResponse[Invitation]:
        items, total = await self._orgs.list_invitations(
            ctx.organization.id,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        return PaginatedResponse.create(
            items=items,
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )

    async def revoke_invitation(
        self,
        ctx: OrganizationContext,
        invitation_id: uuid.UUID,
    ) -> None:
        invitation = await self._orgs.get_invitation_by_id(
            ctx.organization.id, invitation_id
        )
        if invitation is None:
            raise NotFoundError("Invitation not found.")
        if invitation.revoked_at is None and invitation.accepted_at is None:
            invitation.revoked_at = utc_now()
            await self._session.commit()

    async def accept_invitation(
        self,
        user: User,
        raw_token: str,
    ) -> MembershipResponse:
        now = utc_now()
        invitation = await self._orgs.get_invitation_by_token_hash(
            hash_token(raw_token)
        )
        if (
            invitation is None
            or invitation.revoked_at is not None
            or invitation.accepted_at is not None
            or invitation.expires_at <= now
        ):
            raise AppError(
                code="INVALID_INVITATION",
                message="Invalid or expired invitation token.",
                status_code=400,
            )

        if invitation.email != user.email.strip().lower():
            raise AuthorizationError(
                "This invitation is not addressed to your account."
            )

        existing_membership = await self._orgs.get_membership(
            invitation.organization_id,
            user.id,
        )
        if existing_membership is not None:
            invitation.accepted_at = now
            await self._session.commit()
            raise ConflictError(
                "You are already a member of this organization.",
                code="ALREADY_MEMBER",
            )

        membership = Membership(
            organization_id=invitation.organization_id,
            user_id=user.id,
            role=invitation.role,
        )
        self._orgs.add_membership(membership)
        invitation.accepted_at = now
        await self._session.commit()
        await self._session.refresh(membership)

        return MembershipResponse(
            id=membership.id,
            organization_id=membership.organization_id,
            user_id=membership.user_id,
            user_email=user.email,
            user_full_name=user.full_name,
            role=OrganizationRole(membership.role),
            created_at=membership.created_at,
            updated_at=membership.updated_at,
        )
