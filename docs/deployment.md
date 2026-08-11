# MemoryOS — Deployment

## Production checklist

- [ ] Set `SECRET_KEY` to a strong random value (≥ 32 chars)
- [ ] Set `AI_API_KEY` to your provider key
- [ ] Set `AI_PROVIDER` (`gemini`, `openai`, or `anthropic`)
- [ ] Set `DATABASE_URL` to your production Postgres URL
- [ ] Set `REDIS_URL` to your production Redis URL
- [ ] Set `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` (or use local storage)
- [ ] Configure CORS origins (`cors_origins` in `apps/api/app/config.py`)
- [ ] Run `alembic upgrade head` to apply migrations
- [ ] Create the pgvector extension: `CREATE EXTENSION IF NOT EXISTS vector;`
- [ ] Set up a reverse proxy (Caddy, Nginx) with TLS
- [ ] Set up periodic backups for Postgres
- [ ] Set up monitoring (Sentry, Datadog, etc.) — make sure to redact memory content from logs

## Docker Compose (self-hosted)

```bash
git clone https://github.com/your-org/memoryos.git
cd memoryos

# Edit .env with your production values
cp .env.example .env
vim .env

# Start everything
docker compose up -d

# Apply migrations
docker compose exec api alembic upgrade head

# Seed (optional)
curl -X POST http://localhost:3000/api/bootstrap -H "Content-Type: application/json" -d '{"seed": true}'
```

## Vercel (web) + Railway (api + worker + db)

The Next.js MVP can be deployed to Vercel as a standalone app:

1. Connect your GitHub repo to Vercel
2. Set the root directory to `apps/web`
3. Add environment variables (especially `DATABASE_URL` and `AI_API_KEY`)
4. Deploy

For the Python backend, deploy to Railway or Fly.io:

1. Create a new app from your GitHub repo
2. Set the root directory to `apps/api`
3. Add a Postgres plugin (Railway) or attach a managed Postgres
4. Add a Redis plugin
5. Set environment variables
6. Deploy one instance as `web` (uvicorn) and another as `worker` (celery)

## Chrome extension distribution

For personal use: load unpacked (see `docs/browser-extension.md`).

For Chrome Web Store distribution:

1. Build with `cd apps/extension && npm run build`
2. Zip `apps/extension/dist/`
3. Upload to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
4. Pay the $5 one-time developer fee
5. Submit for review

## Database migrations in production

Always back up before migrating. Apply migrations in a maintenance window:

```bash
# Backup
docker compose exec postgres pg_dump -U memoryos memoryos > backup.sql

# Apply
docker compose exec api alembic upgrade head

# Verify
docker compose exec api alembic current
```

## Backups

### Postgres

Schedule a daily `pg_dump`:

```bash
docker compose exec postgres pg_dump -U memoryos memoryos | gzip > backups/postgres-$(date +%F).sql.gz
```

### Media (S3-compatible)

Configure bucket lifecycle policies to version objects and transition old versions to cheaper storage classes.

## Monitoring

### Health check

```bash
curl http://localhost:8000/health
# {"ok": true, "version": "0.1.0"}
```

### AI usage

`GET /api/ai-usage` returns:

- Total request count
- Total cost in USD
- Total input/output tokens
- Breakdown by request type (chat, vision, asr, embedding)
- Recent request log

### Audit log

`GET /api/audit` returns the last 100 mutations. Visible in the UI at **Audit Log**.

## Scaling

### Vertical

- Web: more CPU/RAM, run multiple replicas behind a load balancer
- API: same
- Worker: scale up Celery concurrency (`-c 8`)
- Postgres: bigger instance, more IOPS

### Horizontal

- Web + API: stateless, scale freely behind a load balancer
- Worker: scale by adding more worker processes (Celery handles coordination via Redis)
- Postgres: read replicas for retrieval-heavy workloads

### Cost optimization

- Use the `fast` model for extraction, `strong` only for story generation & chat
- Cache embeddings (already done — `Memory.embedding` column)
- Cache LLM outputs by content hash in Redis (planned)
- Batch browser sessions before LLM extraction (already done — §12)
- Use pgvector with IVF index for sub-linear similarity search
