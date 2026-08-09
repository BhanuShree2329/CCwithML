import uuid

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from starlette.websockets import WebSocketState

from app.core.logging import get_logger
from app.db.session import AsyncSessionLocal
from app.services.camera_session_service import CameraSessionService, camera_session_registry
from app.ws.auth import authenticate_websocket

logger = get_logger(__name__)
router = APIRouter()


@router.websocket("/ws/camera/{session_id}")
async def camera_stream(websocket: WebSocket, session_id: uuid.UUID, token: str | None = None):
    async with AsyncSessionLocal() as db:
        user = await authenticate_websocket(websocket, db, token)
        if user is None:
            return

        cam_session = camera_session_registry.get(session_id)
        if not cam_session or cam_session.user_id != user.id:
            await websocket.close(code=4404, reason="Camera session not found")
            return

        await websocket.accept()
        service = CameraSessionService(db)
        try:
            while True:
                message = await websocket.receive_json()
                image_base64 = message.get("image_base64")
                if not image_base64:
                    await websocket.send_json({"error": "image_base64 field is required"})
                    continue
                try:
                    result = service.process_frame_bytes(cam_session, image_base64)
                    await websocket.send_json(result.model_dump(mode="json"))
                except ValueError as exc:
                    await websocket.send_json({"error": str(exc)})
        except WebSocketDisconnect:
            logger.info("Camera WS disconnected: session=%s user=%s", session_id, user.id)
        finally:
            if websocket.client_state != WebSocketState.DISCONNECTED:
                await websocket.close()
