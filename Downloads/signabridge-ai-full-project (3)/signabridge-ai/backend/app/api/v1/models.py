import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.api.deps import CurrentUser, get_model_service, require_admin
from app.schemas.model import EvaluateModelRequest, MLModelOut, ModelMetricOut, ModelVersionOut
from app.services.model_service import ModelService

router = APIRouter(prefix="/models", tags=["Model Management"], dependencies=[Depends(require_admin)])

ModelSvc = Annotated[ModelService, Depends(get_model_service)]


@router.get("/", response_model=list[MLModelOut])
async def list_models(service: ModelSvc):
    return await service.list_models()


@router.post("/", response_model=MLModelOut, status_code=201)
async def register_model(
    user: CurrentUser,
    service: ModelSvc,
    name: Annotated[str, Form()],
    task_type: Annotated[str, Form()],
    version: Annotated[str, Form()] = "v1.0.0",
    framework: Annotated[str, Form()] = "onnx",
    file: UploadFile = File(...),
    labels_file: UploadFile | None = File(None, description="Optional JSON array mapping class index -> label"),
):
    raw_bytes = await file.read()
    labels_bytes = await labels_file.read() if labels_file else None
    return await service.register_model(
        user.id, name, task_type, version, framework, file.filename or "model.onnx", raw_bytes, labels_bytes
    )


@router.get("/{model_id}", response_model=MLModelOut)
async def get_model(model_id: uuid.UUID, service: ModelSvc):
    return await service.get_model(model_id)


@router.post("/{model_id}/versions", response_model=ModelVersionOut, status_code=201)
async def add_model_version(
    model_id: uuid.UUID,
    service: ModelSvc,
    version: Annotated[str, Form()],
    framework: Annotated[str, Form()] = "onnx",
    dataset_version_id: Annotated[uuid.UUID | None, Form()] = None,
    file: UploadFile = File(...),
    labels_file: UploadFile | None = File(None, description="Optional JSON array mapping class index -> label"),
):
    raw_bytes = await file.read()
    labels_bytes = await labels_file.read() if labels_file else None
    return await service.add_version(
        model_id, version, framework, file.filename or "model.onnx", raw_bytes, dataset_version_id, labels_bytes
    )


@router.patch("/versions/{version_id}/activate", response_model=ModelVersionOut)
async def activate_version(version_id: uuid.UUID, service: ModelSvc):
    return await service.activate_version(version_id)


@router.patch("/versions/{version_id}/deactivate", response_model=ModelVersionOut)
async def deactivate_version(version_id: uuid.UUID, service: ModelSvc):
    return await service.deactivate_version(version_id)


@router.post("/versions/{version_id}/evaluate", response_model=ModelMetricOut)
async def evaluate_version(version_id: uuid.UUID, payload: EvaluateModelRequest, service: ModelSvc):
    return await service.evaluate_version(version_id, payload)


@router.get("/versions/{version_id}/metrics", response_model=ModelVersionOut)
async def get_metrics(version_id: uuid.UUID, service: ModelSvc):
    return await service.get_metrics(version_id)
