"""Tests for health probes, correlation IDs, and structured error envelopes."""

from httpx import AsyncClient


async def test_liveness_returns_ok_and_request_id(client: AsyncClient) -> None:
    response = await client.get(
        "/api/v1/health/live", headers={"X-Request-ID": "req-123"}
    )

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert response.headers["X-Request-ID"] == "req-123"


async def test_readiness_returns_ready_with_healthy_db(client: AsyncClient) -> None:
    response = await client.get("/api/v1/health/ready")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "database": "ok",
        "redis": "unconfigured",
    }


async def test_invalid_request_id_is_replaced_and_errors_use_envelope(
    client: AsyncClient,
) -> None:
    response = await client.post(
        "/api/v1/auth/login",
        headers={"X-Request-ID": "bad\nheader"},
        json={"email": "not-an-email", "password": "short"},
    )

    assert response.status_code == 422
    assert response.headers["X-Request-ID"] != "bad\nheader"
    body = response.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert body["error"]["request_id"] == response.headers["X-Request-ID"]
    assert len(body["error"]["details"]) >= 1
