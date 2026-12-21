"""SQLAlchemy ORM model for minimized finding evidence with retention metadata."""

import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Index, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from accesspilot.core.database import (
    Base,
    TimestampMixin,
    UTCDateTime,
    UUIDPrimaryKeyMixin,
)


class Evidence(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Sanitized and size-bounded evidence attached to a normalized finding."""

    __tablename__ = "evidence"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    finding_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("findings.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    html_snippet: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    failure_summary: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    screenshot_storage_key: Mapped[str | None] = mapped_column(
        String(512), nullable=True
    )
    retention_expires_at: Mapped[datetime | None] = mapped_column(
        UTCDateTime, nullable=True
    )

    __table_args__ = (
        Index("ix_evidence_org_finding", "organization_id", "finding_id"),
    )
