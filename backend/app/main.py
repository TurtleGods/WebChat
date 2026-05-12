from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import chat, schedules, tasks
from app.core.config import settings
from app.db import create_db_and_tables


app = FastAPI(
    title="WebChat Demo API",
    version="0.1.0",
    description="Session-based scheduling chat backend powered by OpenAI and SQLite.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    create_db_and_tables()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(chat.router, prefix="/api")
app.include_router(schedules.router, prefix="/api")
app.include_router(tasks.router, prefix="/api")
