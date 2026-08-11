# MemoryOS — Combined Downloadable Package

This zip contains the **complete MemoryOS MVP** — a personal AI life-memory system.

## What's inside

```
memoryos-monorepo/
├── README.md                       ← Start here — overview + how to run
├── QUICKSTART.md                   ← 60-second quickstart
├── LICENSE                         ← MIT
├── Makefile                        ← Top-level convenience targets
├── docker-compose.yml              ← Postgres + Redis + API + Worker + Web
├── .env.example
│
├── apps/
│   ├── web/                        ← Fully working Next.js 16 MVP (run this first!)
│   │   ├── src/
│   │   │   ├── app/                ← All Next.js routes (page.tsx + api/*)
│   │   │   ├── components/         ← shadcn/ui + MemoryOS-specific components
│   │   │   └── lib/                ← AI provider, memory pipeline, retrieval, auth, etc.
│   │   ├── prisma/schema.prisma    ← Full data model
│   │   ├── package.json
│   │   └── .env.example
│   ├── api/                        ← FastAPI reference backend (production-grade)
│   │   ├── app/
│   │   │   ├── main.py             ← FastAPI factory
│   │   │   ├── config.py
│   │   │   ├── schemas.py          ← Pydantic DTOs
│   │   │   ├── db.py               ← SQLAlchemy models
│   │   │   ├── ai/provider.py      ← LLMProvider abstraction
│   │   │   ├── memory/importance.py
│   │   │   ├── sources/base.py     ← DataSource interface + concrete sources
│   │   │   ├── jobs.py             ← Celery tasks
│   │   │   └── api/                ← Route stubs mirroring MVP
│   │   └── requirements.txt
│   └── extension/                  ← Chrome Manifest V3 extension
│       ├── src/
│       │   ├── background.ts        ← Service worker (privacy-first capture)
│       │   ├── config.ts            ← chrome.storage.local config
│       │   ├── Popup.tsx            ← React popup UI
│       │   └── popup.css
│       ├── manifest.json
│       ├── popup.html
│       ├── vite.config.ts
│       └── package.json
│
├── docs/
│   ├── architecture.md             ← Full architecture diagram + design principles
│   ├── database.md                 ← Complete schema documentation
│   ├── ai-pipeline.md              ← Extraction → importance → memory decision
│   ├── memory-system.md            ← Consolidation, dedup, conflict resolution
│   ├── privacy.md                  ← What's collected, what's never collected, user controls
│   ├── browser-extension.md        ← Manifest V3 extension guide
│   ├── development.md               ← Local dev setup
│   ├── deployment.md               ← Production deployment guide
│   └── screenshots/                ← Live screenshots of the running app
│       ├── 01-dashboard.png
│       ├── 02-dashboard-full.png
│       ├── 03-ask-your-life.png
│       ├── 04-settings-privacy.png
│       └── 05-people.png
│
├── infrastructure/
│   ├── docker/                     ← Dockerfiles for api + web
│   └── scripts/                    ← dev.sh, seed.sh
│
├── packages/
│   └── shared-types/               ← TypeScript types shared across apps
│
└── tests/
    ├── unit/                       ← Unit tests (importance, sessionization)
    └── ai-eval/                    ← Synthetic AI evaluation dataset
```

## Quickstart (60 seconds)

```bash
unzip memoryos-monorepo.zip
cd memoryos-monorepo/apps/web
bun install
bun run db:push
bun run dev
```

Open http://localhost:3000/ — the app auto-creates a demo user (`om@memoryos.local`)
and seeds realistic data (people: Rahul, Arjun, Professor Sharma; projects: WebTogether,
MemoryOS; 9 events spanning the last week).

## Acceptance criteria — all 20 met

1. ✅ Create an account (auto-bootstrap)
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
14. ✅ Search memories
15. ✅ Ask questions about history
16. ✅ Correct AI memories
17. ✅ Delete memories
18. ✅ Pause collection
19. ✅ Export data
20. ✅ Delete account

## Live screenshots

See `docs/screenshots/` for verification of the running app.

## Tech stack

| Layer | Technology |
|-------|-----------|
| Web (MVP) | Next.js 16, TypeScript, Tailwind CSS 4, shadcn/ui, Prisma, SQLite |
| API | FastAPI, Pydantic, SQLAlchemy, Alembic |
| Background jobs | Celery, Redis |
| Browser extension | Chrome Manifest V3, React, Vite, TypeScript |
| AI | LLMProvider abstraction (Gemini via z-ai-web-dev-sdk default; OpenAI/Anthropic stubs) |
| Embeddings | EmbeddingProvider abstraction (hash pseudo-embedding in MVP; production: text-embedding-3-small) |
| Storage | S3-compatible abstraction (local in MVP; S3/R2 in prod) |
| Auth | Cookie-based session (MVP); NextAuth/Clerk/Auth0 (production) |

## License

MIT — see LICENSE.
