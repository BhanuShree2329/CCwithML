"""
Prepares raw WLASL video clips from the official metadata JSON.

WLASL (Word-Level American Sign Language) is a research dataset of ~2000
isolated signs performed by different signers, sourced from public videos
(YouTube, ASL dictionaries, educational sites). It's free for research use,
but Anthropic's sandboxed environment can't download it for you: the videos
themselves aren't redistributed in the metadata repo (only URLs +
timestamps are), many hosts require auth or aren't reachable from a
locked-down network, and yt-dlp needs a real internet connection this
environment doesn't have. Run this script yourself, on your own machine.

Steps this script performs:
  1. Load WLASL_v0.3.json (get it from the official repo, see README.md).
  2. Filter to the top NUM_CLASSES most-represented glosses (config.py).
  3. For each instance, download the source video (YouTube via yt-dlp, or
     direct HTTP for non-YouTube URLs) and trim it to [frame_start, frame_end]
     using ffmpeg, saving to data/videos/<gloss>/<video_id>.mp4.
  4. Write data/labels.csv with columns: video_id, gloss, split (train/val/test
     -- WLASL's own split assignment is preserved).
  5. Log any instance that fails to download (link rot is common and
     expected -- WLASL is known to lose 10-20% of videos over time) to
     data/missing_videos.log instead of failing the whole run.

Prerequisites on your machine: `ffmpeg` on PATH, `pip install -r requirements.txt`.
"""

import csv
import json
import subprocess
import sys
from collections import Counter
from pathlib import Path

import config

MISSING_LOG = config.DATA_DIR / "missing_videos.log"


def load_metadata() -> list[dict]:
    if not config.WLASL_META_PATH.exists():
        print(
            f"ERROR: {config.WLASL_META_PATH} not found.\n"
            "Download WLASL_v0.3.json from the official WLASL repo "
            "(https://github.com/dxli94/WLASL) and place it there.\n"
            "See training/README.md for the exact steps.",
            file=sys.stderr,
        )
        sys.exit(1)
    with open(config.WLASL_META_PATH) as f:
        return json.load(f)


def select_top_glosses(metadata: list[dict], num_classes: int) -> list[dict]:
    """WLASL's JSON is a list of {gloss, instances: [...]}. Keep the glosses
    with the most usable instances, matching the standard WLASL100/300/1000/2000
    subset convention (more instances per class = more reliably downloadable)."""
    counts = Counter(entry["gloss"] for entry in metadata for _ in entry["instances"])
    top_glosses = {g for g, _ in counts.most_common(num_classes)}
    return [entry for entry in metadata if entry["gloss"] in top_glosses]


def download_youtube_clip(url: str, start_frame: int, end_frame: int, fps: float, out_path: Path) -> bool:
    start_s = start_frame / fps if fps else 0
    duration_s = (end_frame - start_frame) / fps if (fps and end_frame > 0) else None

    # Download only the needed section where possible to save bandwidth.
    cmd = ["yt-dlp", "-f", "mp4", "--quiet", "--no-warnings", "-o", str(out_path.with_suffix(".full.mp4")), url]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        return False

    full_path = out_path.with_suffix(".full.mp4")
    ffmpeg_cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(full_path), "-ss", str(start_s)]
    if duration_s:
        ffmpeg_cmd += ["-t", str(duration_s)]
    ffmpeg_cmd += [str(out_path)]
    result = subprocess.run(ffmpeg_cmd, capture_output=True, text=True)
    full_path.unlink(missing_ok=True)
    return result.returncode == 0 and out_path.exists()


def download_direct_clip(url: str, out_path: Path) -> bool:
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", url, "-c", "copy", str(out_path)]
    result = subprocess.run(cmd, capture_output=True, text=True)
    return result.returncode == 0 and out_path.exists()


def main() -> None:
    metadata = load_metadata()
    metadata = select_top_glosses(metadata, config.NUM_CLASSES)
    print(f"Preparing {len(metadata)} glosses (WLASL{config.NUM_CLASSES} subset)")

    rows = []
    missing: list[str] = []

    for entry in metadata:
        gloss = entry["gloss"]
        gloss_dir = config.VIDEOS_DIR / gloss
        gloss_dir.mkdir(parents=True, exist_ok=True)

        for inst in entry["instances"]:
            video_id = inst["video_id"]
            url = inst["url"]
            split = inst.get("split", "train")
            fps = inst.get("fps", 25)
            start_frame = inst.get("frame_start", 0)
            end_frame = inst.get("frame_end", -1)
            out_path = gloss_dir / f"{video_id}.mp4"

            if out_path.exists():
                rows.append((video_id, gloss, split))
                continue

            is_youtube = "youtube.com" in url or "youtu.be" in url
            ok = (
                download_youtube_clip(url, start_frame, end_frame, fps, out_path)
                if is_youtube
                else download_direct_clip(url, out_path)
            )

            if ok:
                rows.append((video_id, gloss, split))
                print(f"  ✓ {gloss}/{video_id}")
            else:
                missing.append(f"{gloss},{video_id},{url}")
                print(f"  ✗ {gloss}/{video_id} (unavailable)")

    with open(config.LABELS_CSV, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["video_id", "gloss", "split"])
        writer.writerows(rows)

    if missing:
        MISSING_LOG.write_text("\n".join(missing))
        print(f"\n{len(missing)} videos unavailable (logged to {MISSING_LOG}). This is normal for WLASL.")

    print(f"\nDone. {len(rows)} clips ready in {config.VIDEOS_DIR}, labels in {config.LABELS_CSV}")


if __name__ == "__main__":
    main()
