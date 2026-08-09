import uuid
from datetime import datetime

from app.schemas.common import ORMBase


class NotificationOut(ORMBase):
    id: uuid.UUID
    type: str
    title: str
    body: str | None = None
    is_read: bool
    created_at: datetime
