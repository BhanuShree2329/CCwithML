# SignaBridge AI — Backend Design (Phase 1)

Frontend inspected: TanStack Router + React + TypeScript + Tailwind + shadcn/ui
(`sign-sync-dialogue-main`). Currently 100% mocked — `src/lib/mock-auth.ts` uses
localStorage, and pages like `app.camera.tsx`, `app.analytics.tsx`, `app.history.tsx`
render simulated/random data. No frontend files will be modified. The backend below
is built so that, whenever you're ready, swapping the mock functions for real
`fetch`/`WebSocket` calls is a drop-in change (response shapes match what the mocks
already model, e.g. `AuthUser { id, name, email, role }`).

---

## 1. Backend Architecture

**Style:** Clean Architecture / Layered, Repository + Service pattern, dependency
injection via FastAPI's `Depends`.

```
┌─────────────────────────────────────────────────────────────┐
│  API Layer (FastAPI routers)                                │
│  - Request/response validation (Pydantic v2 schemas)        │
│  - AuthN/AuthZ guards (JWT + RBAC dependencies)              │
│  - Rate limiting, CORS                                       │
└───────────────────────────┬───────────────────────────────────┘
                            │ calls
┌───────────────────────────▼───────────────────────────────────┐
│  Service Layer (business logic)                              │
│  AuthService, UserService, TranslationService,                │
│  DatasetService, ModelService, AnalyticsService,              │
│  CameraSessionService, NotificationService                   │
└───────────────────────────┬───────────────────────────────────┘
                            │ calls
┌───────────────────────────▼───────────────────────────────────┐
│  Repository Layer (SQLAlchemy, data access only)              │
│  UserRepository, TranslationRepository, DatasetRepository,    │
│  ModelRepository, AnalyticsRepository, AuditLogRepository     │
└───────────────────────────┬───────────────────────────────────┘
                            │
      ┌─────────────────────┼───────────────────────┐
      ▼                     ▼                       ▼
 PostgreSQL              Redis                 Filesystem/Object
 (source of truth)   (sessions, cache,        storage (dataset
                      rate-limit, pub/sub      files, model
                      for WS fanout)           artifacts, MLflow)

┌─────────────────────────────────────────────────────────────┐
│  AI Layer (modular, framework-agnostic core)                 │
│  CameraFrameProcessor (OpenCV) → LandmarkExtractor            │
│  (MediaPipe Hands/Pose/FaceMesh) → GestureRecognizer          │
│  (PyTorch/ONNX) → SequenceRecognizer (Transformer, gloss→NL)  │
│  → InferenceResult. Swappable via a ModelRegistry that reads  │
│  the "active" DB row and loads the matching .onnx/.pt file.   │
└─────────────────────────────────────────────────────────────┘
```

**Key architectural decisions**

- **Ports & adapters for AI**: `app/ai/interfaces.py` defines abstract
  `LandmarkExtractor`, `GestureRecognizer`, `SequenceRecognizer` classes.
  Concrete MediaPipe/PyTorch/ONNX implementations live behind them, so a
  not-yet-trained model can be swapped for a stub/random-output implementation
  during development without touching routers or services.
- **Dependency Injection**: every router depends on service interfaces provided
  via `Depends(get_x_service)` factories in `app/api/deps.py`, which in turn
  build repositories from a request-scoped `AsyncSession`. Makes unit testing
  trivial (swap in fakes).
- **CQRS-lite for analytics**: analytics reads hit materialized aggregate
  tables (refreshed by a scheduled job / on-write triggers) instead of
  recomputing over raw translation history every request.
- **WebSockets** are a thin layer on top of the same services — a WS camera
  session calls the identical `CameraSessionService.process_frame()` that a
  hypothetical REST "single frame" endpoint would call, so logic isn't
  duplicated.
- **Async everywhere**: FastAPI + `asyncpg` via SQLAlchemy async engine;
  CPU-bound AI inference is offloaded to a `ProcessPoolExecutor` /
  background worker so it never blocks the event loop.

---

## 2. Folder Structure

```
backend/
├── alembic/
│   ├── versions/
│   └── env.py
├── alembic.ini
├── app/
│   ├── main.py                     # FastAPI app factory, startup/shutdown, middleware
│   ├── core/
│   │   ├── config.py               # Pydantic Settings (env vars)
│   │   ├── security.py             # JWT encode/decode, password hashing
│   │   ├── logging.py              # structured logging setup
│   │   ├── exceptions.py           # custom exception classes
│   │   ├── rate_limit.py           # Redis-backed limiter
│   │   └── redis.py                # Redis client factory
│   ├── db/
│   │   ├── base.py                 # Declarative Base, mixins (UUID PK, timestamps)
│   │   ├── session.py              # async engine/sessionmaker
│   │   └── models/
│   │       ├── user.py             # User, Role
│   │       ├── translation.py      # Translation, TranslationHistory, Conversation
│   │       ├── dataset.py          # Dataset, DatasetVersion
│   │       ├── model.py            # MLModel, ModelVersion, ModelMetric
│   │       ├── analytics.py        # AnalyticsSnapshot
│   │       ├── notification.py     # Notification
│   │       └── audit_log.py        # AuditLog
│   ├── schemas/                    # Pydantic v2 request/response DTOs
│   │   ├── auth.py
│   │   ├── user.py
│   │   ├── translation.py
│   │   ├── dataset.py
│   │   ├── model.py
│   │   ├── analytics.py
│   │   ├── notification.py
│   │   └── camera.py
│   ├── repositories/
│   │   ├── base.py                 # generic CRUD repository
│   │   ├── user_repository.py
│   │   ├── translation_repository.py
│   │   ├── dataset_repository.py
│   │   ├── model_repository.py
│   │   ├── analytics_repository.py
│   │   ├── notification_repository.py
│   │   └── audit_log_repository.py
│   ├── services/
│   │   ├── auth_service.py
│   │   ├── user_service.py
│   │   ├── translation_service.py
│   │   ├── dataset_service.py
│   │   ├── model_service.py
│   │   ├── analytics_service.py
│   │   ├── notification_service.py
│   │   └── camera_session_service.py
│   ├── ai/
│   │   ├── interfaces.py           # abstract base classes (ports)
│   │   ├── preprocessing.py        # OpenCV frame decode/resize/normalize
│   │   ├── landmarks/
│   │   │   ├── mediapipe_hands.py
│   │   │   ├── mediapipe_pose.py
│   │   │   └── mediapipe_face.py
│   │   ├── models/
│   │   │   ├── gesture_recognizer.py   # PyTorch/ONNX single-gesture classifier
│   │   │   ├── sequence_recognizer.py  # Transformer seq2seq gloss->sentence
│   │   │   └── registry.py             # loads "active" model per DB/ModelVersion
│   │   ├── pipeline.py             # orchestrates preprocessing→landmarks→models
│   │   └── tts/
│   │       └── speech_service.py   # optional text-to-speech generation
│   ├── api/
│   │   ├── deps.py                 # shared FastAPI dependencies (DB, auth, RBAC)
│   │   └── v1/
│   │       ├── router.py           # aggregates all routers under /api/v1
│   │       ├── auth.py
│   │       ├── users.py
│   │       ├── camera.py           # REST bits (session create, snapshot infer)
│   │       ├── translations.py
│   │       ├── datasets.py
│   │       ├── models.py
│   │       ├── analytics.py
│   │       └── notifications.py
│   ├── ws/
│   │   ├── connection_manager.py   # tracks active sockets, Redis pub/sub fanout
│   │   ├── camera_stream.py        # /ws/camera live inference
│   │   ├── translation_updates.py  # /ws/translations
│   │   └── notifications.py        # /ws/notifications
│   └── middleware/
│       ├── error_handler.py        # centralized exception → JSON response
│       ├── request_logging.py
│       └── cors.py
├── tests/
│   ├── conftest.py
│   ├── unit/
│   │   ├── test_auth_service.py
│   │   ├── test_translation_service.py
│   │   ├── test_dataset_service.py
│   │   ├── test_model_service.py
│   │   └── test_ai_pipeline.py
│   └── integration/
│       ├── test_auth_api.py
│       ├── test_translations_api.py
│       ├── test_datasets_api.py
│       ├── test_models_api.py
│       └── test_ws_camera.py
├── scripts/
│   ├── seed_admin.py                # creates default admin user
│   └── wait_for_db.py
├── storage/                        # bind-mounted volume: datasets/, models/, media/
├── mlruns/                         # MLflow tracking store (bind-mounted)
├── .env.example
├── pyproject.toml / requirements.txt
├── Dockerfile
├── docker-compose.yml
└── README.md
```

---

## 3. Database Schema (PostgreSQL, normalized, 3NF)

All tables: `id UUID PK default gen_random_uuid()`, `created_at`, `updated_at`
(server-side timestamps), soft-delete via `deleted_at NULL` where relevant.

### roles
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| name | VARCHAR(20) UNIQUE | `admin`, `user` |

### users
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| name | VARCHAR(120) | |
| email | VARCHAR(255) UNIQUE, indexed | |
| password_hash | VARCHAR(255) | bcrypt |
| role_id | UUID FK → roles.id | indexed |
| avatar_url | VARCHAR(500) NULL | |
| is_active | BOOLEAN default true | |
| is_verified | BOOLEAN default false | |
| last_login_at | TIMESTAMPTZ NULL | |
| created_at / updated_at | | |

### refresh_tokens
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| user_id | UUID FK → users.id, indexed | |
| token_hash | VARCHAR(255) UNIQUE | store hash, not raw token |
| expires_at | TIMESTAMPTZ | |
| revoked_at | TIMESTAMPTZ NULL | |
| created_at | | |

### conversations
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| user_id | UUID FK → users.id, indexed | |
| title | VARCHAR(255) NULL | auto-generated or user-set |
| started_at | TIMESTAMPTZ | |
| ended_at | TIMESTAMPTZ NULL | |
| language | VARCHAR(10) default 'en' | |

### translations
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| conversation_id | UUID FK → conversations.id, indexed NULL | |
| user_id | UUID FK → users.id, indexed | |
| gloss_sequence | TEXT[] | raw recognized sign tokens, e.g. `{HELLO,MY,NAME}` |
| translated_text | TEXT | natural-language sentence |
| language | VARCHAR(10) | |
| confidence | NUMERIC(5,2) | 0–100 |
| model_version_id | UUID FK → model_versions.id NULL | which model produced it |
| is_favorite | BOOLEAN default false | |
| audio_url | VARCHAR(500) NULL | generated TTS clip, if any |
| created_at | indexed | for time-range/search queries |

### translation_history
(append-only edit/replay/event log per translation — distinct from
`translations`, which holds current state)
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| translation_id | UUID FK → translations.id, indexed | |
| event_type | VARCHAR(30) | `created`, `edited`, `replayed`, `deleted`, `favorited` |
| payload | JSONB NULL | event-specific data |
| created_at | indexed | |

### datasets
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| name | VARCHAR(255) | |
| description | TEXT NULL | |
| owner_id | UUID FK → users.id | admin who uploaded |
| status | VARCHAR(20) | `processing`, `ready`, `failed` |
| sample_count | INTEGER default 0 | |
| storage_path | VARCHAR(500) | base path in storage volume |
| created_at / updated_at | | |

### dataset_versions
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| dataset_id | UUID FK → datasets.id, indexed | |
| version | VARCHAR(30) | e.g. `v1.0.0`, unique per dataset |
| file_path | VARCHAR(500) | |
| checksum | VARCHAR(128) | sha256, integrity check |
| stats | JSONB NULL | per-class counts, min/max, etc. |
| created_at | | |

Unique constraint: `(dataset_id, version)`.

### models
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| name | VARCHAR(255) | e.g. `SignAI Core` |
| task_type | VARCHAR(30) | `gesture_classifier`, `sequence_recognizer` |
| owner_id | UUID FK → users.id | |
| created_at | | |

### model_versions
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| model_id | UUID FK → models.id, indexed | |
| version | VARCHAR(30) | e.g. `v2.3.1` |
| framework | VARCHAR(20) | `pytorch`, `onnx` |
| artifact_path | VARCHAR(500) | .pt/.onnx file path |
| dataset_version_id | UUID FK → dataset_versions.id NULL | trained on |
| mlflow_run_id | VARCHAR(64) NULL | |
| is_active | BOOLEAN default false | only one active per task_type (partial unique index) |
| trained_at | TIMESTAMPTZ NULL | |
| created_at | | |

Partial unique index: `UNIQUE (task_type) WHERE is_active = true` (via join to
`models.task_type`, enforced at service layer + DB trigger).

### model_metrics
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| model_version_id | UUID FK → model_versions.id, indexed | |
| accuracy | NUMERIC(5,2) | |
| precision | NUMERIC(5,2) | |
| recall | NUMERIC(5,2) | |
| f1_score | NUMERIC(5,2) | |
| confusion_matrix | JSONB NULL | |
| evaluated_at | TIMESTAMPTZ | |

### analytics_snapshots
(pre-aggregated rollups refreshed periodically; powers the Analytics dashboard
without scanning raw tables each request)
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| metric_type | VARCHAR(40) | `daily_usage`, `accuracy_trend`, `gesture_frequency`, `word_frequency`, `error_rate` |
| dimension | VARCHAR(100) NULL | e.g. gesture label or word |
| value | NUMERIC(12,4) | |
| period_date | DATE, indexed | |
| created_at | | |

Composite index: `(metric_type, period_date)`.

### notifications
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| user_id | UUID FK → users.id, indexed NULL | NULL = broadcast |
| type | VARCHAR(40) | `model_deployed`, `dataset_ready`, `system`, ... |
| title | VARCHAR(255) | |
| body | TEXT NULL | |
| is_read | BOOLEAN default false | |
| created_at | indexed | |

### audit_logs
| column | type | notes |
|---|---|---|
| id | UUID PK | |
| user_id | UUID FK → users.id, indexed NULL | |
| action | VARCHAR(100) | e.g. `dataset.delete`, `model.activate` |
| resource_type | VARCHAR(50) | |
| resource_id | UUID NULL | |
| metadata | JSONB NULL | |
| ip_address | VARCHAR(45) NULL | |
| created_at | indexed | |

**Relationships summary**: `roles 1—N users`; `users 1—N conversations,
translations, refresh_tokens, notifications, audit_logs`; `conversations
1—N translations`; `translations 1—N translation_history`; `datasets 1—N
dataset_versions`; `models 1—N model_versions 1—N model_metrics`;
`dataset_versions 1—N model_versions` (training provenance).

All FKs indexed; all `created_at` columns used in range filters are indexed;
`users.email` and `dataset_versions(dataset_id, version)` /
`model_versions(model_id, version)` are unique.

---

## 4. API Specification (REST, `/api/v1`, OpenAPI via FastAPI Swagger)

Conventions: JSON in/out, JWT bearer auth (`Authorization: Bearer <token>`)
except where noted public, standard envelope on errors:
`{"detail": "message", "error_code": "..."}`. Pagination via
`?page=&page_size=` returning `{items, total, page, page_size}`.

### Auth — `/api/v1/auth`
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/register` | public | Create user (role=`user`); returns `AuthUser` + tokens |
| POST | `/login` | public | Validate credentials; returns access+refresh tokens + `AuthUser` |
| POST | `/refresh` | refresh token | Rotate access token |
| POST | `/logout` | user | Revoke refresh token |
| GET | `/me` | user | Current `AuthUser` |

### Users — `/api/v1/users`
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/me/profile` | user | Full profile |
| PATCH | `/me/profile` | user | Update name/avatar/etc. |
| POST | `/me/change-password` | user | Old + new password |
| GET | `/` | admin | List users (paginated, filter by role) |
| PATCH | `/{user_id}/role` | admin | Promote/demote |
| PATCH | `/{user_id}/status` | admin | Activate/deactivate |

### Camera / AI — `/api/v1/camera`
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/sessions` | user | Start a camera session, returns `session_id` |
| POST | `/sessions/{id}/frame` | user | Submit single base64 frame → `InferenceResult` (REST fallback for non-WS clients) |
| POST | `/sessions/{id}/end` | user | Close session, persist final translation |
| GET | `/sessions/{id}` | user | Session status/summary |

`InferenceResult` schema:
```json
{
  "session_id": "uuid",
  "gloss_sequence": ["HELLO", "MY", "NAME"],
  "recognized_sign": "HELLO",
  "confidence": 96.4,
  "translated_text": "Hello, my name is Alex.",
  "landmarks": {"hands": [...], "pose": [...], "face": [...]},
  "emotion": "happy",
  "timestamp": "2026-07-23T10:15:00Z"
}
```

### Translations — `/api/v1/translations`
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | user | List own history; `?search=&favorite=&date_from=&date_to=&language=` |
| GET | `/{id}` | user | Detail |
| PATCH | `/{id}` | user | e.g. toggle favorite |
| DELETE | `/{id}` | user | Soft delete |
| GET | `/export` | user | `?format=csv|pdf` |
| GET | `/conversations` | user | List conversations |
| GET | `/conversations/{id}` | user | Conversation + its translations |

### Datasets (Admin) — `/api/v1/datasets`
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | admin | List datasets |
| POST | `/` | admin | Upload dataset (multipart) → creates `Dataset` + v1 `DatasetVersion` |
| GET | `/{id}` | admin | Detail + versions |
| POST | `/{id}/versions` | admin | Upload new version |
| GET | `/{id}/stats` | admin | Per-class counts, sample stats |
| DELETE | `/{id}` | admin | Delete dataset (+ versions, cascading) |

### Models (Admin) — `/api/v1/models`
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | admin | List models + versions |
| POST | `/` | admin | Register model, upload artifact (multipart) |
| POST | `/{id}/versions` | admin | Upload new version |
| PATCH | `/versions/{version_id}/activate` | admin | Set active (deactivates previous for same task_type) |
| PATCH | `/versions/{version_id}/deactivate` | admin | |
| POST | `/versions/{version_id}/evaluate` | admin | Run evaluation on a dataset version → `ModelMetric` |
| GET | `/versions/{version_id}/metrics` | admin | Accuracy/Precision/Recall/F1/confusion matrix |

### Analytics (Admin) — `/api/v1/analytics`
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/overview` | admin | Avg accuracy, avg latency, sessions, error rate |
| GET | `/usage` | admin | Daily usage series `?days=30` |
| GET | `/accuracy-trend` | admin | Accuracy over time |
| GET | `/gesture-frequency` | admin | Top gestures |
| GET | `/word-frequency` | admin | Top words |
| GET | `/users` | admin | Per-user stats |

### Notifications — `/api/v1/notifications`
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | user | List own (+ broadcast) notifications |
| PATCH | `/{id}/read` | user | Mark read |
| PATCH | `/read-all` | user | Mark all read |

### WebSockets
| Path | Auth | Description |
|---|---|---|
| `/ws/camera/{session_id}?token=` | JWT in query/subprotocol | Client streams base64/binary frames; server pushes `InferenceResult` messages in real time |
| `/ws/translations?token=` | JWT | Server pushes new/updated `Translation` objects as they're created (multi-tab sync) |
| `/ws/notifications?token=` | JWT | Server pushes new `Notification` objects |

All endpoints documented automatically via FastAPI → Swagger UI at `/docs`
and ReDoc at `/redoc`, with tags matching the sections above, response models
for every status code (200/201/400/401/403/404/409/422/429/500), and
`security` schemes wired so "Authorize" works in Swagger.

---

## Next Step

Once you confirm this design, I'll implement **Module 1: Project Setup**
(folder scaffold, `pyproject.toml`/requirements, `core/config.py`,
`main.py` app factory, Docker Compose skeleton for Postgres/Redis, base
DB session/Alembic wiring) — and pause for your review before Module 2
(Authentication).

Anything you want changed in the architecture, schema, or API spec before I
start scaffolding?
