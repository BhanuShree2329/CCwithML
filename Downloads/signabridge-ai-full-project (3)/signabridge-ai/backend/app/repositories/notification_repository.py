import uuid

from sqlalchemy import or_, select, update

from app.db.models.notification import Notification
from app.repositories.base import BaseRepository


class NotificationRepository(BaseRepository[Notification]):
    model = Notification

    async def list_for_user(self, user_id: uuid.UUID, offset: int = 0, limit: int = 20) -> list[Notification]:
        result = await self.session.execute(
            select(Notification)
            .where(or_(Notification.user_id == user_id, Notification.user_id.is_(None)))
            .order_by(Notification.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(result.scalars().all())

    async def mark_all_read(self, user_id: uuid.UUID) -> None:
        await self.session.execute(
            update(Notification)
            .where(or_(Notification.user_id == user_id, Notification.user_id.is_(None)))
            .values(is_read=True)
        )
        await self.session.flush()
