import numpy as np

from app.ai.feature_spec import FRAME_FEATURE_DIM, WINDOW_SIZE
from app.ai.models.gesture_recognizer import OnnxGestureRecognizer
from app.ai.models.sequence_recognizer import TransformerSequenceRecognizer


def test_gesture_recognizer_stub_handles_empty_window():
    recognizer = OnnxGestureRecognizer(model_path=None)
    result = recognizer.predict(np.empty((0, FRAME_FEATURE_DIM), dtype=np.float32))
    assert result.label == "NO_SIGN_DETECTED"
    assert result.confidence == 0.0


def test_gesture_recognizer_stub_is_deterministic():
    recognizer = OnnxGestureRecognizer(model_path=None)
    window = np.full((WINDOW_SIZE, FRAME_FEATURE_DIM), 0.3, dtype=np.float32)
    r1 = recognizer.predict(window)
    r2 = recognizer.predict(window)
    assert r1.label == r2.label
    assert r1.confidence == r2.confidence
    assert r1.label in recognizer.vocab


def test_gesture_recognizer_stub_differs_for_different_windows():
    recognizer = OnnxGestureRecognizer(model_path=None)
    window_a = np.full((WINDOW_SIZE, FRAME_FEATURE_DIM), 0.1, dtype=np.float32)
    window_b = np.full((WINDOW_SIZE, FRAME_FEATURE_DIM), 0.9, dtype=np.float32)
    result_a = recognizer.predict(window_a)
    result_b = recognizer.predict(window_b)
    # Not guaranteed to differ (hash collisions are possible) but overwhelmingly
    # likely for such different inputs -- catches an accidentally-constant stub.
    assert (result_a.label, result_a.confidence) != (result_b.label, result_b.confidence)


def test_sequence_recognizer_stub_joins_gloss_tokens():
    recognizer = TransformerSequenceRecognizer(model_path=None)
    result = recognizer.predict(["HELLO", "MY_NAME", "ALEX"])
    assert result.translated_text.startswith("Hello")
    assert result.translated_text.endswith(".")
    assert result.gloss_sequence == ["HELLO", "MY_NAME", "ALEX"]


def test_sequence_recognizer_handles_empty_input():
    recognizer = TransformerSequenceRecognizer(model_path=None)
    result = recognizer.predict([])
    assert result.translated_text == ""
    assert result.confidence == 0.0
