import base64
import logging
from typing import Optional

import httpx

from ..settings import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)


class AudioService:
    """
    AudioService using Deepgram's text-to-speech API.

    This service converts text to speech using Deepgram's Aura voices and returns
    the audio as base64-encoded data for streaming to clients.
    """

    def __init__(self):
        self.deepgram_api_key = settings.DEEPGRAM_API_KEY
        self.base_url = "https://api.deepgram.com/v1/speak"
        self.http_client = httpx.AsyncClient(timeout=30.0)

        # Default voice configuration
        self.default_model = "aura-2-apollo-en"  # Natural, clear voice
        self.default_encoding = "mp3"  # Good for web streaming
        # Note: sample_rate is not applicable for MP3 encoding

        logger.info("AudioService initialized with Deepgram TTS")

    def _build_url(self, model: str, encoding: str = "mp3") -> str:
        """
        Build the API URL with appropriate parameters based on encoding type.

        Args:
            model: Voice model to use
            encoding: Audio encoding format

        Returns:
            Complete API URL with parameters
        """
        # Base URL with model and encoding
        url = f"{self.base_url}?model={model}&encoding={encoding}"

        # Only add sample_rate for encodings that support it (not MP3)
        if encoding in ["linear16", "wav", "pcm"]:
            url += "&sample_rate=24000"

        return url

    def generate_audio_base64(self, text: str, voice_model: Optional[str] = None) -> Optional[str]:
        """
        Generate audio from text using Deepgram TTS and return as base64 string.

        Args:
            text: The text to convert to speech
            voice_model: Optional voice model to use (defaults to aura-2-apollo-en)

        Returns:
            Base64 encoded audio data or None if generation failed
        """
        try:
            # Validate input
            if not text or not text.strip():
                logger.warning("Empty text provided for audio generation")
                return None

            # Trim text to stay within limits
            text = text.strip()
            if len(text) > 1000:  # Aura-2 limit
                logger.warning(f"Text too long ({len(text)} chars), truncating to 1000 chars")
                text = text[:1000]

            # Use provided voice model or default
            model = voice_model or self.default_model

            # Build URL with correct parameters for encoding type
            url = self._build_url(model, self.default_encoding)

            headers = {"Authorization": f"Token {self.deepgram_api_key}", "Content-Type": "application/json"}

            payload = {"text": text}

            logger.info(f"Generating audio for text: '{text[:50]}...' using model: {model}")

            # Make synchronous request (since the interface expects sync)
            with httpx.Client(timeout=30.0) as client:
                response = client.post(url, headers=headers, json=payload)
                response.raise_for_status()

                # Get audio data
                audio_data = response.content

                # Convert to base64
                audio_base64 = base64.b64encode(audio_data).decode("utf-8")

                logger.info(f"Successfully generated audio ({len(audio_data)} bytes) for text")
                return audio_base64

        except httpx.HTTPStatusError as e:
            logger.error(f"HTTP error from Deepgram API: {e.response.status_code} - {e.response.text}")
            return None
        except httpx.RequestError as e:
            logger.error(f"Request error to Deepgram API: {e}")
            return None
        except Exception as e:
            logger.error(f"Unexpected error generating audio: {e}")
            return None

    async def generate_audio_base64_async(self, text: str, voice_model: Optional[str] = None) -> Optional[str]:
        """
        Async version of generate_audio_base64 for better performance.

        Args:
            text: The text to convert to speech
            voice_model: Optional voice model to use (defaults to aura-2-apollo-en)

        Returns:
            Base64 encoded audio data or None if generation failed
        """
        try:
            # Validate input
            if not text or not text.strip():
                logger.warning("Empty text provided for audio generation")
                return None

            # Trim text to stay within limits
            text = text.strip()
            if len(text) > 1000:  # Aura-2 limit
                logger.warning(f"Text too long ({len(text)} chars), truncating to 1000 chars")
                text = text[:1000]

            # Use provided voice model or default
            model = voice_model or self.default_model

            # Build URL with correct parameters for encoding type
            url = self._build_url(model, self.default_encoding)

            headers = {"Authorization": f"Token {self.deepgram_api_key}", "Content-Type": "application/json"}

            payload = {"text": text}

            logger.info(f"Generating audio for text: '{text[:50]}...' using model: {model}")

            # Make async request
            response = await self.http_client.post(url, headers=headers, json=payload)
            response.raise_for_status()

            # Get audio data
            audio_data = response.content

            # Convert to base64
            audio_base64 = base64.b64encode(audio_data).decode("utf-8")

            # Log useful response headers for debugging
            char_count = response.headers.get("dg-char-count")
            request_id = response.headers.get("dg-request-id")
            if char_count:
                logger.info(f"Deepgram processed {char_count} characters (request ID: {request_id})")

            logger.info(f"Successfully generated audio ({len(audio_data)} bytes) for text")
            return audio_base64

        except httpx.HTTPStatusError as e:
            logger.error(f"HTTP error from Deepgram API: {e.response.status_code} - {e.response.text}")
            return None
        except httpx.RequestError as e:
            logger.error(f"Request error to Deepgram API: {e}")
            return None
        except Exception as e:
            logger.error(f"Unexpected error generating audio: {e}")
            return None

    def close(self):
        """
        Clean up resources used by the AudioService.
        """
        try:
            # Close the HTTP client if it's still open
            if hasattr(self, "http_client") and self.http_client:
                # For sync cleanup, we can't await, so we'll just close it
                if hasattr(self.http_client, "close"):
                    import asyncio

                    try:
                        # Try to close properly if there's an event loop
                        loop = asyncio.get_event_loop()
                        if loop.is_running():
                            # Schedule cleanup for later
                            loop.create_task(self.http_client.aclose())
                        else:
                            # No running loop, can run cleanup
                            asyncio.run(self.http_client.aclose())
                    except RuntimeError:
                        # If we can't close properly, just log it
                        logger.warning("Could not properly close HTTP client")

            logger.info("AudioService closed")
        except Exception as e:
            logger.error(f"Error closing AudioService: {e}")

    async def aclose(self):
        """
        Async version of close for proper cleanup.
        """
        try:
            if hasattr(self, "http_client") and self.http_client:
                await self.http_client.aclose()
            logger.info("AudioService closed (async)")
        except Exception as e:
            logger.error(f"Error closing AudioService (async): {e}")
