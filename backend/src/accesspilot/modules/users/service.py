"""Application service for user profile operations."""

from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.modules.users.models import User
from accesspilot.modules.users.schemas import UserUpdateRequest


class UserService:
    """Use cases for managing the authenticated user's profile."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def update_profile(self, user: User, payload: UserUpdateRequest) -> User:
        user.full_name = payload.full_name.strip()
        await self._session.commit()
        await self._session.refresh(user)
        return user
