"""Server-side organization context and RBAC permission dependencies."""

import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import get_db, utc_now
from accesspilot.core.errors import (
    AuthenticationError,
    AuthorizationError,
    ValidationAppError,
)
from accesspilot.core.security import hash_token
from accesspilot.modules.api_keys.repository import ApiKeyRepository
from accesspilot.modules.auth.dependencies import (
    get_current_user,
    get_optional_current_user,
)
from accesspilot.modules.organizations.models import Membership, Organization
from accesspilot.modules.organizations.permissions import (
    OrganizationRole,
    Permission,
    permissions_for_api_key_scopes,
    permissions_for_role,
)
from accesspilot.modules.organizations.repository import OrganizationRepository
from accesspilot.modules.users.models import User


@dataclass(frozen=True, slots=True)
class OrganizationContext:
    """Verified server-side tenant and permission context for the active request."""

    user: User | None
    organization: Organization
    membership: Membership | None
    role: OrganizationRole
    permissions: frozenset[Permission]
    api_key_id: uuid.UUID | None = None


async def _resolve_org_context(
    *,
    organization_id: uuid.UUID,
    user: User,
    db: AsyncSession,
) -> OrganizationContext:
    repo = OrganizationRepository(db)
    membership = await repo.get_membership(organization_id, user.id)
    if membership is None:
        # Uniform denial prevents leaking whether a foreign organization ID exists.
        raise AuthorizationError("You do not have access to this organization.")

    organization = await repo.get_by_id(organization_id)
    if organization is None:
        raise AuthorizationError("You do not have access to this organization.")

    role = OrganizationRole(membership.role)
    return OrganizationContext(
        user=user,
        organization=organization,
        membership=membership,
        role=role,
        permissions=permissions_for_role(role),
    )


async def _resolve_api_key_context(
    *,
    raw_api_key: str,
    x_organization_id: str | None,
    db: AsyncSession,
) -> OrganizationContext:
    cleaned = raw_api_key.strip()
    if not cleaned.startswith("ap_live_") or len(cleaned) < 20:
        raise AuthenticationError("Invalid API key.")

    api_key_repo = ApiKeyRepository(db)
    api_key = await api_key_repo.get_by_hash(hash_token(cleaned))
    now = utc_now()
    if (
        api_key is None
        or api_key.revoked_at is not None
        or (api_key.expires_at is not None and api_key.expires_at <= now)
    ):
        raise AuthenticationError("Invalid, expired, or revoked API key.")

    if x_organization_id:
        try:
            requested_org_id = uuid.UUID(x_organization_id.strip())
        except ValueError as exc:
            raise ValidationAppError(
                "X-Organization-Id must be a valid UUID.",
                code="INVALID_ORGANIZATION_HEADER",
            ) from exc
        if requested_org_id != api_key.organization_id:
            raise AuthorizationError("You do not have access to this organization.")

    organization = await OrganizationRepository(db).get_by_id(api_key.organization_id)
    if organization is None:
        raise AuthenticationError("Invalid, expired, or revoked API key.")

    await api_key_repo.touch_last_used(api_key.id, now)
    await db.commit()

    return OrganizationContext(
        user=None,
        organization=organization,
        membership=None,
        role=OrganizationRole.MEMBER,
        permissions=permissions_for_api_key_scopes(list(api_key.scopes)),
        api_key_id=api_key.id,
    )


async def get_org_context_from_path(
    organization_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> OrganizationContext:
    """Resolve organization context from the `organization_id` path parameter."""
    return await _resolve_org_context(
        organization_id=organization_id,
        user=current_user,
        db=db,
    )


async def get_org_context_from_header(
    x_organization_id: Annotated[str | None, Header(alias="X-Organization-Id")] = None,
    x_api_key: Annotated[str | None, Header(alias="X-API-Key")] = None,
    current_user: User | None = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
) -> OrganizationContext:
    """Resolve organization context from `X-API-Key` or Bearer token + `X-Organization-Id`."""
    if x_api_key is not None:
        return await _resolve_api_key_context(
            raw_api_key=x_api_key,
            x_organization_id=x_organization_id,
            db=db,
        )

    if current_user is None:
        raise AuthenticationError("Authentication credentials were not provided.")

    if not x_organization_id:
        raise ValidationAppError(
            "X-Organization-Id header is required.",
            code="MISSING_ORGANIZATION_HEADER",
        )
    try:
        org_id = uuid.UUID(x_organization_id.strip())
    except ValueError as exc:
        raise ValidationAppError(
            "X-Organization-Id must be a valid UUID.",
            code="INVALID_ORGANIZATION_HEADER",
        ) from exc
    return await _resolve_org_context(
        organization_id=org_id,
        user=current_user,
        db=db,
    )


def require_org_permission(
    permission: Permission,
) -> Callable[[OrganizationContext], Awaitable[OrganizationContext]]:
    """Require a specific permission on an `/organizations/{organization_id}` route."""

    async def _dependency(
        ctx: OrganizationContext = Depends(get_org_context_from_path),
    ) -> OrganizationContext:
        if permission not in ctx.permissions:
            raise AuthorizationError(
                "You do not have permission to perform this action."
            )
        return ctx

    return _dependency


def require_header_permission(
    permission: Permission,
) -> Callable[[OrganizationContext], Awaitable[OrganizationContext]]:
    """Require a specific permission on a header-scoped tenant route."""

    async def _dependency(
        ctx: OrganizationContext = Depends(get_org_context_from_header),
    ) -> OrganizationContext:
        if permission not in ctx.permissions:
            raise AuthorizationError(
                "You do not have permission to perform this action."
            )
        return ctx

    return _dependency
