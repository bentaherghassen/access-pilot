"""SQLAlchemy ORM model for organizations."""

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from accesspilot.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Organization(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Customer workspace representing the primary tenant boundary."""

    __tablename__ = "organizations"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(
        String(100), unique=True, index=True, nullable=False
    )
