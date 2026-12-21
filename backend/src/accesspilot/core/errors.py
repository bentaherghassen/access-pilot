"""Consistent API error envelope and domain exception hierarchy."""

import logging
from collections.abc import Mapping
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from accesspilot.core.logging import request_id_ctx

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Base application error mapped to a structured HTTP JSON response."""

    def __init__(
        self,
        *,
        code: str,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        details: list[dict[str, Any]] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details or []
        self.headers = headers


class AuthenticationError(AppError):
    """Raised when credentials or tokens are invalid, expired, or revoked."""

    def __init__(
        self,
        message: str = "Authentication failed.",
        *,
        code: str = "AUTHENTICATION_FAILED",
    ) -> None:
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_401_UNAUTHORIZED,
            headers={"WWW-Authenticate": "Bearer"},
        )


class AuthorizationError(AppError):
    """Raised when an authenticated actor lacks required permissions or tenant scope."""

    def __init__(
        self,
        message: str = "You do not have permission to perform this action.",
        *,
        code: str = "FORBIDDEN",
    ) -> None:
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_403_FORBIDDEN,
        )


class NotFoundError(AppError):
    """Raised when a requested resource does not exist within the accessible scope."""

    def __init__(
        self,
        message: str = "Resource not found.",
        *,
        code: str = "NOT_FOUND",
    ) -> None:
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_404_NOT_FOUND,
        )


class ConflictError(AppError):
    """Raised when an operation violates a uniqueness or state constraint."""

    def __init__(
        self,
        message: str = "Resource conflict.",
        *,
        code: str = "CONFLICT",
    ) -> None:
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_409_CONFLICT,
        )


class ValidationAppError(AppError):
    """Raised for domain validation failures."""

    def __init__(
        self,
        message: str = "Validation failed.",
        *,
        code: str = "VALIDATION_ERROR",
        details: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            details=details,
        )


class RateLimitError(AppError):
    """Raised when a client exceeds configured rate limits."""

    def __init__(
        self,
        message: str = "Too many requests. Please try again later.",
        *,
        retry_after: int | None = None,
    ) -> None:
        headers = {"Retry-After": str(retry_after)} if retry_after is not None else None
        super().__init__(
            code="RATE_LIMIT_EXCEEDED",
            message=message,
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            headers=headers,
        )


def _get_request_id(request: Request) -> str:
    """Return the request ID attached by middleware, with context fallback."""
    request_id = getattr(request.state, "request_id", None)
    return request_id or request_id_ctx.get()


def _error_headers(
    request: Request,
    headers: Mapping[str, str] | None = None,
) -> dict[str, str] | None:
    """Preserve exception headers and ensure errors carry their correlation ID."""
    response_headers = dict(headers or {})
    request_id = _get_request_id(request)
    if request_id and request_id != "-":
        response_headers.setdefault("X-Request-ID", request_id)
    return response_headers or None


def _error_payload(
    *,
    code: str,
    message: str,
    request_id: str,
    details: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Build the stable public error response envelope."""
    return {
        "error": {
            "code": code,
            "message": message,
            "details": details or [],
            "request_id": request_id,
        }
    }


def register_exception_handlers(app: FastAPI) -> None:
    """Register global exception handlers on the FastAPI app."""

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(
                code=exc.code,
                message=exc.message,
                request_id=_get_request_id(request),
                details=exc.details,
            ),
            headers=_error_headers(request, exc.headers),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        details = [
            {
                "field": ".".join(str(part) for part in err.get("loc", ())),
                "message": err.get("msg", "Invalid value"),
            }
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content=_error_payload(
                code="VALIDATION_ERROR",
                message="Request validation failed.",
                request_id=_get_request_id(request),
                details=details,
            ),
            headers=_error_headers(request),
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(
        request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        # HTTPException.detail may be any JSON-compatible value in FastAPI.
        # Keep the public envelope predictable and avoid exposing structured internals.
        message = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(
                code=f"HTTP_{exc.status_code}",
                message=message,
                request_id=_get_request_id(request),
            ),
            headers=_error_headers(request, exc.headers),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        request_id = _get_request_id(request)
        logger.exception(
            "Unhandled server exception",
            extra={
                "extra_data": {
                    "method": request.method,
                    "path": request.url.path,
                    "request_id": request_id,
                }
            },
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_error_payload(
                code="INTERNAL_SERVER_ERROR",
                message="An unexpected error occurred.",
                request_id=request_id,
            ),
            headers=_error_headers(request),
        )
