"""Pydantic schemas for authentication and session endpoints."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from accesspilot.modules.users.schemas import UserPublic


def _validate_password_strength(value: str) -> str:
    if len(value) < 10:
        raise ValueError("Password must be at least 10 characters long.")
    if len(value) > 128:
        raise ValueError("Password must be at most 128 characters long.")
    if not any(ch.isalpha() for ch in value) or not any(ch.isdigit() for ch in value):
        raise ValueError("Password must contain at least one letter and one digit.")
    return value


class RegisterRequest(BaseModel):
    """Payload to register a new user account."""

    email: EmailStr
    password: str = Field(min_length=10, max_length=128)
    full_name: str = Field(min_length=1, max_length=200)

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        return _validate_password_strength(value)


class LoginRequest(BaseModel):
    """Payload to authenticate with email and password."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    """Payload to rotate a refresh token."""

    refresh_token: str = Field(min_length=16, max_length=512)


class LogoutRequest(BaseModel):
    """Payload to revoke the current refresh token or all active sessions."""

    refresh_token: str | None = Field(default=None, min_length=16, max_length=512)
    all_sessions: bool = False


class VerifyEmailRequest(BaseModel):
    """Payload to confirm an email verification token."""

    token: str = Field(min_length=16, max_length=512)


class PasswordResetRequest(BaseModel):
    """Payload to initiate password recovery."""

    email: EmailStr


class PasswordResetConfirmRequest(BaseModel):
    """Payload to complete password recovery with a one-time token."""

    token: str = Field(min_length=16, max_length=512)
    new_password: str = Field(min_length=10, max_length=128)

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, value: str) -> str:
        return _validate_password_strength(value)


class TokenPairResponse(BaseModel):
    """Issued access and refresh tokens."""

    access_token: str
    refresh_token: str
    token_type: Literal["bearer"] = "bearer"  # noqa: S105
    expires_in: int


class AuthResponse(BaseModel):
    """Authentication response containing user info and token pair."""

    user: UserPublic
    tokens: TokenPairResponse


class MessageResponse(BaseModel):
    """Generic status message response."""

    message: str


class SessionResponse(BaseModel):
    """Active refresh-token session metadata."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    expires_at: datetime
    user_agent: str | None
    ip_address: str | None
