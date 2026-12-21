"""SQLAlchemy ORM model for individual scanned pages within an audit."""

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import ForeignKey, Index, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from accesspilot.core.database import (
    Base,
    TimestampMixin,
    UTCDateTime,
    UUIDPrimaryKeyMixin,
)


class AuditPageStatus(StrEnum):
    """Per-page execution result status."""

    PENDING = "pending"
    SCANNED = "scanned"
    SKIPPED = "skipped"
    FAILED = "failed"


class AuditPage(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Represents a single URL discovered and evaluated during an audit."""

    __tablename__ = "audit_pages"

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
    url: Mapped[str] = mapped_column(String(2048), nullable=False)
    depth: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    http_status: Mapped[int | None] = mapped_column(Integer, nullable=True)
    page_title: Mapped[str | None] = mapped_column(String(512), nullable=True)
    scan_status: Mapped[str] = mapped_column(
        String(32),
        default=AuditPageStatus.PENDING.value,
        nullable=False,
    )
    findings_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_message: Mapped[str | None] = mapped_column(String(500), nullable=True)
    scanned_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    __table_args__ = (Index("ix_audit_pages_org_audit", "organization_id", "audit_id"),)
