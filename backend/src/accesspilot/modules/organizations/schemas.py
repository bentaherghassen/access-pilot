"""Pydantic schemas for organizations, memberships, and invitations."""

import re
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from accesspilot.modules.organizations.permissions import OrganizationRole

_SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class OrganizationCreateRequest(BaseModel):
    """Payload to create a new organization."""

    name: str = Field(min_length=2, max_length=200)
    slug: str | None = Field(default=None, min_length=2, max_length=100)

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lower()
        if not _SLUG_RE.match(normalized):
            raise ValueError(
                "Slug must contain only lowercase letters, numbers, and single hyphens."
            )
        return normalized


class OrganizationUpdateRequest(BaseModel):
    """Payload to update an organization's metadata."""

    name: str = Field(min_length=2, max_length=200)


class OrganizationResponse(BaseModel):
    """Organization representation returned to members."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    role: OrganizationRole
    created_at: datetime
    updated_at: datetime


class MembershipResponse(BaseModel):
    """Organization membership record."""

    id: uuid.UUID
    organization_id: uuid.UUID
    user_id: uuid.UUID
    user_email: EmailStr
    user_full_name: str
    role: OrganizationRole
    created_at: datetime
    updated_at: datetime


class MembershipUpdateRequest(BaseModel):
    """Payload to update a member's organization role."""

    role: OrganizationRole


class InvitationCreateRequest(BaseModel):
    """Payload to invite a user by email into an organization."""

    email: EmailStr
    role: OrganizationRole = OrganizationRole.MEMBER


class InvitationResponse(BaseModel):
    """Public invitation metadata (never exposes token hash)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    email: EmailStr
    role: OrganizationRole
    invited_by_user_id: uuid.UUID | None
    expires_at: datetime
    accepted_at: datetime | None
    revoked_at: datetime | None
    created_at: datetime


class InvitationAcceptRequest(BaseModel):
    """Payload to accept an organization invitation."""

    token: str = Field(min_length=16, max_length=512)
