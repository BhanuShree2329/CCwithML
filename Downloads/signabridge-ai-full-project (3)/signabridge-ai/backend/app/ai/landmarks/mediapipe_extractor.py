"""
Concrete LandmarkExtractor backed by MediaPipe Holistic.

Uses Holistic rather than separate Hands/Pose/FaceMesh models: Holistic
gives fixed left_hand_landmarks / right_hand_landmarks / pose_landmarks
slots (None when not visible) instead of an unordered list of "some hands
somewhere," which is what feature_spec.py needs for a consistent classifier
input. This must produce features via the exact same layout as
training/extract_landmarks.py -- see FEATURE_SPEC.md at the project root.

Face landmarks are still extracted and returned (for the frontend's visual
mesh overlay) but are excluded from the classifier's feature vector.
"""

import numpy as np

from app.ai.feature_spec import HAND_LANDMARKS, POSE_LANDMARKS, build_frame_feature_vector
from app.ai.interfaces import Landmarks, LandmarkExtractor
from app.core.logging import get_logger

logger = get_logger(__name__)

try:
    import mediapipe as mp

    _MEDIAPIPE_AVAILABLE = True
except ImportError:  # pragma: no cover - exercised only when mediapipe isn't installed
    _MEDIAPIPE_AVAILABLE = False
    logger.warning("mediapipe not installed; falling back to no-op landmark extraction")


def _flatten(landmark_list) -> list[float] | None:
    if landmark_list is None:
        return None
    return [c for lm in landmark_list.landmark for c in (lm.x, lm.y, lm.z)]


class MediaPipeLandmarkExtractor(LandmarkExtractor):
    def __init__(self) -> None:
        self._ready = _MEDIAPIPE_AVAILABLE
        if self._ready:
            self._holistic = mp.solutions.holistic.Holistic(
                static_image_mode=False,
                min_detection_confidence=0.5,
                min_tracking_confidence=0.5,
            )

    def extract(self, frame_rgb: np.ndarray) -> Landmarks:
        if not self._ready:
            return Landmarks()

        try:
            result = self._holistic.process(frame_rgb)
        except Exception:  # noqa: BLE001 - never let a bad frame crash a live session
            logger.exception("MediaPipe Holistic inference failed on frame")
            return Landmarks()

        left_hand = _flatten(result.left_hand_landmarks)
        right_hand = _flatten(result.right_hand_landmarks)
        pose = _flatten(result.pose_landmarks)
        face = _flatten(result.face_landmarks)

        # `Landmarks.hands`/`pose`/`face` stay list[list[float]] for the
        # existing WS/REST schema (frontend draws whatever's present);
        # `feature_vector` is the fixed-width array the classifier consumes.
        hands_out = [h for h in (left_hand, right_hand) if h is not None]
        pose_out = [pose] if pose is not None else []
        face_out = [face] if face is not None else []

        feature_vector = build_frame_feature_vector(
            left_hand or [0.0] * (HAND_LANDMARKS * 3),
            right_hand or [0.0] * (HAND_LANDMARKS * 3),
            pose or [0.0] * (POSE_LANDMARKS * 3),
        )

        return Landmarks(hands=hands_out, pose=pose_out, face=face_out, feature_vector=feature_vector)

    def close(self) -> None:
        if self._ready:
            self._holistic.close()
