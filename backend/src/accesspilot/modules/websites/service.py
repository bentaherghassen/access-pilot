"""Application service for website registration, authorization, and target validation."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import utc_now
from accesspilot.core.errors import (
    AuthorizationError,
    ConflictError,
    NotFoundError,
    ValidationAppError,
)
from accesspilot.core.pagination import PaginatedResponse, PaginationParams
from accesspilot.core.security import generate_opaque_token
from accesspilot.modules.organizations.dependencies import OrganizationContext
from accesspilot.modules.projects.repository import ProjectRepository
from accesspilot.modules.websites.models import AuthorizationStatus, Website
from accesspilot.modules.websites.repository import WebsiteRepository
from accesspilot.modules.websites.schemas import (
    ValidateTargetResponse,
    WebsiteAuthorizationConfirmRequest,
    WebsiteCreateRequest,
    WebsiteResponse,
    WebsiteUpdateRequest,
)
from accesspilot.modules.websites.url_validator import UrlPolicyValidator


class WebsiteService:
    """Use cases for registering and governing authorized crawl targets."""

    def __init__(
        self,
        *,
        session: AsyncSession,
        url_validator: UrlPolicyValidator,
    ) -> None:
        self._session = session
        self._url_validator = url_validator
        self._websites = WebsiteRepository(session)
        self._projects = ProjectRepository(session)

    async def create_website(
        self,
        ctx: OrganizationContext,
        payload: WebsiteCreateRequest,
    ) -> Website:
        project = await self._projects.get_by_id(
            ctx.organization.id, payload.project_id
        )
        if project is None:
            raise NotFoundError("Project not found.")

        validated = await self._url_validator.validate_base_url(payload.base_url)

        existing = await self._websites.get_by_project_and_url(
            ctx.organization.id,
            project.id,
            validated.base_url,
        )
        if existing is not None:
            raise ConflictError(
                "This website URL is already registered in the selected project.",
                code="WEBSITE_ALREADY_EXISTS",
            )

        policy = payload.crawl_policy
        website = Website(
            organization_id=ctx.organization.id,
            project_id=project.id,
            name=payload.name.strip(),
            base_url=validated.base_url,
            canonical_host=validated.host,
            authorization_status=AuthorizationStatus.PENDING.value,
            verification_token=f"accesspilot-verify-{generate_opaque_token()[:24]}",
            max_pages=policy.max_pages,
            max_depth=policy.max_depth,
            max_concurrency=policy.max_concurrency,
            request_timeout_seconds=policy.request_timeout_seconds,
            max_duration_seconds=policy.max_duration_seconds,
            allowed_path_prefixes=policy.allowed_path_prefixes,
            excluded_path_prefixes=policy.excluded_path_prefixes,
            respect_robots_txt=policy.respect_robots_txt,
        )
        self._websites.add(website)
        await self._session.commit()
        await self._session.refresh(website)
        return website

    async def list_websites(
        self,
        ctx: OrganizationContext,
        pagination: PaginationParams,
        *,
        project_id: uuid.UUID | None = None,
    ) -> PaginatedResponse[WebsiteResponse]:
        if project_id is not None:
            project = await self._projects.get_by_id(ctx.organization.id, project_id)
            if project is None:
                raise NotFoundError("Project not found.")

        rows, total = await self._websites.list_for_organization(
            ctx.organization.id,
            project_id=project_id,
            offset=pagination.offset,
            limit=pagination.page_size,
        )
        return PaginatedResponse.create(
            items=[WebsiteResponse.model_validate(item) for item in rows],
            total=total,
            page=pagination.page,
            page_size=pagination.page_size,
        )

    async def get_website(
        self,
        ctx: OrganizationContext,
        website_id: uuid.UUID,
    ) -> Website:
        website = await self._websites.get_by_id(ctx.organization.id, website_id)
        if website is None:
            raise NotFoundError("Website not found.")
        return website

    async def update_website(
        self,
        ctx: OrganizationContext,
        website_id: uuid.UUID,
        payload: WebsiteUpdateRequest,
    ) -> Website:
        website = await self.get_website(ctx, website_id)
        if payload.name is not None:
            website.name = payload.name.strip()
        if payload.max_pages is not None:
            website.max_pages = payload.max_pages
        if payload.max_depth is not None:
            website.max_depth = payload.max_depth
        if payload.max_concurrency is not None:
            website.max_concurrency = payload.max_concurrency
        if payload.request_timeout_seconds is not None:
            website.request_timeout_seconds = payload.request_timeout_seconds
        if payload.max_duration_seconds is not None:
            website.max_duration_seconds = payload.max_duration_seconds
        if payload.allowed_path_prefixes is not None:
            website.allowed_path_prefixes = payload.allowed_path_prefixes
        if payload.excluded_path_prefixes is not None:
            website.excluded_path_prefixes = payload.excluded_path_prefixes
        if payload.respect_robots_txt is not None:
            website.respect_robots_txt = payload.respect_robots_txt

        await self._session.commit()
        await self._session.refresh(website)
        return website

    async def confirm_authorization(
        self,
        ctx: OrganizationContext,
        website_id: uuid.UUID,
        payload: WebsiteAuthorizationConfirmRequest,
    ) -> Website:
        if not payload.confirmed_authorized:
            raise ValidationAppError(
                "You must explicitly confirm ownership or written authorization to test this site.",
                code="AUTHORIZATION_CONFIRMATION_REQUIRED",
            )

        if ctx.user is None:
            raise AuthorizationError(
                "User authentication is required to confirm website authorization."
            )
        website = await self.get_website(ctx, website_id)
        website.authorization_status = AuthorizationStatus.CONFIRMED.value
        website.verification_method = payload.verification_method.value
        website.authorized_by_user_id = ctx.user.id
        website.authorized_at = utc_now()
        website.authorization_note = (
            payload.authorization_note.strip() if payload.authorization_note else None
        )
        await self._session.commit()
        await self._session.refresh(website)
        return website

    async def revoke_authorization(
        self,
        ctx: OrganizationContext,
        website_id: uuid.UUID,
    ) -> Website:
        website = await self.get_website(ctx, website_id)
        website.authorization_status = AuthorizationStatus.REVOKED.value
        await self._session.commit()
        await self._session.refresh(website)
        return website

    async def validate_target_url(
        self,
        ctx: OrganizationContext,
        website_id: uuid.UUID,
        raw_url: str,
    ) -> ValidateTargetResponse:
        website = await self.get_website(ctx, website_id)
        validated = await self._url_validator.validate_crawl_target(
            raw_url,
            allowed_host=website.canonical_host,
            allowed_path_prefixes=website.allowed_path_prefixes,
            excluded_path_prefixes=website.excluded_path_prefixes,
        )
        return ValidateTargetResponse(
            normalized_url=validated.normalized_url,
            host=validated.host,
            port=validated.port,
            path=validated.path,
            resolved_ips=list(validated.resolved_ips),
        )

    async def delete_website(
        self,
        ctx: OrganizationContext,
        website_id: uuid.UUID,
    ) -> None:
        website = await self.get_website(ctx, website_id)
        await self._websites.delete(website)
        await self._session.commit()
