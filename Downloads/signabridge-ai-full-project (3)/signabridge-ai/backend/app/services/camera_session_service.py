import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.pipeline import PipelineFrameResult, SignRecognitionPipeline
from app.ai.preprocessing import decode_base64_image
from app.core.exceptions import NotFoundError
from app.db.models.translation import Conversation, Translation
from app.repositories.translation_repository import ConversationRepository, TranslationRepository
from app.schemas.camera import InferenceResult, LandmarkSet


@dataclass
class CameraSession:
    session_id: uuid.UUID
    user_id: uuid.UUID
    language: str
    started_at: datetime
    pipeline: SignRecognitionPipeline = field(default_factory=SignRecognitionPipeline)
    conversation_id: uuid.UUID | None = None
    last_result: PipelineFrameResult | None = None


class CameraSessionRegistry:
    """
    Process-local registry of active camera sessions. A single FastAPI worker
    process owns each session's SignRecognitionPipeline (stateful, holds a
    rolling gloss window) -- fine for a single-instance deployment; for
    horizontal scaling, pin sticky sessions per-worker at the load balancer,
    or move gloss-window state into Redis if that becomes a constraint.
    """

    def __init__(self) -> None:
        self._sessions: dict[uuid.UUID, CameraSession] = {}

    def create(self, user_id: uuid.UUID, language: str) -> CameraSession:
        session = CameraSession(
            session_id=uuid.uuid4(), user_id=user_id, language=language, started_at=datetime.now(timezone.utc)
        )
        self._sessions[session.session_id] = session
        return session

    def get(self, session_id: uuid.UUID) -> CameraSession | None:
        return self._sessions.get(session_id)

    def remove(self, session_id: uuid.UUID) -> CameraSession | None:
        return self._sessions.pop(session_id, None)


camera_session_registry = CameraSessionRegistry()


class CameraSessionService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.translations = TranslationRepository(session)
        self.conversations = ConversationRepository(session)

    def start_session(self, user_id: uuid.UUID, language: str) -> CameraSession:
        return camera_session_registry.create(user_id, language)

    def process_frame_bytes(self, cam_session: CameraSession, image_base64: str) -> InferenceResult:
        frame = decode_base64_image(image_base64)
        result = cam_session.pipeline.process(frame)
        cam_session.last_result = result
        return InferenceResult(
            session_id=cam_session.session_id,
            gloss_sequence=result.gloss_sequence,
            recognized_sign=result.recognized_sign,
            confidence=result.sign_confidence,
            translated_text=result.translated_text,
            landmarks=LandmarkSet(
                hands=result.landmarks.hands, pose=result.landmarks.pose, face=result.landmarks.face
            ),
            emotion=result.emotion,
            fps=result.fps,
            latency_ms=result.latency_ms,
            timestamp=datetime.now(timezone.utc),
        )

    async def end_session(self, session_id: uuid.UUID, user_id: uuid.UUID) -> tuple[uuid.UUID, Translation | None]:
        cam_session = camera_session_registry.get(session_id)
        if not cam_session or cam_session.user_id != user_id:
            raise NotFoundError(detail="Camera session not found.")

        translation = None
        if cam_session.last_result and cam_session.last_result.gloss_sequence:
            conversation = Conversation(
                user_id=user_id,
                started_at=cam_session.started_at,
                ended_at=datetime.now(timezone.utc),
                language=cam_session.language,
            )
            conversation = await self.conversations.create(conversation)

            translation = Translation(
                conversation_id=conversation.id,
                user_id=user_id,
                gloss_sequence=cam_session.last_result.gloss_sequence,
                translated_text=cam_session.last_result.translated_text,
                language=cam_session.language,
                confidence=cam_session.last_result.sentence_confidence,
                created_at=datetime.now(timezone.utc),
            )
            translation = await self.translations.create(translation)
            await self.translations.add_history_event(translation.id, "created")
            await self.session.commit()

        cam_session.pipeline.close()
        camera_session_registry.remove(session_id)
        return session_id, translation
