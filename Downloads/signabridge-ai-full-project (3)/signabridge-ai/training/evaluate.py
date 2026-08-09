"""
Evaluates the best checkpoint on the held-out test split and writes
metrics.json in the exact shape the backend's ModelMetric table expects
(accuracy, precision, recall, f1_score, confusion_matrix) -- so
upload_to_backend.py can attach it directly to the uploaded ModelVersion.

Run after train.py: python evaluate.py
"""

import json

import torch
from sklearn.metrics import confusion_matrix, precision_recall_fscore_support
from torch.utils.data import DataLoader

import config
from dataset import SignLandmarkDataset, load_label_vocab
from model import build_model


def main() -> None:
    ckpt_path = config.CHECKPOINTS_DIR / "best_model.pt"
    if not ckpt_path.exists():
        raise SystemExit(f"{ckpt_path} not found -- run train.py first.")

    checkpoint = torch.load(ckpt_path, map_location="cpu")
    label_vocab = checkpoint["label_vocab"]

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = build_model(len(label_vocab)).to(device)
    model.load_state_dict(checkpoint["model_state_dict"])
    model.eval()

    test_ds = SignLandmarkDataset("test", label_vocab)
    if len(test_ds) == 0:
        print("No test-split clips found; evaluating on the val split instead.")
        test_ds = SignLandmarkDataset("val", label_vocab)
    test_loader = DataLoader(test_ds, batch_size=config.BATCH_SIZE, shuffle=False)

    all_preds, all_labels = [], []
    with torch.no_grad():
        for windows, labels in test_loader:
            logits = model(windows.to(device))
            preds = logits.argmax(dim=1).cpu()
            all_preds.extend(preds.tolist())
            all_labels.extend(labels.tolist())

    if not all_labels:
        raise SystemExit("Evaluation set is empty -- nothing to score.")

    accuracy = sum(p == l for p, l in zip(all_preds, all_labels)) / len(all_labels)
    precision, recall, f1, _ = precision_recall_fscore_support(
        all_labels, all_preds, average="macro", zero_division=0
    )
    cm = confusion_matrix(all_labels, all_preds, labels=list(range(len(label_vocab))))

    metrics = {
        "accuracy": round(accuracy * 100, 2),
        "precision": round(precision * 100, 2),
        "recall": round(recall * 100, 2),
        "f1_score": round(f1 * 100, 2),
        "confusion_matrix": {
            "labels": label_vocab,
            "matrix": cm.tolist(),
        },
        "num_test_samples": len(all_labels),
        "num_classes": len(label_vocab),
    }

    out_path = config.CHECKPOINTS_DIR / "metrics.json"
    out_path.write_text(json.dumps(metrics, indent=2))

    print(f"Test accuracy:  {metrics['accuracy']}%")
    print(f"Test precision: {metrics['precision']}% (macro)")
    print(f"Test recall:    {metrics['recall']}% (macro)")
    print(f"Test F1:        {metrics['f1_score']}% (macro)")
    print(f"\nWrote {out_path}")
    print("Next: python export_onnx.py")


if __name__ == "__main__":
    main()
