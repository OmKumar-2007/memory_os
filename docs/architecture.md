# MemoryOS — Architecture

> A personal AI life-memory system that turns authorized digital traces and small personal notes into trustworthy, retrievable memories.

## 1. Design principles

1. **Memory over chat** — the central object is a MEMORY/EVENT, not a conversation.
2. **Evidence first** — every memory has provenance (source, confidence, generator, timestamp).
3. **User ownership** — view, edit, correct, delete, export, pause, disable sources, delete account.
4. **Privacy by default** — no passwords, cookies, auth tokens, payment info, or form data are ever collected.
5. **Uncertainty is explicit** — `explicit | observed | inferred | uncertain`.
6. **Progressive architecture** — every source is a module implementing `DataSource`. New integrations don't touch the core.

## 2. High-level architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                         USER                                      │
│                                                                    │
│  Browser (extension)   Manual    Voice     Image   Calendar ...   │
└────────────┬──────────┬─────────┬──────────┬────────┬──────────────┘
             │          │         │          │        │
             ▼          ▼         ▼          ▼        ▼
        ┌─────────────────────────────────────────────┐
        │       DataSource.normalize()                  │
        │       RawInput → NormalizedInput             │
        └──────────────────┬──────────────────────────┘
                           ▼
        ┌─────────────────────────────────────────────┐
        │       Sessionization + filtering            │
        │       (browser events only — §12)            │
        └──────────────────┬──────────────────────────┘
                           ▼
        ┌─────────────────────────────────────────────┐
        │       LLM Extraction (§13)                  │
        │       LLMProvider.generate_structured       │
        │       Pydantic/Zod schema validation        │
        └──────────────────┬──────────────────────────┘
                           ▼
        ┌─────────────────────────────────────────────┐
        │       Importance scoring (§14)              │
        │       Memory decision (§15)                 │
        └──────────────────┬──────────────────────────┘
                           ▼
        ┌─────────────────────────────────────────────┐
        │       Postgres + pgvector                    │
        │       Events, Memories, Entities, Media      │
        └─────────────────────────────────────────────┘
                           │
        ┌──────────────────┴──────────────────────────┐
        ▼                                                ▼
  ┌──────────────────────┐               ┌──────────────────────┐
  │  Background jobs     │               │   Retrieval (§20)    │
  │  Celery + Redis      │               │   vector + keyword   │
  │  - consolidate        │               │   + temporal + entity│
  │  - daily/weekly story │               └──────────┬───────────┘
  │  - embedding          │                          │
  │  - cleanup            │                          ▼
  └──────────────────────┘               ┌──────────────────────┐
                                          │  LLM Reasoning (§21) │
                                          │  Answer + citations  │
                                          └──────────────────────┘
```

## 3. Monorepo layout

```
memoryos/
├── apps/
│   ├── web/         # Next.js 16 — UI + MVP API (SQLite via Prisma)
│   ├── api/         # FastAPI — production Python backend (Postgres + pgvector)
│   └── extension/   # Chrome Manifest V3 extension
├── packages/
│   ├── shared-types/
│   ├── ai/
│   ├── memory/
│   └── config/
├── infrastructure/
│   ├── docker/      # Dockerfiles
│   └── scripts/     # dev.sh, seed.sh
├── docs/            # this directory
├── tests/
├── .env.example
├── docker-compose.yml
├── Makefile
└── README.md
```

## 4. The MVP

The Next.js app at `apps/web/` is the **fully working MVP**. It implements every API route,
every UI page, the event extraction pipeline, memory consolidation, story generation,
and chat with evidence-backed answers.

It uses:
- **Next.js 16 + TypeScript**
- **Prisma + SQLite** (swap to Postgres by changing `DATABASE_URL`)
- **Tailwind CSS + shadcn/ui**
- **z-ai-web-dev-sdk** as the default LLM provider (Gemini-compatible)
- **A hash-based pseudo-embedding provider** for vector similarity without an external embedding API

The Python backend in `apps/api/` mirrors the same data model and abstractions for production deployment.

## 5. Data model

See `docs/database.md` for the full schema. Core entities:

- **User** — owns everything.
- **Event** — something that happened at a point in time. Has type, importance, confidence, source.
- **Memory** — a durable, retrievable representation. Embeddings stored for similarity search.
- **Entity** — central node in the entity graph (Person, Project, Place, Topic, Organization, Object).
- **EntityRelation** — typed edges between entities.
- **Media** — image/audio/video/document, stored via S3-compatible abstraction.
- **RawEvent / BrowserEvent** — pre-extraction inputs.
- **Story** — daily/weekly/monthly/yearly narratives.
- **Source** — per-user authorization per source type.
- **AuditLog / AiUsageLog / Job** — observability.

## 6. AI provider abstraction

```python
class LLMProvider(ABC):
    async def generate(...) -> tuple[str, TokenUsage]
    async def generate_structured[T](...) -> tuple[T, TokenUsage]
    async def analyze_image(...) -> tuple[str, TokenUsage]
    async def transcribe_audio(...) -> tuple[str, TokenUsage]

class EmbeddingProvider(ABC):
    async def embed(text) -> list[float]
    async def embed_batch(texts) -> list[list[float]]
```

Implementations:

- `GeminiProvider` (default, via z-ai-web-dev-sdk in MVP)
- `OpenAIProvider` (stub in API, swap by setting `AI_PROVIDER=openai`)
- `AnthropicProvider` (stub in API, swap by setting `AI_PROVIDER=anthropic`)
- `HashEmbeddingProvider` (default in MVP — deterministic, no external API)
- Real `text-embedding-3-small` / `text-embedding-004` / `voyage-3` providers via the same interface

## 7. Cost control (§31)

Model routing:
- **fast** model for event extraction & classification
- **strong** model for story generation & chat reasoning
- **vision** model for image analysis

The `trackAiUsage()` helper records every LLM call (tokens, cost, latency, model) per user,
visible at `/api/ai-usage`. Background jobs batch where possible.

## 8. Security (§30)

- Cookie-based sessions (httpOnly, sameSite=lax, secure in production)
- All endpoints require authentication
- User isolation enforced at the DB query level (`where: { userId: user.id }`)
- File uploads validated by MIME type + size limit
- Structured logs with redaction (never log raw memory content, voice transcripts, auth tokens)
- Signed/controlled object storage URLs (when using S3/R2)
- Row-level soft deletes for user recoverability
- Hard delete only on account deletion

## 9. Observability (§39)

- `AuditLog` — every mutation
- `AiUsageLog` — every AI call (tokens, cost, latency, model)
- `Job` — background job state machine (pending → running → completed/failed)
- All logs include `userId`, `requestId`, `jobId` for tracing

## 10. Extending the system

### Add a new data source

1. Create a class implementing `DataSource` (browser, manual, voice, image, gmail, calendar, github, youtube are stubs)
2. Register it in `registerAllSources()`
3. Add a row to `Source` defaults in `bootstrap`
4. The pipeline picks it up automatically — no other code changes needed

### Add a new entity type

1. Add the type to `ENTITY_TYPES` in `src/lib/types.ts`
2. Add a typed table in `prisma/schema.prisma` (or `apps/api/app/db.py`)
3. Create the typed row + Entity row in `resolveEntity()`

### Swap AI provider

1. Implement the new provider class in `src/lib/ai/provider.ts` (or `apps/api/app/ai/provider.py`)
2. Add it to the factory's switch statement
3. Set `AI_PROVIDER=openai` (or `anthropic`, etc.) in `.env`
