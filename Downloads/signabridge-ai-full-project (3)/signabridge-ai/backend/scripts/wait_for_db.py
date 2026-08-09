import asyncio
import sys

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from app.core.config import settings


async def wait_for_db(max_retries: int = 30, delay_seconds: float = 2.0) -> None:
    engine = create_async_engine(settings.DATABASE_URL)
    for attempt in range(1, max_retries + 1):
        try:
            async with engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
            print("Database is ready.")
            await engine.dispose()
            return
        except Exception as exc:  # noqa: BLE001
            print(f"[{attempt}/{max_retries}] Database not ready yet: {exc}")
            await asyncio.sleep(delay_seconds)
    print("Database did not become ready in time.")
    sys.exit(1)


if __name__ == "__main__":
    asyncio.run(wait_for_db())
