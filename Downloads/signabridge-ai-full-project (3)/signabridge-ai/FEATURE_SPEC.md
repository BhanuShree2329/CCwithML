# Landmark Feature Spec (v1)

This is the **single source of truth** for how a raw video frame's MediaPipe
landmarks are turned into the flat numeric vector a trained model consumes.
`training/extract_landmarks.py` (offline, building your dataset) and
`backend/app/ai/feature_spec.py` (online, live inference) both implement
*exactly* this layout. If you change one, change the other — otherwise a
model trained offline will silently misread live features.

## Why Holistic, not separate Hands/Pose/FaceMesh

MediaPipe's separate `Hands` solution detects "a left hand and a right hand
somewhere in frame" without a stable left/right assignment across frames.
`Holistic` gives you fixed `pose_landmarks`, `left_hand_landmarks`,
`right_hand_landmarks` slots directly (`None` when not visible), which is
what you want for a consistent feature vector. Both training extraction and
the backend's live extractor use `mp.solutions.holistic.Holistic`.

## Per-frame feature vector layout

Face landmarks are **excluded** from the model's feature vector by default
(matches common WLASL skeleton-based baselines — hands + body pose carry
almost all the discriminative signal, and leaving out ~1400 face floats
keeps the model small and fast). Face landmarks are still extracted and
sent to the frontend separately for the on-screen mesh overlay — this only
affects what the *classifier* sees.

| Segment      | Source                          | Points | Dims/point | Total dims |
|--------------|----------------------------------|--------|------------|-------------|
| Left hand    | `left_hand_landmarks`  (zeros if absent) | 21 | 3 (x,y,z) | 63 |
| Right hand   | `right_hand_landmarks` (zeros if absent) | 21 | 3 (x,y,z) | 63 |
| Pose         | `pose_landmarks` (zeros if absent), visibility dropped | 33 | 3 (x,y,z) | 99 |

**`FRAME_FEATURE_DIM = 63 + 63 + 99 = 225`**

Order within each segment follows MediaPipe's own landmark index order
(e.g. pose: nose, eyes, shoulders, elbows, wrists, hips, ... in MediaPipe's
standard 33-point order). Coordinates are MediaPipe's native normalized
`[0, 1]` image-relative x/y and roughly-metric z — no additional
normalization is applied at extraction time (the model's first layer / a
`LayerNorm` handles scale).

## Sequence window

A single frame is not a sign — a sign is a short motion. Both training and
live inference operate on a **sliding window of `WINDOW_SIZE` consecutive
frames** (default 32, ~1 second at ~30fps, configurable in
`training/config.py` and `backend/app/core/config.py` /
`AI_WINDOW_SIZE`). The model input is the window flattened in time-major
order:

```
window: (WINDOW_SIZE, FRAME_FEATURE_DIM)  ->  flattened: (WINDOW_SIZE * FRAME_FEATURE_DIM,)
```

ONNX export uses input shape `(batch, WINDOW_SIZE, FRAME_FEATURE_DIM)` with
a dynamic batch axis; the backend reshapes its single live window to
`(1, WINDOW_SIZE, FRAME_FEATURE_DIM)` before calling the session — see
`app/ai/models/gesture_recognizer.py`.

## Label vocabulary

Alongside `<model>.onnx`, the training pipeline writes `<model>.labels.json`
— a JSON array where index `i` is the gloss label for output class `i`.
Upload both files together (`upload_to_backend.py` does this automatically);
the backend loads the matching `.labels.json` next to whichever `.onnx` is
activated. If absent, the backend falls back to its built-in stub
vocabulary and logs a warning.
