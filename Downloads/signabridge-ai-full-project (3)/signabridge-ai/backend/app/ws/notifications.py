from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.logging import get_logger
from app.db.session import AsyncSessionLocal
from app.ws.auth import authenticate_websocket
from app.ws.connection_manager import notification_connections

logger = get_logger(__name__)
router = APIRouter()


@router.websocket("/ws/notifications")
async def notifications_stream(websocket: WebSocket, token: str | None = None):
    async with AsyncSessionLocal() as db:
        user = await authenticate_websocket(websocket, db, token)
        if user is None:
            return

        await notification_connections.connect(user.id, websocket)
        try:
            while True:
                await websocket.receive_text()
        except WebSocketDisconnect:
            logger.info("Notifications WS disconnected: user=%s", user.id)
        finally:
            notification_connections.disconnect(user.id, websocket)
