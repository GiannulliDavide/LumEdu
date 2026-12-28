"""Utility per applicare lo schema e i dati seed ufficiali di PostgreSQL.

Eseguire da `Backend/`:
    python -m App.seed

Applica `Database/01_schema.sql` e `Database/02_seed.sql` al database puntato
da `DATABASE_URL` (letto da `Backend/.env`).
Non mantiene dati duplicati in Python: l'unica fonte di verità è `Database/`.
"""

from pathlib import Path

from .database import engine

ROOT_DIR = Path(__file__).resolve().parents[2]
SCHEMA_SQL = ROOT_DIR / "Database" / "01_schema.sql"
SEED_SQL = ROOT_DIR / "Database" / "02_seed.sql"


def applica_sql(percorso: Path) -> None:
    if not percorso.exists():
        raise FileNotFoundError(f"File SQL non trovato: {percorso}")

    sql = percorso.read_text(encoding="utf-8")
    raw_conn = engine.raw_connection()
    try:
        with raw_conn.cursor() as cur:
            cur.execute(sql)
        raw_conn.commit()
    except Exception:
        raw_conn.rollback()
        raise
    finally:
        raw_conn.close()


def main() -> None:
    print(f"Applicazione schema: {SCHEMA_SQL}")
    applica_sql(SCHEMA_SQL)
    print(f"Applicazione seed: {SEED_SQL}")
    applica_sql(SEED_SQL)
    print("Database PostgreSQL inizializzato con successo.")


if __name__ == "__main__":
    main()
