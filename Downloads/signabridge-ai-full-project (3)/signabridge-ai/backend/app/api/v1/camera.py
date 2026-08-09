import uuid
from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import CurrentUser, get_camera_session_service
from app.core.exceptions import NotFoundError
from app.schemas.camera import (
    CameraSessionCreate,
    CameraSessionOut,
    FrameSubmitRequest,
    InferenceResult,
    SessionEndResponse,
)
from app.services.camera_session_service import CameraSessionService, camera_session_registry

router = APIRouter(prefix="/camera", tags=["Camera AI"])

CameraSvc = Annotated[CameraSessionService, Depends(get_camera_session_service)]


@router.post("/sessions", response_model=CameraSessionOut, status_code=201)
async def create_session(payload: CameraSessionCreate, user: CurrentUser, service: CameraSvc):
    session = service.start_session(user.id, payload.language)
    return CameraSessionOut(session_id=session.session_id, status="active", started_at=session.started_at)


@router.post("/sessions/{session_id}/frame", response_model=InferenceResult)
async def submit_frame(session_id: uuid.UUID, payload: FrameSubmitRequest, user: CurrentUser, service: CameraSvc):
    cam_session = camera_session_registry.get(session_id)
    if not cam_session or cam_session.user_id != user.id:
        raise NotFoundError(detail="Camera session not found.")
    return service.process_frame_bytes(cam_session, payload.image_base64)


@router.post("/sessions/{session_id}/end", response_model=SessionEndResponse)
async def end_session(session_id: uuid.UUID, user: CurrentUser, service: CameraSvc):
    sid, translation = await service.end_session(session_id, user.id)
    return SessionEndResponse(
        session_id=sid,
        translation_id=translation.id if translation else None,
        final_text=translation.translated_text if translation else "",
    )


@router.get("/sessions/{session_id}", response_model=CameraSessionOut)
async def get_session(session_id: uuid.UUID, user: CurrentUser):
    cam_session = camera_session_registry.get(session_id)
    if not cam_session or cam_session.user_id != user.id:
        raise NotFoundError(detail="Camera session not found.")
    return CameraSessionOut(session_id=cam_session.session_id, status="active", started_at=cam_session.started_at)
