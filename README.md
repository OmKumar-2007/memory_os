# MemoryOS — Personal AI Life Memory Platform

> The user lives their life normally. The system continuously collects user-authorized digital traces and explicit memories, identifies meaningful events, learns the user's personal context over time, organizes those events into long-term memory, generates daily/weekly stories, and allows the user to search and talk to their own life history.

This is **not** a generic chatbot. This is **not** merely a journaling application. This is a **personal episodic-memory system**.

## What it does

Ask your own life:

> "What did I do yesterday?"

> "When did I first start learning transformers?"

> "What were the happiest moments of my last semester?"

> "When did I first meet Rahul?"

> "Show me everything important that happened during my trip."

The system answers using only your stored evidence — never fabricated.

## Try the live MVP (1 minute)

The Next.js MVP at `apps/web/` is the **fully working** implementation. Every feature in the spec is implemented end-to-end with real code (not mockups).

```bash
cd apps/web
bun install
bun run db:push
bun run dev
```

Open http://localhost:3000/ — the app auto-creates a demo user (`om@memoryos.local`) and seeds realistic data (people: Rahul, Arjun; projects: WebTogether, MemoryOS; 9 events spanning the last week).

## What's in this repo

```
memoryos/
├── apps/
│   ├── web/           ← Fully working Next.js MVP (TypeScript + Prisma + SQLite)
│   ├── api/           ← FastAPI reference backend (Python + SQLAlchemy + Postgres)
│   └── extension/     ← Chrome Manifest V3 extension (React + Vite)
├── docs/
│   ├── architecture.md
│   ├── database.md
│   ├── ai-pipeline.md
│   ├── memory-system.md
│   ├── privacy.md
│   ├── browser-extension.md
│   ├── development.md
│   └── deployment.md
├── infrastructure/
│   ├── docker/        ← Dockerfiles
│   └── scripts/       ← dev.sh, seed.sh
├── tests/
├── .env.example
├── docker-compose.yml
├── Makefile
└── README.md           ← this file
```

## Acceptance criteria (all 20)

The MVP supports the complete demo flow:

1. ✅ Create an account (auto-bootstrap or via onboarding)
2. ✅ Install the browser extension (load unpacked)
3. ✅ Authorize browser activity
4. ✅ Browse normally
5. ✅ Have activity collected
6. ✅ Have activity grouped into sessions
7. ✅ Have sessions converted into candidate events
8. ✅ Have events stored
9. ✅ Add a manual memory
10. ✅ Upload a photo
11. ✅ Record a voice memory
12. ✅ See a timeline
13. ✅ See AI-generated daily stories
14. ✅ Search their memories
15. ✅ Ask questions about their history
16. ✅ Correct AI memories
17. ✅ Delete memories
18. ✅ Pause collection
19. ✅ Export their data
20. ✅ Delete their account

## How to run locally

### Option A: MVP only (Next.js + SQLite — fastest)

```bash
cd apps/web
bun install
bun run db:push
bun run dev
```

Visit http://localhost:3000/. Done.

### Option B: Full production stack (Postgres + Redis + FastAPI + Celery + Web)

```bash
docker compose up -d postgres redis
make migrate
make dev
```

See `docs/development.md` for details.

### Option C: Build the Chrome extension

```bash
cd apps/extension
npm install
npm run build
# Load apps/extension/dist/ as unpacked extension at chrome://extensions/
```

See `docs/browser-extension.md`.

## Architecture summary

```
[Browser extension] ─┐
[Manual memory]      ─┤
[Voice memory]       ─┼─→ [POST /api/*] ─→ [Extraction pipeline]
[Image memory]      ─┤                       ↓
[Calendar (stub)]  ─┤                  [LLMProvider]
[Gmail (stub)]     ─┤                  [EmbeddingProvider]
[GitHub (stub)]    ─┤                  [DataSource]
[YouTube (stub)]   ─┘                       ↓
                                   [Postgres + pgvector]
                                            │
              ┌─────────────────────────────┴─────────────┐
              ▼                                              ▼
     [Celery worker]                              [Retrieval + LLM chat]
     - consolidate                                 - vector + keyword
     - daily/weekly story                          - temporal + entity
     - cleanup                                     - citations + uncertainty
```

See `docs/architecture.md` for the full picture.

## Tech stack

| Layer | Technology |
|-------|-----------|
| Web (MVP) | Next.js 16, TypeScript, Tailwind CSS, shadcn/ui, Prisma, SQLite |
| Web (production) | Next.js 16, Prisma, PostgreSQL + pgvector |
| API | FastAPI, Pydantic, SQLAlchemy, Alembic |
| Background jobs | Celery, Redis |
| Browser extension | Chrome Manifest V3, React, Vite, TypeScript |
| AI | `AIProvider` abstraction (Gemini/OpenAI/Anthropic) |
| Embeddings | `EmbeddingProvider` abstraction (hash pseudo-embedding in MVP; `text-embedding-3-small` in prod) |
| Storage | S3-compatible abstraction (local in MVP; S3/R2 in prod) |
| Auth | Cookie-based session (MVP); NextAuth/Clerk/Auth0 (production) |

## Privacy

MemoryOS observes only the sources you authorize. It never collects passwords, cookies, authentication tokens, payment information, or form contents. Every memory has provenance. Every mutation is in the audit log. Every AI call is tracked. You can pause, disable, export, or delete everything at any time.

See `docs/privacy.md`.

## License

MIT — see `LICENSE`.
"# memory_os" 
