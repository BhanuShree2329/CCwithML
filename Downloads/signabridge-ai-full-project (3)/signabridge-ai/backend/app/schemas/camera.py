import uuid
from datetime import datetime

from pydantic import BaseModel


class CameraSessionCreate(BaseModel):
    language: str = "en"


class CameraSessionOut(BaseModel):
    session_id: uuid.UUID
    status: str
    started_at: datetime


class FrameSubmitRequest(BaseModel):
    image_base64: str
    timestamp: datetime | None = None


class LandmarkSet(BaseModel):
    hands: list[list[float]] = []
    pose: list[list[float]] = []
    face: list[list[float]] = []


class InferenceResult(BaseModel):
    session_id: uuid.UUID
    gloss_sequence: list[str]
    recognized_sign: str | None = None
    confidence: float
    translated_text: str
    landmarks: LandmarkSet
    emotion: str | None = None
    fps: float | None = None
    latency_ms: float | None = None
    timestamp: datetime


class SessionEndResponse(BaseModel):
    session_id: uuid.UUID
    translation_id: uuid.UUID | None = None
    final_text: str
