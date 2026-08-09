"""
Ports for the AI pipeline. Concrete adapters (MediaPipe, PyTorch, ONNX Runtime)
implement these so routers/services never depend on a specific ML framework.
Swap any adapter for a trained model, a stub, or a fake in tests without
touching calling code.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field

import numpy as np


@dataclass
class Landmarks:
    hands: list[list[float]] = field(default_factory=list)
    pose: list[list[float]] = field(default_factory=list)
    face: list[list[float]] = field(default_factory=list)
    # Fixed-width (feature_spec.FRAME_FEATURE_DIM,) vector for the classifier,
    # built from hands+pose only (see FEATURE_SPEC.md). None if extraction failed.
    feature_vector: np.ndarray | None = None


@dataclass
class GesturePrediction:
    label: str
    confidence: float


@dataclass
class SequencePrediction:
    gloss_sequence: list[str]
    translated_text: str
    confidence: float
    emotion: str | None = None


class LandmarkExtractor(ABC):
    @abstractmethod
    def extract(self, frame: np.ndarray) -> Landmarks:
        """Extract hand/pose/face landmarks from a single BGR frame."""


class GestureRecognizer(ABC):
    @abstractmethod
    def predict(self, window: np.ndarray) -> GesturePrediction:
        """Classify a (WINDOW_SIZE, FRAME_FEATURE_DIM) window of recent frames
        into one gesture/sign label -- a sign is a short motion, not a single
        frame, so this operates on a rolling buffer (see pipeline.py)."""


class SequenceRecognizer(ABC):
    @abstractmethod
    def predict(self, gloss_tokens: list[str]) -> SequencePrediction:
        """Turn a rolling window of gloss tokens into a natural-language sentence."""
