# MemoryOS Web App (Next.js MVP)

This is the **fully working MVP** of MemoryOS — implemented in Next.js 16 + TypeScript + Prisma + SQLite.

The source for this app lives in the parent repository's `src/` directory (this `apps/web/` is a marker pointing to the project root, since the MVP runs as a single Next.js app).

## Running

From the repository root:

```bash
bun install
bun run db:push
bun run dev
```

Open http://localhost:3000/.

The app auto-bootstraps a demo user (`om@memoryos.local`) and seeds realistic data on first visit.

## What's implemented

Every feature in the spec is implemented end-to-end:

- ✅ Auth (cookie-based session, auto-bootstrap demo user)
- ✅ Dashboard with stats, today's timeline, people, projects, recent stories
- ✅ Timeline with day navigation, event editing, soft delete, provenance inspector
- ✅ Memories (CRUD, conflict detection, dedup, search)
- ✅ Quick add memory (text/voice/image upload in under 10 seconds)
- ✅ Stories (daily/weekly/monthly/yearly, 5 styles, evidence-only generation)
- ✅ Ask Your Life (chat with citations, expandable evidence, anti-hallucination guardrails)
- ✅ People (auto-extracted from events)
- ✅ Projects (auto-extracted from events)
- ✅ Settings (source toggles, browser exclusions, pause/resume, export, delete today, delete account)
- ✅ Audit log (every mutation tracked)
- ✅ Browser extension ingestion endpoint with privacy filtering
- ✅ Event extraction pipeline (Zod-validated LLM output)
- ✅ Importance scoring (configurable weights)
- ✅ Memory decision (ignore/short_term/long_term/important)
- ✅ Memory consolidation (dedup via cosine similarity, conflict detection)
- ✅ Hybrid retrieval (vector + keyword + temporal + entity)
- ✅ AI usage tracking (tokens, cost, latency per request)

## File structure

| Path | Description |
|------|-------------|
| `prisma/schema.prisma` | Full data model (User, Event, Memory, Entity, Media, Story, Source, etc.) |
| `src/lib/types.ts` | TypeScript type definitions |
| `src/lib/ai/provider.ts` | LLMProvider + EmbeddingProvider abstractions |
| `src/lib/sources/` | DataSource interface + concrete sources |
| `src/lib/memory/` | Importance, consolidation, retrieval |
| `src/lib/pipeline/extraction.ts` | LLM extraction + story generation |
| `src/lib/auth/session.ts` | Cookie-based auth |
| `src/lib/storage.ts` | S3-compatible file storage abstraction |
| `src/lib/seed.ts` | Realistic demo data |
| `src/app/api/` | All REST routes |
| `src/app/page.tsx` | SPA entry (tab-based navigation) |
| `src/components/memoryos/` | All UI components |
