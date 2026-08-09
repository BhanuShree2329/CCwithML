import csv
import hashlib
import io
import os
import shutil
import uuid
from collections import Counter

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import NotFoundError
from app.db.models.dataset import Dataset, DatasetVersion
from app.repositories.dataset_repository import DatasetRepository, DatasetVersionRepository


class DatasetService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.datasets = DatasetRepository(session)
        self.versions = DatasetVersionRepository(session)

    def _dataset_dir(self, dataset_id: uuid.UUID) -> str:
        path = os.path.join(settings.DATASET_DIR, str(dataset_id))
        os.makedirs(path, exist_ok=True)
        return path

    def _analyze_csv(self, raw_bytes: bytes) -> tuple[int, dict]:
        """Best-effort stats: assumes an optional 'gesture'/'label' column."""
        try:
            text = raw_bytes.decode("utf-8", errors="ignore")
            reader = csv.DictReader(io.StringIO(text))
            rows = list(reader)
            label_col = None
            if rows:
                for candidate in ("gesture", "label", "class", "sign"):
                    if candidate in rows[0]:
                        label_col = candidate
                        break
            counts = Counter(r[label_col] for r in rows if label_col and r.get(label_col))
            stats = {"class_distribution": dict(counts)} if label_col else {}
            return len(rows), stats
        except Exception:  # noqa: BLE001
            return 0, {}

    async def upload_dataset(self, owner_id: uuid.UUID, name: str, description: str | None, filename: str, raw_bytes: bytes) -> Dataset:
        dataset = Dataset(
            name=name,
            description=description,
            owner_id=owner_id,
            status="processing",
            sample_count=0,
            storage_path="",
        )
        dataset = await self.datasets.create(dataset)

        base_dir = self._dataset_dir(dataset.id)
        dataset.storage_path = base_dir

        sample_count, stats = self._analyze_csv(raw_bytes)
        checksum = hashlib.sha256(raw_bytes).hexdigest()
        file_path = os.path.join(base_dir, f"v1_{filename}")
        with open(file_path, "wb") as f:
            f.write(raw_bytes)

        version = DatasetVersion(
            dataset_id=dataset.id, version="v1.0.0", file_path=file_path, checksum=checksum, stats=stats
        )
        await self.versions.create(version)

        dataset.sample_count = sample_count
        dataset.status = "ready"
        await self.session.commit()
        return dataset

    async def add_version(self, dataset_id: uuid.UUID, filename: str, raw_bytes: bytes) -> DatasetVersion:
        dataset = await self.datasets.get(dataset_id)
        if not dataset:
            raise NotFoundError(detail="Dataset not found.")

        next_n = await self.versions.latest_version_number(dataset_id) + 1
        base_dir = self._dataset_dir(dataset_id)
        sample_count, stats = self._analyze_csv(raw_bytes)
        checksum = hashlib.sha256(raw_bytes).hexdigest()
        file_path = os.path.join(base_dir, f"v{next_n}_{filename}")
        with open(file_path, "wb") as f:
            f.write(raw_bytes)

        version = DatasetVersion(
            dataset_id=dataset_id, version=f"v{next_n}.0.0", file_path=file_path, checksum=checksum, stats=stats
        )
        await self.versions.create(version)
        dataset.sample_count += sample_count
        await self.session.commit()
        return version

    async def list_datasets(self, offset: int, limit: int) -> list[Dataset]:
        return await self.datasets.list(offset, limit)

    async def get_dataset(self, dataset_id: uuid.UUID) -> Dataset:
        dataset = await self.datasets.get_with_versions(dataset_id)
        if not dataset:
            raise NotFoundError(detail="Dataset not found.")
        return dataset

    async def get_stats(self, dataset_id: uuid.UUID) -> dict:
        dataset = await self.get_dataset(dataset_id)
        class_distribution: Counter = Counter()
        for v in dataset.versions:
            if v.stats and "class_distribution" in v.stats:
                class_distribution.update(v.stats["class_distribution"])
        return {
            "dataset_id": dataset.id,
            "sample_count": dataset.sample_count,
            "class_distribution": dict(class_distribution),
            "versions_count": len(dataset.versions),
        }

    async def delete_dataset(self, dataset_id: uuid.UUID) -> None:
        dataset = await self.datasets.get(dataset_id)
        if not dataset:
            raise NotFoundError(detail="Dataset not found.")
        if os.path.isdir(dataset.storage_path):
            shutil.rmtree(dataset.storage_path, ignore_errors=True)
        await self.datasets.delete(dataset)
        await self.session.commit()
