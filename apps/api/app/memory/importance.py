"""MemoryOS — Importance scoring (§14) and memory decision (§15)."""

from app.schemas import ImportanceWeights


def compute_importance(inputs: dict[str, float], weights: ImportanceWeights | None = None) -> float:
    """Compute importance score from weighted inputs. Returns 0..1."""
    w = weights or ImportanceWeights()
    score = (
        w.novelty * inputs.get("novelty", 0)
        + w.explicit_user_signal * inputs.get("explicitUserSignal", 0)
        + w.achievement * inputs.get("achievement", 0)
        + w.social * inputs.get("social", 0)
        + w.emotional_signal * inputs.get("emotionalSignal", 0)
        + w.project_relevance * inputs.get("projectRelevance", 0)
        + w.duration * inputs.get("duration", 0)
        + w.recency * inputs.get("recency", 0)
    )
    return clamp01(score)


def decide_memory_tier(importance: float, is_explicit: bool) -> str:
    if is_explicit:
        return "important" if importance >= 0.7 else "long_term"
    if importance < 0.15:
        return "ignore"
    if importance < 0.4:
        return "short_term"
    if importance < 0.7:
        return "long_term"
    return "important"


def clamp01(v: float) -> float:
    if not isinstance(v, (int, float)) or v != v:  # NaN
        return 0.0
    return max(0.0, min(1.0, float(v)))
