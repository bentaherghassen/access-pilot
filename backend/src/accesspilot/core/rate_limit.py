"""Rate-limiting abstractions with Redis and in-memory backends."""

import asyncio
import logging
import time
from collections import defaultdict, deque
from collections.abc import Awaitable, Callable
from typing import Protocol

from fastapi import Depends, Request
from redis.asyncio import Redis

from accesspilot.core.config import Settings, get_settings
from accesspilot.core.errors import RateLimitError

logger = logging.getLogger(__name__)


class RateLimiter(Protocol):
    """Interface for fixed/sliding-window rate limiters."""

    async def check(self, key: str, limit: int, window_seconds: int) -> None:
        """Raise RateLimitError if the key exceeds limit within window_seconds."""


class InMemoryRateLimiter:
    """Sliding-window in-memory rate limiter suitable for tests and single-worker local runs."""

    def __init__(self) -> None:
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._lock = asyncio.Lock()

    async def check(self, key: str, limit: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        async with self._lock:
            bucket = self._buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                retry_after = max(1, int(window_seconds - (now - bucket[0])))
                raise RateLimitError(retry_after=retry_after)
            bucket.append(now)

    async def reset(self) -> None:
        """Clear all tracked rate-limit buckets."""
        async with self._lock:
            self._buckets.clear()


class RedisRateLimiter:
    """Redis-backed fixed-window rate limiter with safe in-memory fallback on connection error."""

    def __init__(self, redis_client: Redis, fallback: InMemoryRateLimiter) -> None:
        self._redis = redis_client
        self._fallback = fallback

    async def check(self, key: str, limit: int, window_seconds: int) -> None:
        bucket = int(time.time() // window_seconds)
        redis_key = f"ratelimit:{key}:{bucket}"
        try:
            async with self._redis.pipeline(transaction=True) as pipe:
                pipe.incr(redis_key)
                pipe.expire(redis_key, window_seconds, nx=True)
                count, _ = await pipe.execute()
            if int(count) > limit:
                raise RateLimitError(retry_after=window_seconds)
        except RateLimitError:
            raise
        except Exception:
            logger.warning("Redis rate limiter unavailable; using in-memory fallback.")
            await self._fallback.check(key, limit, window_seconds)


_in_memory_limiter = InMemoryRateLimiter()


def get_rate_limiter(request: Request) -> RateLimiter:
    """Resolve the active rate limiter from app state or fallback to in-memory."""
    limiter = getattr(request.app.state, "rate_limiter", None)
    if limiter is not None:
        return limiter  # type: ignore[no-any-return]
    return _in_memory_limiter


def rate_limit(
    scope: str,
    *,
    limit: int | None = None,
    window_seconds: int | None = None,
) -> Callable[[Request, RateLimiter, Settings], Awaitable[None]]:
    """Build a FastAPI dependency enforcing a per-IP rate limit for the given scope."""

    async def _dependency(
        request: Request,
        limiter: RateLimiter = Depends(get_rate_limiter),
        settings: Settings = Depends(get_settings),
    ) -> None:
        max_requests = limit if limit is not None else settings.auth_rate_limit_requests
        window = (
            window_seconds
            if window_seconds is not None
            else settings.auth_rate_limit_window_seconds
        )
        client_host = request.client.host if request.client else "unknown"
        await limiter.check(f"{scope}:{client_host}", max_requests, window)

    return _dependency
