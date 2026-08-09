"""
In-memory registry that tracks which trained model artifact is "active" for
each AI task (gesture_classifier, sequence_recognizer) and lazily
(re)instantiates the corresponding adapter. Refreshed by ModelService
whenever an admin activates/deactivates a model version, and read by
CameraSessionService on every inference call.
"""

import asyncio

from app.ai.interfaces import GestureRecognizer, SequenceRecognizer
from app.ai.models.gesture_recognizer import OnnxGestureRecognizer
from app.ai.models.sequence_recognizer import TransformerSequenceRecognizer
from app.core.logging import get_logger

logger = get_logger(__name__)

GESTURE_TASK = "gesture_classifier"
SEQUENCE_TASK = "sequence_recognizer"


class ModelRegistry:
    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._active_paths: dict[str, str | None] = {GESTURE_TASK: None, SEQUENCE_TASK: None}
        self._gesture_recognizer: GestureRecognizer = OnnxGestureRecognizer(
    model_path="app/ai/models/gesture_classifier.onnx"
)
        self._sequence_recognizer: SequenceRecognizer = TransformerSequenceRecognizer(model_path=None)

    async def set_active_path(self, task_type: str, artifact_path: str | None) -> None:
        async with self._lock:
            if self._active_paths.get(task_type) == artifact_path:
                return
            self._active_paths[task_type] = artifact_path
            if task_type == GESTURE_TASK:
                self._gesture_recognizer = OnnxGestureRecognizer(model_path=artifact_path)
                logger.info("Activated gesture model: %s", artifact_path or "<stub>")
            elif task_type == SEQUENCE_TASK:
                self._sequence_recognizer = TransformerSequenceRecognizer(model_path=artifact_path)
                logger.info("Activated sequence model: %s", artifact_path or "<stub>")

    def get_gesture_recognizer(self) -> GestureRecognizer:
        return self._gesture_recognizer

    def get_sequence_recognizer(self) -> SequenceRecognizer:
        return self._sequence_recognizer


model_registry = ModelRegistry()
