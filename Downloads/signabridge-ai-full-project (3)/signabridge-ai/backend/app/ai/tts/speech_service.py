"""
Optional TTS generation. Kept modular/pluggable: swap `synthesize` for a call
to a real engine (e.g. Coqui TTS, Azure Speech, ElevenLabs) without touching
callers. Returns None when TTS is disabled/unavailable so callers can treat
speech as a best-effort enhancement, never a hard dependency.
"""

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class SpeechService:
    def __init__(self, enabled: bool = False):
        self.enabled = enabled

    def synthesize(self, text: str, language: str = "en") -> str | None:
        """Return a media URL for the generated audio clip, or None if disabled."""
        if not self.enabled or not text:
            return None
        # Placeholder: a real implementation would call a TTS engine here and
        # write the resulting audio file under settings.MEDIA_DIR, returning
        # a servable URL/path. Left as a clearly-marked extension point.
        logger.debug("TTS synthesis requested for: %s", text[:50])
        return None


speech_service = SpeechService(enabled=False)
