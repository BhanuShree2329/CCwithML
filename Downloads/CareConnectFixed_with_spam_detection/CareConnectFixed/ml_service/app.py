"""
CareConnect — ML Priority Prediction Service
Flask microservice that wraps the severity_model + vectorizer.
Runs on http://localhost:5001

Endpoints:
  POST /predict         { "text": "..." }  -> { "priority": "High", "confidence": 0.82, "probabilities": {...} }
  POST /predict-batch   { "texts": [...] } -> [{ "priority": ..., "confidence": ..., "probabilities": ... }, ...]
  GET  /health          -> { "status": "ok" }
"""

import os
import pickle
import warnings
from flask import Flask, request, jsonify
from flask_cors import CORS

warnings.filterwarnings("ignore")  # suppress sklearn version warnings

# ── Load models ───────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

with open(os.path.join(BASE_DIR, "severity_model.pkl"), "rb") as f:
    model = pickle.load(f)

with open(os.path.join(BASE_DIR, "vectorizer.pkl"), "rb") as f:
    vectorizer = pickle.load(f)

# Compatibility fix for older/newer sklearn pickles
if not hasattr(model, "multi_class"):
    model.multi_class = "auto"

CLASSES = model.classes_.tolist()  # ['High', 'Low', 'Medium', 'Severe']

# ── App ───────────────────────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app)  # allow Node.js backend to call this


def _safe_predict_proba(X):
    """
    Safely compute class probabilities.
    If sklearn compatibility issues break predict_proba, fall back
    to a one-hot confidence based on the predicted label.
    """
    try:
        if not hasattr(model, "multi_class"):
            model.multi_class = "auto"
        probs = model.predict_proba(X)[0]
        return [float(p) for p in probs]
    except Exception as e:
        print(f"[ML Service] predict_proba failed, using fallback: {e}")
        pred_label = model.predict(X)[0]
        fallback = [0.0] * len(CLASSES)
        if pred_label in CLASSES:
            fallback[CLASSES.index(pred_label)] = 1.0
        return fallback


def predict_one(text: str) -> dict:
    """Run prediction for a single text string."""
    text = str(text).strip()

    if not text:
        return {
            "priority": "Low",
            "confidence": 1.0,
            "probabilities": {c: 0.0 for c in CLASSES},
        }

    X = vectorizer.transform([text])

    # Get predicted label safely
    label = model.predict(X)[0]

    # Get probabilities safely
    probs = _safe_predict_proba(X)

    prob_map = {cls: round(float(p), 4) for cls, p in zip(CLASSES, probs)}
    confidence = round(float(max(probs)), 4) if probs else 0.0

    return {
        "priority": str(label),      # e.g. "High"
        "confidence": confidence,    # e.g. 0.82
        "probabilities": prob_map,   # e.g. {"High": 0.82, "Low": 0.05, ...}
    }


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "model": "severity_classifier", "classes": CLASSES})


@app.route("/predict", methods=["POST"])
def predict():
    data = request.get_json(silent=True)
    if not data or "text" not in data:
        return jsonify({"error": "Request body must include a 'text' field"}), 400

    result = predict_one(data["text"])
    return jsonify(result)


@app.route("/predict-batch", methods=["POST"])
def predict_batch():
    data = request.get_json(silent=True)
    if not data or "texts" not in data or not isinstance(data["texts"], list):
        return jsonify({"error": "Request body must include a 'texts' array"}), 400

    results = [predict_one(t) for t in data["texts"]]
    return jsonify(results)


if __name__ == "__main__":
    port = int(os.environ.get("ML_PORT", 5001))
    print(f"[ML Service] Running on http://localhost:{port}")
    print(f"[ML Service] Classes: {CLASSES}")
    app.run(host="0.0.0.0", port=port, debug=False)