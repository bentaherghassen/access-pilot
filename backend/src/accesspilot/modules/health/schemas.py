"""Schemas for liveness and readiness health responses."""

from typing import Literal

from pydantic import BaseModel


class LivenessResponse(BaseModel):
    """Response for liveness probe."""

    status: Literal["ok"]


class ReadinessResponse(BaseModel):
    """Response for readiness probe including dependency states."""

    status: Literal["ready", "degraded"]
    database: Literal["ok", "error"]
    redis: Literal["ok", "error", "unconfigured"]
