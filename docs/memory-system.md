# MemoryOS — Memory System

## Memory types

| Type | Description | Example |
|------|-------------|---------|
| `episodic` | A specific event in time | "Met Rahul for dinner on August 5" |
| `semantic` | A general fact | "MemoryOS uses Next.js" |
| `relationship` | Information about a person or relationship | "Rahul is a college friend" |
| `preference` | User preference | "Prefers mornings for deep work" |
| `milestone` | Significant life event | "Received AI internship on August 6" |
| `fact` | Atomic factual knowledge | "Rahul's birthday is June 3" |

## Memory lifecycle

```
[Raw input]
     ↓
[Extraction]
     ↓
[Importance scoring]
     ↓
[Memory decision]
     ↓
 ┌────────────┬─────────────┬──────────────┬──────────────┐
 │  ignore    │ short_term  │  long_term   │  important   │
 │ (skip)     │ (event only)│ (event+memory)│ (event+memory │
 │            │             │              │  + high prio) │
 └────────────┴─────────────┴──────────────┴──────────────┘
                                ↓
                  [Consolidation (daily/weekly/monthly)]
                                ↓
                  [Deduplicate / update / merge]
                                ↓
                  [Conflict detection]
                                ↓
              ┌─────────────────┴─────────────────┐
              │                                   │
        [Standalone memory]              [Conflicting memory]
        (clean)                          (flagged for user)
```

## Consolidation (§16)

### Daily consolidation

Runs at 02:00 UTC via Celery beat. For each user:

1. Fetch all events from the previous day
2. Cluster events by entity overlap
3. For each cluster:
   - Check for existing similar memory (cosine similarity ≥ 0.85)
   - If duplicate: update `lastActivityAt`, bump `activityCount`, attach new event reference
   - If new: create new memory
4. Detect conflicts (similarity 0.85–0.98 with different content text)
5. Generate daily story

### Weekly consolidation

Runs every Monday at 03:00 UTC:

1. Fetch all daily memories from the previous week
2. Identify weekly patterns (recurring projects, people, topics)
3. Surface important milestones
4. Generate weekly story

### Monthly consolidation

Runs on the 1st of each month:

1. Fetch weekly memories
2. Build monthly narrative
3. Identify major life changes (status changes, milestone events)

## Conflict resolution (§18)

Conflicts are detected at memory creation time:

```python
# Pseudocode
def detect_conflict(new_memory):
    embedding = embed(new_memory.content)
    for existing in memories_of_same_type:
        sim = cosine_similarity(embedding, existing.embedding)
        if 0.85 <= sim < 0.98:
            # High similarity but different content → conflict
            new_memory.hasConflict = True
            new_memory.conflictNote = f"Conflicts with {existing.id}"
            existing.hasConflict = True
            existing.conflictNote = f"Conflicts with {new_memory.id}"
```

The system **never** silently overwrites. The user sees the conflict in the Memories UI and can resolve it by editing either memory.

## Temporal queries (§19)

Supported temporal keywords:

| Keyword | Example query | Behavior |
|---------|---------------|----------|
| `yesterday` | "What did I do yesterday?" | Filter to yesterday |
| `today` | "What's on my timeline today?" | Filter to today |
| `last week` / `this week` | "What were the highlights of this week?" | Filter to last 7 days |
| `last weekend` | "What did I do last weekend?" | Filter to Sat-Sun of last week |
| `last month` | "What happened last month?" | Filter to last month |
| `last semester` | "Happiest moments of last semester?" | Filter to last 6 months |
| `first` | "When did I first meet Rahul?" | Sort ascending, take first |
| `last` / `most recent` | "Last time I worked on WebTogether" | Sort descending, take first |

Temporal filtering is applied at the database level (`startTime` range). Vector similarity alone is not used for temporal queries — the database is the source of truth.

## Retrieval (§20)

```
User query
     ↓
Query classification (rule-based)
     ↓
Retrieve (parallel):
   - semantic memories (vector similarity)
   - temporal events (time range filter)
   - entities (named entity recognition on query)
   - structured records (metadata filter)
     ↓
Reranking
   score = 0.6 * vecSim + 0.25 * keywordOverlap + 0.15 * recencyBoost
   finalScore = score + 0.15 * importance
     ↓
LLM reasoning (strong model)
   - System prompt forbids fabrication
   - Cite evidence indices inline
   - Mark inferred content
     ↓
Answer + citations + uncertainty marker
```

## Memory update rule (§17)

To prevent duplicate memory accumulation:

```python
def upsert_memory(content, ...):
    duplicate = find_duplicate(content, threshold=0.85)
    if duplicate:
        duplicate.lastActivityAt = now
        duplicate.activityCount += 1
        duplicate.importance = max(duplicate.importance, 0.6)
        if new_event_id and not duplicate.eventId:
            duplicate.eventId = new_event_id
        return duplicate  # updated
    else:
        return Memory.create(content=content, embedding=embed(content), ...)
```

This means the memory graph stays small and focused, even after months of activity:

```
BAD (without dedup):
- "User is working on WebTogether"
- "User is working on WebTogether"
- "User is working on WebTogether"
- ...

GOOD (with dedup):
- "User is working on WebTogether" (activityCount=47, lastActivityAt=yesterday)
```
