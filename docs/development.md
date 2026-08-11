# MemoryOS — Development

## Quick start (MVP — Next.js only)

The fastest way to run MemoryOS:

```bash
# 1. Install dependencies
cd apps/web
bun install

# 2. Push the database schema (SQLite — already configured in .env)
bun run db:push

# 3. Start the dev server
bun run dev

# 4. Open http://localhost:3000/
```

The app auto-bootstraps a demo user (`om@memoryos.local`) and seeds realistic data on first visit.

## Full stack (production-grade)

### Prerequisites

- Docker + Docker Compose
- Node 20+ and `bun`
- Python 3.12+

### Start everything

```bash
# From repo root
make up           # start postgres + redis in background
make migrate      # apply DB migrations
make seed-api     # seed demo data via API
make dev          # start api + worker + web (foreground)
```

Or use the script:

```bash
./infrastructure/scripts/dev.sh
```

### Manual setup

```bash
# 1. Start infrastructure
docker compose up -d postgres redis

# 2. Web (Next.js MVP)
cd apps/web
bun install
bun run db:push
bun run dev    # http://localhost:3000

# 3. API (FastAPI — production)
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --port 8000   # http://localhost:8000

# 4. Worker (Celery)
cd apps/api
celery -A app.jobs.celery_app worker --loglevel=info

# 5. Beat (Celery scheduler)
cd apps/api
celery -A app.jobs.celery_app beat --loglevel=info

# 6. Browser extension
cd apps/extension
npm install
npm run build
# Load apps/extension/dist/ as unpacked extension in chrome://extensions/
```

## Common commands

| Command | Description |
|---------|-------------|
| `make dev` | Start everything (web + api + worker) |
| `make up` | Start Postgres + Redis in background |
| `make down` | Stop Postgres + Redis |
| `make migrate` | Apply DB migrations |
| `make seed` | Seed demo data |
| `make test` | Run all tests |
| `make lint` | Lint all code |
| `make extension-build` | Build the Chrome extension |
| `make zip` | Package the entire monorepo as a zip |
| `make clean` | Remove all build artifacts |

## Environment variables

See `.env.example` for the full list. Key variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `file:./db/custom.db` | SQLite path (MVP) or Postgres URL (production) |
| `AI_PROVIDER` | `gemini` | `gemini`, `openai`, or `anthropic` |
| `AI_API_KEY` | (empty) | Required if calling a real provider |
| `STORAGE_ROOT` | `./uploads` | Local storage root |
| `S3_ENDPOINT` | (empty) | S3/R2 endpoint (leave blank for local) |

## Testing

### MVP (Next.js)

```bash
cd apps/web
bun run lint     # ESLint
bun run test      # (add your test runner of choice)
```

### API (Python)

```bash
cd apps/api
pytest
ruff check .
mypy .
```

### Browser extension

```bash
cd apps/extension
tsc --noEmit
```

### AI evaluation (§38)

Create a synthetic test dataset in `tests/ai-eval/` and evaluate:

- Event extraction accuracy
- Entity accuracy
- Temporal accuracy
- Retrieval recall
- Hallucination rate
- Importance ranking

## Demo scenario (§42)

### Day 1 — collect

1. Install the browser extension
2. Browse normally (GitHub, arXiv, Hugging Face)
3. Add manual memory: "Started building my AI memory project"
4. Upload a photo
5. Record voice: "Met Rahul for dinner"

Expected outcome:
- 3 meaningful events
- 1 project (MemoryOS)
- 1 person (Rahul)
- 1 photo

### End of Day 1 — story

Generate the daily story:

> "Today you spent several hours researching AI memory systems and started building MemoryOS. In the evening you met Rahul for dinner."

### Day 3 — retrieve

Ask:

> "What have I been doing with MemoryOS?"

System retrieves all MemoryOS-related events.

### Day 7 — weekly story

Ask:

> "Tell me the story of my week."

System generates a weekly narrative.

## Troubleshooting

### `bun run db:push` fails with "mode: insensitive"

The MVP targets SQLite which doesn't support Prisma's `mode: insensitive` filter. Use case-insensitive comparison in JS instead. See `src/lib/memory/consolidation.ts` `resolveEntity()`.

### LLM calls fail

Check that `AI_API_KEY` is set in `.env` and that the configured provider is reachable. The MVP falls back to a stub that returns empty content rather than crashing — check `/api/ai-usage` for error messages.

### Browser extension not capturing

1. Verify the extension is loaded and enabled
2. Open the popup and check the status indicator (green = active, yellow = paused)
3. Verify your API URL is correct (default `http://localhost:3000`)
4. Check the excluded domains list — your current domain might be excluded
5. Verify the browser source is enabled in Settings → Data Sources

### Port conflicts

- Web: 3000
- API: 8000
- Postgres: 5432
- Redis: 6379

Edit `docker-compose.yml` to change them.
