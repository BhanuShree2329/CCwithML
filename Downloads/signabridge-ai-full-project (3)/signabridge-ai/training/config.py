"""
Central configuration for the WLASL training pipeline. Edit these values
directly (simpler than an argparse jungle for a research pipeline you'll
tweak often) or override via environment variables where noted.
"""

import os
from pathlib import Path

# --- Paths ---------------------------------------------------------------
ROOT_DIR = Path(__file__).parent
DATA_DIR = ROOT_DIR / "data"
WLASL_META_PATH = DATA_DIR / "WLASL_v0.3.json"           # WLASL metadata JSON
VIDEOS_DIR = DATA_DIR / "videos"                          # <gloss>/<video_id>.mp4
LANDMARKS_DIR = DATA_DIR / "landmarks"                    # <split>/<video_id>.npy
LABELS_CSV = DATA_DIR / "labels.csv"                      # video_id,gloss,split
CHECKPOINTS_DIR = ROOT_DIR / "checkpoints"
EXPORTS_DIR = ROOT_DIR / "exports"
TENSORBOARD_DIR = ROOT_DIR / "runs"
MLFLOW_TRACKING_URI = os.environ.get("MLFLOW_TRACKING_URI", f"file:{ROOT_DIR / 'mlruns'}")

# --- Dataset subset --------------------------------------------------------
# WLASL ships as nested subsets by vocabulary size: 100 / 300 / 1000 / 2000
# glosses. Start with WLASL100 -- trains in a couple hours on one GPU and is
# enough to prove the pipeline before committing a day to WLASL2000.
NUM_CLASSES = int(os.environ.get("WLASL_SUBSET", "100"))

# --- Feature extraction (must match backend/app/ai/feature_spec.py) -------
HAND_LANDMARKS = 21
POSE_LANDMARKS = 33
DIMS_PER_POINT = 3  # x, y, z
FRAME_FEATURE_DIM = (HAND_LANDMARKS * 2 + POSE_LANDMARKS) * DIMS_PER_POINT  # = 225
WINDOW_SIZE = 32           # frames per training/inference window
WINDOW_STRIDE = 2          # frame stride when sampling a clip down to WINDOW_SIZE

# --- Model -----------------------------------------------------------------
MODEL_TYPE = "transformer"       # "transformer" | "bilstm"
HIDDEN_DIM = 256
NUM_LAYERS = 3
NUM_HEADS = 4                    # transformer only
DROPOUT = 0.2

# --- Training ----------------------------------------------------------
BATCH_SIZE = int(os.environ.get("BATCH_SIZE", "32"))
NUM_EPOCHS = int(os.environ.get("NUM_EPOCHS", "60"))
LEARNING_RATE = float(os.environ.get("LEARNING_RATE", "3e-4"))
WEIGHT_DECAY = 1e-4
LABEL_SMOOTHING = 0.1
EARLY_STOPPING_PATIENCE = 8
NUM_WORKERS = int(os.environ.get("NUM_WORKERS", "4"))
SEED = 42

DEVICE = os.environ.get("TRAIN_DEVICE", "cuda")  # falls back to cpu automatically if unavailable

for _dir in (DATA_DIR, VIDEOS_DIR, LANDMARKS_DIR, CHECKPOINTS_DIR, EXPORTS_DIR, TENSORBOARD_DIR):
    _dir.mkdir(parents=True, exist_ok=True)
