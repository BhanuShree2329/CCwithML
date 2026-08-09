"""
Smoke test for the training pipeline -- proves train.py / evaluate.py /
export_onnx.py actually run end-to-end, using synthetic (randomly generated)
landmark data.

IMPORTANT: this does NOT validate real sign-language recognition accuracy.
The "classes" here are just distinguishable random noise patterns; a model
"learning" them proves the code path works (data loading, training loop,
checkpointing, ONNX export, parity check), nothing more. Do not read the
resulting accuracy number as meaningful -- replace the synthetic data with
real extracted landmarks (prepare_wlasl.py + extract_landmarks.py) before
training a model you intend to actually use.

Run: python scripts/smoke_test.py
"""

import csv
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent))
import config  # noqa: E402

NUM_CLASSES = 4
CLIPS_PER_CLASS_PER_SPLIT = 6
MIN_FRAMES, MAX_FRAMES = 20, 45


def generate_synthetic_dataset() -> None:
    print(f"Generating synthetic dataset: {NUM_CLASSES} classes, "
          f"{CLIPS_PER_CLASS_PER_SPLIT} clips/class/split ...")

    for split in ("train", "val", "test"):
        (config.LANDMARKS_DIR / split).mkdir(parents=True, exist_ok=True)

    rows = []
    rng = np.random.default_rng(config.SEED)

    for class_idx in range(NUM_CLASSES):
        gloss = f"SMOKE_TEST_CLASS_{class_idx}"
        # Give each class a distinct mean so it's actually learnable -- a
        # sanity check that the training loop can fit *something*, not a
        # claim about real gesture separability.
        class_center = rng.normal(loc=class_idx * 2.0, scale=0.1, size=config.FRAME_FEATURE_DIM)

        for split in ("train", "val", "test"):
            for clip_idx in range(CLIPS_PER_CLASS_PER_SPLIT):
                num_frames = rng.integers(MIN_FRAMES, MAX_FRAMES)
                noise = rng.normal(loc=0.0, scale=0.3, size=(num_frames, config.FRAME_FEATURE_DIM))
                clip = (class_center + noise).astype(np.float32)

                video_id = f"{gloss}_{split}_{clip_idx}"
                out_path = config.LANDMARKS_DIR / split / f"{video_id}.npy"
                np.save(out_path, clip)
                rows.append((video_id, gloss, split))

    labels_path = config.LANDMARKS_DIR / "labels.csv"
    with open(labels_path, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["video_id", "gloss", "split"])
        writer.writerows(rows)

    print(f"Wrote {len(rows)} synthetic clips + {labels_path}")


def run_step(script: str) -> None:
    print(f"\n{'=' * 60}\nRunning {script}\n{'=' * 60}")
    env = {
        **os.environ,
        "NUM_EPOCHS": "3",
        "BATCH_SIZE": "4",
        "NUM_WORKERS": "0",
        "TRAIN_DEVICE": "cpu",
    }
    result = subprocess.run(
        [sys.executable, script], cwd=str(config.ROOT_DIR), env=env, capture_output=True, text=True
    )
    print(result.stdout)
    if result.returncode != 0:
        print(result.stderr, file=sys.stderr)
        raise SystemExit(f"{script} failed (exit {result.returncode})")


def cleanup() -> None:
    shutil.rmtree(config.LANDMARKS_DIR, ignore_errors=True)
    shutil.rmtree(config.CHECKPOINTS_DIR, ignore_errors=True)
    shutil.rmtree(config.EXPORTS_DIR, ignore_errors=True)
    shutil.rmtree(config.TENSORBOARD_DIR, ignore_errors=True)
    shutil.rmtree(Path(config.MLFLOW_TRACKING_URI.replace("file:", "")), ignore_errors=True)


def main() -> None:
    keep = "--keep" in sys.argv
    try:
        generate_synthetic_dataset()
        run_step("train.py")
        run_step("evaluate.py")
        run_step("export_onnx.py")

        metrics = json.loads((config.CHECKPOINTS_DIR / "metrics.json").read_text())
        print("\n" + "=" * 60)
        print("SMOKE TEST PASSED -- pipeline runs end-to-end.")
        print(f"(Synthetic-data accuracy: {metrics['accuracy']}% -- meaningless for real "
              f"sign recognition, see this script's docstring.)")
        print("=" * 60)
    finally:
        if not keep:
            cleanup()
        else:
            print("\n--keep passed: leaving synthetic data/checkpoints/exports in place for inspection.")


if __name__ == "__main__":
    main()
