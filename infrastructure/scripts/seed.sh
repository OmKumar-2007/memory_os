#!/usr/bin/env bash
# MemoryOS — seed script
# Usage: ./infrastructure/scripts/seed.sh

set -euo pipefail

cd "$(dirname "$0")/../.."

echo "▶ Seeding MemoryOS demo data"
curl -X POST http://localhost:3000/api/seed
echo ""
echo "✓ Done. Open http://localhost:3000/"
