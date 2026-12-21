"""Persistence repository for refresh tokens, action tokens, and security events."""

import uuid
from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from accesspilot.modules.auth.models import ActionToken, RefreshToken, SecurityEvent


class AuthRepository:
    """Data-access methods for authentication persistence."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def add_refresh_token(self, token: RefreshToken) -> RefreshToken:
        self._session.add(token)
        return token

    async def get_refresh_token_by_hash(self, token_hash: str) -> RefreshToken | None:
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        return await self._session.scalar(stmt)

    async def get_user_session(
        self, session_id: uuid.UUID, user_id: uuid.UUID
    ) -> RefreshToken | None:
        stmt = select(RefreshToken).where(
            RefreshToken.id == session_id,
            RefreshToken.user_id == user_id,
        )
        return await self._session.scalar(stmt)

    async def list_active_sessions(
        self, user_id: uuid.UUID, now: datetime
    ) -> list[RefreshToken]:
        stmt = (
            select(RefreshToken)
            .where(
                RefreshToken.user_id == user_id,
                RefreshToken.revoked_at.is_(None),
                RefreshToken.expires_at > now,
            )
            .order_by(RefreshToken.created_at.desc())
        )
        result = await self._session.scalars(stmt)
        return list(result.all())

    async def revoke_token_family(
        self, token_family: uuid.UUID, revoked_at: datetime
    ) -> None:
        stmt = (
            update(RefreshToken)
            .where(
                RefreshToken.token_family == token_family,
                RefreshToken.revoked_at.is_(None),
            )
            .values(revoked_at=revoked_at)
        )
        await self._session.execute(stmt)

    async def revoke_all_user_tokens(
        self, user_id: uuid.UUID, revoked_at: datetime
    ) -> None:
        stmt = (
            update(RefreshToken)
            .where(
                RefreshToken.user_id == user_id,
                RefreshToken.revoked_at.is_(None),
            )
            .values(revoked_at=revoked_at)
        )
        await self._session.execute(stmt)

    def add_action_token(self, token: ActionToken) -> ActionToken:
        self._session.add(token)
        return token

    async def get_action_token_by_hash(
        self, token_hash: str, purpose: str
    ) -> ActionToken | None:
        stmt = select(ActionToken).where(
            ActionToken.token_hash == token_hash,
            ActionToken.purpose == purpose,
        )
        return await self._session.scalar(stmt)

    async def invalidate_unused_action_tokens(
        self, user_id: uuid.UUID, purpose: str, used_at: datetime
    ) -> None:
        stmt = (
            update(ActionToken)
            .where(
                ActionToken.user_id == user_id,
                ActionToken.purpose == purpose,
                ActionToken.used_at.is_(None),
            )
            .values(used_at=used_at)
        )
        await self._session.execute(stmt)

    def add_security_event(self, event: SecurityEvent) -> SecurityEvent:
        self._session.add(event)
        return event
