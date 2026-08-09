# SignaBridge AI — Backend

FastAPI backend for the SignaBridge AI sign-language translation platform.
Built to sit behind the existing React/TypeScript/Tailwind/shadcn frontend
(`sign-sync-dialogue-main`) without requiring any frontend changes.

See `docs/01-architecture-schema-api-spec.md` (provided separately) for the
full architecture, database schema, and API specification this backend
implements.

## Quick start (Docker — recommended)

```bash
cp .env.example .env        # edit SECRET_KEY and any other values
docker compose up --build
```

This starts:
- `db` — PostgreSQL 16
- `redis` — Redis 7 (sessions/cache/rate-limiting)
- `backend` — runs `wait_for_db.py` → `alembic upgrade head` → `seed_admin.py` → Uvicorn on `:8000`
- `mlflow` — MLflow tracking server on `:5000`

Once running:
- API docs (Swagger): http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc
- Health check: http://localhost:8000/health
- Default admin login (from `.env`): `admin@signabridge.ai` / `Admin@12345`

## Local development (without Docker)

Requires Python 3.12, a running PostgreSQL and Redis instance.

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # point DATABASE_URL / REDIS_URL at your local services
alembic upgrade head
python scripts/seed_admin.py
uvicorn app.main:app --reload
```

## Running tests

```bash
pip install -r requirements.txt
pytest
```

Unit tests exercise security utilities and the AI pipeline's stub-mode
behavior with no external dependencies. Integration tests exercise the
FastAPI app directly via `httpx.AsyncClient` (in-process, no server needed).
Full end-to-end tests against a live Postgres instance are best run via
`docker compose -f docker-compose.yml up -d db redis` and pointing
`DATABASE_URL` at that instance before running `pytest`.

## Project layout

```
app/
  core/        settings, JWT/password hashing, logging, exceptions, redis, rate limiting
  db/          SQLAlchemy engine/session + ORM models
  schemas/     Pydantic v2 request/response DTOs
  repositories/  data-access layer (one repository per aggregate)
  services/    business logic (one service per feature area)
  ai/          modular AI pipeline: preprocessing, MediaPipe landmarks,
               gesture/sequence recognizers (ONNX/PyTorch/Transformers with
               deterministic stub fallbacks), model registry, TTS hook
  api/v1/      REST routers
  ws/          WebSocket endpoints (camera stream, translation updates, notifications)
  middleware/  centralized error handling + request logging
alembic/       migrations
scripts/       seed_admin.py, wait_for_db.py
tests/         unit/ + integration/
```

## Plugging in trained models

The easiest path is `../training/` at the project root — a full WLASL-ready
pipeline that ends with `upload_to_backend.py` doing all of the below for
you. Manually, the contract is:

1. Train a model and export it to ONNX (`gesture_classifier`) or fine-tune a
   HuggingFace seq2seq checkpoint (`sequence_recognizer`).
2. Upload it via `POST /api/v1/models` (multipart: `file` + optional
   `labels_file`), then `POST /api/v1/models/{model_id}/versions` for
   subsequent versions. `labels_file` is a JSON array mapping output class
   index → gloss label, saved alongside the artifact as
   `<artifact_path>.labels.json` — `OnnxGestureRecognizer` loads it
   automatically. Without it, predictions fall back to a built-in stub
   vocabulary.
3. Submit real metrics via `POST /api/v1/models/versions/{version_id}/evaluate`
   (accuracy/precision/recall/f1_score/confusion_matrix) — computed by your
   own evaluation against a real held-out test set. The backend has no way
   to independently re-score an arbitrary model architecture, so it records
   what it's told rather than fabricating a number; there's no "auto
   evaluate" magic here.
4. Call `PATCH /api/v1/models/versions/{version_id}/activate`. The
   `ModelRegistry` picks up the new artifact path immediately — no restart
   needed — and all subsequent `/ws/camera/*` and `/api/v1/camera/*` calls
   use it.
5. Until a model is activated, the AI pipeline runs in a deterministic
   **stub mode** (same input → same output) so the rest of the system is
   fully testable without a trained model on hand.

The gesture classifier operates on a **32-frame sliding window** of
MediaPipe Holistic landmarks (hands + pose, 225 features/frame), not
single frames — see `../FEATURE_SPEC.md` for the exact contract your
exported ONNX model's input must match.

## Frontend integration notes

The frontend is already wired to this backend (see `../frontend/src/lib/auth-api.ts`
and `../frontend/src/routes/app.camera.tsx`) — auth, session refresh, and
live camera/WebSocket inference all call these real endpoints. No mocked
data paths remain in the frontend for these features.
