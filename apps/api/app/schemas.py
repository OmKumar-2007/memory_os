"""MemoryOS — Pydantic schemas (mirror Next.js types)."""

from datetime import datetime
from enum import Enum
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


class EventType(str, Enum):
    work = "work"
    learning = "learning"
    achievement = "achievement"
    social = "social"
    entertainment = "entertainment"
    travel = "travel"
    purchase = "purchase"
    communication = "communication"
    health = "health"
    personal = "personal"
    milestone = "milestone"
    embarrassing = "embarrassing"
    funny = "funny"
    career = "career"
    other = "other"


class MemoryType(str, Enum):
    episodic = "episodic"
    semantic = "semantic"
    relationship = "relationship"
    preference = "preference"
    milestone = "milestone"
    fact = "fact"


class MemoryDecision(str, Enum):
    ignore = "ignore"
    short_term = "short_term"
    long_term = "long_term"
    important = "important"


class EntityType(str, Enum):
    person = "person"
    project = "project"
    place = "place"
    topic = "topic"
    organization = "organization"
    object = "object"


class StoryType(str, Enum):
    daily = "daily"
    weekly = "weekly"
    monthly = "monthly"
    yearly = "yearly"


class StoryStyle(str, Enum):
    concise = "concise"
    narrative = "narrative"
    funny = "funny"
    reflective = "reflective"
    raw_timeline = "raw_timeline"


class Provenance(BaseModel):
    source_type: str
    source_ids: list[str] = Field(default_factory=list)
    confidence: float = 1.0
    generated_by: Optional[str] = None
    generated_at: Optional[str] = None
    model: Optional[str] = None
    note: Optional[str] = None


# ─── API DTOs ──────────────────────────────────────────────────────────────

class UserOut(BaseModel):
    id: str
    email: str
    name: Optional[str]
    timezone: str
    created_at: datetime
    updated_at: datetime


class EventOut(BaseModel):
    id: str
    user_id: str
    start_time: datetime
    end_time: Optional[datetime]
    title: str
    description: Optional[str]
    event_type: EventType
    importance_score: float
    confidence_score: float
    source_type: str
    memory_decision: MemoryDecision
    provenance: dict[str, Any]
    created_at: datetime


class MemoryOut(BaseModel):
    id: str
    memory_type: MemoryType
    content: str
    importance: float
    confidence: float
    source: str
    has_conflict: bool
    conflict_note: Optional[str]
    created_at: datetime
    last_activity_at: datetime


class StoryOut(BaseModel):
    id: str
    story_type: StoryType
    period_start: datetime
    period_end: datetime
    title: str
    content: str
    style: StoryStyle


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None


class ChatCitation(BaseModel):
    type: Literal["memory", "event"]
    id: str
    title: str
    snippet: str
    start_time: Optional[str]
    source_type: Optional[str]
    confidence: Optional[float]


class ChatResponse(BaseModel):
    reply: str
    citations: list[ChatCitation]
    uncertainty: Optional[str]
    session_id: str
    based_on_count: int


class ExtractedEvent(BaseModel):
    """Schema returned by the LLM extraction step (§13)."""

    event: dict[str, Any]
    entities: dict[str, list[dict[str, Any]]]
    importance: float
    confidence: float
    should_remember: bool
    reason: str


class ImportanceWeights(BaseModel):
    novelty: float = 0.20
    explicit_user_signal: float = 0.20
    achievement: float = 0.15
    social: float = 0.15
    emotional_signal: float = 0.10
    project_relevance: float = 0.10
    duration: float = 0.05
    recency: float = 0.05
