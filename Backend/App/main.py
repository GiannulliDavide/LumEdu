from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="LumEdu API",
    description="Backend Python per la piattaforma inclusiva LumEdu",
    version="0.1.0",
)

# Permette al Frontend React (di solito su porta 5173) di chiamare questo Backend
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