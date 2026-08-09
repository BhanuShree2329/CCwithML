# Why the AI models aren't trained yet

Straight answer to "did you train the ML/DL models": **no, not on real
data.** Here's exactly what was and wasn't possible, and what to do next.

## What actually blocks training in this sandbox

Checked directly, not assumed:

- **No GPU.** CPU-only, ~4GB RAM.
- **Very limited disk** (a few GB free at times) — a full PyTorch install
  with CUDA dependencies doesn't reliably fit, and repeatedly failed with
  "No space left on device" during this project.
- **Locked-down network.** Only package registries (PyPI, npm) and GitHub
  are reachable. Confirmed by testing directly: `raw.githubusercontent.com`
  returns 200, `kaggle.com` returns 403. Nearly every real sign-language
  dataset (WLASL, MS-ASL, INCLUDE, Sign Language MNIST, Google's GISLR) is
  hosted on Kaggle, Google Drive, or requires an access request form — none
  reachable from here.
- **No camera access**, so collecting original gesture data isn't an option
  either.

## What was actually done instead

1. **A complete, real training pipeline** (`training/`) — data prep,
   MediaPipe Holistic landmark extraction, a Transformer/BiLSTM sequence
   classifier, a training loop with TensorBoard + MLflow logging, real
   sklearn-based evaluation (accuracy/precision/recall/F1/confusion
   matrix — no placeholders), ONNX export with a numeric parity check
   against the PyTorch model, and an upload script that pushes the result
   into the live backend and activates it.

2. **The backend's live inference path was rebuilt to match it exactly** —
   same MediaPipe solution (`Holistic`), same feature vector layout, same
   32-frame sliding window (see `FEATURE_SPEC.md`). This was verified
   directly: `FRAME_FEATURE_DIM` printed as `225` from both the training
   config and the backend's `feature_spec.py` in the same session.

3. **What's verified to actually work**: the backend's full test suite
   (15/15 passing) including new tests for the windowed pipeline, live
   OpenAPI schema generation, and the windowing/resampling math executed
   directly with real numpy (not just read and assumed correct).

4. **What's written but not executed by me**: `training/scripts/smoke_test.py`
   (an end-to-end run using synthetic data, meant to prove the pipeline's
   plumbing works) couldn't be run here — PyTorch wouldn't install in the
   available disk space. You should run it yourself before trusting the
   pipeline with a multi-hour real WLASL training run.

## What you need to do

1. On a machine with a GPU (or patience, on CPU) and normal internet
   access: `cd training && pip install -r requirements.txt`
2. Run `python scripts/smoke_test.py` first — confirms the code runs
   before you spend hours downloading/training on real data.
3. Follow `training/README.md` to get WLASL and train for real.
4. `python upload_to_backend.py` when you have a model you trust.

Until then, the backend runs a clearly-labeled deterministic stub (same
input → same fake output) so the rest of the system — auth, API,
WebSockets, the frontend — is fully testable without a trained model.
