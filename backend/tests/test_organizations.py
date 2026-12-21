"""Tests for organizations, memberships, invitations, and role-based permissions."""

from httpx import AsyncClient

from tests.conftest import RecordingEmailDispatcher, auth_headers, register_user


async def _create_org(
    client: AsyncClient,
    token: str,
    *,
    name: str,
    slug: str | None = None,
) -> dict:
    payload: dict[str, str] = {"name": name}
    if slug is not None:
        payload["slug"] = slug
    resp = await client.post(
        "/api/v1/organizations",
        headers=auth_headers(token),
        json=payload,
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


async def test_create_list_update_organization(client: AsyncClient) -> None:
    owner = await register_user(client, email="owner@example.com")
    token = owner["tokens"]["access_token"]

    org = await _create_org(client, token, name="Acme Accessibility", slug="acme-a11y")
    assert org["role"] == "owner"
    assert org["slug"] == "acme-a11y"

    # Duplicate explicit slug fails
    dup = await client.post(
        "/api/v1/organizations",
        headers=auth_headers(token),
        json={"name": "Acme Two", "slug": "acme-a11y"},
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "ORGANIZATION_SLUG_CONFLICT"

    # List returns paginated orgs
    listed = await client.get("/api/v1/organizations", headers=auth_headers(token))
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    assert listed.json()["items"][0]["id"] == org["id"]

    # Update org name
    updated = await client.patch(
        f"/api/v1/organizations/{org['id']}",
        headers=auth_headers(token),
        json={"name": "Acme Accessibility Inc."},
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Acme Accessibility Inc."


async def test_invitation_lifecycle_and_rbac_enforcement(
    client: AsyncClient,
    email_dispatcher: RecordingEmailDispatcher,
) -> None:
    owner = await register_user(client, email="orgowner@example.com")
    owner_token = owner["tokens"]["access_token"]
    org = await _create_org(client, owner_token, name="Beta Org")
    org_id = org["id"]

    viewer = await register_user(client, email="viewer@example.com")
    viewer_token = viewer["tokens"]["access_token"]

    other = await register_user(client, email="stranger@example.com")
    other_token = other["tokens"]["access_token"]

    # Invite viewer
    invite_resp = await client.post(
        f"/api/v1/organizations/{org_id}/invitations",
        headers=auth_headers(owner_token),
        json={"email": "viewer@example.com", "role": "viewer"},
    )
    assert invite_resp.status_code == 201
    invite_tokens = [m for m in email_dispatcher.sent if m.kind == "invitation"]
    assert len(invite_tokens) == 1
    raw_invite = invite_tokens[0].raw_token

    # Stranger with different email cannot accept viewer's invitation
    wrong_accept = await client.post(
        "/api/v1/organizations/invitations/accept",
        headers=auth_headers(other_token),
        json={"token": raw_invite},
    )
    assert wrong_accept.status_code == 403

    # Viewer accepts invitation
    accept = await client.post(
        "/api/v1/organizations/invitations/accept",
        headers=auth_headers(viewer_token),
        json={"token": raw_invite},
    )
    assert accept.status_code == 200
    assert accept.json()["role"] == "viewer"
    viewer_membership_id = accept.json()["id"]

    # Viewer can read org & memberships
    assert (
        await client.get(
            f"/api/v1/organizations/{org_id}", headers=auth_headers(viewer_token)
        )
    ).status_code == 200
    memberships = await client.get(
        f"/api/v1/organizations/{org_id}/memberships",
        headers=auth_headers(viewer_token),
    )
    assert memberships.status_code == 200
    assert memberships.json()["total"] == 2

    # Viewer CANNOT update org, invite users, or change membership roles
    assert (
        await client.patch(
            f"/api/v1/organizations/{org_id}",
            headers=auth_headers(viewer_token),
            json={"name": "Hacked"},
        )
    ).status_code == 403
    assert (
        await client.post(
            f"/api/v1/organizations/{org_id}/invitations",
            headers=auth_headers(viewer_token),
            json={"email": "x@example.com", "role": "member"},
        )
    ).status_code == 403
    assert (
        await client.patch(
            f"/api/v1/organizations/{org_id}/memberships/{viewer_membership_id}",
            headers=auth_headers(viewer_token),
            json={"role": "admin"},
        )
    ).status_code == 403

    # Owner promotes viewer -> admin
    promote = await client.patch(
        f"/api/v1/organizations/{org_id}/memberships/{viewer_membership_id}",
        headers=auth_headers(owner_token),
        json={"role": "admin"},
    )
    assert promote.status_code == 200
    assert promote.json()["role"] == "admin"

    # Admin CANNOT invite an owner or demote the owner
    admin_invite_owner = await client.post(
        f"/api/v1/organizations/{org_id}/invitations",
        headers=auth_headers(viewer_token),
        json={"email": "newowner@example.com", "role": "owner"},
    )
    assert admin_invite_owner.status_code == 403

    owner_membership_id = next(
        m["id"]
        for m in memberships.json()["items"]
        if m["user_email"] == "orgowner@example.com"
    )
    admin_demote_owner = await client.patch(
        f"/api/v1/organizations/{org_id}/memberships/{owner_membership_id}",
        headers=auth_headers(viewer_token),
        json={"role": "viewer"},
    )
    assert admin_demote_owner.status_code == 403

    # Last owner cannot demote or remove themselves
    last_owner_demote = await client.patch(
        f"/api/v1/organizations/{org_id}/memberships/{owner_membership_id}",
        headers=auth_headers(owner_token),
        json={"role": "admin"},
    )
    assert last_owner_demote.status_code == 400
    assert last_owner_demote.json()["error"]["code"] == "LAST_OWNER"

    last_owner_delete = await client.delete(
        f"/api/v1/organizations/{org_id}/memberships/{owner_membership_id}",
        headers=auth_headers(owner_token),
    )
    assert last_owner_delete.status_code == 400
    assert last_owner_delete.json()["error"]["code"] == "LAST_OWNER"


async def test_revoke_invitation_prevents_acceptance(
    client: AsyncClient,
    email_dispatcher: RecordingEmailDispatcher,
) -> None:
    owner = await register_user(client, email="revowner@example.com")
    owner_token = owner["tokens"]["access_token"]
    org = await _create_org(client, owner_token, name="Revoke Org")
    org_id = org["id"]

    invitee = await register_user(client, email="invitee@example.com")
    invitee_token = invitee["tokens"]["access_token"]

    inv = await client.post(
        f"/api/v1/organizations/{org_id}/invitations",
        headers=auth_headers(owner_token),
        json={"email": "invitee@example.com", "role": "member"},
    )
    assert inv.status_code == 201
    inv_id = inv.json()["id"]
    raw_token = next(
        m for m in email_dispatcher.sent if m.kind == "invitation"
    ).raw_token

    revoke = await client.delete(
        f"/api/v1/organizations/{org_id}/invitations/{inv_id}",
        headers=auth_headers(owner_token),
    )
    assert revoke.status_code == 204

    accept = await client.post(
        "/api/v1/organizations/invitations/accept",
        headers=auth_headers(invitee_token),
        json={"token": raw_token},
    )
    assert accept.status_code == 400
    assert accept.json()["error"]["code"] == "INVALID_INVITATION"
