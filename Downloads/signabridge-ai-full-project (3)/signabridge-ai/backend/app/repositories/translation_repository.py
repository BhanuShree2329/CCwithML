import uuid
from datetime import date

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import selectinload

from app.db.models.translation import Conversation, Translation, TranslationHistory
from app.repositories.base import BaseRepository


class TranslationRepository(BaseRepository[Translation]):
    model = Translation

    async def search(
        self,
        user_id: uuid.UUID,
        offset: int = 0,
        limit: int = 20,
        search: str | None = None,
        favorite: bool | None = None,
        language: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ) -> tuple[list[Translation], int]:
        conditions = [Translation.user_id == user_id, Translation.is_deleted.is_(False)]
        if search:
            conditions.append(Translation.translated_text.ilike(f"%{search}%"))
        if favorite is not None:
            conditions.append(Translation.is_favorite.is_(favorite))
        if language:
            conditions.append(Translation.language == language)
        if date_from:
            conditions.append(Translation.created_at >= date_from)
        if date_to:
            conditions.append(Translation.created_at <= date_to)

        base_stmt = select(Translation).where(and_(*conditions))
        count_stmt = select(func.count()).select_from(Translation).where(and_(*conditions))

        total = (await self.session.execute(count_stmt)).scalar_one()
        result = await self.session.execute(
            base_stmt.order_by(Translation.created_at.desc()).offset(offset).limit(limit)
        )
        return list(result.scalars().all()), total

    async def get_owned(self, translation_id: uuid.UUID, user_id: uuid.UUID) -> Translation | None:
        result = await self.session.execute(
            select(Translation).where(
                Translation.id == translation_id, Translation.user_id == user_id
            )
        )
        return result.scalar_one_or_none()

    async def add_history_event(
        self, translation_id: uuid.UUID, event_type: str, payload: dict | None = None
    ) -> TranslationHistory:
        from datetime import datetime, timezone

        event = TranslationHistory(
            translation_id=translation_id,
            event_type=event_type,
            payload=payload,
            created_at=datetime.now(timezone.utc),
        )
        self.session.add(event)
        await self.session.flush()
        return event


class ConversationRepository(BaseRepository[Conversation]):
    model = Conversation

    async def list_for_user(self, user_id: uuid.UUID, offset: int = 0, limit: int = 20) -> list[Conversation]:
        result = await self.session.execute(
            select(Conversation)
            .where(Conversation.user_id == user_id)
            .order_by(Conversation.started_at.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(result.scalars().all())

    async def get_with_translations(self, conversation_id: uuid.UUID, user_id: uuid.UUID) -> Conversation | None:
        result = await self.session.execute(
            select(Conversation)
            .options(selectinload(Conversation.translations))
            .where(Conversation.id == conversation_id, Conversation.user_id == user_id)
        )
        return result.scalar_one_or_none()
