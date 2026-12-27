import os

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DEFAULT_SQLITE_URL = "sqlite:///./lumedu.db"
APP_ENV = os.getenv("ENVIRONMENT", "development").strip().lower()
_raw_database_url = os.getenv("DATABASE_URL", "").strip()

if APP_ENV in {"production", "prod"} and not _raw_database_url:
    raise RuntimeError(
        "In produzione devi impostare la variabile d'ambiente DATABASE_URL "
        "(es. l'indirizzo del database PostgreSQL)."
    )

# Se esiste DATABASE_URL usa quella (es. PostgreSQL),
# altrimenti usa il file SQLite locale lumedu.db dentro Backend/
DATABASE_URL = _raw_database_url or DEFAULT_SQLITE_URL

# Alcuni provider forniscono "postgres://", ma SQLAlchemy 2 richiede "postgresql://"
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

is_sqlite = DATABASE_URL.lower().startswith("sqlite")

# check_same_thread=False serve solo con SQLite per gestire più richieste insieme
connect_args = {"check_same_thread": False} if is_sqlite else {}

# pool_pre_ping controlla che la connessione PostgreSQL sia ancora viva prima di usarla
engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=not is_sqlite,
)


# SQLite di default non controlla i collegamenti tra tabelle: li attiviamo solo per SQLite
# (PostgreSQL li gestisce già da solo e non accetta il comando PRAGMA)
if is_sqlite:
    @event.listens_for(engine, "connect")
    def attiva_chiavi_esterne_sqlite(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


# Fabbrica di sessioni: ogni chiamata API apre la sua sessione e poi la chiude
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


# Stampo comune da cui erediteranno tutte le tabelle in models.py
class Base(DeclarativeBase):
    pass


# Funzione che consegnerà la connessione DB alle API e la richiuderà sempre alla fine
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()