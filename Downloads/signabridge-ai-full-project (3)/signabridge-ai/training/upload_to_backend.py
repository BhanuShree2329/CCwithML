"""
Uploads the exported ONNX gesture classifier to the live SignaBridge AI
backend, records its real evaluation metrics, and activates it so the
running ModelRegistry picks it up immediately.

Run after export_onnx.py and evaluate.py:
    python upload_to_backend.py --api-url http://localhost:8000 \
        --email admin@signabridge.ai --password Admin@12345
"""

import argparse
import json
from pathlib import Path

import httpx

import config


def login(client: httpx.Client, api_url: str, email: str, password: str) -> str:
    resp = client.post(f"{api_url}/api/v1/auth/login", json={"email": email, "password": password})
    resp.raise_for_status()
    return resp.json()["access_token"]


def register_model(client: httpx.Client, api_url: str, token: str, onnx_path: Path, labels_path: Path, version: str) -> dict:
    with open(onnx_path, "rb") as f, open(labels_path, "rb") as lf:
        resp = client.post(
            f"{api_url}/api/v1/models/",
            headers={"Authorization": f"Bearer {token}"},
            data={"name": "WLASL Gesture Classifier", "task_type": "gesture_classifier",
                  "version": version, "framework": "onnx"},
            files={
                "file": (onnx_path.name, f, "application/octet-stream"),
                "labels_file": (labels_path.name, lf, "application/json"),
            },
        )
    resp.raise_for_status()
    return resp.json()


def submit_metrics(client: httpx.Client, api_url: str, token: str, version_id: str, metrics: dict) -> dict:
    resp = client.post(
        f"{api_url}/api/v1/models/versions/{version_id}/evaluate",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "accuracy": metrics["accuracy"],
            "precision": metrics["precision"],
            "recall": metrics["recall"],
            "f1_score": metrics["f1_score"],
            "confusion_matrix": metrics["confusion_matrix"],
        },
    )
    resp.raise_for_status()
    return resp.json()


def activate(client: httpx.Client, api_url: str, token: str, version_id: str) -> dict:
    resp = client.patch(
        f"{api_url}/api/v1/models/versions/{version_id}/activate",
        headers={"Authorization": f"Bearer {token}"},
    )
    resp.raise_for_status()
    return resp.json()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--api-url", default="http://localhost:8000")
    parser.add_argument("--email", default="admin@signabridge.ai")
    parser.add_argument("--password", default="Admin@12345")
    parser.add_argument("--version", default="v1.0.0")
    parser.add_argument("--activate", action="store_true", default=True)
    parser.add_argument("--no-activate", dest="activate", action="store_false")
    args = parser.parse_args()

    onnx_path = config.EXPORTS_DIR / "gesture_classifier.onnx"
    labels_path = config.EXPORTS_DIR / "gesture_classifier.labels.json"
    metrics_path = config.CHECKPOINTS_DIR / "metrics.json"

    for p in (onnx_path, labels_path, metrics_path):
        if not p.exists():
            raise SystemExit(f"{p} not found. Run train.py -> evaluate.py -> export_onnx.py first.")

    metrics = json.loads(metrics_path.read_text())

    with httpx.Client(timeout=60.0) as client:
        print(f"Logging in to {args.api_url} as {args.email} ...")
        token = login(client, args.api_url, args.email, args.password)

        print(f"Uploading {onnx_path.name} + {labels_path.name} ...")
        model = register_model(client, args.api_url, token, onnx_path, labels_path, args.version)
        version_id = model["versions"][0]["id"]
        print(f"  -> registered model {model['id']}, version {version_id}")

        print("Submitting real evaluation metrics ...")
        submit_metrics(client, args.api_url, token, version_id, metrics)
        print(f"  -> accuracy={metrics['accuracy']}% precision={metrics['precision']}% "
              f"recall={metrics['recall']}% f1={metrics['f1_score']}%")

        if args.activate:
            print("Activating model version ...")
            activate(client, args.api_url, token, version_id)
            print("  -> active. Live camera sessions will use it immediately.")
        else:
            print(f"Not activated. Activate manually via PATCH /api/v1/models/versions/{version_id}/activate")

    print("\nDone.")


if __name__ == "__main__":
    main()
