"""
Backend-side implementation of training/FEATURE_SPEC.md. This MUST stay in
sync with training/dataset.py + training/extract_landmarks.py -- it defines
exactly how a live frame's MediaPipe Holistic landmarks are turned into the
flat vector the trained ONNX model expects.

Changing HAND_LANDMARKS/POSE_LANDMARKS/window size here without updating
the training-side config.py (and retraining) will silently break inference,
since ONNX has no way to know the semantic meaning of its input floats.
"""

import numpy as np

from app.core.config import settings

HAND_LANDMARKS = 21
POSE_LANDMARKS = 33
DIMS_PER_POINT = 3

FRAME_FEATURE_DIM = (HAND_LANDMARKS * 2 + POSE_LANDMARKS) * DIMS_PER_POINT  # 225
WINDOW_SIZE = settings.AI_WINDOW_SIZE  # frames per sliding-window classification


def build_frame_feature_vector(left_hand: list[float], right_hand: list[float], pose: list[float]) -> np.ndarray:
    """
    Assembles one frame's feature vector from already-flattened per-segment
    landmark lists (each a list of x,y,z floats in MediaPipe's own point
    order). Missing segments should be passed as an all-zero list of the
    correct length by the caller (see MediaPipeLandmarkExtractor).
    """
    vec = np.concatenate(
        [
            np.asarray(left_hand, dtype=np.float32),
            np.asarray(right_hand, dtype=np.float32),
            np.asarray(pose, dtype=np.float32),
        ]
    )
    if vec.shape[0] != FRAME_FEATURE_DIM:
        # Defensive: never let a malformed frame crash a live session --
        # pad/truncate to the expected width and let the model produce
        # whatever (likely low-confidence) prediction it does on bad input.
        fixed = np.zeros(FRAME_FEATURE_DIM, dtype=np.float32)
        n = min(vec.shape[0], FRAME_FEATURE_DIM)
        fixed[:n] = vec[:n]
        return fixed
    return vec
