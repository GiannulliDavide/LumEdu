from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from ..services.ai_service import (
    MAX_PAROLE_AI,
    genera_avviso_famiglia_ai,
    genera_bozze_quiz,
    genera_mappa_concettuale_ai,
    genera_materiale_ai,
    genera_quiz_da_prompt_e_materiale,
    semplifica_testo,
    spiega_risposta_ai,
)
from .auth import ContestoAutenticato, ottieni_contesto_corrente

router = APIRouter(prefix="/ai", tags=["Supporto AI (Semplificazione e Bozze Quiz)"])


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
    materia_id: str | int | None = None
    titolo: str | None = Field(default=None, max_length=200)
    contenuto: str | None = None
    prompt: str | None = None
    variante_seed: int = Field(default=0, ge=0)
    num_domande: int = Field(default=3, ge=1, le=10)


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
    materia_id: int
    materiale_id: int | None
    num_parole: int
    modalita_ai: str
    tempo_elaborazione_ms: int
    bozze_domande: list[BozzaDomandaAIOut]


def _verifica_docente(contesto: ContestoAutenticato) -> models.Docente:
    if contesto.ruolo != "docente" or contesto.docente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )
    return contesto.docente


def _valida_limite_parole(testo: str) -> None:
    parole = len(testo.strip().split())
    if parole == 0:
        raise HTTPException(status_code=400, detail="Il testo fornito è vuoto.")
    if parole > MAX_PAROLE_AI:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Il testo contiene {parole} parole e supera il limite di "
                f"{MAX_PAROLE_AI} parole previsto per l'elaborazione automatica."
            ),
        )


def _carica_dispensa_accessibile(
    db: Session,
    materiale_id: int,
    docente: models.Docente,
    richiedi_proprieta: bool = False,
) -> models.Dispensa:
    disp = db.query(models.Dispensa).filter_by(id=materiale_id).first()
    if disp is None:
        raise HTTPException(status_code=404, detail="Materiale non trovato.")

    e_proprietario = disp.id_docente == docente.id
    if richiedi_proprieta and not e_proprietario:
        raise HTTPException(
            status_code=403,
            detail="Puoi salvare la versione semplificata solo nei tuoi materiali.",
        )
    if not e_proprietario and not (disp.is_pubblico and not disp.is_bozza):
        raise HTTPException(
            status_code=403,
            detail="Non hai accesso a questo materiale.",
        )
    return disp


def _risolvi_materia(db: Session, valore: str | int | None) -> models.Materia | None:
    if valore is None:
        return None
    if isinstance(valore, int):
        return db.query(models.Materia).filter_by(id=valore).first()
    testo = str(valore).strip()
    if testo.isdigit():
        return db.query(models.Materia).filter_by(id=int(testo)).first()
    return (
        db.query(models.Materia)
        .filter(
            (func.lower(models.Materia.codice) == testo.lower())
            | (func.lower(models.Materia.nome) == testo.lower())
        )
        .first()
    )


@router.post("/semplifica-testo", response_model=SemplificaTestoResponse)
def semplifica_testo_libero(
    dati: SemplificaTestoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
):
    _ = contesto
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
    salva: bool = Query(default=True),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    disp = _carica_dispensa_accessibile(
        db=db,
        materiale_id=materiale_id,
        docente=docente,
        richiedi_proprieta=salva,
    )
    _valida_limite_parole(disp.contenuto)

    ris = semplifica_testo(disp.contenuto)
    if salva:
        disp.contenuto_semplificato = ris.contenuto_semplificato
        disp.parole_chiave = ris.parole_chiave
        db.commit()

    return SemplificaTestoResponse(
        contenuto_semplificato=ris.contenuto_semplificato,
        parole_chiave=ris.parole_chiave,
        num_parole=ris.num_parole,
        modalita_ai=ris.modalita_ai,
        tempo_elaborazione_ms=ris.tempo_elaborazione_ms,
        materiale_id=disp.id,
        salvato_nel_materiale=salva,
    )


@router.post("/genera-quiz", response_model=GeneraQuizAIResponse)
def genera_quiz_assistito(
    dati: GeneraQuizAIRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    disp: models.Dispensa | None = None

    if dati.materiale_id is not None:
        disp = _carica_dispensa_accessibile(
            db=db,
            materiale_id=dati.materiale_id,
            docente=docente,
            richiedi_proprieta=False,
        )

    materia = _risolvi_materia(db, dati.materia_id) if dati.materia_id is not None else None
    if materia is None and disp is not None:
        materia = db.query(models.Materia).filter_by(id=disp.id_materia).first()

    titolo = (
        dati.titolo.strip()
        if dati.titolo and dati.titolo.strip()
        else (
            dati.prompt.strip()[:120]
            if dati.prompt and dati.prompt.strip()
            else (disp.titolo if disp else "Materiale didattico")
        )
    )
    contenuto = (
        dati.contenuto.strip()
        if dati.contenuto and dati.contenuto.strip()
        else (
            dati.prompt.strip()
            if dati.prompt and dati.prompt.strip()
            else (disp.contenuto if disp else "")
        )
    )

    if materia is None:
        raise HTTPException(status_code=400, detail="Indica materiale_id oppure materia_id valida.")
    if not contenuto:
        raise HTTPException(
            status_code=400,
            detail="Indica materiale_id oppure un contenuto testuale/prompt da elaborare.",
        )

    _valida_limite_parole(contenuto)

    ris = genera_quiz_da_prompt_e_materiale(
        titolo=titolo,
        contenuto=contenuto,
        is_materia_linguistica=bool(materia.is_linguistica),
        num_domande=dati.num_domande,
        variante_seed=dati.variante_seed,
    )

    return GeneraQuizAIResponse(
        materia_id=materia.id,
        materiale_id=disp.id if disp else None,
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
    )


class SpiegaRispostaRequest(BaseModel):
    domanda_id: int | None = None
    domanda: str = Field(min_length=1)
    risposta_studente: str = ""
    soluzione_corretta: str = ""
    esito: str = "errata"
    spiegazione_base: str | None = None
    materia: str | None = None
    is_materia_linguistica: bool = False


class SpiegaRispostaResponse(BaseModel):
    spiegazione_ai: str
    modalita_ai: str
    tempo_elaborazione_ms: int


@router.post("/spiega-risposta", response_model=SpiegaRispostaResponse)
def spiega_risposta_endpoint(
    dati: SpiegaRispostaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    """RF-19: fornisce su richiesta esplicita dello studente una breve spiegazione AI post-invio."""
    domanda_testo = dati.domanda.strip()
    soluzione = dati.soluzione_corretta.strip()
    spiegazione_base = (dati.spiegazione_base or "").strip() or None
    materia_nome = dati.materia
    is_linguistica = dati.is_materia_linguistica

    if dati.domanda_id is not None:
        dom = db.query(models.Domanda).filter_by(id=dati.domanda_id).first()
        if dom is not None:
            qz = db.query(models.Quiz).filter_by(id=dom.id_quiz).first()
            if qz is not None:
                ha_tentativo = False
                if contesto.ruolo == "studente" and contesto.studente is not None:
                    ha_tentativo = (
                        db.query(models.TentativoQuizStudente.id)
                        .filter_by(id_studente=contesto.studente.id, id_quiz=qz.id)
                        .first()
                        is not None
                    )
                elif contesto.ruolo == "docente":
                    ha_tentativo = True
                elif contesto.ruolo == "famiglia":
                    ha_tentativo = False

                if ha_tentativo or (qz.is_pubblico and not qz.is_bozza):
                    domanda_testo = dom.domanda
                    soluzione = dom.soluzione or soluzione
                    spiegazione_base = dom.spiegazione or spiegazione_base
                    mat = db.query(models.Materia).filter_by(id=qz.id_materia).first()
                    if mat is not None:
                        materia_nome = mat.nome
                        is_linguistica = bool(mat.is_linguistica)

    ris = spiega_risposta_ai(
        domanda=domanda_testo,
        risposta_studente=dati.risposta_studente,
        soluzione_corretta=soluzione,
        esito=dati.esito,
        spiegazione_base=spiegazione_base,
        materia=materia_nome,
        is_materia_linguistica=is_linguistica,
    )
    return SpiegaRispostaResponse(
        spiegazione_ai=ris.spiegazione_ai,
        modalita_ai=ris.modalita_ai,
        tempo_elaborazione_ms=ris.tempo_elaborazione_ms,
    )


class GeneraAvvisoFamigliaRequest(BaseModel):
    studente_nome: str = Field(min_length=1)
    materia: str = Field(min_length=1)
    classe_nome: str = ""
    errori_consecutivi: int = Field(default=0, ge=0)
    argomento_errore: str | None = None
    xp_materia: float = Field(default=0.0, ge=0.0)
    quiz_completati: int = Field(default=0, ge=0)
    variante_seed: int = Field(default=0, ge=0)
    testo_precedente: str | None = None


class GeneraAvvisoFamigliaResponse(BaseModel):
    titolo: str
    messaggio: str
    modalita_ai: str
    variante_id: int
    tempo_elaborazione_ms: int


@router.post("/genera-avviso-famiglia", response_model=GeneraAvvisoFamigliaResponse)
def genera_avviso_famiglia_endpoint(
    dati: GeneraAvvisoFamigliaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
):
    """Genera una nuova comunicazione scuola-famiglia ogni volta che il docente preme il pulsante AI."""
    _verifica_docente(contesto)
    ris = genera_avviso_famiglia_ai(
        studente_nome=dati.studente_nome,
        materia=dati.materia,
        classe_nome=dati.classe_nome,
        errori_consecutivi=dati.errori_consecutivi,
        argomento_errore=dati.argomento_errore,
        xp_materia=dati.xp_materia,
        quiz_completati=dati.quiz_completati,
        variante_seed=dati.variante_seed,
        testo_precedente=dati.testo_precedente,
    )
    return GeneraAvvisoFamigliaResponse(
        titolo=ris.titolo,
        messaggio=ris.messaggio,
        modalita_ai=ris.modalita_ai,
        variante_id=ris.variante_id,
        tempo_elaborazione_ms=ris.tempo_elaborazione_ms,
    )


class NodoMappaOut(BaseModel):
    etichetta: str
    dettaglio: str = ""


class GeneraMaterialeAIRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    materia: str = Field(min_length=1, max_length=120)


class GeneraMaterialeAIResponse(BaseModel):
    titolo: str
    contenuto: str
    contenuto_semplificato: str
    parole_chiave: list[str]
    nodi_mappa: list[NodoMappaOut]
    modalita_ai: str
    tempo_elaborazione_ms: int


@router.post("/genera-materiale", response_model=GeneraMaterialeAIResponse)
def genera_materiale_endpoint(
    dati: GeneraMaterialeAIRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
):
    """Genera una scheda didattica completa (inclusa versione semplificata DSA e nodi mappa) con Gemini API."""
    _verifica_docente(contesto)
    ris = genera_materiale_ai(prompt=dati.prompt, materia=dati.materia)
    return GeneraMaterialeAIResponse(
        titolo=ris.titolo,
        contenuto=ris.contenuto,
        contenuto_semplificato=ris.contenuto_semplificato,
        parole_chiave=ris.parole_chiave,
        nodi_mappa=[NodoMappaOut(**n) for n in ris.nodi_mappa],
        modalita_ai=ris.modalita_ai,
        tempo_elaborazione_ms=ris.tempo_elaborazione_ms,
    )


class GeneraMappaConcettualeRequest(BaseModel):
    titolo: str = Field(min_length=1, max_length=200)
    contenuto: str = Field(min_length=1)
    max_nodi: int = Field(default=5, ge=2, le=8)


class GeneraMappaConcettualeResponse(BaseModel):
    titolo: str
    nodi: list[NodoMappaOut]
    modalita_ai: str
    tempo_elaborazione_ms: int


@router.post("/genera-mappa-concettuale", response_model=GeneraMappaConcettualeResponse)
def genera_mappa_concettuale_endpoint(
    dati: GeneraMappaConcettualeRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
):
    """Genera i nodi di una mappa concettuale inclusiva DSA tramite Gemini API."""
    _ = contesto
    _valida_limite_parole(dati.contenuto)
    ris = genera_mappa_concettuale_ai(
        titolo=dati.titolo,
        contenuto=dati.contenuto,
        max_nodi=dati.max_nodi,
    )
    return GeneraMappaConcettualeResponse(
        titolo=ris.titolo,
        nodi=[NodoMappaOut(**n) for n in ris.nodi],
        modalita_ai=ris.modalita_ai,
        tempo_elaborazione_ms=ris.tempo_elaborazione_ms,
    )
