from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from ..services.ai_service import (
    MAX_PAROLE_AI,
    genera_bozze_quiz,
    semplifica_testo,
)
from .auth import ContestoAutenticato, ottieni_contesto_corrente

router = APIRouter(prefix="/ai", tags=["Supporto AI (Semplificazione e Bozze Quiz)"])


# ---------------------------------------------------------------------------
# Schemi di richiesta e risposta
# ---------------------------------------------------------------------------


class SemplificaTestoRequest(BaseModel):
    testo: str = Field(min_length=1)


class SemplificaTestoResponse(BaseModel):
    contenuto_semplificato: str
    parole_chiave: list[str]
    num_parole: int
    modalita_ai: str
    tempo_elaborazione_ms: int
    materiale_id: int | None = None
    salvato_nel_materiale: bool = False


class GeneraQuizAIRequest(BaseModel):
    materiale_id: int | None = None
    materia_id: str | None = None
    titolo: str | None = Field(default=None, max_length=200)
    contenuto: str | None = None
    num_domande: int = Field(default=3, ge=1, le=10)
    salva_in_banca: bool = False


class BozzaDomandaAIOut(BaseModel):
    tipo: str
    sottotipo_chiusa: str | None = None
    testo: str
    opzioni: list[str] | None = None
    indice_corretto: int | None = None
    risposta_attesa: str | None = None
    valore_numerico: float | None = None
    punti_max: int
    spiegazione: str | None = None
    tolleranza_ortografica: bool


class GeneraQuizAIResponse(BaseModel):
    materia_id: str
    materiale_id: int | None
    num_parole: int
    modalita_ai: str
    tempo_elaborazione_ms: int
    bozze_domande: list[BozzaDomandaAIOut]
    domande_salvate_ids: list[int] = []


# ---------------------------------------------------------------------------
# Helper interni
# ---------------------------------------------------------------------------


def _verifica_docente(contesto: ContestoAutenticato) -> models.Docente:
    if not isinstance(contesto.utente, models.Docente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )
    if contesto.istituto_attivo_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nessun istituto attivo selezionato.",
        )
    return contesto.utente


def _valida_limite_parole(testo: str) -> None:
    parole = len(testo.strip().split())
    if parole == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il testo fornito è vuoto.",
        )
    if parole > MAX_PAROLE_AI:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Il testo contiene {parole} parole e supera il limite di "
                f"{MAX_PAROLE_AI} parole previsto per l'elaborazione automatica."
            ),
        )


def _carica_materiale_accessibile(
    db: Session,
    materiale_id: int,
    docente: models.Docente,
    istituto_attivo_id: int,
    richiedi_proprieta: bool = False,
) -> models.MaterialeDidattico:
    materiale = (
        db.query(models.MaterialeDidattico)
        .filter(models.MaterialeDidattico.id == materiale_id)
        .first()
    )
    if materiale is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Materiale non trovato.",
        )

    e_proprietario = (
        materiale.origine == "docente"
        and materiale.autore_id == docente.id
        and materiale.istituto_id == istituto_attivo_id
    )
    if richiedi_proprieta and not e_proprietario:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Puoi salvare la versione semplificata solo nei tuoi materiali.",
        )
    if not e_proprietario and not (materiale.pubblico and not materiale.is_bozza):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Non hai accesso a questo materiale.",
        )
    return materiale


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.post("/semplifica-testo", response_model=SemplificaTestoResponse)
def semplifica_testo_libero(
    dati: SemplificaTestoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
):
    _verifica_docente(contesto)
    _valida_limite_parole(dati.testo)

    ris = semplifica_testo(dati.testo)
    return SemplificaTestoResponse(
        contenuto_semplificato=ris.contenuto_semplificato,
        parole_chiave=ris.parole_chiave,
        num_parole=ris.num_parole,
        modalita_ai=ris.modalita_ai,
        tempo_elaborazione_ms=ris.tempo_elaborazione_ms,
        materiale_id=None,
        salvato_nel_materiale=False,
    )


@router.post(
    "/materiali/{materiale_id}/semplifica",
    response_model=SemplificaTestoResponse,
)
def semplifica_materiale(
    materiale_id: int,
    salva: bool = Query(
        default=True,
        description="Se true salva contenuto_semplificato e parole_chiave nel materiale",
    ),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    materiale = _carica_materiale_accessibile(
        db=db,
        materiale_id=materiale_id,
        docente=docente,
        istituto_attivo_id=contesto.istituto_attivo_id,
        richiedi_proprieta=salva,
    )
    _valida_limite_parole(materiale.contenuto)

    ris = semplifica_testo(materiale.contenuto)
    if salva:
        materiale.contenuto_semplificato = ris.contenuto_semplificato
        materiale.parole_chiave = ris.parole_chiave
        db.commit()

    return SemplificaTestoResponse(
        contenuto_semplificato=ris.contenuto_semplificato,
        parole_chiave=ris.parole_chiave,
        num_parole=ris.num_parole,
        modalita_ai=ris.modalita_ai,
        tempo_elaborazione_ms=ris.tempo_elaborazione_ms,
        materiale_id=materiale.id,
        salvato_nel_materiale=salva,
    )


@router.post("/genera-quiz", response_model=GeneraQuizAIResponse)
def genera_quiz_assistito(
    dati: GeneraQuizAIRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    materiale: models.MaterialeDidattico | None = None

    if dati.materiale_id is not None:
        materiale = _carica_materiale_accessibile(
            db=db,
            materiale_id=dati.materiale_id,
            docente=docente,
            istituto_attivo_id=contesto.istituto_attivo_id,
            richiedi_proprieta=False,
        )

    materia_id = dati.materia_id or (materiale.materia_id if materiale else None)
    titolo = (
        dati.titolo.strip()
        if dati.titolo and dati.titolo.strip()
        else (materiale.titolo if materiale else "Materiale didattico")
    )
    contenuto = (
        dati.contenuto.strip()
        if dati.contenuto and dati.contenuto.strip()
        else (materiale.contenuto if materiale else "")
    )

    if not materia_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Indica materiale_id oppure materia_id.",
        )
    if not contenuto:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Indica materiale_id oppure un contenuto testuale da elaborare.",
        )

    materia = db.query(models.Materia).filter_by(id=materia_id).first()
    if materia is None:
        raise HTTPException(status_code=404, detail="Materia non trovata.")

    _valida_limite_parole(contenuto)

    ris = genera_bozze_quiz(
        titolo=titolo,
        contenuto=contenuto,
        is_materia_linguistica=materia.is_linguistica,
        num_domande=dati.num_domande,
    )

    salvate_ids: list[int] = []
    if dati.salva_in_banca:
        for b in ris.bozze_domande:
            domanda = models.DomandaQuiz(
                materia_id=materia.id,
                autore_id=docente.id,
                tipo=b.tipo,
                sottotipo_chiusa=b.sottotipo_chiusa,
                testo=b.testo,
                opzioni=b.opzioni,
                indice_corretto=b.indice_corretto,
                risposta_attesa=b.risposta_attesa,
                valore_numerico=b.valore_numerico,
                sinonimi_accettati=[],
                punti_max=b.punti_max,
                spiegazione=b.spiegazione,
                tolleranza_ortografica=b.tolleranza_ortografica,
                materiale_riferimento_id=materiale.id if materiale else None,
            )
            db.add(domanda)
            db.flush()
            salvate_ids.append(domanda.id)
        db.commit()

    return GeneraQuizAIResponse(
        materia_id=materia.id,
        materiale_id=materiale.id if materiale else None,
        num_parole=ris.num_parole,
        modalita_ai=ris.modalita_ai,
        tempo_elaborazione_ms=ris.tempo_elaborazione_ms,
        bozze_domande=[
            BozzaDomandaAIOut(
                tipo=b.tipo,
                sottotipo_chiusa=b.sottotipo_chiusa,
                testo=b.testo,
                opzioni=b.opzioni,
                indice_corretto=b.indice_corretto,
                risposta_attesa=b.risposta_attesa,
                valore_numerico=b.valore_numerico,
                punti_max=b.punti_max,
                spiegazione=b.spiegazione,
                tolleranza_ortografica=b.tolleranza_ortografica,
            )
            for b in ris.bozze_domande
        ],
        domande_salvate_ids=salvate_ids,
    )