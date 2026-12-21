"""HTTP routes for audits, crawl jobs, and findings."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import get_db
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.modules.audits.dependencies import get_audit_dispatcher
from accesspilot.modules.audits.dispatcher import AuditJobDispatcher
from accesspilot.modules.audits.models import (
    AuditStatus,
    FindingImpact,
    FindingReviewStatus,
)
from accesspilot.modules.audits.schemas import (
    AuditCreateRequest,
    AuditPageResponse,
    AuditResponse,
    CrawlJobResponse,
    FindingResponse,
    FindingUpdateRequest,
)
from accesspilot.modules.audits.service import AuditService
from accesspilot.modules.organizations.dependencies import (
    OrganizationContext,
    require_header_permission,
)
from accesspilot.modules.organizations.permissions import Permission
from accesspilot.modules.websites.dependencies import get_url_policy_validator
from accesspilot.modules.websites.url_validator import UrlPolicyValidator

audits_router = APIRouter(prefix="/audits", tags=["Audits"])
crawl_jobs_router = APIRouter(prefix="/crawl-jobs", tags=["Crawl Jobs"])
findings_router = APIRouter(prefix="/findings", tags=["Findings"])


def _build_service(
    db: AsyncSession = Depends(get_db),
    url_validator: UrlPolicyValidator = Depends(get_url_policy_validator),
    dispatcher: AuditJobDispatcher = Depends(get_audit_dispatcher),
) -> AuditService:
    return AuditService(
        session=db,
        url_validator=url_validator,
        dispatcher=dispatcher,
    )


@audits_router.post(
    "", response_model=AuditResponse, status_code=status.HTTP_202_ACCEPTED
)
async def start_audit(
    payload: AuditCreateRequest,
    ctx: OrganizationContext = Depends(require_header_permission(Permission.AUDIT_RUN)),
    service: AuditService = Depends(_build_service),
) -> AuditResponse:
    """Queue a bounded accessibility audit for a confirmed website."""
    audit = await service.start_audit(ctx, payload)
    return AuditResponse.model_validate(audit)


@audits_router.get("", response_model=PaginatedResponse[AuditResponse])
async def list_audits(
    website_id: uuid.UUID | None = Query(default=None),
    project_id: uuid.UUID | None = Query(default=None),
    status_filter: AuditStatus | None = Query(default=None, alias="status"),
    pagination: PaginationParams = Depends(),
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.AUDIT_READ)
    ),
    service: AuditService = Depends(_build_service),
) -> PaginatedResponse[AuditResponse]:
    """List accessibility audits scoped to the active organization."""
    return await service.list_audits(
        ctx,
        pagination,
        website_id=website_id,
        project_id=project_id,
        status=status_filter,
    )


@audits_router.get("/{audit_id}", response_model=AuditResponse)
async def get_audit(
    audit_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.AUDIT_READ)
    ),
    service: AuditService = Depends(_build_service),
) -> AuditResponse:
    """Retrieve a single audit scoped to the active organization."""
    audit = await service.get_audit(ctx, audit_id)
    return AuditResponse.model_validate(audit)


@audits_router.get(
    "/{audit_id}/pages", response_model=PaginatedResponse[AuditPageResponse]
)
async def list_audit_pages(
    audit_id: uuid.UUID,
    pagination: PaginationParams = Depends(),
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.AUDIT_READ)
    ),
    service: AuditService = Depends(_build_service),
) -> PaginatedResponse[AuditPageResponse]:
    """List pages evaluated during an audit."""
    return await service.list_audit_pages(ctx, audit_id, pagination)


@audits_router.post("/{audit_id}/cancel", response_model=AuditResponse)
async def cancel_audit(
    audit_id: uuid.UUID,
    ctx: OrganizationContext = Depends(require_header_permission(Permission.AUDIT_RUN)),
    service: AuditService = Depends(_build_service),
) -> AuditResponse:
    """Cancel a queued or running audit."""
    audit = await service.cancel_audit(ctx, audit_id)
    return AuditResponse.model_validate(audit)


@crawl_jobs_router.get("", response_model=PaginatedResponse[CrawlJobResponse])
async def list_crawl_jobs(
    website_id: uuid.UUID | None = Query(default=None),
    pagination: PaginationParams = Depends(),
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.AUDIT_READ)
    ),
    service: AuditService = Depends(_build_service),
) -> PaginatedResponse[CrawlJobResponse]:
    """List crawl jobs scoped to the active organization."""
    return await service.list_crawl_jobs(ctx, pagination, website_id=website_id)


@crawl_jobs_router.get("/{crawl_job_id}", response_model=CrawlJobResponse)
async def get_crawl_job(
    crawl_job_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.AUDIT_READ)
    ),
    service: AuditService = Depends(_build_service),
) -> CrawlJobResponse:
    """Retrieve a crawl job scoped to the active organization."""
    job = await service.get_crawl_job(ctx, crawl_job_id)
    return CrawlJobResponse.model_validate(job)


@findings_router.get("", response_model=PaginatedResponse[FindingResponse])
async def list_findings(
    audit_id: uuid.UUID | None = Query(default=None),
    website_id: uuid.UUID | None = Query(default=None),
    impact: FindingImpact | None = Query(default=None),
    review_status: FindingReviewStatus | None = Query(default=None),
    rule_id: str | None = Query(default=None),
    pagination: PaginationParams = Depends(),
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.FINDING_READ)
    ),
    service: AuditService = Depends(_build_service),
) -> PaginatedResponse[FindingResponse]:
    """List normalized accessibility findings scoped to the active organization."""
    return await service.list_findings(
        ctx,
        pagination,
        audit_id=audit_id,
        website_id=website_id,
        impact=impact.value if impact else None,
        review_status=review_status.value if review_status else None,
        rule_id=rule_id,
    )


@findings_router.get("/{finding_id}", response_model=FindingResponse)
async def get_finding(
    finding_id: uuid.UUID,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.FINDING_READ)
    ),
    service: AuditService = Depends(_build_service),
) -> FindingResponse:
    """Retrieve a finding and its minimized evidence."""
    return await service.get_finding(ctx, finding_id)


@findings_router.patch("/{finding_id}", response_model=FindingResponse)
async def update_finding(
    finding_id: uuid.UUID,
    payload: FindingUpdateRequest,
    ctx: OrganizationContext = Depends(
        require_header_permission(Permission.FINDING_WRITE)
    ),
    service: AuditService = Depends(_build_service),
) -> FindingResponse:
    """Update triage status or assignee on a finding."""
    return await service.update_finding(ctx, finding_id, payload)
