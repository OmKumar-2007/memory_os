"""MemoryOS — Celery background jobs.

Mirror of the Next.js MVP's job concepts. Implementations should use
the AIProvider / EmbeddingProvider / DataSource abstractions.

Run with:
    celery -A app.jobs.celery_app worker --loglevel=info
"""

from celery import Celery

from app.config import settings


celery_app = Celery(
    "memoryos",
    broker=settings.redis_url,
    backend=settings.redis_url,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    task_default_retry_delay=30,
    task_max_retries=3,
)


# ─── Job definitions (stubs) ─────────────────────────────────────────────────

@celery_app.task(bind=True, name="process_browser_session")
def process_browser_session(self, user_id: str, session_id: str) -> None:
    """Sessionize raw browser events and run extraction."""
    raise NotImplementedError


@celery_app.task(bind=True, name="extract_event")
def extract_event(self, user_id: str, raw_event_id: str) -> None:
    """Extract a structured event from a raw input."""
    raise NotImplementedError


@celery_app.task(bind=True, name="generate_embedding")
def generate_embedding(self, memory_id: str) -> None:
    """Generate embedding for a memory."""
    raise NotImplementedError


@celery_app.task(bind=True, name="process_image")
def process_image(self, user_id: str, media_id: str) -> None:
    """Run vision model on an uploaded image."""
    raise NotImplementedError


@celery_app.task(bind=True, name="process_voice")
def process_voice(self, user_id: str, media_id: str) -> None:
    """Run ASR + extraction on an uploaded voice note."""
    raise NotImplementedError


@celery_app.task(bind=True, name="consolidate_memory")
def consolidate_memory(self, user_id: str) -> None:
    """Daily memory consolidation: dedup, conflict detect, update."""
    raise NotImplementedError


@celery_app.task(bind=True, name="generate_daily_story")
def generate_daily_story(self, user_id: str, day: str) -> None:
    """Generate the daily story for the given day."""
    raise NotImplementedError


@celery_app.task(bind=True, name="generate_weekly_story")
def generate_weekly_story(self, user_id: str, week_start: str) -> None:
    raise NotImplementedError


@celery_app.task(bind=True, name="cleanup_expired_data")
def cleanup_expired_data(self) -> None:
    """Remove expired short-term memories and old raw events."""
    raise NotImplementedError


# ─── Beat schedule (daily/weekly/monthly) ───────────────────────────────────

celery_app.conf.beat_schedule = {
    "daily-consolidation": {
        "task": "consolidate_memory",
        # Runs at 02:00 UTC every day. Per-user fan-out handled inside the task.
        "schedule": "0 2 * * *",
        "args": (),
    },
    "cleanup-daily": {
        "task": "cleanup_expired_data",
        "schedule": "0 3 * * *",
    },
}
