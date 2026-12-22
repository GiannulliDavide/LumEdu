from typing import Any

from pydantic import BaseModel, ConfigDict


class IstitutoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str
    citta: str
    dominio_email: str


class FiglioAssociatoOut(BaseModel):
    id: int
    nome: str
    email: str
    istituto_id: int
    classe: str
    profilo_dsa: bool
    onboarding_completato: bool
    risultato_onboarding: dict[str, Any] | None = None
    configurazione_dsa: dict[str, Any] | None = None
    configurazione_strumenti: dict[str, Any] | None = None


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfiloUtenteResponse(BaseModel):
    id: int
    nome: str
    email: str
    ruolo: str
    istituto_attivo: IstitutoOut | None = None
    istituti_collegati: list[IstitutoOut] = []
    materie_attive: list[str] = []
    materie_per_istituto: dict[str, list[str]] = {}
    classe: str | None = None
    profilo_dsa: bool = False
    onboarding_completato: bool | None = None
    cadenza_riepilogo: str | None = None
    risultato_onboarding: dict[str, Any] | None = None
    configurazione_dsa: dict[str, Any] | None = None
    configurazione_strumenti: dict[str, Any] | None = None
    figli_associati: list[FiglioAssociatoOut] = []
    figlio_attivo_id: int | None = None


class LoginResponse(ProfiloUtenteResponse):
    access_token: str
    token_type: str = "bearer"