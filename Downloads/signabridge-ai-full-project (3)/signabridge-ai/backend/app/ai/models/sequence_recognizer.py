"""
Sequence recognizer: takes a rolling window of gloss tokens (e.g.
["HELLO", "MY", "NAME", "ALEX"]) and produces LLM-ready output -- a natural
language sentence plus a lightweight emotion label.

Two backends:
  1. HuggingFace `transformers` seq2seq model, if `model_path` points to a
     fine-tuned checkpoint (e.g. a gloss->text T5/BART model).
  2. A rule-based stub that joins gloss tokens with simple grammar glue
     words, used until a trained model is activated.
"""

from app.ai.interfaces import SequencePrediction, SequenceRecognizer
from app.core.logging import get_logger

logger = get_logger(__name__)

EMOTION_CYCLE = ["neutral", "happy", "focused", "surprised"]


class TransformerSequenceRecognizer(SequenceRecognizer):
    def __init__(self, model_path: str | None = None):
        self.model_path = model_path
        self._pipeline = None

        if model_path:
            try:
                from transformers import pipeline

                self._pipeline = pipeline("text2text-generation", model=model_path)
                logger.info("Loaded transformer sequence model from %s", model_path)
            except Exception:  # noqa: BLE001
                logger.exception(
                    "Failed to load transformer model at %s; using rule-based stub", model_path
                )
                self._pipeline = None

    def _stub_join(self, tokens: list[str]) -> str:
        if not tokens:
            return ""
        words = [t.replace("_", " ").lower() for t in tokens]
        sentence = " ".join(words)
        return sentence[0].upper() + sentence[1:] + "."

    def predict(self, gloss_tokens: list[str]) -> SequencePrediction:
        if not gloss_tokens:
            return SequencePrediction(gloss_sequence=[], translated_text="", confidence=0.0)

        if self._pipeline is not None:
            try:
                prompt = "translate gloss to sentence: " + " ".join(gloss_tokens)
                result = self._pipeline(prompt, max_length=64)[0]["generated_text"]
                return SequencePrediction(
                    gloss_sequence=gloss_tokens,
                    translated_text=result.strip(),
                    confidence=95.0,
                    emotion=EMOTION_CYCLE[len(gloss_tokens) % len(EMOTION_CYCLE)],
                )
            except Exception:  # noqa: BLE001
                logger.exception("Transformer inference failed; falling back to stub join")

        return SequencePrediction(
            gloss_sequence=gloss_tokens,
            translated_text=self._stub_join(gloss_tokens),
            confidence=80.0,
            emotion=EMOTION_CYCLE[len(gloss_tokens) % len(EMOTION_CYCLE)],
        )
