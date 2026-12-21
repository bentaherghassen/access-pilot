"""Persistence repository for organizations, memberships, and invitations."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.modules.organizations.models import (
    Invitation,
    Membership,
    Organization,
)
from accesspilot.modules.organizations.permissions import OrganizationRole
from accesspilot.modules.users.models import User


class OrganizationRepository:
    """Tenant-scoped data-access methods for organizations and memberships."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def add_organization(self, organization: Organization) -> Organization:
        self._session.add(organization)
        return organization

    def add_membership(self, membership: Membership) -> Membership:
        self._session.add(membership)
        return membership

    def add_invitation(self, invitation: Invitation) -> Invitation:
        self._session.add(invitation)
        return invitation

    async def get_by_id(self, organization_id: uuid.UUID) -> Organization | None:
        stmt = select(Organization).where(Organization.id == organization_id)
        return await self._session.scalar(stmt)

    async def get_by_slug(self, slug: str) -> Organization | None:
        stmt = select(Organization).where(Organization.slug == slug)
        return await self._session.scalar(stmt)

    async def get_membership(
        self, organization_id: uuid.UUID, user_id: uuid.UUID
    ) -> Membership | None:
        stmt = select(Membership).where(
            Membership.organization_id == organization_id,
            Membership.user_id == user_id,
        )
        return await self._session.scalar(stmt)

    async def get_membership_by_id(
        self, organization_id: uuid.UUID, membership_id: uuid.UUID
    ) -> Membership | None:
        stmt = select(Membership).where(
            Membership.organization_id == organization_id,
            Membership.id == membership_id,
        )
        return await self._session.scalar(stmt)

    async def count_owners(self, organization_id: uuid.UUID) -> int:
        stmt = select(func.count(Membership.id)).where(
            Membership.organization_id == organization_id,
            Membership.role == OrganizationRole.OWNER.value,
        )
        result = await self._session.scalar(stmt)
        return int(result or 0)

    async def list_user_organizations(
        self, user_id: uuid.UUID, *, offset: int, limit: int
    ) -> tuple[list[tuple[Organization, Membership]], int]:
        count_stmt = select(func.count(Membership.id)).where(
            Membership.user_id == user_id
        )
        total = int((await self._session.scalar(count_stmt)) or 0)

        stmt = (
            select(Organization, Membership)
            .join(Membership, Membership.organization_id == Organization.id)
            .where(Membership.user_id == user_id)
            .order_by(Organization.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.execute(stmt)).all()
        return [(row[0], row[1]) for row in rows], total

    async def list_memberships(
        self, organization_id: uuid.UUID, *, offset: int, limit: int
    ) -> tuple[list[tuple[Membership, User]], int]:
        count_stmt = select(func.count(Membership.id)).where(
            Membership.organization_id == organization_id
        )
        total = int((await self._session.scalar(count_stmt)) or 0)

        stmt = (
            select(Membership, User)
            .join(User, User.id == Membership.user_id)
            .where(Membership.organization_id == organization_id)
            .order_by(Membership.created_at.asc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.execute(stmt)).all()
        return [(row[0], row[1]) for row in rows], total

    async def delete_membership(self, membership: Membership) -> None:
        await self._session.delete(membership)

    async def get_pending_invitation_for_email(
        self, organization_id: uuid.UUID, email: str
    ) -> Invitation | None:
        stmt = select(Invitation).where(
            Invitation.organization_id == organization_id,
            Invitation.email == email.strip().lower(),
            Invitation.accepted_at.is_(None),
            Invitation.revoked_at.is_(None),
        )
        return await self._session.scalar(stmt)

    async def get_invitation_by_id(
        self, organization_id: uuid.UUID, invitation_id: uuid.UUID
    ) -> Invitation | None:
        stmt = select(Invitation).where(
            Invitation.organization_id == organization_id,
            Invitation.id == invitation_id,
        )
        return await self._session.scalar(stmt)

    async def get_invitation_by_token_hash(self, token_hash: str) -> Invitation | None:
        stmt = select(Invitation).where(Invitation.token_hash == token_hash)
        return await self._session.scalar(stmt)

    async def list_invitations(
        self, organization_id: uuid.UUID, *, offset: int, limit: int
    ) -> tuple[list[Invitation], int]:
        count_stmt = select(func.count(Invitation.id)).where(
            Invitation.organization_id == organization_id
        )
        total = int((await self._session.scalar(count_stmt)) or 0)

        stmt = (
            select(Invitation)
            .where(Invitation.organization_id == organization_id)
            .order_by(Invitation.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.scalars(stmt)).all()
        return list(rows), total
