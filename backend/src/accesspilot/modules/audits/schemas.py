"""Pydantic schemas for audits, crawl jobs, audit pages, findings, and evidence."""

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from accesspilot.modules.audits.models import (
    AuditPageStatus,
    AuditStatus,
    CrawlJobStatus,
    FindingCategory,
    FindingImpact,
    FindingReviewStatus,
)


class AuditCreateRequest(BaseModel):
    """Payload to start a bounded accessibility audit for an authorized website."""

    website_id: uuid.UUID
    wcag_version: str = Field(default="WCAG 2.2 AA", min_length=3, max_length=32)
    viewport_width: int = Field(default=1280, ge=320, le=3840)
    viewport_height: int = Field(default=720, ge=320, le=2160)


class CrawlJobResponse(BaseModel):
    """Public representation of a bounded crawl job."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    website_id: uuid.UUID
    status: CrawlJobStatus
    pages_discovered: int
    pages_crawled: int
    pages_failed: int
    max_pages_snapshot: int
    max_depth_snapshot: int
    started_at: datetime | None
    completed_at: datetime | None
    error_summary: str | None
    created_at: datetime
    updated_at: datetime


class AuditResponse(BaseModel):
    """Public representation of an accessibility audit with coverage disclaimers."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    project_id: uuid.UUID
    website_id: uuid.UUID
    crawl_job_id: uuid.UUID
    triggered_by_user_id: uuid.UUID | None
    status: AuditStatus
    wcag_version: str
    engine_name: str
    engine_version: str
    browser_name: str
    browser_version: str | None
    viewport_width: int
    viewport_height: int
    scan_config_snapshot: dict[str, Any]
    coverage_limitations: str
    total_pages_scanned: int
    total_findings: int
    critical_count: int
    serious_count: int
    moderate_count: int
    minor_count: int
    passed_rules_count: int
    incomplete_rules_count: int
    started_at: datetime | None
    completed_at: datetime | None
    error_summary: str | None
    created_at: datetime
    updated_at: datetime


class AuditPageResponse(BaseModel):
    """Public representation of one evaluated page within an audit."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    audit_id: uuid.UUID
    url: str
    depth: int
    http_status: int | None
    page_title: str | None
    scan_status: AuditPageStatus
    findings_count: int
    error_message: str | None
    scanned_at: datetime | None
    created_at: datetime


class EvidenceResponse(BaseModel):
    """Sanitized evidence attached to a finding."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    html_snippet: str | None
    failure_summary: str | None
    screenshot_storage_key: str | None
    retention_expires_at: datetime | None


class FindingResponse(BaseModel):
    """Normalized accessibility finding returned to organization members."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    audit_id: uuid.UUID
    audit_page_id: uuid.UUID
    website_id: uuid.UUID
    fingerprint: str
    rule_id: str
    rule_version: str
    result_category: FindingCategory
    impact: FindingImpact
    description: str
    help_text: str
    help_url: str | None
    wcag_tags: list[str]
    page_url: str
    target_selector: str | None
    affected_nodes_count: int
    review_status: FindingReviewStatus
    assigned_to_user_id: uuid.UUID | None
    first_seen_at: datetime
    last_seen_at: datetime
    created_at: datetime
    updated_at: datetime
    evidence: list[EvidenceResponse] = Field(default_factory=list)


class FindingUpdateRequest(BaseModel):
    """Payload to triage, update review status, or assign a finding."""

    review_status: FindingReviewStatus | None = None
    assigned_to_user_id: uuid.UUID | None = None
    unassign: bool = False
