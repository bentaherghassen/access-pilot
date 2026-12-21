"""SQLAlchemy ORM model for registered websites, authorization status, and crawl policy."""

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import (
    JSON,
    Boolean,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from accesspilot.core.database import (
    Base,
    TimestampMixin,
    UTCDateTime,
    UUIDPrimaryKeyMixin,
)


class AuthorizationStatus(StrEnum):
    """Target authorization confirmation lifecycle states."""

    PENDING = "pending"
    CONFIRMED = "confirmed"
    REVOKED = "revoked"


class VerificationMethod(StrEnum):
    """Supported authorization confirmation mechanisms."""

    ATTESTATION = "attestation"
    DNS_TXT = "dns_txt"
    META_TAG = "meta_tag"
    WELL_KNOWN_FILE = "well_known_file"


class Website(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Authorized target website configured under a project and organization."""

    __tablename__ = "websites"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    base_url: Mapped[str] = mapped_column(String(2048), nullable=False)
    canonical_host: Mapped[str] = mapped_column(String(255), index=True, nullable=False)

    # Authorization confirmation
    authorization_status: Mapped[str] = mapped_column(
        String(32),
        default=AuthorizationStatus.PENDING.value,
        nullable=False,
    )
    verification_method: Mapped[str | None] = mapped_column(String(32), nullable=True)
    verification_token: Mapped[str] = mapped_column(String(64), nullable=False)
    authorized_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    authorized_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    authorization_note: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # Bounded crawl policy & resource limits
    max_pages: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    max_depth: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    max_concurrency: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    request_timeout_seconds: Mapped[int] = mapped_column(
        Integer, default=15, nullable=False
    )
    max_duration_seconds: Mapped[int] = mapped_column(
        Integer, default=300, nullable=False
    )
    allowed_path_prefixes: Mapped[list[str]] = mapped_column(
        JSON, default=list, nullable=False
    )
    excluded_path_prefixes: Mapped[list[str]] = mapped_column(
        JSON, default=list, nullable=False
    )
    respect_robots_txt: Mapped[bool] = mapped_column(
        Boolean, default=True, nullable=False
    )

    __table_args__ = (
        UniqueConstraint(
            "organization_id",
            "project_id",
            "base_url",
            name="uq_websites_org_proj_url",
        ),
        Index("ix_websites_org_project", "organization_id", "project_id"),
    )
