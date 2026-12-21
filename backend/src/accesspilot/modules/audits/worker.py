"""Bounded crawl coordinator executing audits with server-side scope & SSRF re-checks."""

import time
import uuid
from collections import deque
from urllib.parse import urljoin

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import utc_now
from accesspilot.modules.audits.engine import AuditRunner, normalize_axe_results
from accesspilot.modules.audits.models import (
    Audit,
    AuditPage,
    AuditPageStatus,
    AuditStatus,
    CrawlJob,
    CrawlJobStatus,
)
from accesspilot.modules.websites.models import AuthorizationStatus, Website
from accesspilot.modules.websites.url_validator import (
    UrlPolicyError,
    UrlPolicyValidator,
)


class CrawlCoordinator:
    """Executes an audit job within strict tenant, authorization, budget, and SSRF bounds."""

    def __init__(
        self,
        *,
        session: AsyncSession,
        url_validator: UrlPolicyValidator,
        runner: AuditRunner,
    ) -> None:
        self._session = session
        self._url_validator = url_validator
        self._runner = runner

    async def execute_audit(
        self,
        *,
        organization_id: uuid.UUID,
        audit_id: uuid.UUID,
    ) -> None:
        """Run a queued audit job, re-checking tenant scope and target authorization."""
        audit = await self._session.scalar(
            select(Audit).where(
                Audit.organization_id == organization_id,
                Audit.id == audit_id,
            )
        )
        if audit is None:
            return

        crawl_job = await self._session.scalar(
            select(CrawlJob).where(
                CrawlJob.organization_id == organization_id,
                CrawlJob.id == audit.crawl_job_id,
            )
        )
        website = await self._session.scalar(
            select(Website).where(
                Website.organization_id == organization_id,
                Website.id == audit.website_id,
            )
        )
        if crawl_job is None or website is None:
            audit.status = AuditStatus.FAILED.value
            audit.error_summary = "Target website or crawl job was removed."
            audit.completed_at = utc_now()
            await self._session.commit()
            return

        if audit.status == AuditStatus.CANCELLED.value:
            crawl_job.status = CrawlJobStatus.CANCELLED.value
            await self._session.commit()
            return

        if website.authorization_status != AuthorizationStatus.CONFIRMED.value:
            now = utc_now()
            audit.status = AuditStatus.FAILED.value
            audit.error_summary = "Website authorization is not confirmed."
            audit.completed_at = now
            crawl_job.status = CrawlJobStatus.FAILED.value
            crawl_job.error_summary = audit.error_summary
            crawl_job.completed_at = now
            await self._session.commit()
            return

        started_at = utc_now()
        audit.status = AuditStatus.RUNNING.value
        audit.started_at = started_at
        crawl_job.status = CrawlJobStatus.RUNNING.value
        crawl_job.started_at = started_at
        await self._session.commit()

        queue: deque[tuple[str, int]] = deque([(website.base_url, 0)])
        seen_urls: set[str] = {website.base_url}
        deadline = time.monotonic() + website.max_duration_seconds
        pages_crawled = 0
        pages_failed = 0
        last_error: str | None = None

        while queue and (pages_crawled + pages_failed) < website.max_pages:
            if time.monotonic() >= deadline:
                last_error = "Audit exceeded configured max_duration_seconds budget."
                break

            candidate_url, depth = queue.popleft()
            page_record = AuditPage(
                organization_id=organization_id,
                audit_id=audit.id,
                url=candidate_url[:2048],
                depth=depth,
                scan_status=AuditPageStatus.PENDING.value,
            )
            self._session.add(page_record)
            await self._session.flush()

            try:
                validated = await self._url_validator.validate_crawl_target(
                    candidate_url,
                    allowed_host=website.canonical_host,
                    allowed_path_prefixes=website.allowed_path_prefixes,
                    excluded_path_prefixes=website.excluded_path_prefixes,
                )
                output = await self._runner.scan_page(
                    validated,
                    timeout_seconds=website.request_timeout_seconds,
                    viewport=(audit.viewport_width, audit.viewport_height),
                )
                for hop_url in output.redirect_chain:
                    await self._url_validator.validate_crawl_target(
                        hop_url,
                        allowed_host=website.canonical_host,
                        allowed_path_prefixes=website.allowed_path_prefixes,
                        excluded_path_prefixes=website.excluded_path_prefixes,
                    )
            except UrlPolicyError as exc:
                pages_failed += 1
                last_error = exc.message
                page_record.scan_status = AuditPageStatus.FAILED.value
                page_record.error_message = exc.message[:500]
                page_record.scanned_at = utc_now()
                continue
            except Exception as exc:
                pages_failed += 1
                last_error = str(exc)[:500]
                page_record.scan_status = AuditPageStatus.FAILED.value
                page_record.error_message = last_error
                page_record.scanned_at = utc_now()
                continue

            now = utc_now()
            audit.engine_version = output.axe_payload.engine_version[:64]
            if output.axe_payload.browser_version:
                audit.browser_version = output.axe_payload.browser_version[:64]

            normalized = normalize_axe_results(
                organization_id=organization_id,
                audit_id=audit.id,
                audit_page_id=page_record.id,
                website_id=website.id,
                page_url=validated.normalized_url,
                payload=output.axe_payload,
                now=now,
            )

            for finding, evidence in normalized.findings:
                self._session.add(finding)
                if evidence is not None:
                    await self._session.flush()
                    evidence.finding_id = finding.id
                    self._session.add(evidence)

            page_record.http_status = output.http_status
            page_record.page_title = (
                output.page_title[:512] if output.page_title else None
            )
            page_record.scan_status = AuditPageStatus.SCANNED.value
            page_record.findings_count = len(normalized.findings)
            page_record.scanned_at = now
            pages_crawled += 1

            audit.total_pages_scanned += 1
            audit.total_findings += len(normalized.findings)
            audit.critical_count += normalized.critical_count
            audit.serious_count += normalized.serious_count
            audit.moderate_count += normalized.moderate_count
            audit.minor_count += normalized.minor_count
            audit.passed_rules_count += normalized.passes_count
            audit.incomplete_rules_count += normalized.incomplete_count

            if depth + 1 <= website.max_depth:
                for raw_link in output.discovered_links:
                    joined = urljoin(validated.normalized_url, raw_link.strip()).split(
                        "#", 1
                    )[0]
                    if (
                        joined not in seen_urls
                        and len(seen_urls) < website.max_pages * 3
                    ):
                        seen_urls.add(joined)
                        queue.append((joined, depth + 1))

        finished_at = utc_now()
        crawl_job.pages_discovered = len(seen_urls)
        crawl_job.pages_crawled = pages_crawled
        crawl_job.pages_failed = pages_failed
        crawl_job.completed_at = finished_at
        crawl_job.error_summary = last_error[:1000] if last_error else None

        if pages_crawled > 0 and pages_failed == 0:
            final_audit_status = AuditStatus.COMPLETED
            final_crawl_status = CrawlJobStatus.COMPLETED
        elif pages_crawled > 0 and pages_failed > 0:
            final_audit_status = AuditStatus.PARTIAL
            final_crawl_status = CrawlJobStatus.PARTIAL
        else:
            final_audit_status = AuditStatus.FAILED
            final_crawl_status = CrawlJobStatus.FAILED

        audit.status = final_audit_status.value
        audit.completed_at = finished_at
        audit.error_summary = last_error[:1000] if last_error else None
        crawl_job.status = final_crawl_status.value
        await self._session.commit()
