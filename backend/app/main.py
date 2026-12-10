import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models
from app.config import settings
from app.database import Base, engine, init_db
from app.routers import auth, profile, course, study_group, chat_http, chat_ws
from app.redis_client import redis_client

logger = logging.getLogger("uvicorn.error")

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    try:
        await redis_client.ping()
    except Exception:
        logger.warning("Redis isn't reachable, so chat won't work. Start it with: docker-compose up -d")
    yield
    await redis_client.aclose()
    await engine.dispose()

app = FastAPI(lifespan=lifespan, title="PeerConnect API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(course.router)
app.include_router(study_group.router)
app.include_router(chat_http.router)
app.include_router(chat_ws.router)

@app.get("/")
def check():
    return {"status": "ok"}