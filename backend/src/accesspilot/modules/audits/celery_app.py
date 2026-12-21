"""Celery application configuration for isolated background and browser workers."""

from celery import Celery

from accesspilot.core.config import get_settings


def create_celery_app() -> Celery:
    """Create and configure the Celery application using .env-loaded settings."""
    settings = get_settings()
    app = Celery(
        "accesspilot",
        broker=settings.redis_url,
        backend=settings.redis_url,
        include=["accesspilot.modules.audits.tasks"],
    )
    app.conf.update(
        task_serializer="json",
        accept_content=["json"],
        result_serializer="json",
        timezone="UTC",
        enable_utc=True,
        task_acks_late=True,
        task_reject_on_worker_lost=True,
        worker_prefetch_multiplier=1,
        task_soft_time_limit=settings.celery_task_soft_time_limit_seconds,
        task_time_limit=settings.celery_task_time_limit_seconds,
        task_routes={
            "accesspilot.audits.execute": {"queue": "browser_audits"},
        },
    )
    return app


celery_app = create_celery_app()
