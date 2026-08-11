#!/usr/bin/env bash
# MemoryOS — convenience dev script
# Usage: ./infrastructure/scripts/dev.sh

set -euo pipefail

cd "$(dirname "$0")/../.."

echo "▶ Starting MemoryOS dev environment"

# Start infra
docker compose up -d postgres redis

# Wait for postgres
echo "▶ Waiting for postgres…"
for i in {1..30}; do
  if docker compose exec -T postgres pg_isready -U memoryos > /dev/null 2>&1; then
    echo "✓ Postgres ready"
    break
  fi
  sleep 1
done

# Apply migrations
(cd apps/api && alembic upgrade head) || true

# Start API + worker + web in background
(cd apps/api && uvicorn app.main:app --reload --port 8000) &
(cd apps/api && celery -A app.jobs.celery_app worker --loglevel=info) &
(cd apps/web && bun run dev) &

echo "▶ All services starting. Press Ctrl-C to stop."
wait
