"""Environment-aware application configuration loader."""

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

from accesspilot.core.config.base import ROOT_ENV_FILE, BaseAppSettings
from accesspilot.core.config.dev import DevSettings
from accesspilot.core.config.prod import ProdSettings

Settings = BaseAppSettings

__all__ = [
    "BaseAppSettings",
    "DevSettings",
    "ProdSettings",
    "Settings",
    "get_settings",
]


class _EnvironmentSelector(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(ROOT_ENV_FILE, ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_env: Literal["local", "test", "staging", "production"] = "local"


@lru_cache
def get_settings() -> BaseAppSettings:
    """Instantiate and cache environment-specific settings based on APP_ENV."""
    env = _EnvironmentSelector().app_env
    if env in {"staging", "production"}:
        return ProdSettings()
    return DevSettings()
