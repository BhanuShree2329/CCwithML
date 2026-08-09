import base64

import cv2
import numpy as np


def decode_base64_image(image_base64: str) -> np.ndarray:
    """Decode a base64 (optionally data-URI prefixed) JPEG/PNG string into a BGR numpy array."""
    if "," in image_base64[:60]:
        image_base64 = image_base64.split(",", 1)[1]
    raw = base64.b64decode(image_base64)
    arr = np.frombuffer(raw, dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None:
        raise ValueError("Could not decode image payload")
    return frame


def decode_binary_frame(data: bytes) -> np.ndarray:
    arr = np.frombuffer(data, dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None:
        raise ValueError("Could not decode binary frame")
    return frame


def preprocess_frame(frame: np.ndarray, target_width: int = 640) -> np.ndarray:
    """Resize (keeping aspect ratio) and convert BGR->RGB for MediaPipe consumption."""
    h, w = frame.shape[:2]
    if w > target_width:
        scale = target_width / w
        frame = cv2.resize(frame, (target_width, int(h * scale)))
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    return rgb
