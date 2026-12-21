"""Tests for split environment configuration modules and .env-only sensitive config."""

import pytest
from pydantic import ValidationError

from accesspilot.core.config import DevSettings, ProdSettings, get_settings


def test_dev_settings_reject_missing_env_file_for_sensitive_fields() -> None:
    with pytest.raises(ValidationError):
        DevSettings(_env_file=None)


def test_dev_settings_load_sensitive_values_from_dot_env() -> None:
    get_settings.cache_clear()
    settings = get_settings()
    assert settings.app_env == "local"
    assert settings.database_url
    assert settings.redis_url
    assert len(settings.jwt_secret_key) >= 32


def test_prod_settings_reject_missing_or_insecure_configuration() -> None:
    # Missing sensitive fields when no .env is loaded
    with pytest.raises(ValidationError):
        ProdSettings(_env_file=None)

    # Placeholder/dev secret rejected
    with pytest.raises(ValidationError):
        ProdSettings(
            _env_file=None,
            database_url="postgresql+asyncpg://u:p@db:5432/app",
            redis_url="redis://redis:6379/0",
            jwt_secret_key="local-dev-only-secret-key-do-not-use-in-production-32bytes",
        )

    # Placeholder DB URL rejected
    with pytest.raises(ValidationError):
        ProdSettings(
            _env_file=None,
            database_url="postgresql+asyncpg://CHANGE_ME@db:5432/app",
            redis_url="redis://redis:6379/0",
            jwt_secret_key="a-very-strong-production-secret-key-with-32-plus-chars",
        )

    # Debug=True rejected in production
    with pytest.raises(ValidationError):
        ProdSettings(
            _env_file=None,
            app_env="production",
            debug=True,
            database_url="postgresql+asyncpg://u:p@db:5432/app",
            redis_url="redis://redis:6379/0",
            jwt_secret_key="a-very-strong-production-secret-key-with-32-plus-chars",
        )

    # Wildcard CORS rejected in production
    with pytest.raises(ValidationError):
        ProdSettings(
            _env_file=None,
            app_env="production",
            debug=False,
            cors_origins=["*"],
            database_url="postgresql+asyncpg://u:p@db:5432/app",
            redis_url="redis://redis:6379/0",
            jwt_secret_key="a-very-strong-production-secret-key-with-32-plus-chars",
        )


def test_prod_settings_accept_valid_production_values() -> None:
    settings = ProdSettings(
        _env_file=None,
        app_env="production",
        debug=False,
        cors_origins=["https://app.accesspilot.example"],
        database_url="postgresql+asyncpg://u:p@db:5432/app",
        redis_url="redis://redis:6379/0",
        jwt_secret_key="a-very-strong-production-secret-key-with-32-plus-chars",
    )
    assert settings.app_env == "production"
    assert settings.debug is False
