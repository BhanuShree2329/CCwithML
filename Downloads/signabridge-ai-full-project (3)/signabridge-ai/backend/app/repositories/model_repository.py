import uuid

from sqlalchemy import select, update
from sqlalchemy.orm import selectinload

from app.db.models.model import MLModel, ModelMetric, ModelVersion
from app.repositories.base import BaseRepository


class MLModelRepository(BaseRepository[MLModel]):
    model = MLModel

    async def list_with_versions(self) -> list[MLModel]:
        result = await self.session.execute(
            select(MLModel).options(
                selectinload(MLModel.versions).selectinload(ModelVersion.metrics)
            )
        )
        return list(result.scalars().all())

    async def get_with_versions(self, model_id: uuid.UUID) -> MLModel | None:
        result = await self.session.execute(
            select(MLModel)
            .options(selectinload(MLModel.versions).selectinload(ModelVersion.metrics))
            .where(MLModel.id == model_id)
        )
        return result.scalar_one_or_none()


class ModelVersionRepository(BaseRepository[ModelVersion]):
    model = ModelVersion

    async def get_active_for_task(self, task_type: str) -> ModelVersion | None:
        result = await self.session.execute(
            select(ModelVersion)
            .join(MLModel)
            .where(MLModel.task_type == task_type, ModelVersion.is_active.is_(True))
        )
        return result.scalar_one_or_none()

    async def deactivate_all_for_task(self, task_type: str) -> None:
        subq = select(MLModel.id).where(MLModel.task_type == task_type)
        await self.session.execute(
            update(ModelVersion)
            .where(ModelVersion.model_id.in_(subq), ModelVersion.is_active.is_(True))
            .values(is_active=False)
        )
        await self.session.flush()

    async def get_with_metrics(self, version_id: uuid.UUID) -> ModelVersion | None:
        result = await self.session.execute(
            select(ModelVersion)
            .options(selectinload(ModelVersion.metrics))
            .where(ModelVersion.id == version_id)
        )
        return result.scalar_one_or_none()


class ModelMetricRepository(BaseRepository[ModelMetric]):
    model = ModelMetric
