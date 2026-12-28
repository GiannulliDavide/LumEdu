from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class IstitutoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str
    citta: str
    dominio_email: str


class ContattoSuggeritoOut(BaseModel):
    email: str
    nome: str
    ruolo: Literal["studente", "docente"]
    istituto: IstitutoOut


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


class GeneraTokenRequest(BaseModel):
    studente_id: int
    max_utilizzi: int = Field(default=2, ge=1, le=5)
    durata_giorni: int = Field(default=30, ge=1, le=365)


class TokenFamigliaOut(BaseModel):
    codice: str
    studente_id: int
    studente_nome: str
    istituto_id: int
    max_utilizzi: int
    utilizzi_attuali: int
    scadenza: datetime
    attivo: bool


class FamiliareAssociatoOut(BaseModel):
    id: int
    nome: str
    email: str


class AttivaTokenRequest(BaseModel):
    codice_token: str
    nome: str
    email: str
    password: str


class CollegaFiglioRequest(BaseModel):
    codice_token: str


class FiglioCollegatoOut(BaseModel):
    id: int
    nome: str
    email: str
    classe: str
    profilo_dsa: bool
    onboarding_completato: bool
    istituto: IstitutoOut


class AttivaTokenResponse(BaseModel):
    id: int
    nome: str
    email: str
    ruolo: str = "famiglia"
    studente_collegato: FiglioCollegatoOut
    utilizzi_rimasti: int
    access_token: str
    token_type: str = "bearer"


class CollegaFiglioResponse(BaseModel):
    studente_collegato: FiglioCollegatoOut
    utilizzi_rimasti: int
    figli_associati: list[FiglioCollegatoOut]


class CollegaIstitutoRequest(BaseModel):
    email_secondaria: str
    materie: list[str] | None = None


class CambiaIstitutoRequest(BaseModel):
    istituto_id: int


class IndirizzoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str
    anno: int


class ClasseOut(BaseModel):
    id: int
    id_istituto: int
    id_indirizzo: int
    indirizzo_nome: str
    nome: str
    anno: int
    anno_scolastico: str
    attivo: bool


class StudenteClasseOut(BaseModel):
    id: int
    nome: str
    email: str
    istituto_id: int
    classe: str
    profilo_dsa: bool
    onboarding_completato: bool


class AggiornaOnboardingRequest(BaseModel):
    onboarding_completato: bool = True
    risultato_onboarding: dict[str, Any] | None = None


class AggiornaPreferenzeDsaRequest(BaseModel):
    configurazione_dsa: dict[str, Any] | None = None
    configurazione_strumenti: dict[str, Any] | None = None


class AggiornaCadenzaRequest(BaseModel):
    cadenza_riepilogo: Literal["settimanale", "bisettimanale", "mensile"]


class PreferenzeDsaOut(BaseModel):
    id: int
    nome: str
    classe: str
    istituto_id: int
    profilo_dsa: bool
    onboarding_completato: bool
    cadenza_riepilogo: str
    risultato_onboarding: dict[str, Any] | None = None
    configurazione_dsa: dict[str, Any] | None = None
    configurazione_strumenti: dict[str, Any] | None = None
