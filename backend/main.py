from fastapi import FastAPI, HTTPException
from sqlalchemy import text

from app.database import engine


app = FastAPI(title="CSUN Studios API")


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