import uuid

from fastapi import WebSocket


class ConnectionManager:
    """Tracks active WebSocket connections keyed by user_id for targeted push
    (translation updates, notifications) as well as ad-hoc camera sessions."""

    def __init__(self) -> None:
        self._by_user: dict[uuid.UUID, set[WebSocket]] = {}

    async def connect(self, user_id: uuid.UUID, websocket: WebSocket) -> None:
        await websocket.accept()
        self._by_user.setdefault(user_id, set()).add(websocket)

    def disconnect(self, user_id: uuid.UUID, websocket: WebSocket) -> None:
        sockets = self._by_user.get(user_id)
        if sockets and websocket in sockets:
            sockets.remove(websocket)
        if sockets is not None and not sockets:
            self._by_user.pop(user_id, None)

    async def send_to_user(self, user_id: uuid.UUID, message: dict) -> None:
        for ws in list(self._by_user.get(user_id, set())):
            try:
                await ws.send_json(message)
            except Exception:  # noqa: BLE001
                self.disconnect(user_id, ws)

    async def broadcast(self, message: dict) -> None:
        for sockets in list(self._by_user.values()):
            for ws in list(sockets):
                try:
                    await ws.send_json(message)
                except Exception:  # noqa: BLE001
                    pass


translation_connections = ConnectionManager()
notification_connections = ConnectionManager()
