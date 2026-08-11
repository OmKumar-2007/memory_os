"""MemoryOS — DataSource interface (§10)."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any


@dataclass
class Provenance:
    source_type: str
    confidence: float = 1.0
    source_ids: list[str] = field(default_factory=list)
    generated_by: str | None = None
    note: str | None = None


@dataclass
class RawInput:
    source_type: str
    payload: dict[str, Any]
    occurred_at: datetime
    provenance: Provenance


@dataclass
class NormalizedInput:
    source_type: str
    text: str
    occurred_at: datetime
    provenance: Provenance
    raw_payload: dict[str, Any]
    media: list[dict[str, str]] = field(default_factory=list)


class DataSource(ABC):
    @property
    @abstractmethod
    def source_type(self) -> str: ...

    @property
    @abstractmethod
    def display_name(self) -> str: ...

    @abstractmethod
    async def connect(self, user_id: str, config: dict[str, Any]) -> None: ...

    @abstractmethod
    async def disconnect(self, user_id: str) -> None: ...

    @abstractmethod
    async def collect(self, user_id: str, since: datetime) -> list[RawInput]: ...

    @abstractmethod
    def normalize(self, raw: RawInput) -> NormalizedInput: ...


# ─── Concrete sources (Browser, Manual, Voice, Image) ────────────────────────

class BrowserSource(DataSource):
    @property
    def source_type(self) -> str: return "browser"
    @property
    def display_name(self) -> str: return "Browser Activity"
    async def connect(self, user_id, config): ...
    async def disconnect(self, user_id): ...
    async def collect(self, user_id, since): return []
    def normalize(self, raw): ...


class ManualSource(DataSource):
    @property
    def source_type(self) -> str: return "manual"
    @property
    def display_name(self) -> str: return "Manual Memory"
    async def connect(self, user_id, config): ...
    async def disconnect(self, user_id): ...
    async def collect(self, user_id, since): return []
    def normalize(self, raw): ...


class VoiceSource(DataSource):
    @property
    def source_type(self) -> str: return "voice"
    @property
    def display_name(self) -> str: return "Voice Memory"
    async def connect(self, user_id, config): ...
    async def disconnect(self, user_id): ...
    async def collect(self, user_id, since): return []
    def normalize(self, raw): ...


class ImageSource(DataSource):
    @property
    def source_type(self) -> str: return "image"
    @property
    def display_name(self) -> str: return "Image Memory"
    async def connect(self, user_id, config): ...
    async def disconnect(self, user_id): ...
    async def collect(self, user_id, since): return []
    def normalize(self, raw): ...


# ─── Stubs for future integrations ────────────────────────────────────────────

class StubSource(DataSource):
    @property
    def source_type(self) -> str: raise NotImplementedError
    @property
    def display_name(self) -> str: raise NotImplementedError
    async def connect(self, user_id, config):
        raise NotImplementedError(f"{self.display_name} not yet implemented")
    async def disconnect(self, user_id): ...
    async def collect(self, user_id, since): return []
    def normalize(self, raw): ...


class GmailSource(StubSource):
    @property
    def source_type(self) -> str: return "email"
    @property
    def display_name(self) -> str: return "Gmail"


class CalendarSource(StubSource):
    @property
    def source_type(self) -> str: return "calendar"
    @property
    def display_name(self) -> str: return "Google Calendar"


class GitHubSource(StubSource):
    @property
    def source_type(self) -> str: return "github"
    @property
    def display_name(self) -> str: return "GitHub"


class YouTubeSource(StubSource):
    @property
    def source_type(self) -> str: return "youtube"
    @property
    def display_name(self) -> str: return "YouTube"


_REGISTRY: dict[str, DataSource] = {}


def register_all_sources() -> None:
    for cls in [BrowserSource, ManualSource, VoiceSource, ImageSource, GmailSource, CalendarSource, GitHubSource, YouTubeSource]:
        instance = cls()
        _REGISTRY[instance.source_type] = instance


def get_data_source(source_type: str) -> DataSource | None:
    return _REGISTRY.get(source_type)
