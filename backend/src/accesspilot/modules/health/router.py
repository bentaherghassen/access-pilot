"""Health and readiness probe HTTP routes."""

from typing import Literal

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import get_db
from accesspilot.modules.health.schemas import LivenessResponse, ReadinessResponse

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("/live", response_model=LivenessResponse)
async def liveness() -> LivenessResponse:
    """Confirm the API process is alive."""
    return LivenessResponse(status="ok")


@router.get("/ready", response_model=ReadinessResponse)
async def readiness(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> ReadinessResponse:
    """Verify connectivity to critical backing services."""
    db_status: Literal["ok", "error"] = "ok"
    try:
        await db.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"

    redis_client = getattr(request.app.state, "redis", None)
    redis_status: Literal["ok", "error", "unconfigured"]
    if redis_client is None:
        redis_status = "unconfigured"
    else:
        try:
            await redis_client.ping()
            redis_status = "ok"
        except Exception:
            redis_status = "error"

    is_ready = db_status == "ok" and redis_status in {"ok", "unconfigured"}
    if not is_ready:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return ReadinessResponse(
        status="ready" if is_ready else "degraded",
        database=db_status,
        redis=redis_status,
    )
