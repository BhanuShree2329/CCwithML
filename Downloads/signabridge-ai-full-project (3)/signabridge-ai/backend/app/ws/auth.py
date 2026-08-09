import uuid

from fastapi import WebSocket
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import decode_token
from app.db.models.user import User
from app.repositories.user_repository import UserRepository


async def authenticate_websocket(websocket: WebSocket, db: AsyncSession, token: str | None) -> User | None:
    if not token:
        await websocket.close(code=4401, reason="Missing token")
        return None
    try:
        payload = decode_token(token)
        if payload.get("type") != "access":
            raise ValueError("not an access token")
        user = await UserRepository(db).get_with_role(uuid.UUID(payload["sub"]))
    except (ValueError, KeyError):
        await websocket.close(code=4401, reason="Invalid token")
        return None

    if not user or not user.is_active:
        await websocket.close(code=4401, reason="User not found or inactive")
        return None
    return user
