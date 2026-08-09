"""
Extracts per-frame landmark features from each prepared video clip and saves
one .npy array per clip: shape (num_frames, config.FRAME_FEATURE_DIM).

Implements the layout in FEATURE_SPEC.md exactly -- this MUST stay in sync
with backend/app/ai/feature_spec.py. Uses MediaPipe Holistic (not the
separate Hands/Pose/FaceMesh solutions the backend uses for live overlay
rendering) because Holistic gives stable left/right hand slots.
"""

import csv
from pathlib import Path
from pyexpat import features

import cv2
import mediapipe as mp
import numpy as np
from tqdm import tqdm

import config

mp_holistic = mp.solutions.holistic


def zeros_or_flat(landmark_list, num_points: int) -> np.ndarray:
    if landmark_list is None:
        return np.zeros(num_points * config.DIMS_PER_POINT, dtype=np.float32)
    return np.array(
        [c for lm in landmark_list.landmark for c in (lm.x, lm.y, lm.z)], dtype=np.float32
    )


def extract_video_features(video_path: Path, holistic: "mp_holistic.Holistic") -> np.ndarray:
    cap = cv2.VideoCapture(str(video_path))
    frames_features = []
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            result = holistic.process(rgb)

            left_hand = zeros_or_flat(result.left_hand_landmarks, config.HAND_LANDMARKS)
            right_hand = zeros_or_flat(result.right_hand_landmarks, config.HAND_LANDMARKS)
            pose = zeros_or_flat(result.pose_landmarks, config.POSE_LANDMARKS)

            frame_vec = np.concatenate([left_hand, right_hand, pose])
            frames_features.append(frame_vec)
    finally:
        cap.release()

    if not frames_features:
        return np.zeros((0, config.FRAME_FEATURE_DIM), dtype=np.float32)
    return np.stack(frames_features)


def main() -> None:
    if not config.LABELS_CSV.exists():
        raise SystemExit(f"{config.LABELS_CSV} not found -- run prepare_wlasl.py first.")

    with open(config.LABELS_CSV) as f:
        rows = list(csv.DictReader(f))

    for split in ("train", "val", "test"):
        (config.LANDMARKS_DIR / split).mkdir(parents=True, exist_ok=True)

    extracted_labels_path = config.LANDMARKS_DIR / "labels.csv"
    extracted_rows = []

    with mp_holistic.Holistic(
        static_image_mode=False, min_detection_confidence=0.5, min_tracking_confidence=0.5
    ) as holistic:
        for row in tqdm(rows, desc="Extracting landmarks"):
            print(f"Processing: {row['video_id']} ({row['gloss']})")
            video_path = config.VIDEOS_DIR / row["gloss"] / f"{row['video_id']}.mp4"
            if not video_path.exists():
                continue

            out_path = config.LANDMARKS_DIR / row["split"] / f"{row['video_id']}.npy"
            if out_path.exists():
                extracted_rows.append((row["video_id"], row["gloss"], row["split"]))
                continue

            try:
                features = extract_video_features(video_path, holistic)
            except Exception as e:
                print(f"Skipping {video_path}: {e}")
                continue

            if features.shape[0] == 0:
                continue
            np.save(out_path, features)
            extracted_rows.append((row["video_id"], row["gloss"], row["split"]))

    with open(extracted_labels_path, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["video_id", "gloss", "split"])
        writer.writerows(extracted_rows)

    print(f"\nExtracted {len(extracted_rows)} clips -> {config.LANDMARKS_DIR}")
    print(f"Label index written to {extracted_labels_path}")


if __name__ == "__main__":
    main()
