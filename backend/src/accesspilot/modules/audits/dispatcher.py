"""Background audit job dispatcher port and implementations."""

import asyncio
import logging
import uuid
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from accesspilot.modules.audits.engine import AuditRunner, PlaywrightAxeRunner
from accesspilot.modules.audits.worker import CrawlCoordinator
from accesspilot.modules.websites.url_validator import UrlPolicyValidator

logger = logging.getLogger("accesspilot.audits.dispatcher")


class AuditJobDispatcher(Protocol):
    """Port for enqueueing bounded audit jobs onto background/isolated workers."""

    async def enqueue_audit(
        self,
        *,
        organization_id: uuid.UUID,
        audit_id: uuid.UUID,
    ) -> None:
        """Schedule an audit job for asynchronous execution."""


class LocalAsyncAuditDispatcher:
    """Runs queued audits asynchronously in a detached task using the configured runner."""

    def __init__(
        self,
        *,
        session_factory: async_sessionmaker[AsyncSession],
        url_validator: UrlPolicyValidator,
        runner: AuditRunner | None = None,
    ) -> None:
        self._session_factory = session_factory
        self._url_validator = url_validator
        self._runner = runner or PlaywrightAxeRunner(url_validator)
        self._tasks: set[asyncio.Task[None]] = set()

    async def enqueue_audit(
        self,
        *,
        organization_id: uuid.UUID,
        audit_id: uuid.UUID,
    ) -> None:
        task = asyncio.create_task(
            self._run_job(organization_id=organization_id, audit_id=audit_id)
        )
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    async def _run_job(
        self,
        *,
        organization_id: uuid.UUID,
        audit_id: uuid.UUID,
    ) -> None:
        async with self._session_factory() as session:
            try:
                coordinator = CrawlCoordinator(
                    session=session,
                    url_validator=self._url_validator,
                    runner=self._runner,
                )
                await coordinator.execute_audit(
                    organization_id=organization_id,
                    audit_id=audit_id,
                )
            except Exception:
                await session.rollback()
                logger.exception(
                    "Audit background task failed",
                    extra={"extra_data": {"audit_id": str(audit_id)}},
                )


class CeleryAuditDispatcher:
    """Enqueues audit execution jobs onto the Celery `browser_audits` worker queue."""

    async def enqueue_audit(
        self,
        *,
        organization_id: uuid.UUID,
        audit_id: uuid.UUID,
    ) -> None:
        from accesspilot.modules.audits.tasks import execute_audit_task

        await asyncio.to_thread(
            execute_audit_task.apply_async,
            kwargs={
                "organization_id": str(organization_id),
                "audit_id": str(audit_id),
            },
            queue="browser_audits",
        )