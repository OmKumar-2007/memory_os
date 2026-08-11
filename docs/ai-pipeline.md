# MemoryOS — AI Pipeline

> RAW DATA → NORMALIZATION → FILTERING → SESSIONIZATION → EVENT CANDIDATE → LLM EXTRACTION → STRUCTURED EVENT → IMPORTANCE SCORING → MEMORY DECISION → DATABASE

## 1. Pipeline overview

```
┌─────────────┐
│  Raw input  │  browser events, manual text, voice, image
└──────┬──────┘
       ▼
┌─────────────┐
│ Normalize   │  DataSource.normalize() → NormalizedInput
└──────┬──────┘
       ▼
┌─────────────┐
│  Filter     │  drop noise (trivial visits, excluded domains)
└──────┬──────┘
       ▼
┌─────────────┐
│ Sessionize  │  (browser only) group into sessions ≥60s
└──────┬──────┘
       ▼
┌─────────────┐
│ LLM extract │  LLMProvider.generate_structured → ExtractedEvent
└──────┬──────┘
       ▼
┌─────────────┐
│ Validate    │  Pydantic / Zod schema — never trust raw LLM output
└──────┬──────┘
       ▼
┌─────────────┐
│ Importance  │  compute_importance(inputs, weights)
└──────┬──────┘
       ▼
┌─────────────┐
│ Decide     │  decide_memory_tier(importance, is_explicit)
│            │  → ignore | short_term | long_term | important
└──────┬──────┘
       ▼
┌─────────────┐
│ Persist     │  Event + entities + (optional) Memory
└─────────────┘
```

## 2. LLM extraction schema (§13)

The LLM is asked to return a single JSON object matching this shape:

```json
{
  "event": {
    "title": "string (1-200 chars)",
    "description": "string (optional, <=2000 chars)",
    "type": "one of: work | learning | achievement | social | ...",
    "start_time": "ISO 8601 datetime",
    "end_time": "ISO 8601 datetime (optional)"
  },
  "entities": {
    "people": [ {"name": "string", "type": "person", "role": "optional"} ],
    "projects": [ {"name": "string", "type": "project"} ],
    "places": [ {"name": "string", "type": "place"} ],
    "topics": [ {"name": "string", "type": "topic"} ],
    "organizations": [ {"name": "string", "type": "organization"} ]
  },
  "importance": "number 0..1",
  "confidence": "number 0..1",
  "should_remember": "boolean",
  "reason": "string <=500 chars explaining why"
}
```

The LLM's raw output is validated against a Zod schema (in Next.js) or Pydantic schema (in Python). Invalid responses are rejected and the raw input is stored without an extracted event, so no user data is lost.

## 3. Importance scoring (§14)

Heuristic formula with configurable weights:

```
importance =
    0.20 * novelty
  + 0.20 * explicitUserSignal
  + 0.15 * achievement
  + 0.15 * social
  + 0.10 * emotionalSignal
  + 0.10 * projectRelevance
  + 0.05 * duration
  + 0.05 * recency
```

Inputs are derived from structural signals:

- `novelty` — entity count / 5 (more entities ≈ more novel context)
- `duration` — normalized to ~4h max
- `userInteraction` — 1.0 if explicit, 0.2 otherwise
- `explicitUserSignal` — 1.0 if explicit, 0.6 if LLM said `should_remember`, 0.1 otherwise
- `achievement` — 0.9 if type=achievement OR text contains "offer", "won", "shipped", etc.
- `social` — 0.85 if type=social OR text contains "met", "dinner", "friend", etc.
- `emotionalSignal` — 0.8 if text contains "happy", "sad", "excited", "funny", etc.
- `projectRelevance` — 0.85 if text contains "project", "build", "code", "deploy", etc.
- `recency` — 0.7 for newly extracted events

This formula is intentionally **transparent and configurable**, not learned. The weights live in `DEFAULT_IMPORTANCE_WEIGHTS` (`src/lib/types.ts`) and can be tuned without code changes via env config in a future release.

## 4. Memory decision (§15)

```
if is_explicit:
    return "important" if importance >= 0.7 else "long_term"
if importance < 0.15: return "ignore"
if importance < 0.4:  return "short_term"
if importance < 0.7:  return "long_term"
return "important"
```

Examples:

| Input | Decision |
|-------|----------|
| Google search for weather | `ignore` |
| 30-minute GitHub session | `short_term` |
| First meeting with a person | `long_term` |
| Received internship offer | `important` |
| Funny incident explicitly recorded by user | `important` |

Explicit user-created memories are always at least `long_term`.

## 5. Memory consolidation (§16)

### Daily (background job)

```
events → cluster → deduplicate → resolve entities
       → update existing memories (last_activity_at, activity_count)
       → create new memories
       → generate daily summary
```

### Weekly

```
daily memories → weekly patterns → important milestones
```

### Monthly

```
weekly memories → monthly narrative → major life changes
```

## 6. Memory update rule (§17)

Do NOT blindly append duplicate memories. For each new memory:

1. Embed its content
2. Compute cosine similarity against all existing memories of the same type
3. If similarity ≥ 0.85, treat as duplicate:
   - Update the existing memory's `lastActivityAt`, bump `activityCount`
   - Attach the new event reference (if not already attached)
4. Otherwise, create a new memory

This prevents:

```
User is working on WebTogether.
User is working on WebTogether.
User is working on WebTogether.
```

## 7. Conflict resolution (§18)

When a new memory has high similarity (≥0.85) but different content text to an existing memory, both are marked with `hasConflict=true` and `conflictNote` referencing the other memory's ID. The system does not silently overwrite.

Example:
- Existing: "Rahul's birthday is June 3"
- New: "Rahul's birthday is June 4"
- Result: both memories are flagged. UI surfaces the conflict. User resolves by editing one.

## 8. Cost control (§31)

Model routing by role:

| Role | Used for | Default model |
|------|----------|---------------|
| `fast` | Event extraction, classification | `gemini-1.5-flash` |
| `strong` | Story generation, chat reasoning | `gemini-1.5-pro` |
| `vision` | Image analysis | `gemini-2.0-flash-vision` |

Caching (production):

- Embeddings cached in `Memory.embedding` column (never recomputed for unchanged content)
- LLM outputs cached by content hash in Redis
- Vision results cached by image content hash
- Transcriptions cached by audio content hash

Batching:

- Browser sessions are batched by the sessionizer before LLM extraction
- Daily consolidation batches all of a user's events for the day

## 9. Anti-hallucination guardrails

The chat system prompt explicitly forbids fabrication:

```
- Never use outside knowledge about the user's life.
- If the evidence does not cover the question, say so explicitly.
- Do not invent dialogue, emotions, dates, people, places, or events.
- Cite the evidence indices like [1], [2] inline where the claim comes from.
- Mark anything inferred (not directly stated in evidence) with "(inferred)".
- If you cannot answer, say: "I don't have enough information in your memories to answer that."
```

If retrieval returns 0 results, the LLM is not called — the user gets a direct "couldn't find anything" message.
