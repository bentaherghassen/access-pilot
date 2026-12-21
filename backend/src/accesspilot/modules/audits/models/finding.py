"""SQLAlchemy ORM model for normalized accessibility findings."""

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import JSON, ForeignKey, Index, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from accesspilot.core.database import (
    Base,
    TimestampMixin,
    UTCDateTime,
    UUIDPrimaryKeyMixin,
)


class FindingCategory(StrEnum):
    """Result categories aligned with WCAG_POLICY.md."""

    AUTOMATED_VIOLATION = "automated_violation"
    NEEDS_REVIEW = "needs_review"
    AUTOMATED_PASS = "automated_pass"  # noqa: S105
    NOT_APPLICABLE = "not_applicable"
    HUMAN_VERIFIED = "human_verified"


class FindingImpact(StrEnum):
    """Normalized severity/impact levels."""

    CRITICAL = "critical"
    SERIOUS = "serious"
    MODERATE = "moderate"
    MINOR = "minor"
    UNKNOWN = "unknown"


class FindingReviewStatus(StrEnum):
    """Human-owned triage and remediation tracking statuses."""

    OPEN = "open"
    TRIAGED = "triaged"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    WONT_FIX = "wont_fix"
    FALSE_POSITIVE = "false_positive"
    VERIFIED = "verified"


class Finding(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Normalized accessibility issue discovered on a page during an audit."""

    __tablename__ = "findings"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    audit_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("audits.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    audit_page_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("audit_pages.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    website_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("websites.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    fingerprint: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    rule_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    rule_version: Mapped[str] = mapped_column(String(64), nullable=False)
    result_category: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    impact: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    help_text: Mapped[str] = mapped_column(String(500), nullable=False)
    help_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    wcag_tags: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    page_url: Mapped[str] = mapped_column(String(2048), nullable=False)
    target_selector: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    affected_nodes_count: Mapped[int] = mapped_column(
        Integer, default=1, nullable=False
    )
    review_status: Mapped[str] = mapped_column(
        String(32),
        default=FindingReviewStatus.OPEN.value,
        index=True,
        nullable=False,
    )
    assigned_to_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    first_seen_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False)

    __table_args__ = (
        Index("ix_findings_org_audit_impact", "organization_id", "audit_id", "impact"),
        Index(
            "ix_findings_org_website_status",
            "organization_id",
            "website_id",
            "review_status",
        ),
    )
