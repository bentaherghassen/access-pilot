"""Application service for starting audits, inspecting crawl jobs, and triaging findings."""

import uuid
from collections.abc import Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import utc_now
from accesspilot.core.errors import (
    AppError,
    AuthorizationError,
    NotFoundError,
    ValidationAppError,
)
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.modules.audits.dispatcher import AuditJobDispatcher
from accesspilot.modules.audits.models import (
    Audit,
    AuditStatus,
    CrawlJob,
    CrawlJobStatus,
    Evidence,
    Finding,
)
from accesspilot.modules.audits.repository import AuditRepository
from accesspilot.modules.audits.schemas import (
    AuditCreateRequest,
    AuditPageResponse,
    AuditResponse,
    CrawlJobResponse,
    EvidenceResponse,
    FindingResponse,
    FindingUpdateRequest,
)
from accesspilot.modules.organizations.dependencies import OrganizationContext
from accesspilot.modules.organizations.repository import OrganizationRepository
from accesspilot.modules.websites.models import AuthorizationStatus
from accesspilot.modules.websites.repository import WebsiteRepository
from accesspilot.modules.websites.url_validator import UrlPolicyValidator


class AuditService:
    """Use cases for initiating audits, viewing crawl status, and managing findings."""

    def __init__(
        self,
        *,
        session: AsyncSession,
        url_validator: UrlPolicyValidator,
        dispatcher: AuditJobDispatcher,
    ) -> None:
        self._session = session
        self._url_validator = url_validator
        self._dispatcher = dispatcher
        self._audits = AuditRepository(session)
        self._websites = WebsiteRepository(session)
        self._orgs = OrganizationRepository(session)

    async def start_audit(
        self,
        ctx: OrganizationContext,
        payload: AuditCreateRequest,
    ) -> Audit:
        website = await self._websites.get_by_id(
            ctx.organization.id, payload.website_id
        )
        if website is None:
            raise NotFoundError("Website not found.")

        if website.authorization_status != AuthorizationStatus.CONFIRMED.value:
            raise AuthorizationError(
                "Website authorization must be confirmed before starting an audit.",
                code="WEBSITE_NOT_AUTHORIZED",
            )

        # Preflight SSRF/DNS check on target URL before creating durable crawl/audit jobs.
        await self._url_validator.validate_base_url(website.base_url)

        crawl_job = CrawlJob(
            organization_id=ctx.organization.id,
            website_id=website.id,
            status=CrawlJobStatus.QUEUED.value,
            max_pages_snapshot=website.max_pages,
            max_depth_snapshot=website.max_depth,
        )
        self._audits.add_crawl_job(crawl_job)
        await self._session.flush()

        audit = Audit(
            organization_id=ctx.organization.id,
            project_id=website.project_id,
            website_id=website.id,
            crawl_job_id=crawl_job.id,
            triggered_by_user_id=ctx.user.id if ctx.user is not None else None,
            status=AuditStatus.QUEUED.value,
            wcag_version=payload.wcag_version.strip(),
            viewport_width=payload.viewport_width,
            viewport_height=payload.viewport_height,
            scan_config_snapshot={
                "max_pages": website.max_pages,
                "max_depth": website.max_depth,
                "max_concurrency": website.max_concurrency,
                "request_timeout_seconds": website.request_timeout_seconds,
                "max_duration_seconds": website.max_duration_seconds,
                "allowed_path_prefixes": website.allowed_path_prefixes,
                "excluded_path_prefixes": website.excluded_path_prefixes,
                "respect_robots_txt": website.respect_robots_txt,
            },
        )
        self._audits.add_audit(audit)
        await self._session.commit()
        await self._session.refresh(audit)

        await self._dispatcher.enqueue_audit(
            organization_id=ctx.organization.id,
            audit_id=audit.id,
        )
        return audit

    async def list_audits(
        self,
        ctx: OrganizationContext,
        pagination: PaginationParams,
        *,
        website_id: uuid.UUID | None = None,
        project_id: uuid.UUID | None = None,
        status: AuditStatus | None = None,
    ) -> PaginatedResponse[AuditResponse]:
        rows, total = await self._audits.list_audits(
            ctx.organization.id,
            website_id=website_id,
            project_id=project_id,
            status=status.value if status else None,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        return PaginatedResponse.create(
            items=[AuditResponse.model_validate(item) for item in rows],
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )

    async def get_audit(
        self,
        ctx: OrganizationContext,
        audit_id: uuid.UUID,
    ) -> Audit:
        audit = await self._audits.get_audit(ctx.organization.id, audit_id)
        if audit is None:
            raise NotFoundError("Audit not found.")
        return audit

    async def list_audit_pages(
        self,
        ctx: OrganizationContext,
        audit_id: uuid.UUID,
        pagination: PaginationParams,
    ) -> PaginatedResponse[AuditPageResponse]:
        await self.get_audit(ctx, audit_id)
        rows, total = await self._audits.list_audit_pages(
            ctx.organization.id,
            audit_id,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        return PaginatedResponse.create(
            items=[AuditPageResponse.model_validate(item) for item in rows],
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )

    async def cancel_audit(
        self,
        ctx: OrganizationContext,
        audit_id: uuid.UUID,
    ) -> Audit:
        audit = await self.get_audit(ctx, audit_id)
        if audit.status not in {AuditStatus.QUEUED.value, AuditStatus.RUNNING.value}:
            raise AppError(
                code="AUDIT_NOT_CANCELLABLE",
                message="Only queued or running audits can be cancelled.",
                status_code=400,
            )
        now = utc_now()
        audit.status = AuditStatus.CANCELLED.value
        audit.completed_at = now
        crawl_job = await self._audits.get_crawl_job(
            ctx.organization.id, audit.crawl_job_id
        )
        if crawl_job is not None:
            crawl_job.status = CrawlJobStatus.CANCELLED.value
            crawl_job.completed_at = now
        await self._session.commit()
        await self._session.refresh(audit)
        return audit

    async def list_crawl_jobs(
        self,
        ctx: OrganizationContext,
        pagination: PaginationParams,
        *,
        website_id: uuid.UUID | None = None,
    ) -> PaginatedResponse[CrawlJobResponse]:
        rows, total = await self._audits.list_crawl_jobs(
            ctx.organization.id,
            website_id=website_id,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        return PaginatedResponse.create(
            items=[CrawlJobResponse.model_validate(item) for item in rows],
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )

    async def get_crawl_job(
        self,
        ctx: OrganizationContext,
        crawl_job_id: uuid.UUID,
    ) -> CrawlJob:
        job = await self._audits.get_crawl_job(ctx.organization.id, crawl_job_id)
        if job is None:
            raise NotFoundError("Crawl job not found.")
        return job

    async def list_findings(
        self,
        ctx: OrganizationContext,
        pagination: PaginationParams,
        *,
        audit_id: uuid.UUID | None = None,
        website_id: uuid.UUID | None = None,
        impact: str | None = None,
        review_status: str | None = None,
        rule_id: str | None = None,
    ) -> PaginatedResponse[FindingResponse]:
        rows, total = await self._audits.list_findings(
            ctx.organization.id,
            audit_id=audit_id,
            website_id=website_id,
            impact=impact,
            review_status=review_status,
            rule_id=rule_id,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        evidence_map = await self._audits.list_evidence_for_findings(
            ctx.organization.id,
            [item.id for item in rows],
        )
        items = [
            self._to_finding_response(item, evidence_map.get(item.id, []))
            for item in rows
        ]
        return PaginatedResponse.create(
            items=items,
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )

    async def get_finding(
        self,
        ctx: OrganizationContext,
        finding_id: uuid.UUID,
    ) -> FindingResponse:
        finding = await self._audits.get_finding(ctx.organization.id, finding_id)
        if finding is None:
            raise NotFoundError("Finding not found.")
        evidence_map = await self._audits.list_evidence_for_findings(
            ctx.organization.id,
            [finding.id],
        )
        return self._to_finding_response(finding, evidence_map.get(finding.id, []))

    async def update_finding(
        self,
        ctx: OrganizationContext,
        finding_id: uuid.UUID,
        payload: FindingUpdateRequest,
    ) -> FindingResponse:
        finding = await self._audits.get_finding(ctx.organization.id, finding_id)
        if finding is None:
            raise NotFoundError("Finding not found.")

        if payload.review_status is not None:
            finding.review_status = payload.review_status.value

        if payload.unassign:
            finding.assigned_to_user_id = None
        elif payload.assigned_to_user_id is not None:
            # Verify assignee belongs to this organization to prevent cross-tenant assignment.
            membership = await self._orgs.get_membership(
                ctx.organization.id,
                payload.assigned_to_user_id,
            )
            if membership is None:
                raise ValidationAppError(
                    "Assignee must be a member of this organization.",
                    code="INVALID_ASSIGNEE",
                )
            finding.assigned_to_user_id = payload.assigned_to_user_id

        await self._session.commit()
        await self._session.refresh(finding)
        return await self.get_finding(ctx, finding.id)

    @staticmethod
    def _to_finding_response(
        finding: Finding, evidence: Sequence[Evidence]
    ) -> FindingResponse:
        base = FindingResponse.model_validate(finding)
        return base.model_copy(
            update={"evidence": [EvidenceResponse.model_validate(e) for e in evidence]}
        )
