from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import models  # registra le 9 tabelle prima di crearle
from .database import Base, engine
from .routers import ai, auth, classi_materiali, comunicazione_progressi, famiglia, istituti, quiz, studenti


# Crea il file lumedu.db e le tabelle se non esistono ancora
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="LumEdu API",
    description="Backend Python per la piattaforma inclusiva LumEdu",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Collega le rotte divise per argomento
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
def controllo_salute():
    return {
        "stato": "ok",
        "servizio": "LumEdu Backend",
    }