"""FastAPI dependencies for audit job dispatching."""

from fastapi import Depends, Request

from accesspilot.core.database import db_manager
from accesspilot.modules.audits.dispatcher import (
    AuditJobDispatcher,
    LocalAsyncAuditDispatcher,
)
from accesspilot.modules.websites.dependencies import get_url_policy_validator
from accesspilot.modules.websites.url_validator import UrlPolicyValidator


def get_audit_dispatcher(
    request: Request,
    url_validator: UrlPolicyValidator = Depends(get_url_policy_validator),
) -> AuditJobDispatcher:
    """Resolve the active audit job dispatcher from app state or default async runner."""
    dispatcher = getattr(request.app.state, "audit_dispatcher", None)
    if dispatcher is not None:
        return dispatcher  # type: ignore[no-any-return]
    return LocalAsyncAuditDispatcher(
        session_factory=db_manager.session_factory,
        url_validator=url_validator,
    )
