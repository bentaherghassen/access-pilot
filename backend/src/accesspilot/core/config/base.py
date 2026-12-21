"""Shared base configuration settings loaded from .env without hardcoded secrets."""

from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV_FILE = Path(__file__).resolve().parents[5] / ".env"


class BaseAppSettings(BaseSettings):
    """Base typed configuration shared across all environments.

    Sensitive fields (database_url, redis_url, jwt_secret_key) intentionally have no
    hardcoded defaults and must be supplied via the .env file.
    """

    model_config = SettingsConfigDict(
        env_file=(ROOT_ENV_FILE, ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "AccessPilot"
    app_env: Literal["local", "test", "staging", "production"] = "local"
    debug: bool = False
    log_level: str = "INFO"
    api_v1_prefix: str = "/api/v1"
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173"])

    # Sensitive connection & signing configuration (loaded from .env only)
    database_url: str
    database_echo: bool = False
    database_pool_size: int = 10
    database_max_overflow: int = 20

    redis_url: str

    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    jwt_issuer: str = "accesspilot"
    jwt_audience: str = "accesspilot-api"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30
    email_verification_token_expire_hours: int = 24
    password_reset_token_expire_minutes: int = 30
    invitation_token_expire_days: int = 7

    # Rate limiting
    auth_rate_limit_requests: int = 20
    auth_rate_limit_window_seconds: int = 60

    # Crawler & URL safety defaults
    crawler_allowed_ports: list[int] = Field(default_factory=lambda: [80, 443])
    crawler_max_pages_limit: int = 500
    crawler_max_depth_limit: int = 5

    # Worker / Celery dispatch
    audit_dispatcher_mode: Literal["async", "celery"] = "async"
    celery_task_soft_time_limit_seconds: int = 1800
    celery_task_time_limit_seconds: int = 1900

    # Transactional email & SMTP configuration
    app_public_url: str = "http://localhost:5173"
    email_provider: Literal["auto", "smtp", "log"] = "auto"
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str = "no-reply@accesspilot.local"
    smtp_from_name: str = "AccessPilot"
    smtp_use_tls: bool = True
    smtp_use_ssl: bool = False
    email_login_alerts_enabled: bool = True

    @field_validator("database_url", "redis_url")
    @classmethod
    def validate_non_empty_connection_url(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Connection URL must not be empty.")
        return cleaned

    @field_validator("jwt_secret_key")
    @classmethod
    def validate_jwt_secret_length(cls, value: str) -> str:
        if len(value) < 32:
            raise ValueError("JWT_SECRET_KEY must be at least 32 characters long.")
        return value
