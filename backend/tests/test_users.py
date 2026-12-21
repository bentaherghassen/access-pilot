"""Tests for user profile endpoints."""

from httpx import AsyncClient

from tests.conftest import auth_headers, register_user


async def test_me_requires_authentication_and_updates_profile(
    client: AsyncClient,
) -> None:
    unauth = await client.get("/api/v1/users/me")
    assert unauth.status_code == 401

    reg = await register_user(
        client, email="profile@example.com", full_name="Original Name"
    )
    token = reg["tokens"]["access_token"]

    me = await client.get("/api/v1/users/me", headers=auth_headers(token))
    assert me.status_code == 200
    assert me.json()["full_name"] == "Original Name"

    updated = await client.patch(
        "/api/v1/users/me",
        headers=auth_headers(token),
        json={"full_name": "Updated Name"},
    )
    assert updated.status_code == 200
    assert updated.json()["full_name"] == "Updated Name"
