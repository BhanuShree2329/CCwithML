"""
PyTorch Dataset over extracted landmark .npy files. Each clip is a variable-
length (num_frames, FRAME_FEATURE_DIM) array; we resample it to a fixed
config.WINDOW_SIZE frames (uniform sampling across the clip -- standard for
isolated sign/action recognition, avoids the padding/masking complexity of
variable-length sequences while still capturing the whole gesture).
"""

import csv
import json
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import Dataset

import config


def build_label_vocab(labels_csv: Path) -> list[str]:
    glosses: set[str] = set()
    with open(labels_csv) as f:
        for row in csv.DictReader(f):
            glosses.add(row["gloss"])
    return sorted(glosses)


def resample_to_window(features: np.ndarray, window_size: int) -> np.ndarray:
    """Uniformly resample (T, D) -> (window_size, D). Repeats the last frame
    if the clip is shorter than the window (rare, short clips)."""
    t = features.shape[0]
    if t == 0:
        return np.zeros((window_size, features.shape[1] if features.ndim > 1 else config.FRAME_FEATURE_DIM), dtype=np.float32)
    if t == window_size:
        return features
    indices = np.linspace(0, t - 1, window_size).round().astype(int)
    return features[indices]


class SignLandmarkDataset(Dataset):
    def __init__(self, split: str, label_vocab: list[str], augment: bool = False):
        self.split = split
        self.label_vocab = label_vocab
        self.label_to_idx = {g: i for i, g in enumerate(label_vocab)}
        self.augment = augment and split == "train"

        labels_csv = config.DATA_DIR / "labels.csv"
        with open(labels_csv) as f:
            self.rows = []

            for r in csv.DictReader(f):
                if r["split"] != split:
                    continue
                if r["gloss"] not in self.label_to_idx:
                    continue

                path = config.LANDMARKS_DIR / split / f"{r['video_id']}.npy"
                if path.exists():
                    self.rows.append(r)

    def __len__(self) -> int:
        return len(self.rows)

    def __getitem__(self, idx: int):
        row = self.rows[idx]
        path = config.LANDMARKS_DIR / row["split"] / f"{row['video_id']}.npy"
        features = np.load(path).astype(np.float32)
        window = resample_to_window(features, config.WINDOW_SIZE)

        if self.augment:
            # Light Gaussian jitter on coordinates -- cheap, effective
            # regularization for small skeleton datasets.
            window = window + np.random.normal(0, 0.01, window.shape).astype(np.float32)

        label = self.label_to_idx[row["gloss"]]
        return torch.from_numpy(window), torch.tensor(label, dtype=torch.long)


def save_label_vocab(label_vocab: list[str], path: Path) -> None:
    path.write_text(json.dumps(label_vocab, indent=2))


def load_label_vocab(path: Path) -> list[str]:
    return json.loads(path.read_text())
