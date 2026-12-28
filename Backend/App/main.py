import os

from fastapi import Depends, FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from . import models  # noqa: F401 - registra i modelli SQLAlchemy
from .database import get_db
from .routers import (
    ai,
    auth,
    classi_materiali,
    comunicazione_progressi,
    famiglia,
    istituti,
    quiz,
    studenti,
)

# NOTA: Lo schema PostgreSQL ufficiale (inclusi trigger, indici parziali e viste)
# è gestito esclusivamente tramite `Database/01_schema.sql` e `Database/02_seed.sql`.

APP_ENV = os.getenv("ENVIRONMENT", "development").strip().lower()
DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

_raw_cors = os.getenv("CORS_ORIGINS", "").strip()
if _raw_cors:
    CORS_ORIGINS = [
        origine.strip().rstrip("/")
        for origine in _raw_cors.split(",")
        if origine.strip() and origine.strip() != "*"
    ]
elif APP_ENV in {"production", "prod"}:
    CORS_ORIGINS = []
else:
    CORS_ORIGINS = DEFAULT_CORS_ORIGINS

app = FastAPI(
    title="LumEdu API",
    description="Backend FastAPI collegato allo schema PostgreSQL di LumEdu (Database/01_schema.sql)",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(famiglia.router)
app.include_router(istituti.router)
app.include_router(studenti.router)
app.include_router(classi_materiali.router)
app.include_router(quiz.router)
app.include_router(comunicazione_progressi.router)
app.include_router(ai.router)


@app.get("/")
def radice():
    return {
        "messaggio": "Benvenuto nel backend di LumEdu!",
        "documentazione": "/docs",
    }


@app.get("/salute")
def controllo_salute(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "stato": "errore",
                "servizio": "LumEdu Backend",
                "database": "non_raggiungibile",
            },
        )

    return {
        "stato": "ok",
        "servizio": "LumEdu Backend",
        "database": "ok",
    }
