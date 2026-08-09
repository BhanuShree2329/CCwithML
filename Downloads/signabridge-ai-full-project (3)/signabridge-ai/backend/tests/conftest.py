"""
Shared pytest fixtures.

Note: the ORM models use PostgreSQL-specific types (UUID, ARRAY, JSONB), so
full-schema integration tests are designed to run against a real Postgres
instance (see docker-compose.test.yml / CI). For fast, dependency-free unit
tests we exercise services/security functions directly with fakes instead of
spinning up a database.
"""

from collections.abc import AsyncGenerator

import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.main import app


@pytest_asyncio.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
