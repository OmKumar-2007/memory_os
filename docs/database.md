# MemoryOS — Database Schema

## Overview

The MVP uses SQLite via Prisma. Production uses PostgreSQL + pgvector via SQLAlchemy.
The data model is identical — only the driver differs.

## Models

### User

| Field | Type | Notes |
|-------|------|-------|
| id | String (cuid) | Primary key |
| email | String | Unique |
| name | String? | |
| timezone | String | Default `Asia/Calcutta` |
| createdAt | DateTime | |
| updatedAt | DateTime | |

### Session

| Field | Type | Notes |
|-------|------|-------|
| id | String | Primary key |
| userId | String | FK → User |
| token | String | Unique — cookie value |
| expiresAt | DateTime | |
| createdAt | DateTime | |

### Event

The core temporal unit — something that happened.

| Field | Type | Notes |
|-------|------|-------|
| id | String | Primary key |
| userId | String | FK → User (cascade) |
| startTime | DateTime | When the event began |
| endTime | DateTime? | When it ended |
| title | String | Short summary |
| description | String? | Longer details |
| eventType | String | `work`, `learning`, `achievement`, `social`, `entertainment`, `travel`, `purchase`, `communication`, `health`, `personal`, `milestone`, `embarrassing`, `funny`, `career`, `other` (extensible) |
| importanceScore | Float | 0..1 |
| confidenceScore | Float | 0..1 (1.0 = explicit, 0.5 = inferred) |
| sourceType | String | `browser`, `user`, `voice`, `image`, `calendar`, `github`, `email`, `youtube`, `inference`, `manual` |
| sourceId | String? | ID of the raw input that produced this event |
| provenance | String (JSON) | `{sourceType, sourceIds[], confidence, generatedBy, model, note}` |
| memoryDecision | String | `ignore`, `short_term`, `long_term`, `important` |
| isDeleted | Boolean | Soft delete |
| userEdited | Boolean | True if user modified |
| userMarkedImportant | Boolean | User starred it |
| createdAt | DateTime | |
| updatedAt | DateTime | |

Relations: `memories[]`, `media[]`, `entityLinks[]`, `rawEvents[]`

### Memory

A durable, retrievable representation of an event or fact.

| Field | Type | Notes |
|-------|------|-------|
| id | String | Primary key |
| userId | String | FK → User (cascade) |
| memoryType | String | `episodic`, `semantic`, `relationship`, `preference`, `milestone`, `fact` |
| content | String | The memory text |
| eventId | String? | FK → Event (set null on event delete) |
| importance | Float | 0..1 |
| confidence | Float | 0..1 |
| source | String | Source type |
| provenance | String (JSON) | |
| embedding | String (JSON) | L2-normalized embedding vector. Production: pgvector column. |
| activityCount | Integer | Bumped on each consolidation update |
| lastActivityAt | DateTime | |
| lastAccessedAt | DateTime | Updated when retrieved |
| hasConflict | Boolean | True if conflicting memory detected |
| conflictNote | String? | |
| isDeleted | Boolean | Soft delete |
| createdAt | DateTime | |
| updatedAt | DateTime | |

### Entity (central graph node)

| Field | Type | Notes |
|-------|------|-------|
| id | String | Primary key |
| userId | String | FK → User (cascade) |
| entityType | String | `person`, `project`, `place`, `topic`, `organization`, `object` |
| name | String | Unique per (userId, entityType, name) |

### Person / Project / Place / Topic / Organization

Each typed entity table has a 1:1 relation to `Entity`:

- `id` (primary key)
- `entityId` (unique FK → Entity, cascade delete)
- `userId`
- type-specific fields (e.g., `Person.firstMetAt`, `Project.status`)

### EntityRelation

Typed edges between entities.

| Field | Type | Notes |
|-------|------|-------|
| id | String | Primary key |
| fromEntityId | String | FK → Entity |
| toEntityId | String | FK → Entity |
| relationType | String | `KNOWS`, `ATTENDED`, `WORKED_ON`, `OCCURRED_AT`, `LEARNED`, `MET`, `VISITED`, `USED`, `PART_OF`, `RELATED_TO` |
| confidence | Float | |
| provenance | String (JSON) | |

### EntityEvent / EntityMemory

Many-to-many link tables between Entity and Event/Memory, with optional `role` (`subject`, `object`, `location`).

### Media

| Field | Type | Notes |
|-------|------|-------|
| id | String | Primary key |
| userId | String | FK → User (cascade) |
| eventId | String? | FK → Event (set null on event delete) |
| type | String | `image`, `audio`, `video`, `document` |
| storageKey | String | Local path or S3 key |
| mimeType | String | |
| size | Integer | Bytes |
| metadata | String (JSON) | `{description, transcript, ocrText, ...}` |
| createdAt | DateTime | |

### RawEvent / BrowserEvent

Pre-extraction inputs.

`RawEvent`:
- id, userId, sourceType, payload (JSON), processed, eventId?

`BrowserEvent`:
- id, userId, url, domain, title, visitedAt, durationSec, sessionId?, processed

### Story

| Field | Type | Notes |
|-------|------|-------|
| id | String | Primary key |
| userId | String | FK → User (cascade) |
| storyType | String | `daily`, `weekly`, `monthly`, `yearly` |
| periodStart | DateTime | |
| periodEnd | DateTime | |
| title | String | |
| content | String | The generated narrative |
| style | String | `concise`, `narrative`, `funny`, `reflective`, `raw_timeline` |
| eventIds | String (JSON) | Source event IDs |
| confidence | Float | |
| isShared | Boolean | |
| createdAt | DateTime | |
| updatedAt | DateTime | |

Unique constraint: `(userId, storyType, periodStart)`

### Source

Per-user authorization per source type.

| Field | Type | Notes |
|-------|------|-------|
| id | String | Primary key |
| userId | String | FK → User (cascade) |
| sourceType | String | `browser`, `manual`, `voice`, `images`, `email`, `calendar`, `github`, `youtube` |
| enabled | Boolean | |
| config | String (JSON) | `{excludedDomains: [...]}` etc. |
| lastSyncAt | DateTime? | |

Unique constraint: `(userId, sourceType)`

### AuditLog / AiUsageLog / Job

Observability tables. See `docs/architecture.md` §9.

## Migrations

### MVP (Prisma + SQLite)

```bash
cd apps/web
bun run db:push   # apply schema
bun run db:migrate # create a migration
```

### Production (Alembic + PostgreSQL)

```bash
cd apps/api
alembic revision --autogenerate -m "create initial schema"
alembic upgrade head
```

## Production: pgvector

For real semantic similarity search, add the pgvector extension and a vector column:

```sql
CREATE EXTENSION IF NOT EXISTS vector;

ALTER TABLE memories
  ADD COLUMN embedding_vec vector(1536);

CREATE INDEX ON memories USING ivfflat (embedding_vec vector_cosine_ops);
```

The MVP stores embeddings as JSON strings and does in-memory cosine similarity. This works fine for a few thousand memories but should be replaced with pgvector in production.
