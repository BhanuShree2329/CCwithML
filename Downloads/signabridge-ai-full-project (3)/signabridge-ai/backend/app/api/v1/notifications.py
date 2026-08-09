import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import CurrentUser, get_notification_service
from app.schemas.common import Message
from app.schemas.notification import NotificationOut
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/notifications", tags=["Notifications"])

NotificationSvc = Annotated[NotificationService, Depends(get_notification_service)]


@router.get("/", response_model=list[NotificationOut])
async def list_notifications(
    user: CurrentUser, service: NotificationSvc, page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)
):
    return await service.list_for_user(user.id, page, page_size)


@router.patch("/{notification_id}/read", response_model=Message)
async def mark_read(notification_id: uuid.UUID, service: NotificationSvc):
    await service.mark_read(notification_id)
    return Message(detail="Notification marked as read.")


@router.patch("/read-all", response_model=Message)
async def mark_all_read(user: CurrentUser, service: NotificationSvc):
    await service.mark_all_read(user.id)
    return Message(detail="All notifications marked as read.")
