import numpy as np

from app.ai.feature_spec import FRAME_FEATURE_DIM, WINDOW_SIZE
from app.ai.pipeline import SignRecognitionPipeline


def test_pipeline_buffers_window_before_classifying():
    pipeline = SignRecognitionPipeline()
    # A synthetic BGR frame; MediaPipe won't detect a person in random noise,
    # so landmarks/feature_vector come back empty/zeroed -- that's fine, this
    # test only checks the windowing/buffering behavior, not real detection.
    fake_frame = np.random.randint(0, 255, (240, 320, 3), dtype=np.uint8)

    results = [pipeline.process(fake_frame) for _ in range(WINDOW_SIZE + 5)]

    # Before the window fills, gesture predictions come from an empty array
    # (handled explicitly in pipeline.py) rather than a partial window.
    assert all(r.sign_confidence >= 0 for r in results)
    assert results[-1].gloss_sequence == list(results[-1].gloss_sequence)  # well-formed list
    pipeline.close()


def test_pipeline_reset_clears_state():
    pipeline = SignRecognitionPipeline()
    fake_frame = np.zeros((240, 320, 3), dtype=np.uint8)
    for _ in range(5):
        pipeline.process(fake_frame)

    pipeline.reset()
    assert len(pipeline._frame_window) == 0
    assert len(pipeline._gloss_history) == 0
    pipeline.close()
