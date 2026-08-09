import time
from collections import deque
from dataclasses import dataclass

import numpy as np

from app.ai.feature_spec import FRAME_FEATURE_DIM, WINDOW_SIZE
from app.ai.interfaces import Landmarks
from app.ai.landmarks.mediapipe_extractor import MediaPipeLandmarkExtractor
from app.ai.models.registry import model_registry
from app.ai.preprocessing import preprocess_frame

GLOSS_HISTORY_SIZE = 6          # how many recognized signs to keep for the sentence stage
MIN_SIGN_CONFIDENCE = 60.0      # below this, don't count the window as "a recognized sign"
REPEAT_SUPPRESS_WINDOWS = 8     # frames to wait before the same sign can be appended again


@dataclass
class PipelineFrameResult:
    landmarks: Landmarks
    recognized_sign: str
    sign_confidence: float
    gloss_sequence: list[str]
    translated_text: str
    sentence_confidence: float
    emotion: str | None
    fps: float
    latency_ms: float


class SignRecognitionPipeline:
    """
    Stateful per-session pipeline. Buffers a sliding window of per-frame
    feature vectors (see FEATURE_SPEC.md) -- a sign is a short motion, not a
    single frame, so classification only fires once the window is full and
    re-fires on a stride, rather than independently per frame. Recognized
    signs feed a rolling gloss history that the SequenceRecognizer turns
    into a sentence. One instance per active camera session (see
    CameraSessionService).
    """

    def __init__(self) -> None:
        self._landmark_extractor = MediaPipeLandmarkExtractor()
        self._frame_window: deque[np.ndarray] = deque(maxlen=WINDOW_SIZE)
        self._gloss_history: deque[str] = deque(maxlen=GLOSS_HISTORY_SIZE)
        self._last_frame_time: float | None = None
        self._frames_since_last_append = REPEAT_SUPPRESS_WINDOWS

    def process(self, raw_frame: np.ndarray) -> PipelineFrameResult:
        start = time.perf_counter()

        rgb = preprocess_frame(raw_frame)
        landmarks = self._landmark_extractor.extract(rgb)

        feature_vector = (
            landmarks.feature_vector if landmarks.feature_vector is not None
            else np.zeros(FRAME_FEATURE_DIM, dtype=np.float32)
        )
        self._frame_window.append(feature_vector)
        self._frames_since_last_append += 1

        gesture_recognizer = model_registry.get_gesture_recognizer()
        if len(self._frame_window) == WINDOW_SIZE:
            window_array = np.stack(self._frame_window)
            gesture = gesture_recognizer.predict(window_array)
        else:
            gesture = gesture_recognizer.predict(np.empty((0, FRAME_FEATURE_DIM), dtype=np.float32))

        if (
            gesture.label
            and gesture.label != "NO_SIGN_DETECTED"
            and gesture.confidence >= MIN_SIGN_CONFIDENCE
            and self._frames_since_last_append >= REPEAT_SUPPRESS_WINDOWS
        ):
            self._gloss_history.append(gesture.label)
            self._frames_since_last_append = 0

        sequence_recognizer = model_registry.get_sequence_recognizer()
        sequence = sequence_recognizer.predict(list(self._gloss_history))

        now = time.perf_counter()
        latency_ms = (now - start) * 1000
        fps = 1 / (now - self._last_frame_time) if self._last_frame_time else 0.0
        self._last_frame_time = now

        return PipelineFrameResult(
            landmarks=landmarks,
            recognized_sign=gesture.label,
            sign_confidence=gesture.confidence,
            gloss_sequence=list(self._gloss_history),
            translated_text=sequence.translated_text,
            sentence_confidence=sequence.confidence,
            emotion=sequence.emotion,
            fps=round(fps, 1),
            latency_ms=round(latency_ms, 1),
        )

    def reset(self) -> None:
        self._frame_window.clear()
        self._gloss_history.clear()
        self._last_frame_time = None
        self._frames_since_last_append = REPEAT_SUPPRESS_WINDOWS

    def close(self) -> None:
        self._landmark_extractor.close()
