from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.logging import get_logger
from app.db.session import AsyncSessionLocal
from app.ws.auth import authenticate_websocket
from app.ws.connection_manager import translation_connections

logger = get_logger(__name__)
router = APIRouter()


@router.websocket("/ws/translations")
async def translation_updates(websocket: WebSocket, token: str | None = None):
    async with AsyncSessionLocal() as db:
        user = await authenticate_websocket(websocket, db, token)
        if user is None:
            return

        await translation_connections.connect(user.id, websocket)
        try:
            while True:
                # Client doesn't need to send anything; keep the socket alive
                # and drain any pings/keepalive messages it emits.
                await websocket.receive_text()
        except WebSocketDisconnect:
            logger.info("Translation WS disconnected: user=%s", user.id)
        finally:
            translation_connections.disconnect(user.id, websocket)
