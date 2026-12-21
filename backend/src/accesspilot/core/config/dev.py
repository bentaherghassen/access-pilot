"""Development and test environment configuration."""

from typing import Literal

from accesspilot.core.config.base import BaseAppSettings


class DevSettings(BaseAppSettings):
    """Settings profile for local development and automated test suites.

    Sensitive settings (database_url, redis_url, jwt_secret_key) must come from .env.
    """

    app_env: Literal["local", "test"] = "local"
    debug: bool = True
    log_level: str = "DEBUG"
