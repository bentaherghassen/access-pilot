"""Tests for projects, websites, authorization confirmation, RBAC, and tenant isolation."""

from httpx import AsyncClient

from tests.conftest import RecordingEmailDispatcher, auth_headers, register_user


async def _create_org(client: AsyncClient, token: str, *, name: str) -> dict:
    resp = await client.post(
        "/api/v1/organizations",
        headers=auth_headers(token),
        json={"name": name},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


async def test_projects_and_websites_lifecycle_with_authorization(
    client: AsyncClient,
) -> None:
    owner = await register_user(client, email="proj-owner@example.com")
    token = owner["tokens"]["access_token"]
    org = await _create_org(client, token, name="Web Org")
    org_id = org["id"]

    # Create project
    proj_resp = await client.post(
        "/api/v1/projects",
        headers=auth_headers(token, organization_id=org_id),
        json={
            "name": "Marketing Sites",
            "slug": "marketing",
            "description": "Public web",
        },
    )
    assert proj_resp.status_code == 201
    proj_id = proj_resp.json()["id"]

    # Duplicate slug in same org fails
    dup_proj = await client.post(
        "/api/v1/projects",
        headers=auth_headers(token, organization_id=org_id),
        json={"name": "Marketing Two", "slug": "marketing"},
    )
    assert dup_proj.status_code == 409

    # Prohibited SSRF URL rejected on website registration
    bad_site = await client.post(
        "/api/v1/websites",
        headers=auth_headers(token, organization_id=org_id),
        json={
            "project_id": proj_id,
            "name": "Internal Metadata",
            "base_url": "http://internal-rebind.example/",
        },
    )
    assert bad_site.status_code == 422
    assert bad_site.json()["error"]["code"] == "PROHIBITED_NETWORK_DESTINATION"

    # Register valid website
    site_resp = await client.post(
        "/api/v1/websites",
        headers=auth_headers(token, organization_id=org_id),
        json={
            "project_id": proj_id,
            "name": "Example Site",
            "base_url": "https://example.com/ignored-path?x=1",
            "crawl_policy": {
                "max_pages": 50,
                "max_depth": 3,
                "allowed_path_prefixes": ["/docs", "/pricing"],
                "excluded_path_prefixes": ["/docs/draft"],
            },
        },
    )
    assert site_resp.status_code == 201, site_resp.text
    site = site_resp.json()
    site_id = site["id"]
    assert site["base_url"] == "https://example.com"
    assert site["canonical_host"] == "example.com"
    assert site["authorization_status"] == "pending"
    assert site["verification_token"].startswith("accesspilot-verify-")

    # Authorization confirmation requires explicit confirmed_authorized=True
    unconfirmed = await client.post(
        f"/api/v1/websites/{site_id}/confirm-authorization",
        headers=auth_headers(token, organization_id=org_id),
        json={"confirmed_authorized": False, "verification_method": "attestation"},
    )
    assert unconfirmed.status_code == 422

    confirmed = await client.post(
        f"/api/v1/websites/{site_id}/confirm-authorization",
        headers=auth_headers(token, organization_id=org_id),
        json={
            "confirmed_authorized": True,
            "verification_method": "attestation",
            "authorization_note": "Approved by engineering lead.",
        },
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["authorization_status"] == "confirmed"
    assert confirmed.json()["authorized_by_user_id"] == owner["user"]["id"]

    # Validate candidate crawl target against website policy
    valid_target = await client.post(
        f"/api/v1/websites/{site_id}/validate-target",
        headers=auth_headers(token, organization_id=org_id),
        json={"url": "https://example.com/docs/intro"},
    )
    assert valid_target.status_code == 200
    assert valid_target.json()["resolved_ips"] == ["93.184.216.34"]

    excluded_target = await client.post(
        f"/api/v1/websites/{site_id}/validate-target",
        headers=auth_headers(token, organization_id=org_id),
        json={"url": "https://example.com/docs/draft/wip"},
    )
    assert excluded_target.status_code == 422

    # Revoke authorization
    revoked = await client.post(
        f"/api/v1/websites/{site_id}/revoke-authorization",
        headers=auth_headers(token, organization_id=org_id),
    )
    assert revoked.status_code == 200
    assert revoked.json()["authorization_status"] == "revoked"


async def test_viewer_cannot_mutate_projects_or_websites_and_cross_tenant_is_blocked(
    client: AsyncClient,
    email_dispatcher: RecordingEmailDispatcher,
) -> None:
    owner_a = await register_user(client, email="ownera-pw@example.com")
    viewer_a = await register_user(client, email="viewera-pw@example.com")
    owner_b = await register_user(client, email="ownerb-pw@example.com")

    token_a = owner_a["tokens"]["access_token"]
    token_viewer_a = viewer_a["tokens"]["access_token"]
    token_b = owner_b["tokens"]["access_token"]

    org_a = await _create_org(client, token_a, name="Tenant A")
    org_b = await _create_org(client, token_b, name="Tenant B")
    org_a_id = org_a["id"]
    org_b_id = org_b["id"]

    # Invite and accept viewer into Org A
    await client.post(
        f"/api/v1/organizations/{org_a_id}/invitations",
        headers=auth_headers(token_a),
        json={"email": "viewera-pw@example.com", "role": "viewer"},
    )
    invite_token = next(
        m for m in email_dispatcher.sent if m.kind == "invitation"
    ).raw_token
    await client.post(
        "/api/v1/organizations/invitations/accept",
        headers=auth_headers(token_viewer_a),
        json={"token": invite_token},
    )

    # Owner A creates project + website (using same slug "core" allowed across orgs)
    proj_a = (
        await client.post(
            "/api/v1/projects",
            headers=auth_headers(token_a, organization_id=org_a_id),
            json={"name": "Core", "slug": "core"},
        )
    ).json()
    proj_b = (
        await client.post(
            "/api/v1/projects",
            headers=auth_headers(token_b, organization_id=org_b_id),
            json={"name": "Core", "slug": "core"},
        )
    ).json()
    assert proj_a["slug"] == proj_b["slug"] == "core"

    site_a = (
        await client.post(
            "/api/v1/websites",
            headers=auth_headers(token_a, organization_id=org_a_id),
            json={
                "project_id": proj_a["id"],
                "name": "Org A Site",
                "base_url": "https://example.com",
            },
        )
    ).json()

    # Viewer A can read project and website, but CANNOT mutate them
    assert (
        await client.get(
            f"/api/v1/projects/{proj_a['id']}",
            headers=auth_headers(token_viewer_a, organization_id=org_a_id),
        )
    ).status_code == 200
    assert (
        await client.get(
            f"/api/v1/websites/{site_a['id']}",
            headers=auth_headers(token_viewer_a, organization_id=org_a_id),
        )
    ).status_code == 200
    assert (
        await client.post(
            "/api/v1/projects",
            headers=auth_headers(token_viewer_a, organization_id=org_a_id),
            json={"name": "Blocked"},
        )
    ).status_code == 403
    assert (
        await client.post(
            f"/api/v1/websites/{site_a['id']}/confirm-authorization",
            headers=auth_headers(token_viewer_a, organization_id=org_a_id),
            json={"confirmed_authorized": True},
        )
    ).status_code == 403

    # Cross-tenant isolation: Owner B cannot read/update/delete Org A's project or website
    assert (
        await client.get(
            f"/api/v1/projects/{proj_a['id']}",
            headers=auth_headers(token_b, organization_id=org_b_id),
        )
    ).status_code == 404
    assert (
        await client.patch(
            f"/api/v1/projects/{proj_a['id']}",
            headers=auth_headers(token_b, organization_id=org_b_id),
            json={"name": "Stolen"},
        )
    ).status_code == 404
    assert (
        await client.delete(
            f"/api/v1/projects/{proj_a['id']}",
            headers=auth_headers(token_b, organization_id=org_b_id),
        )
    ).status_code == 404

    assert (
        await client.get(
            f"/api/v1/websites/{site_a['id']}",
            headers=auth_headers(token_b, organization_id=org_b_id),
        )
    ).status_code == 404
    assert (
        await client.post(
            f"/api/v1/websites/{site_a['id']}/confirm-authorization",
            headers=auth_headers(token_b, organization_id=org_b_id),
            json={"confirmed_authorized": True},
        )
    ).status_code == 404
    assert (
        await client.post(
            "/api/v1/websites",
            headers=auth_headers(token_b, organization_id=org_b_id),
            json={
                "project_id": proj_a["id"],
                "name": "Cross-tenant attach",
                "base_url": "https://app.example.org",
            },
        )
    ).status_code == 404
