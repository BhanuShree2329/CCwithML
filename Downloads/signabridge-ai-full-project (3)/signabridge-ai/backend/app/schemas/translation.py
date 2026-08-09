import uuid
from datetime import datetime

from pydantic import BaseModel

from app.schemas.common import ORMBase


class TranslationOut(ORMBase):
    id: uuid.UUID
    conversation_id: uuid.UUID | None = None
    gloss_sequence: list[str]
    translated_text: str
    language: str
    confidence: float
    is_favorite: bool
    audio_url: str | None = None
    created_at: datetime


class TranslationUpdateRequest(BaseModel):
    is_favorite: bool | None = None


class ConversationOut(ORMBase):
    id: uuid.UUID
    title: str | None = None
    started_at: datetime
    ended_at: datetime | None = None
    language: str


class ConversationDetailOut(ConversationOut):
    translations: list[TranslationOut] = []
