"""
MemoryOS — FastAPI reference backend
====================================

This is the production-grade Python backend that mirrors the Next.js MVP.
It is not required to run the demo (the Next.js app already implements all routes),
but it shows the intended production architecture:

- FastAPI + Pydantic + SQLAlchemy + Alembic
- PostgreSQL + pgvector
- Redis + Celery for background jobs
- AIProvider / EmbeddingProvider / DataSource abstractions

To run:

    cd apps/api
    pip install -r requirements.txt
    uvicorn app.main:app --reload --port 8000
"""

__version__ = "0.1.0"
