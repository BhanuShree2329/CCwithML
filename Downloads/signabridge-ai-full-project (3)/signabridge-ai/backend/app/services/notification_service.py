import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.notification import Notification
from app.repositories.notification_repository import NotificationRepository


class NotificationService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.notifications = NotificationRepository(session)

    async def list_for_user(self, user_id: uuid.UUID, page: int, page_size: int):
        offset = (page - 1) * page_size
        return await self.notifications.list_for_user(user_id, offset, page_size)

    async def mark_read(self, notification_id: uuid.UUID) -> Notification | None:
        notification = await self.notifications.get(notification_id)
        if notification:
            notification.is_read = True
            await self.session.commit()
        return notification

    async def mark_all_read(self, user_id: uuid.UUID) -> None:
        await self.notifications.mark_all_read(user_id)
        await self.session.commit()

    async def create(self, user_id: uuid.UUID | None, type_: str, title: str, body: str | None = None) -> Notification:
        notification = Notification(user_id=user_id, type=type_, title=title, body=body)
        notification = await self.notifications.create(notification)
        await self.session.commit()
        return notification
