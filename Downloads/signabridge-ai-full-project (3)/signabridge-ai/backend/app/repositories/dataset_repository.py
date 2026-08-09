import uuid

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.db.models.dataset import Dataset, DatasetVersion
from app.repositories.base import BaseRepository


class DatasetRepository(BaseRepository[Dataset]):
    model = Dataset

    async def get_with_versions(self, dataset_id: uuid.UUID) -> Dataset | None:
        result = await self.session.execute(
            select(Dataset).options(selectinload(Dataset.versions)).where(Dataset.id == dataset_id)
        )
        return result.scalar_one_or_none()


class DatasetVersionRepository(BaseRepository[DatasetVersion]):
    model = DatasetVersion

    async def get_by_version(self, dataset_id: uuid.UUID, version: str) -> DatasetVersion | None:
        result = await self.session.execute(
            select(DatasetVersion).where(
                DatasetVersion.dataset_id == dataset_id, DatasetVersion.version == version
            )
        )
        return result.scalar_one_or_none()

    async def latest_version_number(self, dataset_id: uuid.UUID) -> int:
        result = await self.session.execute(
            select(DatasetVersion.version).where(DatasetVersion.dataset_id == dataset_id)
        )
        versions = list(result.scalars().all())
        max_n = 0
        for v in versions:
            try:
                n = int(v.lstrip("v").split(".")[0])
                max_n = max(max_n, n)
            except (ValueError, IndexError):
                continue
        return max_n
