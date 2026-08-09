import csv
import io
import uuid
from datetime import date, datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.repositories.translation_repository import ConversationRepository, TranslationRepository
from app.schemas.translation import TranslationUpdateRequest


class TranslationService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.translations = TranslationRepository(session)
        self.conversations = ConversationRepository(session)

    async def search(
        self,
        user_id: uuid.UUID,
        page: int,
        page_size: int,
        search: str | None = None,
        favorite: bool | None = None,
        language: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ):
        offset = (page - 1) * page_size
        items, total = await self.translations.search(
            user_id, offset, page_size, search, favorite, language, date_from, date_to
        )
        return items, total

    async def get(self, translation_id: uuid.UUID, user_id: uuid.UUID):
        translation = await self.translations.get_owned(translation_id, user_id)
        if not translation:
            raise NotFoundError(detail="Translation not found.")
        return translation

    async def update(self, translation_id: uuid.UUID, user_id: uuid.UUID, payload: TranslationUpdateRequest):
        translation = await self.get(translation_id, user_id)
        if payload.is_favorite is not None:
            translation.is_favorite = payload.is_favorite
            await self.translations.add_history_event(
                translation.id, "favorited" if payload.is_favorite else "unfavorited"
            )
        await self.session.commit()
        return translation

    async def delete(self, translation_id: uuid.UUID, user_id: uuid.UUID) -> None:
        translation = await self.get(translation_id, user_id)
        translation.is_deleted = True
        await self.translations.add_history_event(translation.id, "deleted")
        await self.session.commit()

    async def export_csv(self, user_id: uuid.UUID) -> str:
        items, _ = await self.translations.search(user_id, offset=0, limit=10_000)
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(["timestamp", "language", "text", "confidence", "favorite"])
        for t in items:
            writer.writerow([t.created_at.isoformat(), t.language, t.translated_text, t.confidence, t.is_favorite])
        return buffer.getvalue()

    async def list_conversations(self, user_id: uuid.UUID, page: int, page_size: int):
        offset = (page - 1) * page_size
        return await self.conversations.list_for_user(user_id, offset, page_size)

    async def get_conversation(self, conversation_id: uuid.UUID, user_id: uuid.UUID):
        conversation = await self.conversations.get_with_translations(conversation_id, user_id)
        if not conversation:
            raise NotFoundError(detail="Conversation not found.")
        return conversation
