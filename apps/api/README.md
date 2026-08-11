# MemoryOS API — FastAPI reference backend

This is the **production-grade Python backend** that mirrors the Next.js MVP's behavior.
It is **not required to run the demo** — the Next.js app already implements all routes
with SQLite. This backend exists to show the intended production architecture with
PostgreSQL + pgvector + Redis + Celery.

## Stack

- **FastAPI** — async web framework with automatic OpenAPI docs at `/docs`
- **Pydantic v2** — strict request/response validation
- **SQLAlchemy 2.0** — ORM with type-safe mappings
- **Alembic** — database migrations
- **PostgreSQL + pgvector** — primary database with vector similarity search
- **Redis + Celery** — background job queue
- **S3-compatible storage** — local disk in dev, S3/R2 in prod
- **AIProvider / EmbeddingProvider / DataSource** — swappable abstractions

## Running

```bash
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env

# Start Postgres + Redis (via docker-compose from repo root)
docker compose up -d postgres redis

# Apply migrations
alembic upgrade head

# Start the API
uvicorn app.main:app --reload --port 8000

# Start the Celery worker (separate terminal)
celery -A app.jobs.celery_app worker --loglevel=info

# Start the Celery beat scheduler (separate terminal)
celery -A app.jobs.celery_app beat --loglevel=info
```

## API surface

All routes are mounted under `/api`. See `app/api/__init__.py` for the full list.

The Next.js MVP implements all the same routes at `http://localhost:3000/api/...`
using SQLite instead of Postgres.

## AI pipeline

```
RAW DATA
   ↓
NORMALIZATION  (DataSource.normalize)
   ↓
FILTERING      (sessionize, dedup noise)
   ↓
LLM EXTRACTION (LLMProvider.generate_structured with Pydantic schema)
   ↓
STRUCTURED EVENT
   ↓
IMPORTANCE SCORING (compute_importance + decide_memory_tier)
   ↓
MEMORY DECISION
   ↓
DATABASE
```

See `docs/ai-pipeline.md` for details.
