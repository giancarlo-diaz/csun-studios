import os

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker


# The default matches the original compose.yaml, so local development
# is unchanged. The deployed setup passes DATABASE_URL instead.
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+psycopg2://csun_user:csun_password@db:5432/csun_studios",
)


# pool_pre_ping quietly replaces a connection if the database restarted.
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

Base = declarative_base()


def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
