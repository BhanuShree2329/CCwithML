# SignaBridge AI — Full Project

AI-powered sign language translation platform: React/TypeScript frontend +
FastAPI backend + a real model training pipeline.

```
signabridge-ai/
├── README.md                  you are here
├── FEATURE_SPEC.md             the contract between training/ and backend/ inference
├── TRAINING_LIMITATIONS.md     honest read on what's trained vs. not, and why
├── frontend/                   React + TypeScript + Tailwind + shadcn/ui
├── backend/                    FastAPI + PostgreSQL + Redis + MediaPipe/ONNX
└── training/                   WLASL-ready training pipeline (run on your own GPU)
```

## Run the backend

```bash
cd backend
cp .env.example .env      # set a real SECRET_KEY
docker compose up --build
```
- API + Swagger docs: http://localhost:8000/docs
- Default admin: `admin@signabridge.ai` / `Admin@12345` (from `.env`)

Details: `backend/README.md`, `backend/docs/01-architecture-schema-api-spec.md`.

## Run the frontend

```bash
cd frontend
cp .env.example .env      # points VITE_API_URL at the backend above
npm install                # or: bun install
npm run dev                 # or: bun dev
```

The frontend is wired to the real backend: `src/lib/auth-api.ts` calls
`/api/v1/auth/*` for login/register/logout, and `src/routes/app.camera.tsx`
opens a real camera session and WebSocket (`/ws/camera/{id}`) for live
inference — no more mocked/simulated data. Log in with the admin credentials
above, or register a new account.

## Train a real model

The backend ships with a clearly-labeled **deterministic stub** in place of
a trained gesture classifier (same input → same fake output), so everything
else — auth, API, camera plumbing, WebSockets — is fully testable without
one. To train something real:

```bash
cd training
pip install -r requirements.txt
python scripts/smoke_test.py    # proves the pipeline runs, before you commit hours to real data
# then follow training/README.md to get WLASL and train for real
python upload_to_backend.py     # uploads + activates against your running backend
```

Read `TRAINING_LIMITATIONS.md` first — it's a direct account of why this
step needs your own GPU machine rather than being done for you here (no
GPU, very limited disk, and the real datasets live behind hosts this
environment's network can't reach).

## Status

- **Backend**: implemented and tested (15/15 tests passing) — auth, users,
  camera/AI pipeline with real MediaPipe Holistic landmark extraction,
  datasets, models, translations, analytics, notifications, WebSockets,
  Docker deployment. Gesture/sequence recognition run in stub mode until
  you train and activate a real model.
- **Frontend**: wired to the real backend for auth and live camera
  inference (`tsc`/`eslint`/`vite build` all clean). Google sign-in is
  honestly disabled (not implemented backend-side) rather than faked.
- **Training**: full pipeline written and statically verified
  (dimensions/shapes hand-checked against the backend's feature spec); the
  end-to-end run itself needs to happen on your machine — see
  `TRAINING_LIMITATIONS.md`.
