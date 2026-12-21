"""Tenant-scoped persistence repository for audits, crawl jobs, pages, findings, and evidence."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.modules.audits.models import (
    Audit,
    AuditPage,
    CrawlJob,
    Evidence,
    Finding,
)


class AuditRepository:
    """Data-access methods strictly scoped by organization_id."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def add_crawl_job(self, crawl_job: CrawlJob) -> CrawlJob:
        self._session.add(crawl_job)
        return crawl_job

    def add_audit(self, audit: Audit) -> Audit:
        self._session.add(audit)
        return audit

    async def get_audit(
        self, organization_id: uuid.UUID, audit_id: uuid.UUID
    ) -> Audit | None:
        stmt = select(Audit).where(
            Audit.organization_id == organization_id,
            Audit.id == audit_id,
        )
        return await self._session.scalar(stmt)

    async def list_audits(
        self,
        organization_id: uuid.UUID,
        *,
        website_id: uuid.UUID | None,
        project_id: uuid.UUID | None,
        status: str | None,
        offset: int,
        limit: int,
    ) -> tuple[list[Audit], int]:
        filters = [Audit.organization_id == organization_id]
        if website_id is not None:
            filters.append(Audit.website_id == website_id)
        if project_id is not None:
            filters.append(Audit.project_id == project_id)
        if status is not None:
            filters.append(Audit.status == status)

        count_stmt = select(func.count(Audit.id)).where(*filters)
        total = int((await self._session.scalar(count_stmt)) or 0)

        stmt = (
            select(Audit)
            .where(*filters)
            .order_by(Audit.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.scalars(stmt)).all()
        return list(rows), total

    async def list_audit_pages(
        self,
        organization_id: uuid.UUID,
        audit_id: uuid.UUID,
        *,
        offset: int,
        limit: int,
    ) -> tuple[list[AuditPage], int]:
        filters = [
            AuditPage.organization_id == organization_id,
            AuditPage.audit_id == audit_id,
        ]
        count_stmt = select(func.count(AuditPage.id)).where(*filters)
        total = int((await self._session.scalar(count_stmt)) or 0)

        stmt = (
            select(AuditPage)
            .where(*filters)
            .order_by(AuditPage.created_at.asc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.scalars(stmt)).all()
        return list(rows), total

    async def get_crawl_job(
        self, organization_id: uuid.UUID, crawl_job_id: uuid.UUID
    ) -> CrawlJob | None:
        stmt = select(CrawlJob).where(
            CrawlJob.organization_id == organization_id,
            CrawlJob.id == crawl_job_id,
        )
        return await self._session.scalar(stmt)

    async def list_crawl_jobs(
        self,
        organization_id: uuid.UUID,
        *,
        website_id: uuid.UUID | None,
        offset: int,
        limit: int,
    ) -> tuple[list[CrawlJob], int]:
        filters = [CrawlJob.organization_id == organization_id]
        if website_id is not None:
            filters.append(CrawlJob.website_id == website_id)

        count_stmt = select(func.count(CrawlJob.id)).where(*filters)
        total = int((await self._session.scalar(count_stmt)) or 0)

        stmt = (
            select(CrawlJob)
            .where(*filters)
            .order_by(CrawlJob.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.scalars(stmt)).all()
        return list(rows), total

    async def get_finding(
        self, organization_id: uuid.UUID, finding_id: uuid.UUID
    ) -> Finding | None:
        stmt = select(Finding).where(
            Finding.organization_id == organization_id,
            Finding.id == finding_id,
        )
        return await self._session.scalar(stmt)

    async def list_evidence_for_findings(
        self, organization_id: uuid.UUID, finding_ids: list[uuid.UUID]
    ) -> dict[uuid.UUID, list[Evidence]]:
        if not finding_ids:
            return {}
        stmt = (
            select(Evidence)
            .where(
                Evidence.organization_id == organization_id,
                Evidence.finding_id.in_(finding_ids),
            )
            .order_by(Evidence.created_at.asc())
        )
        rows = (await self._session.scalars(stmt)).all()
        grouped: dict[uuid.UUID, list[Evidence]] = {}
        for item in rows:
            grouped.setdefault(item.finding_id, []).append(item)
        return grouped

    async def list_findings(
        self,
        organization_id: uuid.UUID,
        *,
        audit_id: uuid.UUID | None,
        website_id: uuid.UUID | None,
        impact: str | None,
        review_status: str | None,
        rule_id: str | None,
        offset: int,
        limit: int,
    ) -> tuple[list[Finding], int]:
        filters = [Finding.organization_id == organization_id]
        if audit_id is not None:
            filters.append(Finding.audit_id == audit_id)
        if website_id is not None:
            filters.append(Finding.website_id == website_id)
        if impact is not None:
            filters.append(Finding.impact == impact)
        if review_status is not None:
            filters.append(Finding.review_status == review_status)
        if rule_id is not None:
            filters.append(Finding.rule_id == rule_id)

        count_stmt = select(func.count(Finding.id)).where(*filters)
        total = int((await self._session.scalar(count_stmt)) or 0)

        stmt = (
            select(Finding)
            .where(*filters)
            .order_by(Finding.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.scalars(stmt)).all()
        return list(rows), total
