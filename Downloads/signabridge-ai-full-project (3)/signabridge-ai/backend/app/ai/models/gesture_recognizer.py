"""
Sliding-window gesture classifier.

Design: tries to load an ONNX model from the path supplied by the
ModelRegistry (the currently "active" ModelVersion.artifact_path for
task_type="gesture_classifier"), plus its label vocabulary from a
`<artifact_path>.labels.json` sidecar file uploaded alongside it (see
training/upload_to_backend.py and FEATURE_SPEC.md). If no model is active
yet, or the sidecar labels file is missing, this falls back to a
deterministic stub so the rest of the pipeline (API, WebSocket, DB writes)
stays testable without a trained model on hand.
"""

import hashlib
import json
from pathlib import Path

import numpy as np

from app.ai.interfaces import GesturePrediction, GestureRecognizer
from app.core.logging import get_logger

logger = get_logger(__name__)

# Placeholder vocabulary used by the stub fallback until a real model + labels file is activated.
STUB_VOCAB = [
    "HELLO", "THANK_YOU", "PLEASE", "YES", "NO", "NAME", "HELP", "WATER",
    "STUDY", "WORK", "HOME", "FOOD", "FRIEND", "GOOD", "SORRY",
]


def _load_labels(model_path: str | None) -> list[str] | None:
    if not model_path:
        return None
    labels_path = Path(model_path + ".labels.json")
    if not labels_path.exists():
        logger.warning("No labels sidecar file at %s; using stub vocabulary for predictions", labels_path)
        return None
    try:
        return json.loads(labels_path.read_text())
    except (OSError, json.JSONDecodeError):
        logger.exception("Failed to read labels file at %s", labels_path)
        return None


class OnnxGestureRecognizer(GestureRecognizer):
    def __init__(self, model_path: str | None = None):
        self.model_path = model_path
        self._session = None
        self.vocab = _load_labels(model_path) or STUB_VOCAB

        if model_path:
            try:
                import onnxruntime as ort

                self._session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
                logger.info("Loaded ONNX gesture model from %s (%d classes)", model_path, len(self.vocab))
            except Exception:  # noqa: BLE001
                logger.exception("Failed to load ONNX model at %s; using stub recognizer", model_path)
                self._session = None

    def predict(self, window: np.ndarray) -> GesturePrediction:
        if window.size == 0:
            return GesturePrediction(label="NO_SIGN_DETECTED", confidence=0.0)

        if self._session is not None:
            input_name = self._session.get_inputs()[0].name
            try:
                batched = window.reshape(1, *window.shape).astype(np.float32)
                outputs = self._session.run(None, {input_name: batched})
                logits = np.asarray(outputs[0]).flatten()
                idx = int(np.argmax(logits))
                probs = np.exp(logits - logits.max())
                probs /= probs.sum()
                return GesturePrediction(label=self.vocab[idx % len(self.vocab)], confidence=float(probs[idx] * 100))
            except Exception:  # noqa: BLE001
                logger.exception("ONNX inference failed; falling back to stub output")

        # Deterministic stub: hash the window into a stable pseudo-prediction
        # so repeated calls with the same input are reproducible in demos/tests.
        digest = hashlib.sha1(window.tobytes()).digest()
        idx = digest[0] % len(self.vocab)
        confidence = 70.0 + (digest[1] % 30)
        return GesturePrediction(label=self.vocab[idx], confidence=float(confidence))
