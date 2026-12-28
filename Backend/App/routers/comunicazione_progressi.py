from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from .auth import ContestoAutenticato, ottieni_contesto_corrente

router = APIRouter(tags=["Chat, Notifiche, Progressi e Report"])

_SUGGERIMENTI_PRECOMPILATI: tuple[dict[str, str], ...] = (
    {
        "id": "ripasso_breve_tts",
        "titolo": "Ripasso breve con sintesi vocale",
        "messaggio": (
            "Consigliamo un breve ripasso di 10 minuti della scheda semplificata "
            "utilizzando la sintesi vocale e il righello di lettura digitale."
        ),
    },
    {
        "id": "ripasso_parole_chiave",
        "titolo": "Ripasso guidato sulle parole chiave",
        "messaggio": (
            "Può essere utile rileggere insieme le parole chiave dell'argomento "
            "e ripetere i concetti principali con esempi concreti."
        ),
    },
    {
        "id": "ripasso_graduale_quiz",
        "titolo": "Nuovo tentativo senza fretta",
        "messaggio": (
            "Proponiamo di rivedere le spiegazioni del quiz e provare un nuovo "
            "ripasso con calma: ogni errore è solo un passaggio per consolidare."
        ),
    },
)


class ConversazioneOut(BaseModel):
    id: int
    id_gruppo: int
    gruppo_nome: str
    is_gruppo_privato: bool
    tipo: Literal["gruppo", "privata"]
    testo: str | None
    id_materia: int
    materia_codice: str
    materia_nome: str
    id_docente: int
    docente_nome: str
    id_studente: int | None
    studente_nome: str | None
    num_messaggi: int
    ultimo_messaggio: str | None = None
    ultimo_orario: datetime | None = None
    creata_il: datetime


class MessaggioOut(BaseModel):
    id: int
    id_conversazione: int
    id_utente: int
    mittente_nome: str
    mittente_ruolo: str
    testo: str
    orario: datetime


class InviaMessaggioRequest(BaseModel):
    testo: str = Field(min_length=1, max_length=2000)


class NotificaOut(BaseModel):
    id: int
    id_docente: int | None
    docente_nome: str | None = None
    id_materia: int | None
    materia_nome: str | None = None
    id_studente: int
    studente_nome: str
    id_famiglia: int | None
    tipo: str
    titolo: str | None
    testo: str
    orario: datetime
    letta: bool
    presa_visione_at: datetime | None


class InviaSuggerimentoRipassoRequest(BaseModel):
    id_studente: int
    id_materia: int | None = None
    materia: str | None = None
    tipo: Literal["comunicazione", "suggerimento_ripasso"] = "suggerimento_ripasso"
    titolo: str = Field(min_length=1, max_length=200)
    testo: str = Field(min_length=1, max_length=2000)
    id_famiglia: int | None = None


class ErroreConsecutivoOut(BaseModel):
    chiave: str
    id_studente: int
    studente_nome: str
    id_quiz: int
    quiz_titolo: str
    quiz_argomento: str | None
    id_domanda: int
    numero_domanda: int
    id_materia: int
    materia_nome: str
    id_docente: int
    errori_consecutivi: int
    soglia_allerta: int
    notifica_inviata: bool
    ultimo_errore_at: datetime | None


class VoceReportMateriaOut(BaseModel):
    id_materia: int
    materia_codice: str
    materia_nome: str
    punteggio_assoluto_totale: float
    punteggio_periodo_corrente: float
    punteggio_periodo_precedente: float
    incremento: float
    tentativi_nel_periodo: int


class ReportPeriodicoOut(BaseModel):
    id_studente: int
    studente_nome: str
    cadenza: Literal["settimanale", "bisettimanale", "mensile"]
    inizio_periodo_corrente: datetime
    fine_periodo_corrente: datetime
    inizio_periodo_precedente: datetime
    fine_periodo_precedente: datetime
    voci_per_materia: list[VoceReportMateriaOut]
    materie_punteggio_piu_alto: list[VoceReportMateriaOut]
    materie_incremento_maggiore: list[VoceReportMateriaOut]


class SessioneCompensativaRequest(BaseModel):
    id_materia: int | None = None
    strumenti_usati: list[str] = []


class SessioneCompensativaResponse(BaseModel):
    sessione_consecutiva_num: int
    soglia_k: int
    notifica_inviata: bool


class ProgressoMateriaOut(BaseModel):
    id_materia: int
    materia_codice: str
    materia_nome: str
    punteggio_totale: float
    quiz_completati: int
    punteggio_periodo_corrente: float
    punteggio_periodo_precedente: float
    incremento: float


class BadgeOut(BaseModel):
    id: int
    codice: str
    titolo: str
    descrizione: str
    icona: str
    ambito: str
    regola_tipo: str
    soglia_punti: int
    id_materia: int | None
    sbloccato: bool
    sbloccato_at: datetime | None = None


class ObiettivoGruppoOut(BaseModel):
    id: int
    id_gruppo: int
    gruppo_nome: str
    materia_nome: str
    nome: str
    soglia_punti: int
    raggiunto: bool
    raggiunto_at: datetime | None = None
    punti_gruppo: float


class ProgressiStudenteOut(BaseModel):
    id_studente: int
    studente_nome: str
    punteggio_generale: float
    quiz_completati_totali: int
    per_materia: list[ProgressoMateriaOut]
    badge: list[BadgeOut]
    obiettivi: list[ObiettivoGruppoOut]


def _verifica_accesso_conversazione(
    db: Session,
    conv: models.Conversazione,
    contesto: ContestoAutenticato,
) -> models.Gruppo:
    gruppo = db.query(models.Gruppo).filter_by(id=conv.id_gruppo).first()
    if gruppo is None:
        raise HTTPException(status_code=404, detail="Gruppo della conversazione non trovato.")

    if contesto.ruolo == "docente" and contesto.docente is not None:
        if gruppo.id_docente != contesto.docente.id and conv.id_docente != contesto.docente.id:
            raise HTTPException(status_code=403, detail="Accesso negato a questa conversazione.")
    elif contesto.ruolo == "studente" and contesto.studente is not None:
        if conv.tipo == "privata":
            if conv.id_studente != contesto.studente.id:
                raise HTTPException(status_code=403, detail="Accesso negato a questa chat privata.")
        else:
            iscr = (
                db.query(models.GruppoStudente)
                .filter_by(id_gruppo=gruppo.id, id_studente=contesto.studente.id)
                .first()
            )
            if iscr is None:
                raise HTTPException(status_code=403, detail="Non sei iscritto a questo gruppo.")
    else:
        raise HTTPException(status_code=403, detail="Le chat sono riservate a docenti e studenti.")
    return gruppo


def _costruisci_conversazione_out(
    db: Session,
    conv: models.Conversazione,
    gruppo: models.Gruppo,
) -> ConversazioneOut:
    materia = db.query(models.Materia).filter_by(id=gruppo.id_materia).first()
    doc_u = db.query(models.Utente).filter_by(id=gruppo.id_docente).first()
    stu_u = (
        db.query(models.Utente).filter_by(id=conv.id_studente).first()
        if conv.id_studente is not None
        else None
    )
    num_msg = (
        db.query(func.count(models.Messaggio.id))
        .filter(models.Messaggio.id_conversazione == conv.id)
        .scalar()
        or 0
    )
    ultimo = (
        db.query(models.Messaggio)
        .filter(models.Messaggio.id_conversazione == conv.id)
        .order_by(models.Messaggio.orario.desc(), models.Messaggio.id.desc())
        .first()
    )
    return ConversazioneOut(
        id=conv.id,
        id_gruppo=gruppo.id,
        gruppo_nome=gruppo.nome,
        is_gruppo_privato=bool(gruppo.is_privato),
        tipo=conv.tipo,  # type: ignore[arg-type]
        testo=conv.testo,
        id_materia=gruppo.id_materia,
        materia_codice=materia.codice if materia else "",
        materia_nome=materia.nome if materia else "",
        id_docente=gruppo.id_docente,
        docente_nome=doc_u.nome if doc_u else "Docente",
        id_studente=conv.id_studente,
        studente_nome=stu_u.nome if stu_u else None,
        num_messaggi=int(num_msg),
        ultimo_messaggio=ultimo.testo if ultimo else None,
        ultimo_orario=ultimo.orario if ultimo else None,
        creata_il=conv.creata_il,
    )


def _verifica_accesso_notifica(
    n: models.Comunicazione,
    contesto: ContestoAutenticato,
) -> None:
    if contesto.ruolo == "docente" and contesto.docente is not None:
        if n.id_docente != contesto.docente.id:
            raise HTTPException(status_code=403, detail="Accesso negato alla notifica.")
    elif contesto.ruolo == "studente" and contesto.studente is not None:
        if n.id_studente != contesto.studente.id:
            raise HTTPException(status_code=403, detail="Accesso negato alla notifica.")
    elif contesto.ruolo == "famiglia" and contesto.famiglia is not None:
        if n.id_famiglia != contesto.famiglia.id:
            raise HTTPException(status_code=403, detail="Accesso negato alla notifica.")
    else:
        raise HTTPException(status_code=403, detail="Accesso negato alla notifica.")


def _studente_per_famiglia(
    db: Session,
    id_famiglia: int,
    studente_id: int | None,
) -> models.Studente | None:
    q = (
        db.query(models.Studente)
        .join(
            models.StudenteFamiglia,
            models.StudenteFamiglia.id_studente == models.Studente.id,
        )
        .filter(models.StudenteFamiglia.id_famiglia == id_famiglia)
    )
    if studente_id is not None:
        s = q.filter(models.Studente.id == studente_id).first()
        if s is None:
            raise HTTPException(status_code=403, detail="Studente non collegato.")
        return s
    return q.first()


@router.get("/chat/stanze", response_model=list[ConversazioneOut])
def elenco_conversazioni(
    tipo: Literal["gruppo", "privata", "tutte"] = Query(default="gruppo"),
    gruppo_id: int | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    q = db.query(models.Conversazione, models.Gruppo).join(
        models.Gruppo,
        models.Gruppo.id == models.Conversazione.id_gruppo,
    )
    if tipo != "tutte":
        q = q.filter(models.Conversazione.tipo == tipo)
    if gruppo_id is not None:
        q = q.filter(models.Conversazione.id_gruppo == gruppo_id)

    if contesto.ruolo == "docente" and contesto.docente is not None:
        q = q.filter(
            models.Gruppo.id_istituto == contesto.istituto_attivo_id,
            models.Gruppo.id_docente == contesto.docente.id,
        )
    elif contesto.ruolo == "studente" and contesto.studente is not None:
        q = q.join(
            models.GruppoStudente,
            models.GruppoStudente.id_gruppo == models.Gruppo.id,
        ).filter(models.GruppoStudente.id_studente == contesto.studente.id)
    else:
        return []

    righe = q.order_by(models.Gruppo.nome).all()
    return [_costruisci_conversazione_out(db, conv, grp) for conv, grp in righe]


@router.get("/chat/private", response_model=list[ConversazioneOut])
def elenco_chat_private(
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    """Restituisce tutte le chat private 1-a-1 (ciascuna basata su un gruppo mono-studente `is_privato = TRUE`)."""
    return elenco_conversazioni(tipo="privata", gruppo_id=None, contesto=contesto, db=db)


@router.get("/chat/stanze/{conversazione_id}/messaggi", response_model=list[MessaggioOut])
def elenco_messaggi(
    conversazione_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    conv = db.query(models.Conversazione).filter_by(id=conversazione_id).first()
    if conv is None:
        raise HTTPException(status_code=404, detail="Conversazione non trovata.")
    _verifica_accesso_conversazione(db, conv, contesto)

    righe = (
        db.query(models.Messaggio, models.Utente)
        .join(models.Utente, models.Utente.id == models.Messaggio.id_utente)
        .filter(models.Messaggio.id_conversazione == conv.id)
        .order_by(models.Messaggio.orario.asc(), models.Messaggio.id.asc())
        .all()
    )
    return [
        MessaggioOut(
            id=m.id,
            id_conversazione=m.id_conversazione,
            id_utente=m.id_utente,
            mittente_nome=u.nome,
            mittente_ruolo=u.ruolo,
            testo=m.testo,
            orario=m.orario,
        )
        for m, u in righe
    ]


@router.post(
    "/chat/stanze/{conversazione_id}/messaggi",
    response_model=MessaggioOut,
    status_code=status.HTTP_201_CREATED,
)
def invia_messaggio(
    conversazione_id: int,
    dati: InviaMessaggioRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.utente is None:
        raise HTTPException(status_code=403, detail="Solo docenti e studenti possono scrivere in chat.")
    conv = db.query(models.Conversazione).filter_by(id=conversazione_id).first()
    if conv is None:
        raise HTTPException(status_code=404, detail="Conversazione non trovata.")
    _verifica_accesso_conversazione(db, conv, contesto)

    msg = models.Messaggio(
        testo=dati.testo.strip(),
        id_utente=contesto.utente.id,
        id_conversazione=conv.id,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return MessaggioOut(
        id=msg.id,
        id_conversazione=msg.id_conversazione,
        id_utente=msg.id_utente,
        mittente_nome=contesto.utente.nome,
        mittente_ruolo=contesto.utente.ruolo,
        testo=msg.testo,
        orario=msg.orario,
    )


@router.get("/notifiche/suggerimenti-precompilati")
def suggerimenti_precompilati():
    return list(_SUGGERIMENTI_PRECOMPILATI)


@router.get("/notifiche", response_model=list[NotificaOut])
def elenco_notifiche(
    studente_id: int | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    q = db.query(models.Comunicazione)
    if contesto.ruolo == "docente" and contesto.docente is not None:
        q = q.filter(models.Comunicazione.id_docente == contesto.docente.id)
        if studente_id is not None:
            q = q.filter(models.Comunicazione.id_studente == studente_id)
    elif contesto.ruolo == "studente" and contesto.studente is not None:
        q = q.filter(models.Comunicazione.id_studente == contesto.studente.id)
    elif contesto.ruolo == "famiglia" and contesto.famiglia is not None:
        q = q.filter(models.Comunicazione.id_famiglia == contesto.famiglia.id)
        if studente_id is not None:
            q = q.filter(models.Comunicazione.id_studente == studente_id)
    else:
        return []

    righe = q.order_by(models.Comunicazione.orario.desc()).all()
    risultati: list[NotificaOut] = []
    for n in righe:
        doc_u = db.query(models.Utente).filter_by(id=n.id_docente).first() if n.id_docente else None
        mat = db.query(models.Materia).filter_by(id=n.id_materia).first() if n.id_materia else None
        stu_u = db.query(models.Utente).filter_by(id=n.id_studente).first()
        risultati.append(
            NotificaOut(
                id=n.id,
                id_docente=n.id_docente,
                docente_nome=doc_u.nome if doc_u else None,
                id_materia=n.id_materia,
                materia_nome=mat.nome if mat else None,
                id_studente=n.id_studente,
                studente_nome=stu_u.nome if stu_u else "Studente",
                id_famiglia=n.id_famiglia,
                tipo=n.tipo,
                titolo=n.titolo,
                testo=n.testo,
                orario=n.orario,
                letta=bool(n.letta),
                presa_visione_at=n.presa_visione_at,
            )
        )
    return risultati


@router.patch("/notifiche/{notifica_id}/letta", response_model=NotificaOut)
def segna_notifica_letta(
    notifica_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    n = db.query(models.Comunicazione).filter_by(id=notifica_id).first()
    if n is None:
        raise HTTPException(status_code=404, detail="Notifica non trovata.")
    _verifica_accesso_notifica(n, contesto)
    n.letta = True
    db.commit()
    db.refresh(n)
    stu_u = db.query(models.Utente).filter_by(id=n.id_studente).first()
    doc_u = db.query(models.Utente).filter_by(id=n.id_docente).first() if n.id_docente else None
    mat = db.query(models.Materia).filter_by(id=n.id_materia).first() if n.id_materia else None
    return NotificaOut(
        id=n.id,
        id_docente=n.id_docente,
        docente_nome=doc_u.nome if doc_u else None,
        id_materia=n.id_materia,
        materia_nome=mat.nome if mat else None,
        id_studente=n.id_studente,
        studente_nome=stu_u.nome if stu_u else "Studente",
        id_famiglia=n.id_famiglia,
        tipo=n.tipo,
        titolo=n.titolo,
        testo=n.testo,
        orario=n.orario,
        letta=bool(n.letta),
        presa_visione_at=n.presa_visione_at,
    )


@router.patch("/notifiche/{notifica_id}/presa-visione", response_model=NotificaOut)
def conferma_presa_visione(
    notifica_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    n = db.query(models.Comunicazione).filter_by(id=notifica_id).first()
    if n is None:
        raise HTTPException(status_code=404, detail="Notifica non trovata.")
    _verifica_accesso_notifica(n, contesto)
    n.letta = True
    n.presa_visione_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(n)
    stu_u = db.query(models.Utente).filter_by(id=n.id_studente).first()
    doc_u = db.query(models.Utente).filter_by(id=n.id_docente).first() if n.id_docente else None
    mat = db.query(models.Materia).filter_by(id=n.id_materia).first() if n.id_materia else None
    return NotificaOut(
        id=n.id,
        id_docente=n.id_docente,
        docente_nome=doc_u.nome if doc_u else None,
        id_materia=n.id_materia,
        materia_nome=mat.nome if mat else None,
        id_studente=n.id_studente,
        studente_nome=stu_u.nome if stu_u else "Studente",
        id_famiglia=n.id_famiglia,
        tipo=n.tipo,
        titolo=n.titolo,
        testo=n.testo,
        orario=n.orario,
        letta=bool(n.letta),
        presa_visione_at=n.presa_visione_at,
    )


@router.post(
    "/notifiche/suggerimento-ripasso",
    response_model=list[NotificaOut],
    status_code=status.HTTP_201_CREATED,
)
def invia_suggerimento_ripasso(
    dati: InviaSuggerimentoRipassoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "docente" or contesto.docente is None or contesto.utente is None:
        raise HTTPException(status_code=403, detail="Funzione riservata ai docenti.")

    famiglia_ids: list[int | None]
    if dati.id_famiglia is not None:
        famiglia_ids = [dati.id_famiglia]
    else:
        righe_fam = (
            db.query(models.StudenteFamiglia.id_famiglia)
            .filter_by(id_studente=dati.id_studente)
            .all()
        )
        famiglia_ids = [r[0] for r in righe_fam] or [None]

    stu_u = db.query(models.Utente).filter_by(id=dati.id_studente).first()
    mat = db.query(models.Materia).filter_by(id=dati.id_materia).first() if dati.id_materia else None
    if mat is None and dati.materia and dati.materia.strip():
        mat = (
            db.query(models.Materia)
            .filter(
                (func.lower(models.Materia.nome) == dati.materia.strip().lower())
                | (func.lower(models.Materia.codice) == dati.materia.strip().lower())
            )
            .first()
        )
    id_mat_eff = mat.id if mat else dati.id_materia
    create: list[models.Comunicazione] = []
    for fid in famiglia_ids:
        com = models.Comunicazione(
            id_docente=contesto.docente.id,
            id_materia=id_mat_eff,
            id_studente=dati.id_studente,
            id_famiglia=fid,
            tipo=dati.tipo,
            titolo=dati.titolo.strip(),
            testo=dati.testo.strip(),
        )
        db.add(com)
        create.append(com)
    db.commit()

    out: list[NotificaOut] = []
    for n in create:
        db.refresh(n)
        out.append(
            NotificaOut(
                id=n.id,
                id_docente=n.id_docente,
                docente_nome=contesto.utente.nome,
                id_materia=n.id_materia,
                materia_nome=mat.nome if mat else None,
                id_studente=n.id_studente,
                studente_nome=stu_u.nome if stu_u else "Studente",
                id_famiglia=n.id_famiglia,
                tipo=n.tipo,
                titolo=n.titolo,
                testo=n.testo,
                orario=n.orario,
                letta=bool(n.letta),
                presa_visione_at=n.presa_visione_at,
            )
        )
    return out


@router.post("/notifiche/sessione-compensativa", response_model=SessioneCompensativaResponse)
def registra_sessione_compensativa(
    dati: SessioneCompensativaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    """Inserisce una riga in `sessioni_strumenti_compensativi`.

    Il trigger PostgreSQL `trg_notifica_famiglia_strumenti_k` invia automaticamente
    la notifica alle famiglie collegate al raggiungimento di K sessioni consecutive.
    """
    if contesto.ruolo != "studente" or contesto.studente is None:
        raise HTTPException(status_code=403, detail="Funzione riservata agli studenti.")

    pref = (
        db.query(models.PreferenzeStrumentiStudente)
        .filter_by(id_studente=contesto.studente.id)
        .first()
    )
    if pref is None:
        pref = models.PreferenzeStrumentiStudente(id_studente=contesto.studente.id)
        db.add(pref)
        db.flush()

    nuovo_num = int(pref.sessioni_consecutive_strumenti or 0) + 1
    ultimo_k_prima = int(pref.ultima_notifica_k_inviata or 0)

    db.add(
        models.SessioneStrumentiCompensativi(
            id_studente=contesto.studente.id,
            id_materia=dati.id_materia,
            strumenti_usati=dati.strumenti_usati,
            sessione_consecutiva_num=nuovo_num,
        )
    )
    db.commit()
    db.refresh(pref)

    return SessioneCompensativaResponse(
        sessione_consecutiva_num=int(pref.sessioni_consecutive_strumenti),
        soglia_k=int(pref.soglia_notifica_k),
        notifica_inviata=int(pref.ultima_notifica_k_inviata) > ultimo_k_prima,
    )


@router.get("/notifiche/errori-consecutivi", response_model=list[ErroreConsecutivoOut])
def elenco_errori_consecutivi(
    studente_id: int | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    """RF-26: restituisce lo stato del tracciamento errori consecutivi per domanda."""
    q = (
        db.query(
            models.TracciamentoErroriDomanda,
            models.Quiz,
            models.Domanda,
            models.Materia,
            models.Utente,
        )
        .join(models.Quiz, models.Quiz.id == models.TracciamentoErroriDomanda.id_quiz)
        .join(models.Domanda, models.Domanda.id == models.TracciamentoErroriDomanda.id_domanda)
        .join(models.Materia, models.Materia.id == models.Quiz.id_materia)
        .join(models.Utente, models.Utente.id == models.TracciamentoErroriDomanda.id_studente)
        .filter(models.TracciamentoErroriDomanda.errori_consecutivi > 0)
    )

    if contesto.ruolo == "docente" and contesto.docente is not None:
        q = q.filter(models.Quiz.id_docente == contesto.docente.id)
        if studente_id is not None:
            q = q.filter(models.TracciamentoErroriDomanda.id_studente == studente_id)
    elif contesto.ruolo == "studente" and contesto.studente is not None:
        q = q.filter(models.TracciamentoErroriDomanda.id_studente == contesto.studente.id)
    elif contesto.ruolo == "famiglia" and contesto.famiglia is not None:
        stu = _studente_per_famiglia(db, contesto.famiglia.id, studente_id)
        if stu is None:
            return []
        q = q.filter(models.TracciamentoErroriDomanda.id_studente == stu.id)
    else:
        return []

    righe = q.order_by(models.TracciamentoErroriDomanda.errori_consecutivi.desc()).all()
    return [
        ErroreConsecutivoOut(
            chiave=f"{tr.id_studente}::{tr.id_quiz}::{tr.id_domanda}",
            id_studente=tr.id_studente,
            studente_nome=u.nome,
            id_quiz=qz.id,
            quiz_titolo=qz.titolo,
            quiz_argomento=qz.argomento,
            id_domanda=dom.id,
            numero_domanda=dom.ordine,
            id_materia=mat.id,
            materia_nome=mat.nome,
            id_docente=qz.id_docente,
            errori_consecutivi=int(tr.errori_consecutivi),
            soglia_allerta=int(qz.soglia_errori_allerta),
            notifica_inviata=bool(tr.notifica_inviata),
            ultimo_errore_at=tr.ultimo_errore_at,
        )
        for tr, qz, dom, mat, u in righe
    ]


@router.get("/progressi/report-periodico", response_model=ReportPeriodicoOut)
def ottieni_report_periodico(
    cadenza: Literal["settimanale", "bisettimanale", "mensile"] | None = Query(default=None),
    studente_id: int | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    """RF-24: Report periodico di miglioramento calcolato sui tentativi nel DB."""
    target_stu: models.Studente | None = None
    if contesto.ruolo == "studente":
        target_stu = contesto.studente
    elif contesto.ruolo == "famiglia" and contesto.famiglia is not None:
        target_stu = _studente_per_famiglia(db, contesto.famiglia.id, studente_id)
    elif contesto.ruolo == "docente" and studente_id is not None:
        target_stu = db.query(models.Studente).filter_by(id=studente_id).first()

    if target_stu is None:
        raise HTTPException(status_code=404, detail="Studente non trovato.")
    stu_u = db.query(models.Utente).filter_by(id=target_stu.id).first()

    cadenza_eff = cadenza or target_stu.cadenza_riepilogo or "settimanale"
    if cadenza_eff not in {"settimanale", "bisettimanale", "mensile"}:
        cadenza_eff = "settimanale"

    giorni = 7 if cadenza_eff == "settimanale" else 14 if cadenza_eff == "bisettimanale" else 30
    now = datetime.now(timezone.utc)
    inizio_corr = now - timedelta(days=giorni)
    inizio_prec = inizio_corr - timedelta(days=giorni)

    mappa_materie: dict[int, VoceReportMateriaOut] = {}

    righe_psm = (
        db.query(models.PunteggioStudenteMateria, models.Materia)
        .join(models.Materia, models.Materia.id == models.PunteggioStudenteMateria.id_materia)
        .filter(models.PunteggioStudenteMateria.id_studente == target_stu.id)
        .all()
    )
    for psm, mat in righe_psm:
        mappa_materie[mat.id] = VoceReportMateriaOut(
            id_materia=mat.id,
            materia_codice=mat.codice,
            materia_nome=mat.nome,
            punteggio_assoluto_totale=float(psm.punteggio_totale),
            punteggio_periodo_corrente=0.0,
            punteggio_periodo_precedente=0.0,
            incremento=0.0,
            tentativi_nel_periodo=0,
        )

    righe_t = (
        db.query(models.TentativoQuizStudente, models.Quiz, models.Materia)
        .join(models.Quiz, models.Quiz.id == models.TentativoQuizStudente.id_quiz)
        .join(models.Materia, models.Materia.id == models.Quiz.id_materia)
        .filter(
            models.TentativoQuizStudente.id_studente == target_stu.id,
            models.TentativoQuizStudente.conteggia_nel_percorso.is_(True),
            models.Quiz.is_compito_in_classe.is_(False),
        )
        .all()
    )
    for t, _qz, mat in righe_t:
        voce = mappa_materie.get(mat.id)
        if voce is None:
            voce = VoceReportMateriaOut(
                id_materia=mat.id,
                materia_codice=mat.codice,
                materia_nome=mat.nome,
                punteggio_assoluto_totale=0.0,
                punteggio_periodo_corrente=0.0,
                punteggio_periodo_precedente=0.0,
                incremento=0.0,
                tentativi_nel_periodo=0,
            )
            mappa_materie[mat.id] = voce

        data_inv = t.data_invio
        if data_inv.tzinfo is None:
            data_inv = data_inv.replace(tzinfo=timezone.utc)
        xp_val = float(t.punti_xp or 0)
        if inizio_corr <= data_inv <= now:
            voce.punteggio_periodo_corrente += xp_val
            voce.tentativi_nel_periodo += 1
        elif inizio_prec <= data_inv < inizio_corr:
            voce.punteggio_periodo_precedente += xp_val

    voci = sorted(mappa_materie.values(), key=lambda v: v.materia_nome)
    for v in voci:
        v.incremento = round(v.punteggio_periodo_corrente - v.punteggio_periodo_precedente, 2)
        v.punteggio_periodo_corrente = round(v.punteggio_periodo_corrente, 2)
        v.punteggio_periodo_precedente = round(v.punteggio_periodo_precedente, 2)

    max_ass = max((v.punteggio_assoluto_totale for v in voci), default=0.0)
    piu_alti = [v for v in voci if v.punteggio_assoluto_totale == max_ass] if max_ass > 0 else []

    max_inc = max((v.incremento for v in voci if v.incremento > 0), default=0.0)
    inc_maggiori = [v for v in voci if v.incremento == max_inc] if max_inc > 0 else []

    return ReportPeriodicoOut(
        id_studente=target_stu.id,
        studente_nome=stu_u.nome if stu_u else "Studente",
        cadenza=cadenza_eff,  # type: ignore[arg-type]
        inizio_periodo_corrente=inizio_corr,
        fine_periodo_corrente=now,
        inizio_periodo_precedente=inizio_prec,
        fine_periodo_precedente=inizio_corr,
        voci_per_materia=voci,
        materie_punteggio_piu_alto=piu_alti,
        materie_incremento_maggiore=inc_maggiori,
    )


@router.get("/progressi", response_model=ProgressiStudenteOut)
def ottieni_progressi_studente(
    studente_id: int | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    target_stu: models.Studente | None = None
    if contesto.ruolo == "studente":
        target_stu = contesto.studente
    elif contesto.ruolo == "famiglia" and contesto.famiglia is not None:
        target_stu = _studente_per_famiglia(db, contesto.famiglia.id, studente_id)
    elif contesto.ruolo == "docente" and studente_id is not None:
        target_stu = db.query(models.Studente).filter_by(id=studente_id).first()

    if target_stu is None:
        raise HTTPException(status_code=404, detail="Studente non trovato.")
    stu_u = db.query(models.Utente).filter_by(id=target_stu.id).first()

    riga_gen = db.execute(
        text(
            "SELECT punteggio_generale, quiz_completati_totali "
            "FROM v_punteggio_generale_studente WHERE id_studente = :sid"
        ),
        {"sid": target_stu.id},
    ).first()
    punteggio_gen = float(riga_gen[0]) if riga_gen else 0.0
    quiz_tot = int(riga_gen[1]) if riga_gen else 0

    righe_psm = (
        db.query(models.PunteggioStudenteMateria, models.Materia)
        .join(
            models.Materia,
            models.Materia.id == models.PunteggioStudenteMateria.id_materia,
        )
        .filter(models.PunteggioStudenteMateria.id_studente == target_stu.id)
        .order_by(models.Materia.nome)
        .all()
    )
    per_materia = [
        ProgressoMateriaOut(
            id_materia=m.id,
            materia_codice=m.codice,
            materia_nome=m.nome,
            punteggio_totale=float(p.punteggio_totale),
            quiz_completati=int(p.quiz_completati),
            punteggio_periodo_corrente=float(p.punteggio_periodo_corrente),
            punteggio_periodo_precedente=float(p.punteggio_periodo_precedente),
            incremento=float(p.punteggio_periodo_corrente) - float(p.punteggio_periodo_precedente),
        )
        for p, m in righe_psm
    ]

    tutti_badge = db.query(models.Badge).order_by(models.Badge.id).all()
    sbloccati_map = {
        bs.id_badge: bs
        for bs in db.query(models.BadgeStudente)
        .filter_by(id_studente=target_stu.id)
        .all()
    }
    badge_out = [
        BadgeOut(
            id=b.id,
            codice=b.codice,
            titolo=b.titolo,
            descrizione=b.descrizione,
            icona=b.icona,
            ambito=b.ambito,
            regola_tipo=b.regola_tipo,
            soglia_punti=b.soglia_punti,
            id_materia=b.id_materia,
            sbloccato=b.id in sbloccati_map,
            sbloccato_at=sbloccati_map[b.id].sbloccato_at if b.id in sbloccati_map else None,
        )
        for b in tutti_badge
    ]

    righe_obb = (
        db.query(models.Obbiettivo, models.Gruppo, models.Materia)
        .join(models.Gruppo, models.Gruppo.id == models.Obbiettivo.id_gruppo)
        .join(models.Materia, models.Materia.id == models.Gruppo.id_materia)
        .join(
            models.GruppoStudente,
            models.GruppoStudente.id_gruppo == models.Gruppo.id,
        )
        .filter(
            models.GruppoStudente.id_studente == target_stu.id,
            models.Gruppo.is_privato.is_(False),
        )
        .all()
    )
    obiettivi_out: list[ObiettivoGruppoOut] = []
    for o, g, m in righe_obb:
        punti_grp = (
            db.query(func.coalesce(func.sum(models.QuizGruppoStudente.punti_xp_assegnati), 0))
            .filter(models.QuizGruppoStudente.id_gruppo == g.id)
            .scalar()
            or 0
        )
        obiettivi_out.append(
            ObiettivoGruppoOut(
                id=o.id,
                id_gruppo=g.id,
                gruppo_nome=g.nome,
                materia_nome=m.nome,
                nome=o.nome,
                soglia_punti=int(o.soglia_punti),
                raggiunto=bool(o.raggiunto),
                raggiunto_at=o.raggiunto_at,
                punti_gruppo=float(punti_grp),
            )
        )

    return ProgressiStudenteOut(
        id_studente=target_stu.id,
        studente_nome=stu_u.nome if stu_u else "Studente",
        punteggio_generale=punteggio_gen,
        quiz_completati_totali=quiz_tot,
        per_materia=per_materia,
        badge=badge_out,
        obiettivi=obiettivi_out,
    )
