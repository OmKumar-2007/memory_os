"""MemoryOS — AI provider abstraction (§32).

Implements LLMProvider and EmbeddingProvider. Default backend: Gemini via z-ai-sdk-compatible API.
Swap to OpenAI / Anthropic by setting AI_PROVIDER env var without changing callers.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, Callable

from app.config import settings


@dataclass
class TokenUsage:
    input_tokens: int
    output_tokens: int
    model: str


class LLMProvider(ABC):
    """Abstract LLM provider."""

    @property
    @abstractmethod
    def name(self) -> str: ...

    @abstractmethod
    async def generate(self, messages: list[dict[str, str]], *, system_prompt: str | None = None,
                       temperature: float = 0.7, max_tokens: int | None = None) -> tuple[str, TokenUsage]: ...

    @abstractmethod
    async def generate_structured(self, messages: list[dict[str, str]], parse: Callable[[str], Any],
                                  *, system_prompt: str | None = None, schema_description: str | None = None) -> tuple[Any, TokenUsage]: ...

    @abstractmethod
    async def analyze_image(self, image_base64: str, prompt: str, *, mime_type: str = "image/jpeg") -> tuple[str, TokenUsage]: ...

    @abstractmethod
    async def transcribe_audio(self, audio_base64: str, *, mime_type: str = "audio/webm") -> tuple[str, TokenUsage]: ...


class EmbeddingProvider(ABC):
    @property
    @abstractmethod
    def name(self) -> str: ...

    @abstractmethod
    async def embed(self, text: str) -> list[float]: ...

    @abstractmethod
    async def embed_batch(self, texts: list[str]) -> list[list[float]]: ...


# ─── GeminiProvider (default) ──────────────────────────────────────────────────

class GeminiProvider(LLMProvider):
    """Calls Gemini via the OpenAI-compatible /v1/chat/completions endpoint."""

    @property
    def name(self) -> str:
        return "gemini"

    async def generate(self, messages, *, system_prompt=None, temperature=0.7, max_tokens=None):
        # Real impl would call httpx.AsyncClient().post(...). See docs/ai-pipeline.md.
        raise NotImplementedError("Wire up to your Gemini-compatible endpoint.")

    async def generate_structured(self, messages, parse, *, system_prompt=None, schema_description=None):
        raise NotImplementedError

    async def analyze_image(self, image_base64, prompt, *, mime_type="image/jpeg"):
        raise NotImplementedError

    async def transcribe_audio(self, audio_base64, *, mime_type="audio/webm"):
        raise NotImplementedError


class OpenAIProvider(LLMProvider):
    @property
    def name(self) -> str:
        return "openai"
    # Implementations omitted — see docs/ai-pipeline.md.


class AnthropicProvider(LLMProvider):
    @property
    def name(self) -> str:
        return "anthropic"
    # Implementations omitted — see docs/ai-pipeline.md.


class HashEmbeddingProvider(EmbeddingProvider):
    """Deterministic hash-based pseudo-embedding — same as Next.js MVP."""

    @property
    def name(self) -> str:
        return "hash-embedding-v1"

    async def embed(self, text: str) -> list[float]:
        # Implementation identical to src/lib/ai/provider.ts HashEmbeddingProvider.
        raise NotImplementedError

    async def embed_batch(self, texts: list[str]) -> list[list[float]]:
        return [await self.embed(t) for t in texts]


# ─── Factory ──────────────────────────────────────────────────────────────────

def get_llm_provider() -> LLMProvider:
    providers = {"gemini": GeminiProvider, "openai": OpenAIProvider, "anthropic": AnthropicProvider}
    cls = providers.get(settings.ai_provider, GeminiProvider)
    return cls()


def get_embedding_provider() -> EmbeddingProvider:
    return HashEmbeddingProvider()
