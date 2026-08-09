import uuid
from datetime import datetime

from pydantic import BaseModel

from app.schemas.common import ORMBase


class DatasetVersionOut(ORMBase):
    id: uuid.UUID
    version: str
    file_path: str
    checksum: str
    stats: dict | None = None
    created_at: datetime


class DatasetOut(ORMBase):
    id: uuid.UUID
    name: str
    description: str | None = None
    status: str
    sample_count: int
    created_at: datetime
    updated_at: datetime


class DatasetDetailOut(DatasetOut):
    versions: list[DatasetVersionOut] = []


class DatasetStatsOut(BaseModel):
    dataset_id: uuid.UUID
    sample_count: int
    class_distribution: dict[str, int]
    versions_count: int
