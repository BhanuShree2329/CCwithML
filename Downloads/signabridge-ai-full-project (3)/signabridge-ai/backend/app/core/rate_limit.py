import time

from fastapi import Request

from app.core.config import settings
from app.core.exceptions import RateLimitExceededError
from app.core.logging import get_logger
from app.core.redis import get_redis

logger = get_logger(__name__)


class RateLimiter:
    """Fixed-window rate limiter backed by Redis, keyed by client IP + route.

    Fails open (allows the request but logs a warning) if Redis is
    unreachable, so a Redis outage degrades gracefully instead of taking
    the whole API down.
    """

    def __init__(self, limit: int | None = None, window_seconds: int = 60):
        self.limit = limit or settings.RATE_LIMIT_PER_MINUTE
        self.window_seconds = window_seconds

    async def __call__(self, request: Request) -> None:
        client_ip = request.client.host if request.client else "unknown"
        route = request.scope.get("route")
        route_key = route.path if route else request.url.path
        window = int(time.time() // self.window_seconds)
        key = f"ratelimit:{route_key}:{client_ip}:{window}"

        try:
            redis = get_redis()
            count = await redis.incr(key)
            if count == 1:
                await redis.expire(key, self.window_seconds)
        except Exception:  # noqa: BLE001
            logger.warning("Rate limiter could not reach Redis; allowing request through.")
            return

        if count > self.limit:
            raise RateLimitExceededError(detail="Too many requests. Please slow down.")


default_rate_limiter = RateLimiter()
auth_rate_limiter = RateLimiter(limit=10, window_seconds=60)
