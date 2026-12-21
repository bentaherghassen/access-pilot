"""Database repository for editable email templates and delivery logs."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.modules.emails.models import EmailDeliveryLog, EmailTemplate
from accesspilot.modules.organizations.models import Membership


class EmailTemplateRepository:
    """Data access layer for organization email templates and delivery audit logs."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_org_template(
        self,
        organization_id: uuid.UUID | None,
        template_key: str,
    ) -> EmailTemplate | None:
        if organization_id is None:
            stmt = select(EmailTemplate).where(
                EmailTemplate.organization_id.is_(None),
                EmailTemplate.template_key == template_key,
            )
        else:
            stmt = select(EmailTemplate).where(
                EmailTemplate.organization_id == organization_id,
                EmailTemplate.template_key == template_key,
            )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_org_templates(
        self, organization_id: uuid.UUID
    ) -> dict[str, EmailTemplate]:
        stmt = select(EmailTemplate).where(
            EmailTemplate.organization_id == organization_id
        )
        result = await self._session.execute(stmt)
        return {row.template_key: row for row in result.scalars().all()}

    async def resolve_effective_template(
        self,
        template_key: str,
        *,
        organization_id: uuid.UUID | None = None,
        user_id: uuid.UUID | None = None,
    ) -> tuple[EmailTemplate | None, uuid.UUID | None]:
        """Find the highest-priority active customized template and associated org ID."""
        if organization_id is not None:
            org_tpl = await self.get_org_template(organization_id, template_key)
            if org_tpl is not None and org_tpl.is_active:
                return org_tpl, organization_id
            return None, organization_id

        resolved_org_id: uuid.UUID | None = None
        if user_id is not None:
            org_ids_stmt = (
                select(Membership.organization_id)
                .where(Membership.user_id == user_id)
                .order_by(Membership.created_at.asc())
            )
            org_ids = list((await self._session.execute(org_ids_stmt)).scalars().all())
            if org_ids:
                resolved_org_id = org_ids[0]
                stmt = (
                    select(EmailTemplate)
                    .where(
                        EmailTemplate.organization_id.in_(org_ids),
                        EmailTemplate.template_key == template_key,
                        EmailTemplate.is_active.is_(True),
                    )
                    .order_by(EmailTemplate.updated_at.desc())
                    .limit(1)
                )
                matched = (await self._session.execute(stmt)).scalar_one_or_none()
                if matched is not None:
                    return matched, matched.organization_id

        global_tpl = await self.get_org_template(None, template_key)
        if global_tpl is not None and global_tpl.is_active:
            return global_tpl, resolved_org_id

        return None, resolved_org_id

    def add_template(self, template: EmailTemplate) -> None:
        self._session.add(template)

    async def delete_template(self, template: EmailTemplate) -> None:
        await self._session.delete(template)

    def add_delivery_log(self, log: EmailDeliveryLog) -> None:
        self._session.add(log)

    async def list_delivery_logs(
        self,
        organization_id: uuid.UUID,
        *,
        offset: int,
        limit: int,
    ) -> tuple[list[EmailDeliveryLog], int]:
        where_clause = EmailDeliveryLog.organization_id == organization_id
        total_stmt = select(func.count(EmailDeliveryLog.id)).where(where_clause)
        total = int((await self._session.execute(total_stmt)).scalar_one())

        rows_stmt = (
            select(EmailDeliveryLog)
            .where(where_clause)
            .order_by(EmailDeliveryLog.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = list((await self._session.execute(rows_stmt)).scalars().all())
        return rows, total
