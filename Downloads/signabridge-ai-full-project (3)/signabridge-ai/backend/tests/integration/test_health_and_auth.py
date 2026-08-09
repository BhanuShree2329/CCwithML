import pytest


@pytest.mark.asyncio
async def test_health_check(client):
    response = await client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"


@pytest.mark.asyncio
async def test_login_requires_valid_payload(client):
    response = await client.post("/api/v1/auth/login", json={"email": "not-an-email"})
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_me_requires_bearer_token(client):
    response = await client.get("/api/v1/auth/me")
    assert response.status_code == 401
    assert response.json()["error_code"] == "unauthorized"


@pytest.mark.asyncio
async def test_admin_only_route_requires_auth(client):
    response = await client.get("/api/v1/datasets/", follow_redirects=True)
    assert response.status_code == 401
