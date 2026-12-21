"""Regression tests for centralized API exception handling."""

from httpx import ASGITransport, AsyncClient
from starlette.exceptions import HTTPException as StarletteHTTPException

from accesspilot.core.errors import AuthenticationError


async def test_domain_error_preserves_authentication_headers(
    app, client: AsyncClient
) -> None:
    async def raise_authentication_error() -> None:
        raise AuthenticationError("Authentication is required.")

    app.add_api_route(
        "/_test/authentication-error", raise_authentication_error, methods=["GET"]
    )
    response = await client.get(
        "/_test/authentication-error",
        headers={"X-Request-ID": "auth-error-123"},
    )

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"
    assert response.headers["X-Request-ID"] == "auth-error-123"
    assert response.json()["error"]["code"] == "AUTHENTICATION_FAILED"
    assert response.json()["error"]["request_id"] == "auth-error-123"


async def test_starlette_http_exception_uses_standard_error_envelope(
    app, client: AsyncClient
) -> None:
    async def raise_starlette_error() -> None:
        raise StarletteHTTPException(
            status_code=418,
            detail={"internal": "must not be exposed"},
            headers={"X-Upstream-Error": "preserved"},
        )

    app.add_api_route(
        "/_test/starlette-http-error", raise_starlette_error, methods=["GET"]
    )
    response = await client.get(
        "/_test/starlette-http-error",
        headers={"X-Request-ID": "starlette-error-123"},
    )

    assert response.status_code == 418
    assert response.headers["X-Upstream-Error"] == "preserved"
    assert response.headers["X-Request-ID"] == "starlette-error-123"
    assert response.json() == {
        "error": {
            "code": "HTTP_418",
            "message": "Request failed.",
            "details": [],
            "request_id": "starlette-error-123",
        }
    }


async def test_unknown_route_uses_standard_error_envelope(client: AsyncClient) -> None:
    response = await client.get(
        "/api/v1/this-route-does-not-exist",
        headers={"X-Request-ID": "missing-route-456"},
    )

    assert response.status_code == 404
    assert response.headers["X-Request-ID"] == "missing-route-456"
    assert response.json()["error"]["code"] == "HTTP_404"
    assert response.json()["error"]["request_id"] == "missing-route-456"


async def test_unhandled_exception_preserves_request_id_and_hides_details(app) -> None:
    async def raise_unexpected_error() -> None:
        raise RuntimeError("sensitive internal implementation detail")

    app.add_api_route("/_test/unhandled-error", raise_unexpected_error, methods=["GET"])
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as test_client:
        response = await test_client.get(
            "/_test/unhandled-error",
            headers={"X-Request-ID": "unexpected-error-789"},
        )

    assert response.status_code == 500
    assert response.headers["X-Request-ID"] == "unexpected-error-789"
    assert response.json() == {
        "error": {
            "code": "INTERNAL_SERVER_ERROR",
            "message": "An unexpected error occurred.",
            "details": [],
            "request_id": "unexpected-error-789",
        }
    }
    assert "sensitive internal implementation detail" not in response.text
