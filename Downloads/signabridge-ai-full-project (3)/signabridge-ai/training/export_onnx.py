"""
Exports the best checkpoint to ONNX and verifies numeric parity against the
PyTorch model before declaring success. Writes:
  exports/gesture_classifier.onnx
  exports/gesture_classifier.labels.json   (index -> gloss, see FEATURE_SPEC.md)

Run after evaluate.py: python export_onnx.py
"""

import json

import numpy as np
import onnx
import onnxruntime as ort
import torch

import config
from model import build_model


def main() -> None:
    ckpt_path = config.CHECKPOINTS_DIR / "best_model.pt"
    if not ckpt_path.exists():
        raise SystemExit(f"{ckpt_path} not found -- run train.py first.")

    checkpoint = torch.load(ckpt_path, map_location="cpu")
    label_vocab = checkpoint["label_vocab"]

    model = build_model(len(label_vocab))
    model.load_state_dict(checkpoint["model_state_dict"])
    model.eval()

    dummy_input = torch.randn(1, config.WINDOW_SIZE, config.FRAME_FEATURE_DIM)
    onnx_path = config.EXPORTS_DIR / "gesture_classifier.onnx"
    labels_path = config.EXPORTS_DIR / "gesture_classifier.labels.json"

    torch.onnx.export(
        model,
        dummy_input,
        str(onnx_path),
        input_names=["landmark_window"],
        output_names=["logits"],
        dynamic_axes={"landmark_window": {0: "batch"}, "logits": {0: "batch"}},
        opset_version=17,
    )
    labels_path.write_text(json.dumps(label_vocab, indent=2))

    # Validate the exported graph and check numeric parity vs. PyTorch.
    onnx_model = onnx.load(str(onnx_path))
    onnx.checker.check_model(onnx_model)

    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    test_input = np.random.randn(2, config.WINDOW_SIZE, config.FRAME_FEATURE_DIM).astype(np.float32)

    with torch.no_grad():
        torch_out = model(torch.from_numpy(test_input)).numpy()
    onnx_out = session.run(None, {"landmark_window": test_input})[0]

    max_diff = np.abs(torch_out - onnx_out).max()
    print(f"Max output difference (PyTorch vs ONNX): {max_diff:.6f}")
    if max_diff > 1e-3:
        raise SystemExit(
            f"ONNX export parity check FAILED (diff={max_diff:.6f} > 1e-3). "
            "Do not deploy this artifact -- investigate before proceeding."
        )

    print(f"\n Exported and verified: {onnx_path}")
    print(f" Label vocabulary:      {labels_path}")
    print(f"  {len(label_vocab)} classes, input shape (batch, {config.WINDOW_SIZE}, {config.FRAME_FEATURE_DIM})")
    print("\nNext: python upload_to_backend.py")


if __name__ == "__main__":
    main()
