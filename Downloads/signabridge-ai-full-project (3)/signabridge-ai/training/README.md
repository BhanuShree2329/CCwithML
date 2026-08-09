# SignaBridge AI — Model Training Pipeline

Trains a real sign-language gesture classifier and plugs it into the live
backend. **Run this on your own machine with a GPU** — see
`TRAINING_LIMITATIONS.md` at the project root for exactly why this
couldn't be trained inside the assistant's sandbox.

This pipeline classifies **isolated signs** (one gloss label per short clip)
using a sliding window of MediaPipe landmarks — see `../FEATURE_SPEC.md` for
the exact feature layout, which the backend's live inference implements
identically. The gloss→sentence stage (turning a sequence of recognized
signs into a natural-language sentence) is a separate, much smaller problem
already handled by `backend/app/ai/models/sequence_recognizer.py` (rule-based
by default; swap in a fine-tuned T5/BART checkpoint there if you want that
stage trained too — not covered by this pipeline).

## Hardware & time expectations

| Subset | Classes | Est. clips | Training time (1 GPU) | Training time (CPU) |
|---|---|---|---|---|
| WLASL100 | 100 | ~2,000 | 20–40 min | 3–6 hours |
| WLASL300 | 300 | ~6,000 | 1–2 hours | 10+ hours |
| WLASL1000/2000 | 1000/2000 | 20,000+ | Half a day+ | Not realistic |

Start with **WLASL100** (`WLASL_SUBSET=100`, the default) to prove the whole
loop works before committing more time. CPU training works but is slow —
MediaPipe landmark extraction (a one-time cost) also runs fine on CPU.

## 1. Get the dataset

WLASL's videos are sourced from YouTube/public sites and aren't
redistributed directly — you download the metadata + clips yourself:

```bash
git clone https://github.com/dxli94/WLASL.git /tmp/wlasl-repo
cp /tmp/wlasl-repo/start_kit/WLASL_v0.3.json data/WLASL_v0.3.json
```

Install `ffmpeg` (required for trimming clips) if you don't have it:
`apt install ffmpeg` / `brew install ffmpeg`.

## 2. Install dependencies

```bash
cd training
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

If you have an NVIDIA GPU, install the matching CUDA build of PyTorch from
[pytorch.org](https://pytorch.org/get-started/locally/) instead of the
default `pip install torch` — the plain PyPI wheel is CPU-only-compatible
but won't be built against your specific CUDA version.

**Known version gotcha**: MediaPipe's legacy `mp.solutions` API (which
`Holistic` lives in) was still present as of `mediapipe==0.10.18` but has
been removed/restructured in some newer releases (0.10.33 tested here has
no `mp.solutions` at all). If `import mediapipe; mediapipe.solutions` fails,
pin back to `0.10.18` (already the version in `requirements.txt`) rather
than upgrading.

## 3. Run the pipeline, in order

```bash
python prepare_wlasl.py       # downloads + trims videos -> data/videos/, data/labels.csv
python extract_landmarks.py   # MediaPipe Holistic -> data/landmarks/<split>/*.npy
python train.py                # trains, writes checkpoints/best_model.pt
python evaluate.py             # real metrics on the test split -> checkpoints/metrics.json
python export_onnx.py          # exports + verifies -> exports/gesture_classifier.onnx
python upload_to_backend.py --api-url http://localhost:8000 \
    --email admin@signabridge.ai --password Admin@12345
```

`prepare_wlasl.py` will lose some percentage of clips to link rot (videos
removed from YouTube over the years) — this is normal for WLASL and the
script logs unavailable ones to `data/missing_videos.log` rather than
failing the run.

## 4. Sanity-check the code first (recommended)

Before spending hours downloading/training on WLASL, prove the pipeline
itself works with synthetic data:

```bash
python scripts/smoke_test.py
```

This generates fake landmark arrays for a few distinguishable synthetic
classes and runs `train.py` → `evaluate.py` → `export_onnx.py` against them
in a couple minutes. **The accuracy number this prints is meaningless** —
it's classifying noise patterns it invented the labels for, not real signs.
It only proves: data loading works, the training loop runs and checkpoints,
evaluation computes real sklearn metrics correctly, and ONNX export matches
the PyTorch model's output. Pass `--keep` to leave the synthetic
checkpoints/exports in place for inspection instead of cleaning them up.

## 5. Configuration

All knobs are in `config.py` — most relevantly:
- `WLASL_SUBSET` env var (or edit `NUM_CLASSES`): 100/300/1000/2000
- `MODEL_TYPE`: `"transformer"` (stronger, needs more data) or `"bilstm"`
  (trains faster, more forgiving on WLASL100-sized data)
- `WINDOW_SIZE` / `WINDOW_STRIDE`: must match `backend/app/core/config.py`'s
  `AI_WINDOW_SIZE` if you change it — see `../FEATURE_SPEC.md`

**Don't change `config.py` between `train.py` and `export_onnx.py`/
`evaluate.py` for the same run** — those steps rebuild the model
architecture from current config values, not from anything saved in the
checkpoint. If you need to experiment with different hyperparameters,
finish evaluating/exporting one run before changing config for the next.

## 6. What happens after upload_to_backend.py

- The `.onnx` file + its `.labels.json` sidecar are saved under the
  backend's `storage/models/` volume.
- Real evaluation metrics are recorded against the `ModelVersion`.
- If `--activate` (the default), the backend's in-memory `ModelRegistry`
  picks up the new model **immediately** — no restart needed. Any camera
  session connected via `/ws/camera/{id}` starts getting real predictions
  on its next frame.
- Verify: `GET /api/v1/models/` (Swagger UI) should show your version as
  `is_active: true` with real (non-random) metrics attached.

## Files

| File | Purpose |
|---|---|
| `config.py` | All hyperparameters and paths |
| `prepare_wlasl.py` | Download/trim WLASL video clips |
| `extract_landmarks.py` | MediaPipe Holistic → per-clip `.npy` landmark arrays |
| `dataset.py` | PyTorch `Dataset`, fixed-window resampling |
| `model.py` | Transformer / BiLSTM sequence classifier |
| `train.py` | Training loop, TensorBoard + MLflow logging, checkpointing |
| `evaluate.py` | Real accuracy/precision/recall/F1/confusion matrix on test split |
| `export_onnx.py` | ONNX export with PyTorch-parity verification |
| `upload_to_backend.py` | Upload + record metrics + activate via the live API |
| `scripts/smoke_test.py` | End-to-end pipeline check with synthetic data |
