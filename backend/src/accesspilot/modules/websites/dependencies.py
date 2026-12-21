"""FastAPI dependencies for website services and URL policy validation."""

from fastapi import Depends, Request

from accesspilot.core.config import Settings, get_settings
from accesspilot.modules.websites.url_validator import UrlPolicyValidator


def get_url_policy_validator(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> UrlPolicyValidator:
    """Resolve the URL policy validator (overridable via app.state or dependency overrides)."""
    validator = getattr(request.app.state, "url_validator", None)
    if validator is not None:
        return validator  # type: ignore[no-any-return]
    return UrlPolicyValidator(allowed_ports=settings.crawler_allowed_ports)
