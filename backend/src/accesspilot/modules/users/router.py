"""HTTP routes for authenticated user profile operations."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.core.database import get_db
from accesspilot.modules.auth.dependencies import get_current_user
from accesspilot.modules.users.models import User
from accesspilot.modules.users.schemas import UserPublic, UserUpdateRequest
from accesspilot.modules.users.service import UserService

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserPublic)
async def get_me(current_user: User = Depends(get_current_user)) -> UserPublic:
    """Return the authenticated user's profile."""
    return UserPublic.model_validate(current_user)


@router.patch("/me", response_model=UserPublic)
async def update_me(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserPublic:
    """Update the authenticated user's profile."""
    updated = await UserService(db).update_profile(current_user, payload)
    return UserPublic.model_validate(updated)
