"""Pydantic schemas for integration API key management endpoints."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Self

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ALLOWED_API_KEY_SCOPES: frozenset[str] = frozenset(
    {
        "projects:read",
        "projects:write",
        "websites:read",
        "websites:write",
        "audits:read",
        "audits:write",
        "findings:read",
        "findings:write",
        "reports:export",
    }
)


class ApiKeyCreateRequest(BaseModel):
    """Payload to generate a scoped API key for the active organization."""

    name: str = Field(min_length=2, max_length=100)
    scopes: list[str] = Field(min_length=1, max_length=12)
    expires_in_days: int | None = Field(default=None, ge=1, le=3650)
    expires_at: datetime | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("API key name must be at least 2 characters long.")
        return cleaned

    @field_validator("scopes")
    @classmethod
    def validate_scopes(cls, values: list[str]) -> list[str]:
        normalized: list[str] = []
        seen: set[str] = set()
        for raw in values:
            scope = raw.strip()
            if scope not in ALLOWED_API_KEY_SCOPES:
                raise ValueError(f"Unsupported API key scope: '{scope}'.")
            if scope not in seen:
                seen.add(scope)
                normalized.append(scope)
        if not normalized:
            raise ValueError("At least one valid scope is required.")
        return normalized

    @field_validator("expires_at")
    @classmethod
    def validate_expires_at(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        normalized = (
            value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)
        )
        now = datetime.now(UTC)
        if normalized <= now:
            raise ValueError("Expiration date must be in the future.")
        if normalized > now + timedelta(days=3650):
            raise ValueError("Expiration date cannot exceed 10 years from today.")
        return normalized

    @model_validator(mode="after")
    def validate_expiration_mode(self) -> Self:
        if self.expires_at is not None and self.expires_in_days is not None:
            raise ValueError("Provide either expires_at or expires_in_days, not both.")
        if (
            "expires_at" not in self.model_fields_set
            and "expires_in_days" not in self.model_fields_set
        ):
            self.expires_in_days = 90
        return self


class ApiKeyResponse(BaseModel):
    """Public metadata for an API key (never exposes the key hash or plaintext)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    created_by_user_id: uuid.UUID | None
    name: str
    key_prefix: str
    scopes: list[str]
    last_used_at: datetime | None
    expires_at: datetime | None
    revoked_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ApiKeyCreatedResponse(ApiKeyResponse):
    """Response returned once upon API key creation, including the plaintext secret."""

    plaintext_key: str
