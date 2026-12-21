"""Central import registry of all ORM models for Alembic metadata discovery."""

from accesspilot.core.database import Base
from accesspilot.modules.api_keys.models import ApiKey
from accesspilot.modules.audits.models import (
    Audit,
    AuditPage,
    CrawlJob,
    Evidence,
    Finding,
)
from accesspilot.modules.auth.models import ActionToken, RefreshToken, SecurityEvent
from accesspilot.modules.emails.models import EmailDeliveryLog, EmailTemplate
from accesspilot.modules.organizations.models import (
    Invitation,
    Membership,
    Organization,
)
from accesspilot.modules.projects.models import Project
from accesspilot.modules.users.models import User
from accesspilot.modules.websites.models import Website

__all__ = [
    "ActionToken",
    "ApiKey",
    "Audit",
    "AuditPage",
    "Base",
    "CrawlJob",
    "EmailDeliveryLog",
    "EmailTemplate",
    "Evidence",
    "Finding",
    "Invitation",
    "Membership",
    "Organization",
    "Project",
    "RefreshToken",
    "SecurityEvent",
    "User",
    "Website",
]
