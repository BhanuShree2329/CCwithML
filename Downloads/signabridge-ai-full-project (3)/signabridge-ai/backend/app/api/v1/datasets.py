import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile

from app.api.deps import CurrentUser, get_dataset_service, require_admin
from app.schemas.common import Message
from app.schemas.dataset import DatasetDetailOut, DatasetOut, DatasetStatsOut, DatasetVersionOut
from app.services.dataset_service import DatasetService

router = APIRouter(prefix="/datasets", tags=["Dataset Management"], dependencies=[Depends(require_admin)])

DatasetSvc = Annotated[DatasetService, Depends(get_dataset_service)]


@router.get("/", response_model=list[DatasetOut])
async def list_datasets(service: DatasetSvc, page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)):
    offset = (page - 1) * page_size
    return await service.list_datasets(offset, page_size)


@router.post("/", response_model=DatasetOut, status_code=201)
async def upload_dataset(
    user: CurrentUser,
    service: DatasetSvc,
    name: Annotated[str, Form()],
    description: Annotated[str | None, Form()] = None,
    file: UploadFile = File(...),
):
    raw_bytes = await file.read()
    return await service.upload_dataset(user.id, name, description, file.filename or "dataset.csv", raw_bytes)


@router.get("/{dataset_id}", response_model=DatasetDetailOut)
async def get_dataset(dataset_id: uuid.UUID, service: DatasetSvc):
    return await service.get_dataset(dataset_id)


@router.post("/{dataset_id}/versions", response_model=DatasetVersionOut, status_code=201)
async def add_dataset_version(dataset_id: uuid.UUID, service: DatasetSvc, file: UploadFile = File(...)):
    raw_bytes = await file.read()
    return await service.add_version(dataset_id, file.filename or "dataset.csv", raw_bytes)


@router.get("/{dataset_id}/stats", response_model=DatasetStatsOut)
async def dataset_stats(dataset_id: uuid.UUID, service: DatasetSvc):
    return await service.get_stats(dataset_id)


@router.delete("/{dataset_id}", response_model=Message)
async def delete_dataset(dataset_id: uuid.UUID, service: DatasetSvc):
    await service.delete_dataset(dataset_id)
    return Message(detail="Dataset deleted.")
