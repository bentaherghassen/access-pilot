"""Negative cross-tenant isolation and header-scoping security tests."""

import uuid

from fastapi import Depends
from httpx import AsyncClient

from accesspilot.modules.organizations.dependencies import (
    OrganizationContext,
    require_header_permission,
)
from accesspilot.modules.organizations.permissions import Permission
from tests.conftest import RecordingEmailDispatcher, auth_headers, register_user


async def test_cross_tenant_access_denied_without_existence_leak(
    client: AsyncClient,
    email_dispatcher: RecordingEmailDispatcher,
) -> None:
    tenant_a = await register_user(client, email="tenanta@example.com")
    tenant_b = await register_user(client, email="tenantb@example.com")
    token_a = tenant_a["tokens"]["access_token"]
    token_b = tenant_b["tokens"]["access_token"]

    org_a = (
        await client.post(
            "/api/v1/organizations",
            headers=auth_headers(token_a),
            json={"name": "Org Alpha"},
        )
    ).json()
    org_b = (
        await client.post(
            "/api/v1/organizations",
            headers=auth_headers(token_b),
            json={"name": "Org Beta"},
        )
    ).json()

    org_b_id = org_b["id"]
    nonexistent_org_id = str(uuid.uuid4())

    # Tenant A cannot read, update, list members/invites, or invite into Org B
    read_foreign = await client.get(
        f"/api/v1/organizations/{org_b_id}",
        headers=auth_headers(token_a),
    )
    read_missing = await client.get(
        f"/api/v1/organizations/{nonexistent_org_id}",
        headers=auth_headers(token_a),
    )
    assert read_foreign.status_code == 403
    assert read_missing.status_code == 403
    assert read_foreign.json()["error"]["code"] == read_missing.json()["error"]["code"]
    assert (
        read_foreign.json()["error"]["message"]
        == read_missing.json()["error"]["message"]
    )

    assert (
        await client.patch(
            f"/api/v1/organizations/{org_b_id}",
            headers=auth_headers(token_a),
            json={"name": "Tampered"},
        )
    ).status_code == 403

    assert (
        await client.get(
            f"/api/v1/organizations/{org_b_id}/memberships",
            headers=auth_headers(token_a),
        )
    ).status_code == 403

    assert (
        await client.get(
            f"/api/v1/organizations/{org_b_id}/invitations",
            headers=auth_headers(token_a),
        )
    ).status_code == 403

    assert (
        await client.post(
            f"/api/v1/organizations/{org_b_id}/invitations",
            headers=auth_headers(token_a),
            json={"email": "spy@example.com", "role": "admin"},
        )
    ).status_code == 403

    # Tenant A's organization list never contains Org B
    listed_a = await client.get("/api/v1/organizations", headers=auth_headers(token_a))
    assert [o["id"] for o in listed_a.json()["items"]] == [org_a["id"]]

    # Even if Tenant B creates an invitation, Tenant A cannot revoke it
    inv_b = await client.post(
        f"/api/v1/organizations/{org_b_id}/invitations",
        headers=auth_headers(token_b),
        json={"email": "invited@example.com", "role": "member"},
    )
    assert inv_b.status_code == 201
    assert (
        await client.delete(
            f"/api/v1/organizations/{org_b_id}/invitations/{inv_b.json()['id']}",
            headers=auth_headers(token_a),
        )
    ).status_code == 403
    assert len([m for m in email_dispatcher.sent if m.kind == "invitation"]) == 1


async def test_removed_member_immediately_loses_access(
    client: AsyncClient,
    email_dispatcher: RecordingEmailDispatcher,
) -> None:
    owner = await register_user(client, email="owner-rem@example.com")
    member = await register_user(client, email="member-rem@example.com")
    owner_token = owner["tokens"]["access_token"]
    member_token = member["tokens"]["access_token"]

    org = (
        await client.post(
            "/api/v1/organizations",
            headers=auth_headers(owner_token),
            json={"name": "Removal Test Org"},
        )
    ).json()
    org_id = org["id"]

    await client.post(
        f"/api/v1/organizations/{org_id}/invitations",
        headers=auth_headers(owner_token),
        json={"email": "member-rem@example.com", "role": "member"},
    )
    invite_token = next(
        m for m in email_dispatcher.sent if m.kind == "invitation"
    ).raw_token
    membership = (
        await client.post(
            "/api/v1/organizations/invitations/accept",
            headers=auth_headers(member_token),
            json={"token": invite_token},
        )
    ).json()

    # Member currently has access
    assert (
        await client.get(
            f"/api/v1/organizations/{org_id}", headers=auth_headers(member_token)
        )
    ).status_code == 200

    # Owner removes member
    delete_resp = await client.delete(
        f"/api/v1/organizations/{org_id}/memberships/{membership['id']}",
        headers=auth_headers(owner_token),
    )
    assert delete_resp.status_code == 204

    # Member is immediately denied
    assert (
        await client.get(
            f"/api/v1/organizations/{org_id}", headers=auth_headers(member_token)
        )
    ).status_code == 403


async def test_header_org_context_enforces_membership_and_permission(
    app,
    client: AsyncClient,
) -> None:
    @app.get("/api/v1/_test/scoped-projects")
    async def _scoped_probe(
        ctx: OrganizationContext = Depends(
            require_header_permission(Permission.PROJECT_WRITE)
        ),
    ) -> dict[str, str]:
        return {"org_id": str(ctx.organization.id), "role": ctx.role.value}

    user_a = await register_user(client, email="headera@example.com")
    user_b = await register_user(client, email="headerb@example.com")
    token_a = user_a["tokens"]["access_token"]
    token_b = user_b["tokens"]["access_token"]

    org_a = (
        await client.post(
            "/api/v1/organizations",
            headers=auth_headers(token_a),
            json={"name": "Header Org A"},
        )
    ).json()

    # Missing header -> 422
    assert (
        await client.get("/api/v1/_test/scoped-projects", headers=auth_headers(token_a))
    ).status_code == 422

    # Invalid UUID -> 422
    assert (
        await client.get(
            "/api/v1/_test/scoped-projects",
            headers=auth_headers(token_a, organization_id="not-a-uuid"),
        )
    ).status_code == 422

    # Foreign user spoofing Org A header -> 403
    assert (
        await client.get(
            "/api/v1/_test/scoped-projects",
            headers=auth_headers(token_b, organization_id=org_a["id"]),
        )
    ).status_code == 403

    # Legitimate member succeeds
    ok = await client.get(
        "/api/v1/_test/scoped-projects",
        headers=auth_headers(token_a, organization_id=org_a["id"]),
    )
    assert ok.status_code == 200
    assert ok.json()["org_id"] == org_a["id"]
