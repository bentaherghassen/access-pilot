"""Staging and production environment configuration with strict security validation."""

from typing import Literal

from pydantic import model_validator

from accesspilot.core.config.base import BaseAppSettings

_FORBIDDEN_SECRET_MARKERS = ("CHANGE_ME", "local-dev-only", "test-only")


class ProdSettings(BaseAppSettings):
    """Strict settings profile for staging and production deployments."""

    app_env: Literal["staging", "production"] = "production"
    debug: bool = False
    log_level: str = "INFO"
    database_echo: bool = False
    database_pool_size: int = 20

    @model_validator(mode="after")
    def validate_production_hardening(self) -> ProdSettings:
        """Enforce non-placeholder secrets and safe flags in production."""
        for marker in _FORBIDDEN_SECRET_MARKERS:
            if marker in self.jwt_secret_key:
                raise ValueError(
                    "JWT_SECRET_KEY must not contain placeholder or dev-only values in prod."
                )
            if marker in self.database_url or marker in self.redis_url:
                raise ValueError(
                    "Connection URLs must not contain placeholder values in prod."
                )
        if self.app_env == "production" and self.debug:
            raise ValueError("DEBUG must be false in production.")
        if self.app_env == "production" and "*" in self.cors_origins:
            raise ValueError("Wildcard CORS origins are not allowed in production.")
        return self
