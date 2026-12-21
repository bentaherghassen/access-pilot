"""Tests for organization API keys, scope enforcement, and X-API-Key auth."""

from datetime import timedelta

from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from accesspilot.core.database import utc_now
from accesspilot.modules.api_keys.models import ApiKey
from tests.conftest import RecordingEmailDispatcher, auth_headers, register_user


async def _setup_org_with_member(
    client: AsyncClient,
    email_dispatcher: RecordingEmailDispatcher,
    *,
    owner_email: str,
    member_email: str,
    member_role: str = "member",
) -> tuple[str, str, str]:
    owner = await register_user(client, email=owner_email)
    member = await register_user(client, email=member_email)
    owner_token = owner["tokens"]["access_token"]
    member_token = member["tokens"]["access_token"]

    org = (
        await client.post(
            "/api/v1/organizations",
            headers=auth_headers(owner_token),
            json={"name": "API Keys Test Org"},
        )
    ).json()
    org_id = org["id"]

    await client.post(
        f"/api/v1/organizations/{org_id}/invitations",
        headers=auth_headers(owner_token),
        json={"email": member_email, "role": member_role},
    )
    invite_token = [m for m in email_dispatcher.sent if m.kind == "invitation"][
        -1
    ].raw_token
    await client.post(
        "/api/v1/organizations/invitations/accept",
        headers=auth_headers(member_token),
        json={"token": invite_token},
    )
    return org_id, owner_token, member_token


async def test_api_key_lifecycle_rbac_and_external_auth(
    client: AsyncClient,
    email_dispatcher: RecordingEmailDispatcher,
) -> None:
    org_id, owner_token, member_token = await _setup_org_with_member(
        client,
        email_dispatcher,
        owner_email="key-owner@example.com",
        member_email="key-member@example.com",
        member_role="member",
    )

    # Members cannot list or create API keys
    assert (
        await client.get(
            "/api/v1/api-keys",
            headers=auth_headers(member_token, organization_id=org_id),
        )
    ).status_code == 403
    assert (
        await client.post(
            "/api/v1/api-keys",
            headers=auth_headers(member_token, organization_id=org_id),
            json={
                "name": "Unauthorized Key",
                "scopes": ["audits:read"],
                "expires_in_days": 30,
            },
        )
    ).status_code == 403

    # Owner generates a scoped API key
    create_resp = await client.post(
        "/api/v1/api-keys",
        headers=auth_headers(owner_token, organization_id=org_id),
        json={
            "name": "GitHub Actions CI",
            "scopes": ["audits:read", "websites:read"],
            "expires_in_days": 90,
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    created = create_resp.json()
    plaintext_key = created["plaintext_key"]
    assert plaintext_key.startswith("ap_live_")
    assert created["key_prefix"] == plaintext_key[:12]
    assert created["scopes"] == ["audits:read", "websites:read"]
    assert created["revoked_at"] is None
    assert "key_hash" not in created

    # Listing keys returns metadata without plaintext_key
    list_resp = await client.get(
        "/api/v1/api-keys",
        headers=auth_headers(owner_token, organization_id=org_id),
    )
    assert list_resp.status_code == 200
    items = list_resp.json()["items"]
    assert len(items) == 1
    assert "plaintext_key" not in items[0]
    assert items[0]["last_used_at"] is None

    # External integration authenticates using X-API-Key within granted scopes
    audits_resp = await client.get(
        "/api/v1/audits",
        headers={"X-API-Key": plaintext_key},
    )
    assert audits_resp.status_code == 200

    # last_used_at is recorded
    after_use = await client.get(
        "/api/v1/api-keys",
        headers=auth_headers(owner_token, organization_id=org_id),
    )
    assert after_use.json()["items"][0]["last_used_at"] is not None

    # Least privilege: read-only API key cannot manage API keys or findings:write
    assert (
        await client.get(
            "/api/v1/api-keys",
            headers={"X-API-Key": plaintext_key},
        )
    ).status_code == 403
    assert (
        await client.get(
            "/api/v1/findings",
            headers={"X-API-Key": plaintext_key},
        )
    ).status_code == 403

    # Owner revokes API key
    revoke_resp = await client.delete(
        f"/api/v1/api-keys/{created['id']}",
        headers=auth_headers(owner_token, organization_id=org_id),
    )
    assert revoke_resp.status_code == 204

    # Revoked filter returns it; active filter excludes it
    active_list = await client.get(
        "/api/v1/api-keys?status=active",
        headers=auth_headers(owner_token, organization_id=org_id),
    )
    assert active_list.json()["total"] == 0
    revoked_list = await client.get(
        "/api/v1/api-keys?status=revoked",
        headers=auth_headers(owner_token, organization_id=org_id),
    )
    assert revoked_list.json()["total"] == 1

    # Revoked API key is immediately rejected with 401
    assert (
        await client.get("/api/v1/audits", headers={"X-API-Key": plaintext_key})
    ).status_code == 401


async def test_api_key_tenant_isolation_and_expiration(
    client: AsyncClient,
    db_session_factory: async_sessionmaker[AsyncSession],
) -> None:
    user_a = await register_user(client, email="apikey-a@example.com")
    user_b = await register_user(client, email="apikey-b@example.com")
    token_a = user_a["tokens"]["access_token"]
    token_b = user_b["tokens"]["access_token"]

    org_a = (
        await client.post(
            "/api/v1/organizations",
            headers=auth_headers(token_a),
            json={"name": "Tenant A"},
        )
    ).json()
    org_b = (
        await client.post(
            "/api/v1/organizations",
            headers=auth_headers(token_b),
            json={"name": "Tenant B"},
        )
    ).json()

    created = (
        await client.post(
            "/api/v1/api-keys",
            headers=auth_headers(token_a, organization_id=org_a["id"]),
            json={
                "name": "Tenant A Key",
                "scopes": ["audits:read"],
                "expires_in_days": 30,
            },
        )
    ).json()
    plaintext_key = created["plaintext_key"]

    # Tenant B cannot revoke Tenant A's key
    assert (
        await client.delete(
            f"/api/v1/api-keys/{created['id']}",
            headers=auth_headers(token_b, organization_id=org_b["id"]),
        )
    ).status_code == 404

    # API key cannot be used to spoof a foreign X-Organization-Id
    assert (
        await client.get(
            "/api/v1/audits",
            headers={"X-API-Key": plaintext_key, "X-Organization-Id": org_b["id"]},
        )
    ).status_code == 403

    # Expired key is rejected
    async with db_session_factory() as session:
        await session.execute(
            update(ApiKey)
            .where(ApiKey.key_prefix == created["key_prefix"])
            .values(expires_at=utc_now() - timedelta(minutes=5))
        )
        await session.commit()

    assert (
        await client.get("/api/v1/audits", headers={"X-API-Key": plaintext_key})
    ).status_code == 401


async def test_api_key_rejects_invalid_scopes(client: AsyncClient) -> None:
    owner = await register_user(client, email="scope-owner@example.com")
    token = owner["tokens"]["access_token"]
    org = (
        await client.post(
            "/api/v1/organizations",
            headers=auth_headers(token),
            json={"name": "Scope Validation Org"},
        )
    ).json()

    resp = await client.post(
        "/api/v1/api-keys",
        headers=auth_headers(token, organization_id=org["id"]),
        json={
            "name": "Bad Scope Key",
            "scopes": ["admin:superuser"],
            "expires_in_days": 30,
        },
    )
    assert resp.status_code == 422


async def test_api_key_granular_scopes_and_custom_expiration_date(
    client: AsyncClient,
) -> None:
    owner = await register_user(client, email="granular-owner@example.com")
    token = owner["tokens"]["access_token"]
    org = (
        await client.post(
            "/api/v1/organizations",
            headers=auth_headers(token),
            json={"name": "Granular Scopes Org"},
        )
    ).json()

    # Reject past expiration date
    past_date = (utc_now() - timedelta(days=1)).isoformat()
    assert (
        await client.post(
            "/api/v1/api-keys",
            headers=auth_headers(token, organization_id=org["id"]),
            json={
                "name": "Past Key",
                "scopes": ["projects:read"],
                "expires_at": past_date,
            },
        )
    ).status_code == 422

    # Reject conflicting expires_at and expires_in_days
    future_date = (utc_now() + timedelta(days=14)).replace(microsecond=0).isoformat()
    assert (
        await client.post(
            "/api/v1/api-keys",
            headers=auth_headers(token, organization_id=org["id"]),
            json={
                "name": "Conflicting Key",
                "scopes": ["projects:read"],
                "expires_at": future_date,
                "expires_in_days": 30,
            },
        )
    ).status_code == 422

    # Create read-only projects key with specific expiration timestamp
    read_key_resp = await client.post(
        "/api/v1/api-keys",
        headers=auth_headers(token, organization_id=org["id"]),
        json={
            "name": "Project Reader",
            "scopes": ["projects:read", "reports:export"],
            "expires_at": future_date,
        },
    )
    assert read_key_resp.status_code == 201, read_key_resp.text
    read_key = read_key_resp.json()
    assert read_key["expires_at"] is not None
    assert read_key["scopes"] == ["projects:read", "reports:export"]

    assert (
        await client.get(
            "/api/v1/projects", headers={"X-API-Key": read_key["plaintext_key"]}
        )
    ).status_code == 200
    assert (
        await client.post(
            "/api/v1/projects",
            headers={"X-API-Key": read_key["plaintext_key"]},
            json={"name": "Blocked Project"},
        )
    ).status_code == 403

    # Non-expiring key with projects:write succeeds on POST /projects
    write_key_resp = await client.post(
        "/api/v1/api-keys",
        headers=auth_headers(token, organization_id=org["id"]),
        json={
            "name": "Project Writer",
            "scopes": ["projects:write"],
            "expires_in_days": None,
        },
    )
    assert write_key_resp.status_code == 201
    write_key = write_key_resp.json()
    assert write_key["expires_at"] is None
    assert (
        await client.post(
            "/api/v1/projects",
            headers={"X-API-Key": write_key["plaintext_key"]},
            json={"name": "Created Via API Key"},
        )
    ).status_code == 201
