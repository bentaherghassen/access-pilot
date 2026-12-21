"""Tests for authentication, token rotation, reuse detection, recovery, and rate limits."""

from httpx import AsyncClient

from accesspilot.core.config import Settings, get_settings
from accesspilot.core.rate_limit import InMemoryRateLimiter
from tests.conftest import RecordingEmailDispatcher, auth_headers, register_user


async def test_register_and_login_flow(
    client: AsyncClient,
    email_dispatcher: RecordingEmailDispatcher,
) -> None:
    reg = await register_user(
        client, email="Alice@Example.com", full_name="Alice Tester"
    )
    assert reg["user"]["email"] == "alice@example.com"
    assert reg["user"]["is_email_verified"] is False
    assert "password_hash" not in reg["user"]
    assert reg["tokens"]["token_type"] == "bearer"
    assert len(email_dispatcher.sent) == 1
    assert email_dispatcher.sent[0].kind == "verification"

    # Duplicate registration fails (case-insensitive)
    dup = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "alice@example.com",
            "password": "AnotherStrongPassword1",
            "full_name": "Alice Two",
        },
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"

    # Login succeeds and dispatches a login security alert email
    login_resp = await client.post(
        "/api/v1/auth/login",
        json={"email": "ALICE@example.com", "password": "StrongPass123!"},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["user"]["email"] == "alice@example.com"
    assert any(m.kind == "login_alert" and m.recipient_email == "alice@example.com" for m in email_dispatcher.sent)


async def test_login_generic_error_prevents_enumeration(client: AsyncClient) -> None:
    await register_user(client, email="bob@example.com")

    wrong_pw = await client.post(
        "/api/v1/auth/login",
        json={"email": "bob@example.com", "password": "WrongPassword999"},
    )
    unknown_email = await client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "WrongPassword999"},
    )

    assert wrong_pw.status_code == 401
    assert unknown_email.status_code == 401
    assert (
        wrong_pw.json()["error"]["message"] == unknown_email.json()["error"]["message"]
    )
    assert wrong_pw.json()["error"]["code"] == unknown_email.json()["error"]["code"]


async def test_refresh_token_rotation_and_reuse_detection(client: AsyncClient) -> None:
    reg = await register_user(client, email="carol@example.com")
    refresh_1 = reg["tokens"]["refresh_token"]

    # Rotate refresh_1 -> refresh_2
    resp_2 = await client.post(
        "/api/v1/auth/refresh", json={"refresh_token": refresh_1}
    )
    assert resp_2.status_code == 200
    refresh_2 = resp_2.json()["refresh_token"]
    assert refresh_2 != refresh_1

    # Replay refresh_1 (reuse attack!) -> rejected AND revokes entire token family
    replay = await client.post(
        "/api/v1/auth/refresh", json={"refresh_token": refresh_1}
    )
    assert replay.status_code == 401

    # Now refresh_2 from the same family must also be revoked
    subsequent = await client.post(
        "/api/v1/auth/refresh", json={"refresh_token": refresh_2}
    )
    assert subsequent.status_code == 401


async def test_email_verification_is_single_use(
    client: AsyncClient,
    email_dispatcher: RecordingEmailDispatcher,
) -> None:
    reg = await register_user(client, email="dave@example.com")
    token = email_dispatcher.sent[0].raw_token

    verify_resp = await client.post("/api/v1/auth/verify-email", json={"token": token})
    assert verify_resp.status_code == 200

    me = await client.get(
        "/api/v1/users/me", headers=auth_headers(reg["tokens"]["access_token"])
    )
    assert me.status_code == 200
    assert me.json()["is_email_verified"] is True

    # Reusing the same token must fail
    reuse = await client.post("/api/v1/auth/verify-email", json={"token": token})
    assert reuse.status_code == 400
    assert reuse.json()["error"]["code"] == "INVALID_TOKEN"


async def test_password_reset_revokes_sessions_and_prevents_enumeration(
    client: AsyncClient,
    email_dispatcher: RecordingEmailDispatcher,
) -> None:
    reg = await register_user(
        client, email="eve@example.com", password="OldPassword123"
    )
    initial_refresh = reg["tokens"]["refresh_token"]

    # Unknown email still returns generic 202
    unknown = await client.post(
        "/api/v1/auth/password-reset/request",
        json={"email": "unknown@example.com"},
    )
    assert unknown.status_code == 202

    # Known email returns identical generic 202 and dispatches reset token
    known = await client.post(
        "/api/v1/auth/password-reset/request",
        json={"email": "eve@example.com"},
    )
    assert known.status_code == 202
    assert known.json() == unknown.json()

    reset_tokens = [m for m in email_dispatcher.sent if m.kind == "password_reset"]
    assert len(reset_tokens) == 1
    raw_reset = reset_tokens[0].raw_token

    confirm = await client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": raw_reset, "new_password": "NewPassword456"},
    )
    assert confirm.status_code == 200
    assert any(
        m.kind == "password_changed" and m.recipient_email == "eve@example.com"
        for m in email_dispatcher.sent
    )

    # Existing refresh token was revoked
    refresh_after = await client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": initial_refresh},
    )
    assert refresh_after.status_code == 401

    # Old password fails, new password succeeds
    old_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "eve@example.com", "password": "OldPassword123"},
    )
    assert old_login.status_code == 401

    new_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "eve@example.com", "password": "NewPassword456"},
    )
    assert new_login.status_code == 200


async def test_session_listing_and_cross_user_isolation(client: AsyncClient) -> None:
    user_a = await register_user(client, email="usera@example.com")
    user_b = await register_user(client, email="userb@example.com")

    sessions_a = await client.get(
        "/api/v1/auth/sessions",
        headers=auth_headers(user_a["tokens"]["access_token"]),
    )
    assert sessions_a.status_code == 200
    assert len(sessions_a.json()) == 1
    session_a_id = sessions_a.json()[0]["id"]

    # User B cannot revoke User A's session
    cross_revoke = await client.delete(
        f"/api/v1/auth/sessions/{session_a_id}",
        headers=auth_headers(user_b["tokens"]["access_token"]),
    )
    assert cross_revoke.status_code == 404

    # Logout all sessions revokes User A's refresh token
    logout = await client.post(
        "/api/v1/auth/logout",
        headers=auth_headers(user_a["tokens"]["access_token"]),
        json={"all_sessions": True},
    )
    assert logout.status_code == 200

    sessions_after = await client.get(
        "/api/v1/auth/sessions",
        headers=auth_headers(user_a["tokens"]["access_token"]),
    )
    assert sessions_after.status_code == 200
    assert sessions_after.json() == []


async def test_auth_endpoint_rate_limiting(
    app,
    client: AsyncClient,
    test_settings: Settings,
    rate_limiter: InMemoryRateLimiter,
) -> None:
    strict_settings = test_settings.model_copy(
        update={"auth_rate_limit_requests": 2, "auth_rate_limit_window_seconds": 60}
    )
    app.dependency_overrides[get_settings] = lambda: strict_settings
    await rate_limiter.reset()

    r1 = await client.post(
        "/api/v1/auth/login",
        json={"email": "rate@example.com", "password": "Password123"},
    )
    r2 = await client.post(
        "/api/v1/auth/login",
        json={"email": "rate@example.com", "password": "Password123"},
    )
    r3 = await client.post(
        "/api/v1/auth/login",
        json={"email": "rate@example.com", "password": "Password123"},
    )

    assert r1.status_code == 401
    assert r2.status_code == 401
    assert r3.status_code == 429
    assert r3.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"
    assert "Retry-After" in r3.headers
