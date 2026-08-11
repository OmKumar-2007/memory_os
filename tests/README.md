# MemoryOS — Tests

This directory contains unit, integration, and AI evaluation tests.

## Structure

```
tests/
├── unit/           # Pure-function unit tests
│   ├── importance.test.ts
│   ├── memory-dedup.test.ts
│   ├── temporal-queries.test.ts
│   └── sessionization.test.ts
├── integration/    # End-to-end API tests
│   ├── extraction-pipeline.test.ts
│   ├── memory-crud.test.ts
│   └── chat.test.ts
└── ai-eval/        # Synthetic dataset for AI evaluation
    ├── dataset.json
    └── README.md
```

## Running

```bash
# From repo root
make test

# Or per-app
cd apps/web && bun run test
cd apps/api && pytest
```

## AI evaluation (§38)

The `ai-eval/` directory contains a synthetic test dataset and a runner that evaluates:

- **Event extraction accuracy** — does the LLM correctly identify events from raw inputs?
- **Entity accuracy** — does the LLM correctly identify people/projects/places?
- **Temporal accuracy** — are timestamps correctly extracted?
- **Retrieval recall** — does the retrieval system return the right memories for a query?
- **Hallucination rate** — does the chat system fabricate content not supported by evidence?
- **Importance ranking** — are important events ranked higher than trivial ones?

To run:

```bash
cd tests/ai-eval
node run-eval.js
```
