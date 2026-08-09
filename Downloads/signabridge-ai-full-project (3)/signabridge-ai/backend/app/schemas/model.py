import uuid
from datetime import datetime

from pydantic import BaseModel

from app.schemas.common import ORMBase


class ModelMetricOut(ORMBase):
    id: uuid.UUID
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    confusion_matrix: dict | None = None
    evaluated_at: datetime


class ModelVersionOut(ORMBase):
    id: uuid.UUID
    version: str
    framework: str
    is_active: bool
    trained_at: datetime | None = None
    created_at: datetime
    metrics: list[ModelMetricOut] = []


class MLModelOut(ORMBase):
    id: uuid.UUID
    name: str
    task_type: str
    created_at: datetime
    versions: list[ModelVersionOut] = []


class EvaluateModelRequest(BaseModel):
    """
    Metrics are computed by the training pipeline against a real held-out
    test set (see training/evaluate.py) and reported here -- the backend
    does not have the training dataset loader needed to score an arbitrary
    model architecture itself, so it records real results rather than
    fabricating them.
    """

    dataset_version_id: uuid.UUID | None = None
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    confusion_matrix: dict | None = None
