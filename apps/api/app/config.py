"""MemoryOS — application configuration (env-driven)."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # ─── Database ────────────────────────────────────────────────
    database_url: str = "postgresql+psycopg://memoryos:memoryos@localhost:5432/memoryos"

    # ─── Redis / Celery ──────────────────────────────────────────
    redis_url: str = "redis://localhost:6379/0"

    # ─── AI ──────────────────────────────────────────────────────
    ai_provider: str = "gemini"  # gemini | openai | anthropic
    ai_model_fast: str = "gemini-1.5-flash"
    ai_model_strong: str = "gemini-1.5-pro"
    ai_model_vision: str = "gemini-2.0-flash-vision"
    ai_api_key: str | None = None
    embedding_model: str = "text-embedding-3-small"

    # ─── Auth ────────────────────────────────────────────────────
    # In MVP we use a simple session. In production swap for NextAuth / Clerk / Auth0.
    secret_key: str = "change-me-in-production"
    session_cookie_name: str = "memoryos_session"
    session_ttl_seconds: int = 30 * 24 * 3600

    # ─── Storage ─────────────────────────────────────────────────
    storage_root: str = "./uploads"
    s3_endpoint: str | None = None
    s3_bucket: str | None = None
    s3_access_key: str | None = None
    s3_secret_key: str | None = None
    s3_region: str = "us-east-1"

    # ─── CORS ────────────────────────────────────────────────────
    cors_origins: list[str] = ["http://localhost:3000"]

    class Config:
        env_file = ".env"
        env_prefix = ""


settings = Settings()
