"""Celery tasks for executing bounded accessibility audits in isolated workers."""

import asyncio
import uuid

from accesspilot.core.config import get_settings
from accesspilot.core.database import db_manager
from accesspilot.modules.audits.celery_app import celery_app
from accesspilot.modules.audits.engine import PlaywrightAxeRunner
from accesspilot.modules.audits.worker import CrawlCoordinator
from accesspilot.modules.websites.url_validator import UrlPolicyValidator


async def _execute_audit_async(
    *, organization_id: uuid.UUID, audit_id: uuid.UUID
) -> None:
    settings = get_settings()
    url_validator = UrlPolicyValidator(allowed_ports=settings.crawler_allowed_ports)
    runner = PlaywrightAxeRunner(url_validator)
    async with db_manager.session_factory() as session:
        try:
            coordinator = CrawlCoordinator(
                session=session,
                url_validator=url_validator,
                runner=runner,
            )
            await coordinator.execute_audit(
                organization_id=organization_id,
                audit_id=audit_id,
            )
        except Exception:
            await session.rollback()
            raise


@celery_app.task(  # type: ignore[untyped-decorator]
    name="accesspilot.audits.execute",
    bind=True,
    max_retries=2,
    default_retry_delay=30,
)
def execute_audit_task(self: object, organization_id: str, audit_id: str) -> None:
    """Celery task entrypoint executing a single tenant-scoped audit."""
    _ = self
    org_uuid = uuid.UUID(organization_id)
    audit_uuid = uuid.UUID(audit_id)
    asyncio.run(_execute_audit_async(organization_id=org_uuid, audit_id=audit_uuid))
