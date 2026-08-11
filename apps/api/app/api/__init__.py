"""MemoryOS — API routers (mirror the Next.js MVP routes)."""

from fastapi import APIRouter

api_router = APIRouter()


@api_router.get("/events")
async def list_events():
    """List events for the current user (date-filtered)."""
    raise NotImplementedError("Wire up to SQLAlchemy session + current_user dependency.")


@api_router.post("/memories/manual")
async def create_manual_memory():
    """Quick manual memory capture."""
    raise NotImplementedError


@api_router.post("/memories/voice")
async def create_voice_memory():
    """Upload + transcribe + extract."""
    raise NotImplementedError


@api_router.post("/memories/image")
async def create_image_memory():
    """Upload + vision-describe + extract."""
    raise NotImplementedError


@api_router.get("/timeline")
async def get_timeline():
    raise NotImplementedError


@api_router.post("/stories/generate")
async def generate_story():
    raise NotImplementedError


@api_router.post("/chat")
async def chat():
    """Ask Your Life — hybrid retrieval + LLM reasoning."""
    raise NotImplementedError


@api_router.post("/search")
async def search():
    raise NotImplementedError


@api_router.get("/people")
async def list_people():
    raise NotImplementedError


@api_router.get("/projects")
async def list_projects():
    raise NotImplementedError


@api_router.get("/sources")
async def list_sources():
    raise NotImplementedError


@api_router.post("/browser-events")
async def ingest_browser_events():
    """Ingestion endpoint for the Chrome extension."""
    raise NotImplementedError


@api_router.get("/export")
async def export_data():
    raise NotImplementedError


@api_router.delete("/account")
async def delete_account():
    raise NotImplementedError
