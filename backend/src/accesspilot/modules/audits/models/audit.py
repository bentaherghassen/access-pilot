"""SQLAlchemy ORM model for accessibility audits."""

import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import JSON, ForeignKey, Index, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from accesspilot.core.database import (
    Base,
    TimestampMixin,
    UTCDateTime,
    UUIDPrimaryKeyMixin,
)

DEFAULT_COVERAGE_LIMITATIONS = (
    "Automated accessibility checks identify common WCAG 2.2 Level A and AA rule failures "
    "in rendered DOM states, but do not prove full accessibility or legal compliance. "
    "Dynamic flows, authentication-gated pages, keyboard navigation, focus order, and "
    "assistive-technology usability require manual expert review."
)


class AuditStatus(StrEnum):
    """Lifecycle states for an accessibility audit."""

    QUEUED = "queued"
    RUNNING = "running"
    COMPLETED = "completed"
    PARTIAL = "partial"
    FAILED = "failed"
    CANCELLED = "cancelled"


class Audit(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Automated accessibility audit run with reproducibility metadata and summary counts."""

    __tablename__ = "audits"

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
    website_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("websites.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    crawl_job_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("crawl_jobs.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    triggered_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    status: Mapped[str] = mapped_column(
        String(32),
        default=AuditStatus.QUEUED.value,
        index=True,
        nullable=False,
    )

    # Reproducibility & engine metadata
    wcag_version: Mapped[str] = mapped_column(
        String(32), default="WCAG 2.2 AA", nullable=False
    )
    engine_name: Mapped[str] = mapped_column(
        String(64), default="playwright+axe-core", nullable=False
    )
    engine_version: Mapped[str] = mapped_column(
        String(64), default="unexecuted", nullable=False
    )
    browser_name: Mapped[str] = mapped_column(
        String(32), default="chromium", nullable=False
    )
    browser_version: Mapped[str | None] = mapped_column(String(64), nullable=True)
    viewport_width: Mapped[int] = mapped_column(Integer, default=1280, nullable=False)
    viewport_height: Mapped[int] = mapped_column(Integer, default=720, nullable=False)
    scan_config_snapshot: Mapped[dict[str, Any]] = mapped_column(
        JSON, default=dict, nullable=False
    )
    coverage_limitations: Mapped[str] = mapped_column(
        Text,
        default=DEFAULT_COVERAGE_LIMITATIONS,
        nullable=False,
    )

    # Summary metrics
    total_pages_scanned: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_findings: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    critical_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    serious_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    moderate_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    minor_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    passed_rules_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    incomplete_rules_count: Mapped[int] = mapped_column(
        Integer, default=0, nullable=False
    )

    started_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    error_summary: Mapped[str | None] = mapped_column(String(1000), nullable=True)

    __table_args__ = (
        Index(
            "ix_audits_org_website_created",
            "organization_id",
            "website_id",
            "created_at",
        ),
    )
