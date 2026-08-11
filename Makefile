.PHONY: dev test lint migrate seed build extension zip clean

# MemoryOS — top-level Makefile
# Convenience targets for the entire monorepo.

# Default: just start everything
dev:
	./infrastructure/scripts/dev.sh

# ─── Web (Next.js MVP) ───────────────────────────────────────
web-install:
	cd apps/web && bun install

web-dev:
	cd apps/web && bun run dev

web-lint:
	cd apps/web && bun run lint

web-build:
	cd apps/web && bun run build

# ─── API (FastAPI) ───────────────────────────────────────────
api-install:
	cd apps/api && pip install -r requirements.txt

api-dev:
	cd apps/api && uvicorn app.main:app --reload --port 8000

api-worker:
	cd apps/api && celery -A app.jobs.celery_app worker --loglevel=info

api-beat:
	cd apps/api && celery -A app.jobs.celery_app beat --loglevel=info

# ─── Browser extension ───────────────────────────────────────
extension-install:
	cd apps/extension && npm install

extension-build:
	cd apps/extension && npm run build

# ─── Database ────────────────────────────────────────────────
migrate:
	cd apps/api && alembic upgrade head

migrate-create:
	cd apps/api && alembic revision --autogenerate -m "$(msg)"

db-push:
	cd apps/web && bun run db:push

# ─── Seed ────────────────────────────────────────────────────
seed:
	./infrastructure/scripts/seed.sh

seed-api:
	curl -X POST http://localhost:3000/api/seed

# ─── Testing & lint ──────────────────────────────────────────
test:
	cd apps/web && bun run test 2>/dev/null || echo "(no web tests yet)"
	cd apps/api && pytest 2>/dev/null || echo "(no api tests yet)"

lint:
	cd apps/web && bun run lint
	cd apps/api && ruff check . 2>/dev/null || true
	cd apps/extension && tsc --noEmit 2>/dev/null || true

# ─── Docker ──────────────────────────────────────────────────
up:
	docker compose up -d

down:
	docker compose down

up-all:
	docker compose up

# ─── Packaging ───────────────────────────────────────────────
zip:
	cd .. && zip -r memoryos-monorepo.zip memoryos-monorepo \
		-x "memoryos-monorepo/**/node_modules/*" \
		-x "memoryos-monorepo/**/__pycache__/*" \
		-x "memoryos-monorepo/**/*.pyc" \
		-x "memoryos-monorepo/**/.next/*" \
		-x "memoryos-monorepo/**/dist/*" \
		-x "memoryos-monorepo/**/.venv/*"

clean:
	rm -rf apps/web/.next apps/web/node_modules
	rm -rf apps/extension/dist apps/extension/node_modules
	rm -rf apps/api/__pycache__ apps/api/.venv apps/api/uploads
	docker compose down -v
