import os
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from app import models  # noqa: F401  (registers the tables with SQLAlchemy)
from app.database import Base, engine
from app.routes.auth import router as auth_router
from app.routes.projects import router as projects_router


def create_tables(attempts: int = 30, delay: float = 1.0):
    # Create any missing tables. (Nothing else in the project did this,
    # so a fresh database was empty.)
    #
    # On the very first start, Postgres can still be setting itself up when
    # this runs, so keep trying for up to ~30 seconds before giving up.
    for attempt in range(1, attempts + 1):
        try:
            Base.metadata.create_all(bind=engine)
            return
        except OperationalError:
            if attempt == attempts:
                raise
            print(f"Database not ready yet ({attempt}/{attempts}), retrying...", flush=True)
            time.sleep(delay)


@asynccontextmanager
async def lifespan(_: FastAPI):
    create_tables()
    yield


app = FastAPI(title="CSUN Studios API", lifespan=lifespan)

# Only needed when the frontend is served from a different address than the API.
# In the deployed setup both share one address (Caddy), so this is just for local dev.
cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5500,http://127.0.0.1:5500,"
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(projects_router)
app.include_router(auth_router)


@app.get("/")
def root():
    return {"message": "Welcome to CSUN Studios"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.get("/db-health")
def database_health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected",
        }

    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail="Database unavailable",
        ) from error
