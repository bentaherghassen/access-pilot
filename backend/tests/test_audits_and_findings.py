"""Tests for audit orchestration, crawl budgets, normalization, triage, and isolation."""

import uuid

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from accesspilot.modules.audits.engine import (
    AxeNodeInput,
    AxeRuleInput,
    AxeScanPayload,
    PageScanOutput,
)
from accesspilot.modules.audits.worker import CrawlCoordinator
from accesspilot.modules.websites.url_validator import (
    UrlPolicyValidator,
    ValidatedTarget,
)
from tests.conftest import (
    RecordingAuditDispatcher,
    RecordingEmailDispatcher,
    auth_headers,
    register_user,
)


class StubAuditRunner:
    """Deterministic browser runner returning controlled page scan outputs."""

    def __init__(self, pages: dict[str, PageScanOutput]) -> None:
        self._pages = pages

    async def scan_page(
        self,
        target: ValidatedTarget,
        *,
        timeout_seconds: int,
        viewport: tuple[int, int],
    ) -> PageScanOutput:
        _ = (timeout_seconds, viewport)
        if target.normalized_url in self._pages:
            return self._pages[target.normalized_url]
        return PageScanOutput(http_status=200, page_title="Default Page")


async def _setup_org_project_site(
    client: AsyncClient,
    token: str,
    *,
    org_name: str,
    base_url: str = "https://example.com",
    confirm: bool = True,
    max_pages: int = 10,
    max_depth: int = 2,
) -> tuple[str, str, str]:
    org = (
        await client.post(
            "/api/v1/organizations",
            headers=auth_headers(token),
            json={"name": org_name},
        )
    ).json()
    org_id = org["id"]
    proj = (
        await client.post(
            "/api/v1/projects",
            headers=auth_headers(token, organization_id=org_id),
            json={"name": f"{org_name} Project"},
        )
    ).json()
    site = (
        await client.post(
            "/api/v1/websites",
            headers=auth_headers(token, organization_id=org_id),
            json={
                "project_id": proj["id"],
                "name": "Target Site",
                "base_url": base_url,
                "crawl_policy": {"max_pages": max_pages, "max_depth": max_depth},
            },
        )
    ).json()
    if confirm:
        confirm_resp = await client.post(
            f"/api/v1/websites/{site['id']}/confirm-authorization",
            headers=auth_headers(token, organization_id=org_id),
            json={"confirmed_authorized": True, "verification_method": "attestation"},
        )
        assert confirm_resp.status_code == 200
    return org_id, proj["id"], site["id"]


async def test_audit_requires_confirmed_website_authorization(
    client: AsyncClient,
    audit_dispatcher: RecordingAuditDispatcher,
) -> None:
    user = await register_user(client, email="audit-gate@example.com")
    token = user["tokens"]["access_token"]
    org_id, _, site_id = await _setup_org_project_site(
        client,
        token,
        org_name="Unconfirmed Org",
        confirm=False,
    )

    blocked = await client.post(
        "/api/v1/audits",
        headers=auth_headers(token, organization_id=org_id),
        json={"website_id": site_id},
    )
    assert blocked.status_code == 403
    assert blocked.json()["error"]["code"] == "WEBSITE_NOT_AUTHORIZED"
    assert audit_dispatcher.enqueued == []


async def test_full_audit_crawl_normalization_triage_and_coverage_disclaimer(
    client: AsyncClient,
    db_session_factory: async_sessionmaker[AsyncSession],
    url_validator: UrlPolicyValidator,
    audit_dispatcher: RecordingAuditDispatcher,
) -> None:
    owner = await register_user(client, email="audit-owner@example.com")
    token = owner["tokens"]["access_token"]
    org_id, _, site_id = await _setup_org_project_site(
        client,
        token,
        org_name="Audit Org",
        max_pages=2,
        max_depth=1,
    )

    start_resp = await client.post(
        "/api/v1/audits",
        headers=auth_headers(token, organization_id=org_id),
        json={"website_id": site_id},
    )
    assert start_resp.status_code == 202, start_resp.text
    audit_data = start_resp.json()
    audit_id = audit_data["id"]
    assert audit_data["status"] == "queued"
    assert "do not prove full accessibility" in audit_data["coverage_limitations"]
    assert len(audit_dispatcher.enqueued) == 1

    # Execute the queued audit with a deterministic stub browser runner
    long_html = "<img src='hero.png'>\x00\n" + ("a" * 700)
    runner = StubAuditRunner(
        pages={
            "https://example.com/": PageScanOutput(
                http_status=200,
                page_title="Home",
                discovered_links=(
                    "/about",
                    "/pricing",
                    "https://external.example.org/out",
                ),
                axe_payload=AxeScanPayload(
                    engine_version="axe-core-4.10.2",
                    browser_version="chromium-131.0",
                    passes_count=12,
                    violations=(
                        AxeRuleInput(
                            rule_id="image-alt",
                            impact="critical",
                            description="Images must have alternate text",
                            help_text="Add alt text",
                            help_url="https://dequeuniversity.com/rules/axe/4.10/image-alt",
                            tags=("wcag2a", "wcag111"),
                            nodes=(
                                AxeNodeInput(
                                    target_selectors=("main", "img.hero"),
                                    html=long_html,
                                    failure_summary="Element does not have an alt attribute",
                                ),
                            ),
                        ),
                    ),
                    incomplete=(
                        AxeRuleInput(
                            rule_id="color-contrast",
                            impact="serious",
                            description="Contrast needs manual verification over gradient",
                            help_text="Check text contrast",
                            tags=("wcag2aa", "wcag143"),
                            nodes=(AxeNodeInput(target_selectors=("header", "a.cta")),),
                        ),
                    ),
                ),
            ),
            "https://example.com/about": PageScanOutput(
                http_status=200,
                page_title="About Us",
                discovered_links=(
                    "/team",
                ),  # Depth 2 exceeds max_depth=1, must not be crawled
                axe_payload=AxeScanPayload(
                    engine_version="axe-core-4.10.2",
                    browser_version="chromium-131.0",
                    passes_count=8,
                ),
            ),
        }
    )

    async with db_session_factory() as session:
        coordinator = CrawlCoordinator(
            session=session,
            url_validator=url_validator,
            runner=runner,
        )
        await coordinator.execute_audit(
            organization_id=uuid.UUID(org_id),
            audit_id=uuid.UUID(audit_id),
        )

    # Verify audit summary and page budget enforcement
    audit_after = (
        await client.get(
            f"/api/v1/audits/{audit_id}",
            headers=auth_headers(token, organization_id=org_id),
        )
    ).json()
    assert audit_after["status"] == "completed"
    assert audit_after["engine_version"] == "axe-core-4.10.2"
    assert audit_after["browser_version"] == "chromium-131.0"
    assert audit_after["total_pages_scanned"] == 2
    assert audit_after["total_findings"] == 2
    assert audit_after["critical_count"] == 1
    assert (
        audit_after["serious_count"] == 0
    )  # color-contrast was incomplete (needs_review)
    assert audit_after["passed_rules_count"] == 20
    assert audit_after["incomplete_rules_count"] == 1

    pages_resp = await client.get(
        f"/api/v1/audits/{audit_id}/pages",
        headers=auth_headers(token, organization_id=org_id),
    )
    assert pages_resp.status_code == 200
    assert pages_resp.json()["total"] == 2

    # Check findings, evidence sanitization, and filtering
    findings_resp = await client.get(
        "/api/v1/findings",
        headers=auth_headers(token, organization_id=org_id),
        params={"audit_id": audit_id, "impact": "critical"},
    )
    assert findings_resp.status_code == 200
    assert findings_resp.json()["total"] == 1
    finding = findings_resp.json()["items"][0]
    assert finding["rule_id"] == "image-alt"
    assert finding["result_category"] == "automated_violation"
    assert finding["target_selector"] == "main > img.hero"
    assert len(finding["evidence"]) == 1
    snippet = finding["evidence"][0]["html_snippet"]
    assert "\x00" not in snippet
    assert len(snippet) <= 500

    # Triage & assign finding to self
    triage_resp = await client.patch(
        f"/api/v1/findings/{finding['id']}",
        headers=auth_headers(token, organization_id=org_id),
        json={
            "review_status": "in_progress",
            "assigned_to_user_id": owner["user"]["id"],
        },
    )
    assert triage_resp.status_code == 200
    assert triage_resp.json()["review_status"] == "in_progress"
    assert triage_resp.json()["assigned_to_user_id"] == owner["user"]["id"]

    # Cannot assign finding to a user outside the organization
    outsider = await register_user(client, email="outsider-assign@example.com")
    bad_assign = await client.patch(
        f"/api/v1/findings/{finding['id']}",
        headers=auth_headers(token, organization_id=org_id),
        json={"assigned_to_user_id": outsider["user"]["id"]},
    )
    assert bad_assign.status_code == 422
    assert bad_assign.json()["error"]["code"] == "INVALID_ASSIGNEE"


async def test_crawl_rejects_prohibited_redirect_chain_and_revoked_authorization(
    client: AsyncClient,
    db_session_factory: async_sessionmaker[AsyncSession],
    url_validator: UrlPolicyValidator,
) -> None:
    owner = await register_user(client, email="redir-owner@example.com")
    token = owner["tokens"]["access_token"]
    org_id, _, site_id = await _setup_org_project_site(
        client, token, org_name="Redir Org"
    )

    audit_id = (
        await client.post(
            "/api/v1/audits",
            headers=auth_headers(token, organization_id=org_id),
            json={"website_id": site_id},
        )
    ).json()["id"]

    # Runner reports a redirect to cloud metadata IP
    runner = StubAuditRunner(
        pages={
            "https://example.com/": PageScanOutput(
                http_status=200,
                redirect_chain=("http://169.254.169.254/latest/meta-data/",),
            )
        }
    )

    async with db_session_factory() as session:
        coordinator = CrawlCoordinator(
            session=session,
            url_validator=url_validator,
            runner=runner,
        )
        await coordinator.execute_audit(
            organization_id=uuid.UUID(org_id),
            audit_id=uuid.UUID(audit_id),
        )

    audit = (
        await client.get(
            f"/api/v1/audits/{audit_id}",
            headers=auth_headers(token, organization_id=org_id),
        )
    ).json()
    assert audit["status"] == "failed"
    assert audit["total_pages_scanned"] == 0
    assert audit["total_findings"] == 0

    # Queue another audit then revoke authorization before worker runs
    audit2_id = (
        await client.post(
            "/api/v1/audits",
            headers=auth_headers(token, organization_id=org_id),
            json={"website_id": site_id},
        )
    ).json()["id"]
    await client.post(
        f"/api/v1/websites/{site_id}/revoke-authorization",
        headers=auth_headers(token, organization_id=org_id),
    )

    async with db_session_factory() as session:
        coordinator = CrawlCoordinator(
            session=session,
            url_validator=url_validator,
            runner=StubAuditRunner(pages={}),
        )
        await coordinator.execute_audit(
            organization_id=uuid.UUID(org_id),
            audit_id=uuid.UUID(audit2_id),
        )

    audit2 = (
        await client.get(
            f"/api/v1/audits/{audit2_id}",
            headers=auth_headers(token, organization_id=org_id),
        )
    ).json()
    assert audit2["status"] == "failed"
    assert "authorization is not confirmed" in audit2["error_summary"]


async def test_audit_and_finding_rbac_and_cross_tenant_isolation(
    client: AsyncClient,
    db_session_factory: async_sessionmaker[AsyncSession],
    url_validator: UrlPolicyValidator,
    email_dispatcher: RecordingEmailDispatcher,
) -> None:
    owner_a = await register_user(client, email="audita@example.com")
    viewer_a = await register_user(client, email="viewera@example.com")
    owner_b = await register_user(client, email="auditb@example.com")

    token_a = owner_a["tokens"]["access_token"]
    token_viewer = viewer_a["tokens"]["access_token"]
    token_b = owner_b["tokens"]["access_token"]

    org_a_id, _, site_a_id = await _setup_org_project_site(
        client, token_a, org_name="Org A"
    )
    org_b_id, _, _ = await _setup_org_project_site(client, token_b, org_name="Org B")

    await client.post(
        f"/api/v1/organizations/{org_a_id}/invitations",
        headers=auth_headers(token_a),
        json={"email": "viewera@example.com", "role": "viewer"},
    )
    invite_token = next(
        m for m in email_dispatcher.sent if m.kind == "invitation"
    ).raw_token
    await client.post(
        "/api/v1/organizations/invitations/accept",
        headers=auth_headers(token_viewer),
        json={"token": invite_token},
    )

    audit_a = (
        await client.post(
            "/api/v1/audits",
            headers=auth_headers(token_a, organization_id=org_a_id),
            json={"website_id": site_a_id},
        )
    ).json()
    audit_a_id = audit_a["id"]
    crawl_a_id = audit_a["crawl_job_id"]

    # Execute audit A to populate a finding
    runner = StubAuditRunner(
        pages={
            "https://example.com/": PageScanOutput(
                http_status=200,
                axe_payload=AxeScanPayload(
                    violations=(
                        AxeRuleInput(
                            rule_id="label",
                            impact="serious",
                            description="Form element missing label",
                            help_text="Add a label",
                            nodes=(AxeNodeInput(target_selectors=("input#email",)),),
                        ),
                    )
                ),
            )
        }
    )
    async with db_session_factory() as session:
        await CrawlCoordinator(
            session=session,
            url_validator=url_validator,
            runner=runner,
        ).execute_audit(
            organization_id=uuid.UUID(org_a_id),
            audit_id=uuid.UUID(audit_a_id),
        )

    finding_id = (
        await client.get(
            "/api/v1/findings",
            headers=auth_headers(token_a, organization_id=org_a_id),
        )
    ).json()["items"][0]["id"]

    # Viewer A can read audit, crawl job, and finding, but CANNOT start/cancel/triage
    assert (
        await client.get(
            f"/api/v1/audits/{audit_a_id}",
            headers=auth_headers(token_viewer, organization_id=org_a_id),
        )
    ).status_code == 200
    assert (
        await client.get(
            f"/api/v1/crawl-jobs/{crawl_a_id}",
            headers=auth_headers(token_viewer, organization_id=org_a_id),
        )
    ).status_code == 200
    assert (
        await client.get(
            f"/api/v1/findings/{finding_id}",
            headers=auth_headers(token_viewer, organization_id=org_a_id),
        )
    ).status_code == 200
    assert (
        await client.post(
            "/api/v1/audits",
            headers=auth_headers(token_viewer, organization_id=org_a_id),
            json={"website_id": site_a_id},
        )
    ).status_code == 403
    assert (
        await client.patch(
            f"/api/v1/findings/{finding_id}",
            headers=auth_headers(token_viewer, organization_id=org_a_id),
            json={"review_status": "resolved"},
        )
    ).status_code == 403

    # Tenant B cannot access any of Org A's audits, pages, crawl jobs, or findings
    assert (
        await client.get(
            f"/api/v1/audits/{audit_a_id}",
            headers=auth_headers(token_b, organization_id=org_b_id),
        )
    ).status_code == 404
    assert (
        await client.get(
            f"/api/v1/audits/{audit_a_id}/pages",
            headers=auth_headers(token_b, organization_id=org_b_id),
        )
    ).status_code == 404
    assert (
        await client.post(
            f"/api/v1/audits/{audit_a_id}/cancel",
            headers=auth_headers(token_b, organization_id=org_b_id),
        )
    ).status_code == 404
    assert (
        await client.get(
            f"/api/v1/crawl-jobs/{crawl_a_id}",
            headers=auth_headers(token_b, organization_id=org_b_id),
        )
    ).status_code == 404
    assert (
        await client.get(
            f"/api/v1/findings/{finding_id}",
            headers=auth_headers(token_b, organization_id=org_b_id),
        )
    ).status_code == 404
    assert (
        await client.patch(
            f"/api/v1/findings/{finding_id}",
            headers=auth_headers(token_b, organization_id=org_b_id),
            json={"review_status": "false_positive"},
        )
    ).status_code == 404
