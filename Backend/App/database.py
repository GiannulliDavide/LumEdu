import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

load_dotenv()

DEFAULT_POSTGRES_URL = "postgresql://lumedu_user:lumedu_pass@127.0.0.1:5432/lumedu"
APP_ENV = os.getenv("ENVIRONMENT", "development").strip().lower()
_raw_database_url = os.getenv("DATABASE_URL", "").strip()

if APP_ENV in {"production", "prod"} and not _raw_database_url:
    raise RuntimeError(
        "In produzione devi impostare la variabile d'ambiente DATABASE_URL "
        "(es. postgresql://utente:password@host:5432/lumedu)."
    )

DATABASE_URL = _raw_database_url or DEFAULT_POSTGRES_URL

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
