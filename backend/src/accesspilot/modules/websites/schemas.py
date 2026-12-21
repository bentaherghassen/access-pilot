"""Pydantic schemas for website registration, authorization, and crawl policies."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from accesspilot.modules.websites.models import AuthorizationStatus, VerificationMethod


def _validate_path_prefixes(prefixes: list[str]) -> list[str]:
    cleaned: list[str] = []
    for prefix in prefixes:
        item = prefix.strip()
        if not item.startswith("/"):
            raise ValueError("Path prefixes must start with '/'.")
        if len(item) > 256:
            raise ValueError("Path prefix must be at most 256 characters.")
        cleaned.append(item)
    return cleaned


class CrawlPolicySchema(BaseModel):
    """Bounded crawl budget and path scope rules for a website."""

    max_pages: int = Field(default=25, ge=1, le=500)
    max_depth: int = Field(default=2, ge=0, le=5)
    max_concurrency: int = Field(default=2, ge=1, le=5)
    request_timeout_seconds: int = Field(default=15, ge=5, le=60)
    max_duration_seconds: int = Field(default=300, ge=30, le=1800)
    allowed_path_prefixes: list[str] = Field(default_factory=list, max_length=25)
    excluded_path_prefixes: list[str] = Field(default_factory=list, max_length=25)
    respect_robots_txt: bool = True

    @field_validator("allowed_path_prefixes", "excluded_path_prefixes")
    @classmethod
    def check_prefixes(cls, value: list[str]) -> list[str]:
        return _validate_path_prefixes(value)


class WebsiteCreateRequest(BaseModel):
    """Payload to register a website under a project."""

    project_id: uuid.UUID
    name: str = Field(min_length=2, max_length=200)
    base_url: str = Field(min_length=10, max_length=2048)
    crawl_policy: CrawlPolicySchema = Field(default_factory=CrawlPolicySchema)


class WebsiteUpdateRequest(BaseModel):
    """Payload to update website metadata or crawl policy."""

    name: str | None = Field(default=None, min_length=2, max_length=200)
    max_pages: int | None = Field(default=None, ge=1, le=500)
    max_depth: int | None = Field(default=None, ge=0, le=5)
    max_concurrency: int | None = Field(default=None, ge=1, le=5)
    request_timeout_seconds: int | None = Field(default=None, ge=5, le=60)
    max_duration_seconds: int | None = Field(default=None, ge=30, le=1800)
    allowed_path_prefixes: list[str] | None = Field(default=None, max_length=25)
    excluded_path_prefixes: list[str] | None = Field(default=None, max_length=25)
    respect_robots_txt: bool | None = None

    @field_validator("allowed_path_prefixes", "excluded_path_prefixes")
    @classmethod
    def check_prefixes(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return _validate_path_prefixes(value)


class WebsiteAuthorizationConfirmRequest(BaseModel):
    """Explicit confirmation that the customer owns or is authorized to test the target."""

    confirmed_authorized: bool
    verification_method: VerificationMethod = VerificationMethod.ATTESTATION
    authorization_note: str | None = Field(default=None, max_length=500)


class ValidateTargetRequest(BaseModel):
    """Candidate URL to check against the website's SSRF and scope policies."""

    url: str = Field(min_length=10, max_length=2048)


class ValidateTargetResponse(BaseModel):
    """Result of validating a candidate crawl URL."""

    normalized_url: str
    host: str
    port: int
    path: str
    resolved_ips: list[str]


class WebsiteResponse(BaseModel):
    """Public representation of a registered website."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    project_id: uuid.UUID
    name: str
    base_url: str
    canonical_host: str
    authorization_status: AuthorizationStatus
    verification_method: VerificationMethod | None
    verification_token: str
    authorized_by_user_id: uuid.UUID | None
    authorized_at: datetime | None
    authorization_note: str | None
    max_pages: int
    max_depth: int
    max_concurrency: int
    request_timeout_seconds: int
    max_duration_seconds: int
    allowed_path_prefixes: list[str]
    excluded_path_prefixes: list[str]
    respect_robots_txt: bool
    created_at: datetime
    updated_at: datetime
