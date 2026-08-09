import os
import uuid
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.models.registry import model_registry
from app.core.config import settings
from app.core.exceptions import NotFoundError
from app.core.logging import get_logger
from app.db.models.model import MLModel, ModelMetric, ModelVersion
from app.repositories.dataset_repository import DatasetVersionRepository
from app.repositories.model_repository import MLModelRepository, ModelMetricRepository, ModelVersionRepository
from app.schemas.model import EvaluateModelRequest

logger = get_logger(__name__)


class ModelService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.models = MLModelRepository(session)
        self.versions = ModelVersionRepository(session)
        self.metrics = ModelMetricRepository(session)
        self.dataset_versions = DatasetVersionRepository(session)

    def _model_dir(self, model_id: uuid.UUID) -> str:
        path = os.path.join(settings.MODEL_DIR, str(model_id))
        os.makedirs(path, exist_ok=True)
        return path

    async def list_models(self) -> list[MLModel]:
        return await self.models.list_with_versions()

    async def get_model(self, model_id: uuid.UUID) -> MLModel:
        model = await self.models.get_with_versions(model_id)
        if not model:
            raise NotFoundError(detail="Model not found.")
        return model

    async def register_model(
        self, owner_id: uuid.UUID, name: str, task_type: str, version: str, framework: str,
        filename: str, raw_bytes: bytes, labels_bytes: bytes | None = None,
    ) -> MLModel:
        model = MLModel(name=name, task_type=task_type, owner_id=owner_id)
        model = await self.models.create(model)

        base_dir = self._model_dir(model.id)
        artifact_path = os.path.join(base_dir, f"{version}_{filename}")
        with open(artifact_path, "wb") as f:
            f.write(raw_bytes)
        if labels_bytes:
            with open(artifact_path + ".labels.json", "wb") as f:
                f.write(labels_bytes)

        model_version = ModelVersion(
            model_id=model.id, version=version, framework=framework, artifact_path=artifact_path
        )
        await self.versions.create(model_version)
        await self.session.commit()
        return await self.get_model(model.id)

    async def add_version(
        self, model_id: uuid.UUID, version: str, framework: str, filename: str, raw_bytes: bytes,
        dataset_version_id: uuid.UUID | None = None, labels_bytes: bytes | None = None,
    ) -> ModelVersion:
        model = await self.models.get(model_id)
        if not model:
            raise NotFoundError(detail="Model not found.")

        base_dir = self._model_dir(model_id)
        artifact_path = os.path.join(base_dir, f"{version}_{filename}")
        with open(artifact_path, "wb") as f:
            f.write(raw_bytes)
        if labels_bytes:
            with open(artifact_path + ".labels.json", "wb") as f:
                f.write(labels_bytes)

        model_version = ModelVersion(
            model_id=model_id, version=version, framework=framework, artifact_path=artifact_path,
            dataset_version_id=dataset_version_id,
        )
        await self.versions.create(model_version)
        await self.session.commit()
        return model_version

    async def activate_version(self, version_id: uuid.UUID) -> ModelVersion:
        version = await self.versions.get(version_id)
        if not version:
            raise NotFoundError(detail="Model version not found.")
        model = await self.models.get(version.model_id)

        await self.versions.deactivate_all_for_task(model.task_type)
        version.is_active = True
        await self.session.commit()

        await model_registry.set_active_path(model.task_type, version.artifact_path)
        return version

    async def deactivate_version(self, version_id: uuid.UUID) -> ModelVersion:
        version = await self.versions.get(version_id)
        if not version:
            raise NotFoundError(detail="Model version not found.")
        version.is_active = False
        await self.session.commit()

        model = await self.models.get(version.model_id)
        await model_registry.set_active_path(model.task_type, None)
        return version

    async def evaluate_version(self, version_id: uuid.UUID, payload: EvaluateModelRequest) -> ModelMetric:
        """
        Records evaluation metrics for a model version. These come from the
        training pipeline (training/evaluate.py), which runs real inference
        against a held-out test split and computes real accuracy/precision/
        recall/F1 -- the backend just persists what it's told, since it has
        no way to independently re-run an arbitrary model architecture
        against the original dataset.
        """
        version = await self.versions.get(version_id)
        if not version:
            raise NotFoundError(detail="Model version not found.")

        if payload.dataset_version_id:
            dataset_version = await self.dataset_versions.get(payload.dataset_version_id)
            if not dataset_version:
                raise NotFoundError(detail="Dataset version not found.")

        metric = ModelMetric(
            model_version_id=version.id,
            accuracy=payload.accuracy,
            precision=payload.precision,
            recall=payload.recall,
            f1_score=payload.f1_score,
            confusion_matrix=payload.confusion_matrix,
        )
        await self.metrics.create(metric)
        version.trained_at = version.trained_at or datetime.now(timezone.utc)
        await self.session.commit()
        return metric

    async def get_metrics(self, version_id: uuid.UUID) -> ModelVersion:
        version = await self.versions.get_with_metrics(version_id)
        if not version:
            raise NotFoundError(detail="Model version not found.")
        return version
