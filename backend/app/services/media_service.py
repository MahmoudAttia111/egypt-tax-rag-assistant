"""Voice transcription and image text extraction for the AI assistant.

Both features only turn the user's input into text. The text is then answered by the
existing RAG engine like any typed question, so citations still come only from the
indexed legal articles. Uploaded files are processed in memory and never stored.
"""
from __future__ import annotations

import base64
import io
import logging
import re
from typing import Callable, Optional

from app.core.config import settings

logger = logging.getLogger("taxora.media")

ALLOWED_AUDIO_TYPES = {
    "audio/webm",
    "audio/ogg",
    "audio/mpeg",
    "audio/mp3",
    "audio/mp4",
    "audio/m4a",
    "audio/x-m4a",
    "audio/aac",
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/flac",
    "video/webm",  # some browsers label MediaRecorder output this way
}
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}

VISION_PROMPT = (
    "You extract text for an Egyptian tax-law assistant. Transcribe all readable text in the image "
    "exactly as written, keeping the original language (Arabic or English) and line order. "
    "If the image contains no readable text, briefly describe what it shows in one sentence. "
    "Do not answer questions, give tax advice, or add information that is not in the image."
)


class MediaNotConfiguredError(RuntimeError):
    """Raised when no LLM provider key is configured."""


class MediaProcessingError(RuntimeError):
    """Raised when the provider fails to process the uploaded media."""


def _base_type(content_type: Optional[str]) -> str:
    return (content_type or "").split(";")[0].strip().lower()


def is_allowed_audio(content_type: Optional[str]) -> bool:
    return _base_type(content_type) in ALLOWED_AUDIO_TYPES


def is_allowed_image(content_type: Optional[str]) -> bool:
    return _base_type(content_type) in ALLOWED_IMAGE_TYPES


class MediaService:
    def __init__(self) -> None:
        self._client = None
        self._vision_client = None
        # Test hooks: replace provider calls with deterministic fakes.
        self.transcribe_override: Optional[Callable[[bytes, str, Optional[str]], str]] = None
        self.vision_override: Optional[Callable[[bytes, str], str]] = None

    def _get_client(self):
        if not settings.LLM_API_KEY:
            raise MediaNotConfiguredError(
                "LLM_API_KEY is not configured. Voice and image input need the backend LLM provider."
            )
        if self._client is None:
            from openai import OpenAI

            self._client = OpenAI(api_key=settings.LLM_API_KEY, base_url=settings.LLM_BASE_URL)
        return self._client

    def _get_vision_client(self):
        # Each provider only ever receives its own key.
        if "huggingface" in settings.VISION_BASE_URL:
            default_key = settings.HF_TOKEN
        else:
            default_key = settings.LLM_API_KEY if settings.VISION_BASE_URL == settings.LLM_BASE_URL else ""
        api_key = settings.VISION_API_KEY or default_key
        if not api_key:
            raise MediaNotConfiguredError("No API key is configured for image reading.")
        if self._vision_client is None:
            from openai import OpenAI

            self._vision_client = OpenAI(api_key=api_key, base_url=settings.VISION_BASE_URL)
        return self._vision_client

    def transcribe(self, data: bytes, filename: str, language: Optional[str] = None) -> str:
        if self.transcribe_override is not None:
            return self.transcribe_override(data, filename, language).strip()
        client = self._get_client()
        try:
            buf = io.BytesIO(data)
            buf.name = filename or "voice.webm"
            kwargs = {"model": settings.LLM_TRANSCRIBE_MODEL, "file": buf}
            if language in ("ar", "en"):
                kwargs["language"] = language
            result = client.audio.transcriptions.create(**kwargs)
            return (getattr(result, "text", "") or "").strip()
        except Exception as exc:  # provider/network failure
            logger.warning("Transcription failed: %s", type(exc).__name__)
            raise MediaProcessingError("Could not transcribe the audio. Please try again.") from exc

    def extract_image_text(self, data: bytes, content_type: str) -> str:
        if self.vision_override is not None:
            return self.vision_override(data, content_type).strip()
        client = self._get_vision_client()
        try:
            b64 = base64.b64encode(data).decode("ascii")
            resp = client.chat.completions.create(
                model=settings.LLM_VISION_MODEL,
                temperature=0,
                max_tokens=4000,
                extra_body=(
                    {"chat_template_kwargs": {"enable_thinking": False}}
                    if "huggingface" in settings.VISION_BASE_URL
                    else None
                ),
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": VISION_PROMPT},
                            {
                                "type": "image_url",
                                "image_url": {"url": f"data:{_base_type(content_type)};base64,{b64}"},
                            },
                        ],
                    }
                ],
            )
            text = resp.choices[0].message.content or ""
            return re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL).strip()
        except Exception as exc:
            logger.warning("Image text extraction failed: %s", type(exc).__name__)
            raise MediaProcessingError("Could not read the image. Please try again.") from exc


media_service = MediaService()
