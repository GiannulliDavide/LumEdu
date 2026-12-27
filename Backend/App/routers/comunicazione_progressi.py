from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from .auth import ContestoAutenticato, ottieni_contesto_corrente

router = APIRouter(tags=["Chat, Notifiche, Progressi e Report"])

TipoCanale = Literal["classe", "privato"]
TipoNotifica = Literal[
    "allerta_errori",
    "consegna_quiz",
    "revisione_quiz",
    "nuovo_materiale",
    "traguardo_raggiunto",
    "suggerimento_ripasso",
    "comunicazione",
]
CadenzaRiepilogo = Literal["settimanale", "bisettimanale", "mensile"]

_GIORNI_PER_CADENZA: dict[str, int] = {
    "settimanale": 7,
    "bisettimanale": 14,
    "mensile": 30,
}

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

_CHIAVE_SESSIONI_CONSECUTIVE = "_sessioni_compensative_consecutive"


# ---------------------------------------------------------------------------
# Schemi Pydantic — Chat
# ---------------------------------------------------------------------------


class PartecipanteChatOut(BaseModel):
    id: int
    nome: str
    ruolo: str
    classe: str | None = None


class StanzaChatOut(BaseModel):
    id: int
    istituto_id: int
    gruppo_id: int | None
    classe_id: str
    materia_id: str
    materia_nome: str
    docente_id: int | None
    docente_nome: str | None
    nome_stanza: str
    num_studenti_abilitati: int
    studenti_abilitati: list[PartecipanteChatOut] = []
    creata_il: datetime


class CreaStanzaChatRequest(BaseModel):
    classe_id: str = Field(min_length=1, max_length=20)
    materia_id: str = Field(min_length=1, max_length=60)
    nome_stanza: str | None = Field(default=None, max_length=150)
    studenti_ids: list[int] = []


class AggiornaStudentiStanzaRequest(BaseModel):
    studenti_ids: list[int]


class MessaggioChatOut(BaseModel):
    id: int
    stanza_id: int
    tipo_canale: str
    mittente_id: int
    mittente_nome: str
    mittente_ruolo: str
    destinatario_id: int | None
    destinatario_nome: str | None
    testo: str
    creato_il: datetime


class InviaMessaggioRequest(BaseModel):
    tipo_canale: TipoCanale = "classe"
    destinatario_id: int | None = None
    testo: str = Field(min_length=1, max_length=2000)


# ---------------------------------------------------------------------------
# Schemi Pydantic — Notifiche e Sessioni Compensative
# ---------------------------------------------------------------------------


class SuggerimentoPrecompilatoOut(BaseModel):
    id: str
    titolo: str
    messaggio: str


class NotificaOut(BaseModel):
    id: int
    tipo: str
    destinatario_ruolo: str
    istituto_id: int | None
    docente_id: int | None
    studente_id: int | None
    studente_nome: str | None = None
    classe_id: str | None
    materia_id: str | None
    quiz_id: int | None
    domanda_id: int | None
    numero_domanda: int | None
    titolo: str
    messaggio: str
    letta: bool
    presa_visione_at: datetime | None
    creata_il: datetime


class InviaSuggerimentoRipassoRequest(BaseModel):
    studente_id: int
    materia_id: str | None = None
    quiz_id: int | None = None
    template_id: str | None = None
    titolo: str | None = Field(default=None, max_length=200)
    messaggio: str | None = Field(default=None, max_length=2000)
    notifica_allerta_id: int | None = None
    notifica_anche_studente: bool = False


class SessioneCompensativaRequest(BaseModel):
    usati_strumenti: bool = True
    strumenti_attivi: list[str] = []
    soglia_k: int = Field(default=3, ge=1, le=20)


class SessioneCompensativaResponse(BaseModel):
    sessioni_consecutive: int
    soglia_k: int
    notifica_inviata: bool
    strumenti_registrati: list[str]


# ---------------------------------------------------------------------------
# Schemi Pydantic — Progressi, Badge, Cooperativo e Report Periodico
# ---------------------------------------------------------------------------


class ProgressoMateriaOut(BaseModel):
    materia_id: str
    materia_nome: str
    punti: float
    quiz_completati: int
    tentativi_totali: int


class BadgeProgressoOut(BaseModel):
    id: str
    titolo: str
    descrizione: str
    icona: str
    ambito: str
    regola_tipo: str
    soglia_punti: int
    materia_id: str | None
    progresso_attuale: float
    percentuale: float
    sbloccato: bool
    sbloccato_at: datetime | None = None


class ObiettivoCooperativoGruppoOut(BaseModel):
    gruppo_id: int
    classe_id: str
    materia_id: str
    materia_nome: str
    num_studenti_dsa: int
    attivo: bool
    soglia_punti_cooperativa: int
    punti_cumulativi_gruppo: float
    percentuale: float
    raggiunto: bool


class AggiornaSogliaCooperativaRequest(BaseModel):
    soglia_punti_cooperativa: int = Field(ge=1)


class ProgressiStudenteOut(BaseModel):
    studente_id: int
    studente_nome: str
    classe_id: str
    punteggio_generale: float
    quiz_completati_totali: int
    per_materia: list[ProgressoMateriaOut]
    badge_individuali: list[BadgeProgressoOut]
    cooperativo_classe_attivo: bool
    num_studenti_dsa_classe: int
    obiettivi_cooperativi: list[ObiettivoCooperativoGruppoOut]
    badge_cooperativi: list[BadgeProgressoOut]


class DettaglioMateriaRiepilogoOut(BaseModel):
    materia_id: str
    materia_nome: str
    punti_assoluti_totali: float
    punti_periodo_corrente: float
    punti_periodo_precedente: float
    incremento: float
    quiz_periodo_corrente: int
    quiz_periodo_precedente: int


class RiepilogoPeriodicoOut(BaseModel):
    studente_id: int
    studente_nome: str
    cadenza: str
    giorni_periodo: int
    inizio_periodo_precedente: datetime
    inizio_periodo_corrente: datetime
    fine_periodo_corrente: datetime
    punteggio_totale_assoluto: float
    punti_totali_corrente: float
    punti_totali_precedente: float
    incremento_totale: float
    materie_punteggio_piu_alto: list[DettaglioMateriaRiepilogoOut]
    materie_maggior_incremento: list[DettaglioMateriaRiepilogoOut]
    dettaglio_materie: list[DettaglioMateriaRiepilogoOut]


# ---------------------------------------------------------------------------
# Helper interni
# ---------------------------------------------------------------------------


def _adesso_utc() -> datetime:
    return datetime.now(timezone.utc)


def _normalizza_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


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


def _docente_insegna_materia(
    db: Session,
    docente_id: int,
    istituto_id: int,
    materia: models.Materia,
) -> bool:
    nomi_validi = {materia.id.strip().lower(), materia.nome.strip().lower()}
    riga = (
        db.query(models.DocenteMateria)
        .filter(
            models.DocenteMateria.docente_id == docente_id,
            models.DocenteMateria.istituto_id == istituto_id,
            func.lower(models.DocenteMateria.materia).in_(nomi_validi),
        )
        .first()
    )
    return riga is not None


def _docente_associato_a_studente(
    db: Session,
    docente_id: int,
    istituto_id: int,
    studente_id: int,
) -> bool:
    riga = (
        db.query(models.IscrizioneGruppo.studente_id)
        .join(
            models.GruppoClasse,
            models.GruppoClasse.id == models.IscrizioneGruppo.gruppo_id,
        )
        .filter(
            models.GruppoClasse.istituto_id == istituto_id,
            models.GruppoClasse.docente_id == docente_id,
            models.IscrizioneGruppo.studente_id == studente_id,
        )
        .first()
    )
    return riga is not None


def _recupera_figli_autorizzati(
    famiglia: models.Famiglia,
    studente_id: int | None,
    db: Session,
) -> list[models.Studente]:
    query = (
        db.query(models.Studente)
        .join(
            models.FamigliaStudente,
            models.FamigliaStudente.studente_id == models.Studente.id,
        )
        .filter(
            models.FamigliaStudente.famiglia_id == famiglia.id,
            models.Studente.istituto_id == models.FamigliaStudente.istituto_id,
        )
    )
    if studente_id is not None:
        figlio = query.filter(models.Studente.id == studente_id).first()
        if figlio is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Questo studente non è collegato al tuo account famiglia.",
            )
        return [figlio]
    return query.order_by(models.Studente.nome).all()


def _risolvi_studente_target(
    contesto: ContestoAutenticato,
    studente_id: int | None,
    db: Session,
) -> models.Studente:
    utente = contesto.utente

    if isinstance(utente, models.Studente):
        if studente_id is not None and studente_id != utente.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Puoi consultare solo i tuoi progressi.",
            )
        return utente

    if isinstance(utente, models.Famiglia):
        figli = _recupera_figli_autorizzati(utente, studente_id, db)
        if not figli:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Nessuno studente collegato a questo account famiglia.",
            )
        return figli[0]

    if isinstance(utente, models.Docente):
        if studente_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Per gli account docente è necessario indicare studente_id.",
            )
        if contesto.istituto_attivo_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Nessun istituto attivo selezionato.",
            )
        studente = (
            db.query(models.Studente)
            .filter(
                models.Studente.id == studente_id,
                models.Studente.istituto_id == contesto.istituto_attivo_id,
            )
            .first()
        )
        if studente is None or not _docente_associato_a_studente(
            db, utente.id, contesto.istituto_attivo_id, studente.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Puoi consultare solo gli studenti dei tuoi gruppi classe nell'istituto attivo.",
            )
        return studente

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Accesso non consentito.",
    )


def _studenti_abilitati_stanza(
    db: Session,
    stanza: models.StanzaChat,
) -> list[models.Studente]:
    gruppo_id = stanza.gruppo_id
    if gruppo_id is None:
        gruppo = (
            db.query(models.GruppoClasse)
            .filter_by(
                istituto_id=stanza.istituto_id,
                nome=stanza.classe_id,
                materia_id=stanza.materia_id,
            )
            .first()
        )
        gruppo_id = gruppo.id if gruppo is not None else None

    if gruppo_id is None:
        return []

    return (
        db.query(models.Studente)
        .join(
            models.IscrizioneGruppo,
            models.IscrizioneGruppo.studente_id == models.Studente.id,
        )
        .filter(
            models.IscrizioneGruppo.gruppo_id == gruppo_id,
            models.Studente.istituto_id == stanza.istituto_id,
        )
        .order_by(models.Studente.nome)
        .all()
    )


def _verifica_accesso_stanza(
    db: Session,
    stanza: models.StanzaChat,
    utente: models.Utente,
    istituto_attivo_id: int | None,
) -> list[models.Studente]:
    studenti = _studenti_abilitati_stanza(db, stanza)

    if isinstance(utente, models.Docente):
        if stanza.istituto_id != istituto_attivo_id or stanza.docente_id != utente.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Non hai accesso a questa stanza chat.",
            )
        return studenti

    if isinstance(utente, models.Studente):
        if stanza.istituto_id != utente.istituto_id or all(
            s.id != utente.id for s in studenti
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Non sei abilitato a questa stanza chat.",
            )
        return studenti

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Le chat didattiche sono riservate a docenti e studenti.",
    )


def _serializza_stanza(
    db: Session,
    stanza: models.StanzaChat,
    studenti: list[models.Studente] | None = None,
) -> StanzaChatOut:
    if studenti is None:
        studenti = _studenti_abilitati_stanza(db, stanza)
    materia = db.query(models.Materia).filter_by(id=stanza.materia_id).first()
    docente = (
        db.query(models.Utente).filter_by(id=stanza.docente_id).first()
        if stanza.docente_id is not None
        else None
    )
    return StanzaChatOut(
        id=stanza.id,
        istituto_id=stanza.istituto_id,
        gruppo_id=stanza.gruppo_id,
        classe_id=stanza.classe_id,
        materia_id=stanza.materia_id,
        materia_nome=materia.nome if materia else stanza.materia_id,
        docente_id=stanza.docente_id,
        docente_nome=docente.nome if docente else None,
        nome_stanza=stanza.nome_stanza,
        num_studenti_abilitati=len(studenti),
        studenti_abilitati=[
            PartecipanteChatOut(
                id=s.id,
                nome=s.nome,
                ruolo=s.ruolo,
                classe=s.classe,
            )
            for s in studenti
        ],
        creata_il=stanza.creata_il,
    )


def _serializza_messaggi(
    db: Session,
    messaggi: list[models.MessaggioChat],
) -> list[MessaggioChatOut]:
    if not messaggi:
        return []
    utenti_ids = {
        uid
        for m in messaggi
        for uid in (m.mittente_id, m.destinatario_id)
        if uid is not None
    }
    utenti_map = {
        u.id: (u.nome, u.ruolo)
        for u in db.query(models.Utente.id, models.Utente.nome, models.Utente.ruolo)
        .filter(models.Utente.id.in_(utenti_ids))
        .all()
    }
    out: list[MessaggioChatOut] = []
    for m in messaggi:
        mitt_nome, mitt_ruolo = utenti_map.get(m.mittente_id, ("Utente", "sconosciuto"))
        dest_nome = (
            utenti_map.get(m.destinatario_id, ("Utente", ""))[0]
            if m.destinatario_id is not None
            else None
        )
        out.append(
            MessaggioChatOut(
                id=m.id,
                stanza_id=m.stanza_id,
                tipo_canale=m.tipo_canale,
                mittente_id=m.mittente_id,
                mittente_nome=mitt_nome,
                mittente_ruolo=mitt_ruolo,
                destinatario_id=m.destinatario_id,
                destinatario_nome=dest_nome,
                testo=m.testo,
                creato_il=m.creato_il,
            )
        )
    return out


def _serializza_notifiche(
    db: Session,
    notifiche: list[models.NotificaDidattica],
) -> list[NotificaOut]:
    if not notifiche:
        return []
    stu_ids = {n.studente_id for n in notifiche if n.studente_id is not None}
    nomi_studenti: dict[int, str] = {}
    if stu_ids:
        nomi_studenti = {
            uid: nome
            for uid, nome in db.query(models.Utente.id, models.Utente.nome)
            .filter(models.Utente.id.in_(stu_ids))
            .all()
        }
    return [
        NotificaOut(
            id=n.id,
            tipo=n.tipo,
            destinatario_ruolo=n.destinatario_ruolo,
            istituto_id=n.istituto_id,
            docente_id=n.docente_id,
            studente_id=n.studente_id,
            studente_nome=nomi_studenti.get(n.studente_id) if n.studente_id else None,
            classe_id=n.classe_id,
            materia_id=n.materia_id,
            quiz_id=n.quiz_id,
            domanda_id=n.domanda_id,
            numero_domanda=n.numero_domanda,
            titolo=n.titolo,
            messaggio=n.messaggio,
            letta=n.letta,
            presa_visione_at=n.presa_visione_at,
            creata_il=n.creata_il,
        )
        for n in notifiche
    ]


def _verifica_accesso_notifica(
    db: Session,
    notifica: models.NotificaDidattica,
    contesto: ContestoAutenticato,
) -> None:
    utente = contesto.utente

    if isinstance(utente, models.Docente):
        if notifica.istituto_id != contesto.istituto_attivo_id:
            raise HTTPException(status_code=403, detail="Non hai accesso a questa notifica.")
        if (
            notifica.destinatario_ruolo == "docente"
            and notifica.docente_id == utente.id
        ):
            return
        if notifica.destinatario_ruolo == "tutti" and notifica.classe_id:
            ha_gruppo = (
                db.query(models.GruppoClasse.id)
                .filter_by(
                    istituto_id=contesto.istituto_attivo_id,
                    docente_id=utente.id,
                    nome=notifica.classe_id,
                )
                .first()
                is not None
            )
            if ha_gruppo:
                return
        raise HTTPException(status_code=403, detail="Non hai accesso a questa notifica.")

    if isinstance(utente, models.Studente):
        if (
            notifica.destinatario_ruolo == "studente"
            and notifica.studente_id == utente.id
        ):
            return
        if (
            notifica.destinatario_ruolo == "tutti"
            and notifica.istituto_id == utente.istituto_id
            and notifica.classe_id == utente.classe
        ):
            return
        raise HTTPException(status_code=403, detail="Non hai accesso a questa notifica.")

    if isinstance(utente, models.Famiglia):
        figli = _recupera_figli_autorizzati(utente, None, db)
        figli_ids = {f.id for f in figli}
        classi_figli = {(f.istituto_id, f.classe) for f in figli}
        if (
            notifica.destinatario_ruolo == "famiglia"
            and notifica.studente_id in figli_ids
        ):
            return
        if (
            notifica.destinatario_ruolo == "tutti"
            and (notifica.istituto_id, notifica.classe_id) in classi_figli
        ):
            return
        raise HTTPException(status_code=403, detail="Non hai accesso a questa notifica.")

    raise HTTPException(status_code=403, detail="Accesso non consentito.")


def _calcola_obiettivo_gruppo(
    db: Session,
    gruppo: models.GruppoClasse,
    materia_nome: str,
) -> ObiettivoCooperativoGruppoOut:
    dsa_ids = [
        r[0]
        for r in db.query(models.Studente.id)
        .join(
            models.IscrizioneGruppo,
            models.IscrizioneGruppo.studente_id == models.Studente.id,
        )
        .filter(
            models.IscrizioneGruppo.gruppo_id == gruppo.id,
            models.Studente.istituto_id == gruppo.istituto_id,
            models.Studente.profilo_dsa.is_(True),
        )
        .distinct()
        .all()
    ]
    num_dsa = len(dsa_ids)
    attivo = num_dsa >= 2
    punti_gruppo = 0.0

    if attivo:
        punti_gruppo = float(
            db.query(func.coalesce(func.sum(models.TentativoQuiz.punti_assegnati), 0.0))
            .filter(
                models.TentativoQuiz.studente_id.in_(dsa_ids),
                models.TentativoQuiz.classe_id == gruppo.nome,
                models.TentativoQuiz.materia_id == gruppo.materia_id,
                models.TentativoQuiz.conteggia_nel_percorso.is_(True),
            )
            .scalar()
            or 0.0
        )

    soglia = gruppo.soglia_punti_cooperativa
    pct = round(min(100.0, (punti_gruppo / soglia) * 100.0), 1) if attivo else 0.0
    return ObiettivoCooperativoGruppoOut(
        gruppo_id=gruppo.id,
        classe_id=gruppo.nome,
        materia_id=gruppo.materia_id,
        materia_nome=materia_nome,
        num_studenti_dsa=num_dsa,
        attivo=attivo,
        soglia_punti_cooperativa=soglia,
        punti_cumulativi_gruppo=punti_gruppo,
        percentuale=pct,
        raggiunto=attivo and punti_gruppo >= soglia,
    )


def _costruisci_badge_out(
    badge: models.BadgeTraguardo,
    attuale: float,
    sbloccato_at: datetime | None,
) -> BadgeProgressoOut:
    pct = round(min(100.0, (attuale / badge.soglia_punti) * 100.0), 1)
    return BadgeProgressoOut(
        id=badge.id,
        titolo=badge.titolo,
        descrizione=badge.descrizione,
        icona=badge.icona,
        ambito=badge.ambito,
        regola_tipo=badge.regola_tipo,
        soglia_punti=badge.soglia_punti,
        materia_id=badge.materia_id,
        progresso_attuale=attuale,
        percentuale=pct,
        sbloccato=sbloccato_at is not None,
        sbloccato_at=sbloccato_at,
    )


# ---------------------------------------------------------------------------
# Endpoints — Chat Didattiche (RF-08)
# ---------------------------------------------------------------------------


@router.get("/chat/stanze", response_model=list[StanzaChatOut])
def elenco_stanze_chat(
    materia_id: str | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    utente = contesto.utente

    if isinstance(utente, models.Docente):
        query = db.query(models.StanzaChat).filter(
            models.StanzaChat.istituto_id == contesto.istituto_attivo_id,
            models.StanzaChat.docente_id == utente.id,
        )
        if materia_id:
            query = query.filter(models.StanzaChat.materia_id == materia_id)
        stanze = query.order_by(models.StanzaChat.classe_id, models.StanzaChat.materia_id).all()
        return [_serializza_stanza(db, s) for s in stanze]

    if isinstance(utente, models.Studente):
        query = db.query(models.StanzaChat).filter(
            models.StanzaChat.istituto_id == utente.istituto_id
        )
        if materia_id:
            query = query.filter(models.StanzaChat.materia_id == materia_id)
        candidate = query.order_by(
            models.StanzaChat.classe_id,
            models.StanzaChat.materia_id,
        ).all()

        out: list[StanzaChatOut] = []
        for s in candidate:
            studenti = _studenti_abilitati_stanza(db, s)
            if any(st.id == utente.id for st in studenti):
                out.append(_serializza_stanza(db, s, studenti))
        return out

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Le chat didattiche sono riservate a docenti e studenti.",
    )


@router.post(
    "/chat/stanze",
    response_model=StanzaChatOut,
    status_code=status.HTTP_201_CREATED,
)
def crea_stanza_chat(
    dati: CreaStanzaChatRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    classe_norm = dati.classe_id.strip().upper()
    materia = db.query(models.Materia).filter_by(id=dati.materia_id).first()
    if materia is None:
        raise HTTPException(status_code=404, detail="Materia non trovata.")

    if not _docente_insegna_materia(db, docente.id, contesto.istituto_attivo_id, materia):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"La materia '{materia.nome}' non risulta tra quelle attribuite al tuo profilo in questo istituto.",
        )

    esistente = (
        db.query(models.StanzaChat)
        .filter_by(
            istituto_id=contesto.istituto_attivo_id,
            classe_id=classe_norm,
            materia_id=materia.id,
        )
        .first()
    )
    if esistente is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Esiste già una stanza chat per '{classe_norm} — {materia.nome}'. "
                "Usa PUT /chat/stanze/{stanza_id}/studenti per aggiornare gli studenti abilitati."
            ),
        )

    gruppo = (
        db.query(models.GruppoClasse)
        .filter_by(
            istituto_id=contesto.istituto_attivo_id,
            nome=classe_norm,
            materia_id=materia.id,
        )
        .first()
    )
    if gruppo is None:
        gruppo = models.GruppoClasse(
            istituto_id=contesto.istituto_attivo_id,
            nome=classe_norm,
            materia_id=materia.id,
            docente_id=docente.id,
        )
        db.add(gruppo)
        db.flush()
    elif gruppo.docente_id != docente.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Questo gruppo classe è gestito da un altro docente.",
        )

    if dati.studenti_ids:
        richiesti = set(dati.studenti_ids)
        studenti_validi = (
            db.query(models.Studente.id)
            .filter(
                models.Studente.id.in_(richiesti),
                models.Studente.istituto_id == contesto.istituto_attivo_id,
            )
            .all()
        )
        trovati = {r[0] for r in studenti_validi}
        mancanti = sorted(richiesti - trovati)
        if mancanti:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Studenti non validi per il tuo istituto attivo: {mancanti}",
            )
        gia_iscritti = {
            r[0]
            for r in db.query(models.IscrizioneGruppo.studente_id)
            .filter_by(gruppo_id=gruppo.id)
            .all()
        }
        for sid in trovati - gia_iscritti:
            db.add(models.IscrizioneGruppo(gruppo_id=gruppo.id, studente_id=sid))

    nome_stanza = (
        dati.nome_stanza.strip()
        if dati.nome_stanza and dati.nome_stanza.strip()
        else f"{classe_norm} — {materia.nome}"
    )
    stanza = models.StanzaChat(
        istituto_id=contesto.istituto_attivo_id,
        gruppo_id=gruppo.id,
        classe_id=classe_norm,
        materia_id=materia.id,
        docente_id=docente.id,
        nome_stanza=nome_stanza,
    )
    db.add(stanza)
    db.commit()
    db.refresh(stanza)
    return _serializza_stanza(db, stanza)


@router.put("/chat/stanze/{stanza_id}/studenti", response_model=StanzaChatOut)
def aggiorna_studenti_abilitati_chat(
    stanza_id: int,
    dati: AggiornaStudentiStanzaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    stanza = db.query(models.StanzaChat).filter_by(id=stanza_id).first()
    if stanza is None:
        raise HTTPException(status_code=404, detail="Stanza chat non trovata.")
    _verifica_accesso_stanza(db, stanza, docente, contesto.istituto_attivo_id)

    gruppo = (
        db.query(models.GruppoClasse).filter_by(id=stanza.gruppo_id).first()
        if stanza.gruppo_id is not None
        else db.query(models.GruppoClasse)
        .filter_by(
            istituto_id=stanza.istituto_id,
            nome=stanza.classe_id,
            materia_id=stanza.materia_id,
        )
        .first()
    )
    if gruppo is None:
        gruppo = models.GruppoClasse(
            istituto_id=stanza.istituto_id,
            nome=stanza.classe_id,
            materia_id=stanza.materia_id,
            docente_id=docente.id,
        )
        db.add(gruppo)
        db.flush()
    if stanza.gruppo_id is None:
        stanza.gruppo_id = gruppo.id

    richiesti = set(dati.studenti_ids)
    trovati: set[int] = set()
    if richiesti:
        studenti_validi = (
            db.query(models.Studente.id)
            .filter(
                models.Studente.id.in_(richiesti),
                models.Studente.istituto_id == contesto.istituto_attivo_id,
            )
            .all()
        )
        trovati = {r[0] for r in studenti_validi}
        mancanti = sorted(richiesti - trovati)
        if mancanti:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Studenti non validi per il tuo istituto attivo: {mancanti}",
            )

    db.query(models.IscrizioneGruppo).filter_by(gruppo_id=gruppo.id).delete()
    db.flush()
    for sid in trovati:
        db.add(models.IscrizioneGruppo(gruppo_id=gruppo.id, studente_id=sid))

    db.commit()
    db.refresh(stanza)
    return _serializza_stanza(db, stanza)


@router.get("/chat/stanze/{stanza_id}/messaggi", response_model=list[MessaggioChatOut])
def elenco_messaggi_stanza(
    stanza_id: int,
    tipo_canale: TipoCanale | None = Query(default=None),
    con_utente_id: int | None = Query(
        default=None,
        description="Filtra i messaggi privati scambiati con uno specifico utente",
    ),
    limit: int = Query(default=200, ge=1, le=500),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    stanza = db.query(models.StanzaChat).filter_by(id=stanza_id).first()
    if stanza is None:
        raise HTTPException(status_code=404, detail="Stanza chat non trovata.")
    _verifica_accesso_stanza(db, stanza, contesto.utente, contesto.istituto_attivo_id)

    utente_id = contesto.utente.id
    query = db.query(models.MessaggioChat).filter(
        models.MessaggioChat.stanza_id == stanza.id
    )

    if tipo_canale == "classe":
        query = query.filter(models.MessaggioChat.tipo_canale == "classe")
    elif tipo_canale == "privato":
        query = query.filter(models.MessaggioChat.tipo_canale == "privato")
        if con_utente_id is not None:
            query = query.filter(
                or_(
                    and_(
                        models.MessaggioChat.mittente_id == utente_id,
                        models.MessaggioChat.destinatario_id == con_utente_id,
                    ),
                    and_(
                        models.MessaggioChat.mittente_id == con_utente_id,
                        models.MessaggioChat.destinatario_id == utente_id,
                    ),
                )
            )
        else:
            query = query.filter(
                or_(
                    models.MessaggioChat.mittente_id == utente_id,
                    models.MessaggioChat.destinatario_id == utente_id,
                )
            )
    else:
        query = query.filter(
            or_(
                models.MessaggioChat.tipo_canale == "classe",
                and_(
                    models.MessaggioChat.tipo_canale == "privato",
                    or_(
                        models.MessaggioChat.mittente_id == utente_id,
                        models.MessaggioChat.destinatario_id == utente_id,
                    ),
                ),
            )
        )

    messaggi = (
        query.order_by(models.MessaggioChat.creato_il.asc(), models.MessaggioChat.id.asc())
        .limit(limit)
        .all()
    )
    return _serializza_messaggi(db, messaggi)


@router.post(
    "/chat/stanze/{stanza_id}/messaggi",
    response_model=MessaggioChatOut,
    status_code=status.HTTP_201_CREATED,
)
def invia_messaggio_stanza(
    stanza_id: int,
    dati: InviaMessaggioRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    stanza = db.query(models.StanzaChat).filter_by(id=stanza_id).first()
    if stanza is None:
        raise HTTPException(status_code=404, detail="Stanza chat non trovata.")
    studenti = _verifica_accesso_stanza(db, stanza, contesto.utente, contesto.istituto_attivo_id)

    testo_pulito = dati.testo.strip()
    if not testo_pulito:
        raise HTTPException(status_code=400, detail="Il messaggio non può essere vuoto.")

    if dati.tipo_canale == "classe":
        if dati.destinatario_id is not None:
            raise HTTPException(
                status_code=400,
                detail="Per i messaggi di classe destinatario_id deve essere nullo.",
            )
        dest_id = None
    else:
        if dati.destinatario_id is None:
            raise HTTPException(
                status_code=400,
                detail="Per un messaggio privato è necessario indicare destinatario_id.",
            )
        if dati.destinatario_id == contesto.utente.id:
            raise HTTPException(
                status_code=400,
                detail="Non puoi inviare un messaggio privato a te stesso.",
            )
        partecipanti_validi = {s.id for s in studenti}
        if stanza.docente_id is not None:
            partecipanti_validi.add(stanza.docente_id)
        if dati.destinatario_id not in partecipanti_validi:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Il destinatario non fa parte di questa stanza chat.",
            )
        dest_id = dati.destinatario_id

    messaggio = models.MessaggioChat(
        stanza_id=stanza.id,
        tipo_canale=dati.tipo_canale,
        mittente_id=contesto.utente.id,
        destinatario_id=dest_id,
        testo=testo_pulito,
    )
    db.add(messaggio)
    db.commit()
    db.refresh(messaggio)
    return _serializza_messaggi(db, [messaggio])[0]


# ---------------------------------------------------------------------------
# Endpoints — Notifiche, Suggerimenti di Ripasso e Presa Visione (RF-25/27)
# ---------------------------------------------------------------------------


@router.get(
    "/notifiche/suggerimenti-precompilati",
    response_model=list[SuggerimentoPrecompilatoOut],
)
def elenco_suggerimenti_precompilati(
    _contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
):
    return [SuggerimentoPrecompilatoOut(**voce) for voce in _SUGGERIMENTI_PRECOMPILATI]


@router.get("/notifiche", response_model=list[NotificaOut])
def elenco_notifiche(
    solo_non_lette: bool = Query(default=False),
    tipo: TipoNotifica | None = Query(default=None),
    studente_id: int | None = Query(default=None),
    materia_id: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=300),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    utente = contesto.utente

    if isinstance(utente, models.Docente):
        classi_docente = [
            r[0]
            for r in db.query(models.GruppoClasse.nome)
            .filter_by(
                istituto_id=contesto.istituto_attivo_id,
                docente_id=utente.id,
            )
            .distinct()
            .all()
        ]
        condizioni = [
            and_(
                models.NotificaDidattica.destinatario_ruolo == "docente",
                models.NotificaDidattica.docente_id == utente.id,
                models.NotificaDidattica.istituto_id == contesto.istituto_attivo_id,
            )
        ]
        if classi_docente:
            condizioni.append(
                and_(
                    models.NotificaDidattica.destinatario_ruolo == "tutti",
                    models.NotificaDidattica.istituto_id == contesto.istituto_attivo_id,
                    models.NotificaDidattica.classe_id.in_(classi_docente),
                )
            )
        query = db.query(models.NotificaDidattica).filter(or_(*condizioni))
        if studente_id is not None:
            query = query.filter(models.NotificaDidattica.studente_id == studente_id)

    elif isinstance(utente, models.Studente):
        if studente_id is not None and studente_id != utente.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Puoi consultare solo le tue notifiche.",
            )
        query = db.query(models.NotificaDidattica).filter(
            or_(
                and_(
                    models.NotificaDidattica.destinatario_ruolo == "studente",
                    models.NotificaDidattica.studente_id == utente.id,
                ),
                and_(
                    models.NotificaDidattica.destinatario_ruolo == "tutti",
                    models.NotificaDidattica.istituto_id == utente.istituto_id,
                    models.NotificaDidattica.classe_id == utente.classe,
                ),
            )
        )

    elif isinstance(utente, models.Famiglia):
        figli = _recupera_figli_autorizzati(utente, studente_id, db)
        if not figli:
            return []
        figli_ids = [f.id for f in figli]
        condizioni = [
            and_(
                models.NotificaDidattica.destinatario_ruolo == "famiglia",
                models.NotificaDidattica.studente_id.in_(figli_ids),
            )
        ]
        for ist_id, cls_id in {(f.istituto_id, f.classe) for f in figli}:
            condizioni.append(
                and_(
                    models.NotificaDidattica.destinatario_ruolo == "tutti",
                    models.NotificaDidattica.istituto_id == ist_id,
                    models.NotificaDidattica.classe_id == cls_id,
                )
            )
        query = db.query(models.NotificaDidattica).filter(or_(*condizioni))
    else:
        return []

    if solo_non_lette:
        query = query.filter(models.NotificaDidattica.letta.is_(False))
    if tipo is not None:
        query = query.filter(models.NotificaDidattica.tipo == tipo)
    if materia_id is not None:
        query = query.filter(models.NotificaDidattica.materia_id == materia_id)

    notifiche = (
        query.order_by(
            models.NotificaDidattica.creata_il.desc(),
            models.NotificaDidattica.id.desc(),
        )
        .limit(limit)
        .all()
    )
    return _serializza_notifiche(db, notifiche)


@router.patch("/notifiche/{notifica_id}/letta", response_model=NotificaOut)
def segna_notifica_letta(
    notifica_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    notifica = db.query(models.NotificaDidattica).filter_by(id=notifica_id).first()
    if notifica is None:
        raise HTTPException(status_code=404, detail="Notifica non trovata.")
    _verifica_accesso_notifica(db, notifica, contesto)

    notifica.letta = True
    db.commit()
    db.refresh(notifica)
    return _serializza_notifiche(db, [notifica])[0]


@router.patch("/notifiche/{notifica_id}/presa-visione", response_model=NotificaOut)
def registra_presa_visione(
    notifica_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    notifica = db.query(models.NotificaDidattica).filter_by(id=notifica_id).first()
    if notifica is None:
        raise HTTPException(status_code=404, detail="Notifica non trovata.")
    _verifica_accesso_notifica(db, notifica, contesto)

    notifica.letta = True
    if notifica.presa_visione_at is None:
        notifica.presa_visione_at = _adesso_utc()
    db.commit()
    db.refresh(notifica)
    return _serializza_notifiche(db, [notifica])[0]


@router.post(
    "/notifiche/suggerimento-ripasso",
    response_model=NotificaOut,
    status_code=status.HTTP_201_CREATED,
)
def invia_suggerimento_ripasso(
    dati: InviaSuggerimentoRipassoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    studente = (
        db.query(models.Studente)
        .filter_by(
            id=dati.studente_id,
            istituto_id=contesto.istituto_attivo_id,
        )
        .first()
    )
    if studente is None or not _docente_associato_a_studente(
        db, docente.id, contesto.istituto_attivo_id, studente.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Puoi inviare suggerimenti solo agli studenti dei tuoi gruppi classe nell'istituto attivo.",
        )

    template = None
    if dati.template_id:
        template = next(
            (v for v in _SUGGERIMENTI_PRECOMPILATI if v["id"] == dati.template_id),
            None,
        )
        if template is None:
            raise HTTPException(
                status_code=400,
                detail="template_id non riconosciuto. Consulta GET /notifiche/suggerimenti-precompilati.",
            )

    titolo = (
        dati.titolo.strip()
        if dati.titolo and dati.titolo.strip()
        else (template["titolo"] if template else f"Suggerimento di ripasso da {docente.nome}")
    )
    messaggio = (
        dati.messaggio.strip()
        if dati.messaggio and dati.messaggio.strip()
        else (template["messaggio"] if template else "")
    )
    if not messaggio:
        raise HTTPException(
            status_code=400,
            detail="Indica un messaggio personalizzato oppure un template_id valido.",
        )

    materia_id = dati.materia_id
    quiz_id = dati.quiz_id
    if dati.notifica_allerta_id is not None:
        allerta = (
            db.query(models.NotificaDidattica)
            .filter_by(
                id=dati.notifica_allerta_id,
                tipo="allerta_errori",
                docente_id=docente.id,
                istituto_id=contesto.istituto_attivo_id,
                studente_id=studente.id,
            )
            .first()
        )
        if allerta is None:
            raise HTTPException(
                status_code=404,
                detail="Notifica di allerta non trovata per questo studente e docente.",
            )
        allerta.letta = True
        materia_id = materia_id or allerta.materia_id
        quiz_id = quiz_id or allerta.quiz_id

    if materia_id is not None:
        if db.query(models.Materia).filter_by(id=materia_id).first() is None:
            raise HTTPException(status_code=404, detail="Materia non trovata.")

    if quiz_id is not None:
        quiz = db.query(models.QuizDidattico).filter_by(id=quiz_id).first()
        if quiz is None or quiz.istituto_id != contesto.istituto_attivo_id:
            raise HTTPException(status_code=404, detail="Quiz non trovato nel tuo istituto attivo.")

    notifica_famiglia = models.NotificaDidattica(
        tipo="suggerimento_ripasso",
        destinatario_ruolo="famiglia",
        istituto_id=contesto.istituto_attivo_id,
        docente_id=docente.id,
        studente_id=studente.id,
        classe_id=studente.classe,
        materia_id=materia_id,
        quiz_id=quiz_id,
        titolo=titolo,
        messaggio=messaggio,
        letta=False,
    )
    db.add(notifica_famiglia)

    if dati.notifica_anche_studente:
        db.add(
            models.NotificaDidattica(
                tipo="suggerimento_ripasso",
                destinatario_ruolo="studente",
                istituto_id=contesto.istituto_attivo_id,
                docente_id=docente.id,
                studente_id=studente.id,
                classe_id=studente.classe,
                materia_id=materia_id,
                quiz_id=quiz_id,
                titolo=titolo,
                messaggio=messaggio,
                letta=False,
            )
        )

    db.commit()
    db.refresh(notifica_famiglia)
    return _serializza_notifiche(db, [notifica_famiglia])[0]


@router.post(
    "/notifiche/sessione-compensativa",
    response_model=SessioneCompensativaResponse,
)
def registra_sessione_compensativa(
    dati: SessioneCompensativaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Studente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account studente.",
        )

    studente = contesto.utente
    corrente = (
        dict(studente.configurazione_strumenti)
        if isinstance(studente.configurazione_strumenti, dict)
        else {}
    )
    val_prec = corrente.get(_CHIAVE_SESSIONI_CONSECUTIVE, 0)
    serie_prec = val_prec if isinstance(val_prec, int) and val_prec >= 0 else 0

    nuova_serie = serie_prec + 1 if dati.usati_strumenti else 0
    # Nuovo dict affinché SQLAlchemy rilevi sempre l'aggiornamento del campo JSON
    studente.configurazione_strumenti = {
        **corrente,
        _CHIAVE_SESSIONI_CONSECUTIVE: nuova_serie,
    }

    notifica_inviata = False
    strumenti_puliti = [s.strip() for s in dati.strumenti_attivi if s.strip()]
    if dati.usati_strumenti and nuova_serie > 0 and nuova_serie % dati.soglia_k == 0:
        dettaglio_strumenti = (
            f" ({', '.join(strumenti_puliti)})" if strumenti_puliti else ""
        )
        db.add(
            models.NotificaDidattica(
                tipo="traguardo_raggiunto",
                destinatario_ruolo="famiglia",
                istituto_id=studente.istituto_id,
                studente_id=studente.id,
                classe_id=studente.classe,
                titolo=f"Ottimo metodo di studio: {nuova_serie} sessioni consecutive",
                messaggio=(
                    f"{studente.nome} ha utilizzato gli strumenti compensativi"
                    f"{dettaglio_strumenti} per {nuova_serie} sessioni consecutive!"
                ),
                letta=False,
            )
        )
        notifica_inviata = True

    db.commit()
    return SessioneCompensativaResponse(
        sessioni_consecutive=nuova_serie,
        soglia_k=dati.soglia_k,
        notifica_inviata=notifica_inviata,
        strumenti_registrati=strumenti_puliti,
    )


# ---------------------------------------------------------------------------
# Endpoints — Progressi Individuali, Cooperativi e Badge (RF-22, RF-23)
# ---------------------------------------------------------------------------


@router.get("/progressi", response_model=ProgressiStudenteOut)
def ottieni_progressi_studente(
    studente_id: int | None = Query(
        default=None,
        description="Richiesto per docente; facoltativo per famiglia",
    ),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    studente = _risolvi_studente_target(contesto, studente_id, db)
    materie_map = {m.id: m.nome for m in db.query(models.Materia).all()}

    gruppi_studente = (
        db.query(models.GruppoClasse)
        .join(
            models.IscrizioneGruppo,
            models.IscrizioneGruppo.gruppo_id == models.GruppoClasse.id,
        )
        .filter(
            models.IscrizioneGruppo.studente_id == studente.id,
            models.GruppoClasse.istituto_id == studente.istituto_id,
        )
        .order_by(models.GruppoClasse.materia_id)
        .all()
    )

    tentativi = (
        db.query(models.TentativoQuiz)
        .filter(
            models.TentativoQuiz.studente_id == studente.id,
            models.TentativoQuiz.conteggia_nel_percorso.is_(True),
        )
        .all()
    )

    punti_per_mat: dict[str, float] = {g.materia_id: 0.0 for g in gruppi_studente}
    quiz_unici_per_mat: dict[str, set[int]] = {g.materia_id: set() for g in gruppi_studente}
    tentativi_per_mat: dict[str, int] = {g.materia_id: 0 for g in gruppi_studente}
    quiz_unici_totali: set[int] = set()

    for t in tentativi:
        punti_per_mat[t.materia_id] = punti_per_mat.get(t.materia_id, 0.0) + t.punti_assegnati
        quiz_unici_per_mat.setdefault(t.materia_id, set()).add(t.quiz_id)
        tentativi_per_mat[t.materia_id] = tentativi_per_mat.get(t.materia_id, 0) + 1
        quiz_unici_totali.add(t.quiz_id)

    per_materia = [
        ProgressoMateriaOut(
            materia_id=mid,
            materia_nome=materie_map.get(mid, mid),
            punti=punti,
            quiz_completati=len(quiz_unici_per_mat.get(mid, set())),
            tentativi_totali=tentativi_per_mat.get(mid, 0),
        )
        for mid, punti in sorted(punti_per_mat.items(), key=lambda kv: materie_map.get(kv[0], kv[0]))
    ]
    punteggio_generale = sum(m.punti for m in per_materia)

    catalogo_badge = db.query(models.BadgeTraguardo).order_by(
        models.BadgeTraguardo.soglia_punti.asc(),
        models.BadgeTraguardo.id.asc(),
    ).all()
    sbloccati_stu = {
        r.badge_id: r.sbloccato_at
        for r in db.query(models.BadgeSbloccato)
        .filter(models.BadgeSbloccato.studente_id == studente.id)
        .all()
    }

    badge_individuali: list[BadgeProgressoOut] = []
    for b in catalogo_badge:
        if b.ambito != "individuale":
            continue
        if b.regola_tipo == "punti_totali":
            attuale = punteggio_generale
        elif b.regola_tipo == "punti_materia" and b.materia_id:
            attuale = punti_per_mat.get(b.materia_id, 0.0)
        elif b.regola_tipo == "quiz_completati":
            attuale = float(len(quiz_unici_totali))
        else:
            attuale = 0.0
        badge_individuali.append(
            _costruisci_badge_out(b, attuale, sbloccati_stu.get(b.id))
        )

    # Parte cooperativa (RF-23): attiva solo con almeno 2 studenti DSA
    studenti_dsa_classe_ids = [
        r[0]
        for r in db.query(models.Studente.id)
        .join(
            models.IscrizioneGruppo,
            models.IscrizioneGruppo.studente_id == models.Studente.id,
        )
        .join(
            models.GruppoClasse,
            models.GruppoClasse.id == models.IscrizioneGruppo.gruppo_id,
        )
        .filter(
            models.GruppoClasse.istituto_id == studente.istituto_id,
            models.GruppoClasse.nome == studente.classe,
            models.Studente.profilo_dsa.is_(True),
        )
        .distinct()
        .all()
    ]
    num_dsa_classe = len(studenti_dsa_classe_ids)
    cooperativo_attivo = num_dsa_classe >= 2

    obiettivi_cooperativi = [
        _calcola_obiettivo_gruppo(db, g, materie_map.get(g.materia_id, g.materia_id))
        for g in gruppi_studente
    ]

    badge_cooperativi: list[BadgeProgressoOut] = []
    if cooperativo_attivo:
        tentativi_classe = (
            db.query(models.TentativoQuiz)
            .filter(
                models.TentativoQuiz.studente_id.in_(studenti_dsa_classe_ids),
                models.TentativoQuiz.classe_id == studente.classe,
                models.TentativoQuiz.conteggia_nel_percorso.is_(True),
            )
            .all()
        )
        tot_classe = sum(t.punti_assegnati for t in tentativi_classe)
        per_mat_classe: dict[str, float] = {}
        quiz_classe_unici: set[int] = set()
        for t in tentativi_classe:
            per_mat_classe[t.materia_id] = per_mat_classe.get(t.materia_id, 0.0) + t.punti_assegnati
            quiz_classe_unici.add(t.quiz_id)

        sbloccati_classe = {
            r.badge_id: r.sbloccato_at
            for r in db.query(models.BadgeSbloccato)
            .filter(
                models.BadgeSbloccato.studente_id.is_(None),
                models.BadgeSbloccato.istituto_id == studente.istituto_id,
                models.BadgeSbloccato.classe_id == studente.classe,
            )
            .all()
        }
        for b in catalogo_badge:
            if b.ambito != "cooperativo":
                continue
            if b.regola_tipo == "punti_totali":
                attuale = tot_classe
            elif b.regola_tipo == "punti_materia" and b.materia_id:
                attuale = per_mat_classe.get(b.materia_id, 0.0)
            elif b.regola_tipo == "quiz_completati":
                attuale = float(len(quiz_classe_unici))
            else:
                attuale = 0.0
            badge_cooperativi.append(
                _costruisci_badge_out(b, attuale, sbloccati_classe.get(b.id))
            )

    return ProgressiStudenteOut(
        studente_id=studente.id,
        studente_nome=studente.nome,
        classe_id=studente.classe,
        punteggio_generale=punteggio_generale,
        quiz_completati_totali=len(quiz_unici_totali),
        per_materia=per_materia,
        badge_individuali=badge_individuali,
        cooperativo_classe_attivo=cooperativo_attivo,
        num_studenti_dsa_classe=num_dsa_classe,
        obiettivi_cooperativi=obiettivi_cooperativi,
        badge_cooperativi=badge_cooperativi,
    )


@router.get(
    "/progressi/classi/{classe_id}/cooperativo",
    response_model=list[ObiettivoCooperativoGruppoOut],
)
def obiettivi_cooperativi_classe(
    classe_id: str,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    classe_norm = classe_id.strip().upper()
    materie_map = {m.id: m.nome for m in db.query(models.Materia).all()}

    gruppi = (
        db.query(models.GruppoClasse)
        .filter_by(
            istituto_id=contesto.istituto_attivo_id,
            docente_id=docente.id,
            nome=classe_norm,
        )
        .order_by(models.GruppoClasse.materia_id)
        .all()
    )
    return [
        _calcola_obiettivo_gruppo(db, g, materie_map.get(g.materia_id, g.materia_id))
        for g in gruppi
    ]


@router.patch(
    "/progressi/gruppi/{gruppo_id}/soglia-cooperativa",
    response_model=ObiettivoCooperativoGruppoOut,
)
def aggiorna_soglia_cooperativa_gruppo(
    gruppo_id: int,
    dati: AggiornaSogliaCooperativaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    gruppo = (
        db.query(models.GruppoClasse)
        .filter_by(
            id=gruppo_id,
            istituto_id=contesto.istituto_attivo_id,
            docente_id=docente.id,
        )
        .first()
    )
    if gruppo is None:
        raise HTTPException(
            status_code=404,
            detail="Gruppo classe non trovato o non gestito da te.",
        )

    num_dsa = (
        db.query(func.count(func.distinct(models.Studente.id)))
        .join(
            models.IscrizioneGruppo,
            models.IscrizioneGruppo.studente_id == models.Studente.id,
        )
        .filter(
            models.IscrizioneGruppo.gruppo_id == gruppo.id,
            models.Studente.istituto_id == gruppo.istituto_id,
            models.Studente.profilo_dsa.is_(True),
        )
        .scalar()
        or 0
    )
    if num_dsa < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "L'obiettivo cooperativo richiede almeno 2 studenti con DSA "
                "iscritti al gruppo classe."
            ),
        )

    gruppo.soglia_punti_cooperativa = dati.soglia_punti_cooperativa
    db.commit()
    db.refresh(gruppo)

    materia = db.query(models.Materia).filter_by(id=gruppo.materia_id).first()
    return _calcola_obiettivo_gruppo(
        db,
        gruppo,
        materia.nome if materia else gruppo.materia_id,
    )


# ---------------------------------------------------------------------------
# Endpoints — Report Periodico di Miglioramento (RF-24)
# ---------------------------------------------------------------------------


@router.get("/progressi/riepilogo", response_model=RiepilogoPeriodicoOut)
def riepilogo_periodico_studente(
    studente_id: int | None = Query(
        default=None,
        description="Richiesto per docente; facoltativo per famiglia",
    ),
    cadenza: CadenzaRiepilogo | None = Query(
        default=None,
        description="Se omessa usa la cadenza salvata sul profilo dello studente",
    ),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    studente = _risolvi_studente_target(contesto, studente_id, db)
    cadenza_effettiva = cadenza or studente.cadenza_riepilogo or "settimanale"
    giorni = _GIORNI_PER_CADENZA.get(cadenza_effettiva, 7)

    fine_corrente = _adesso_utc()
    inizio_corrente = fine_corrente - timedelta(days=giorni)
    inizio_precedente = inizio_corrente - timedelta(days=giorni)

    materie_map = {m.id: m.nome for m in db.query(models.Materia).all()}
    materie_iscritte = {
        r[0]
        for r in db.query(models.GruppoClasse.materia_id)
        .join(
            models.IscrizioneGruppo,
            models.IscrizioneGruppo.gruppo_id == models.GruppoClasse.id,
        )
        .filter(
            models.IscrizioneGruppo.studente_id == studente.id,
            models.GruppoClasse.istituto_id == studente.istituto_id,
        )
        .all()
    }

    tentativi = (
        db.query(models.TentativoQuiz)
        .filter(
            models.TentativoQuiz.studente_id == studente.id,
            models.TentativoQuiz.conteggia_nel_percorso.is_(True),
        )
        .all()
    )

    stats: dict[str, dict[str, float | set[int]]] = {}

    def _slot(mid: str) -> dict[str, float | set[int]]:
        if mid not in stats:
            stats[mid] = {
                "assoluto": 0.0,
                "corrente": 0.0,
                "precedente": 0.0,
                "quiz_corr": set(),
                "quiz_prec": set(),
            }
        return stats[mid]

    for mid in materie_iscritte:
        _slot(mid)

    for t in tentativi:
        s = _slot(t.materia_id)
        s["assoluto"] = float(s["assoluto"]) + t.punti_assegnati
        data_inv = _normalizza_utc(t.data_invio)
        if inizio_corrente <= data_inv <= fine_corrente:
            s["corrente"] = float(s["corrente"]) + t.punti_assegnati
            s["quiz_corr"].add(t.quiz_id)  # type: ignore[union-attr]
        elif inizio_precedente <= data_inv < inizio_corrente:
            s["precedente"] = float(s["precedente"]) + t.punti_assegnati
            s["quiz_prec"].add(t.quiz_id)  # type: ignore[union-attr]

    dettaglio: list[DettaglioMateriaRiepilogoOut] = []
    for mid, s in sorted(stats.items(), key=lambda kv: materie_map.get(kv[0], kv[0])):
        corr = float(s["corrente"])
        prec = float(s["precedente"])
        dettaglio.append(
            DettaglioMateriaRiepilogoOut(
                materia_id=mid,
                materia_nome=materie_map.get(mid, mid),
                punti_assoluti_totali=float(s["assoluto"]),
                punti_periodo_corrente=corr,
                punti_periodo_precedente=prec,
                incremento=corr - prec,
                quiz_periodo_corrente=len(s["quiz_corr"]),  # type: ignore[arg-type]
                quiz_periodo_precedente=len(s["quiz_prec"]),  # type: ignore[arg-type]
            )
        )

    max_assoluto = max((d.punti_assoluti_totali for d in dettaglio), default=0.0)
    materie_top = (
        [d for d in dettaglio if d.punti_assoluti_totali == max_assoluto]
        if max_assoluto > 0
        else []
    )

    max_incremento = max((d.incremento for d in dettaglio), default=0.0)
    materie_inc = (
        [d for d in dettaglio if d.incremento == max_incremento]
        if max_incremento > 0
        else []
    )

    punti_tot_corr = sum(d.punti_periodo_corrente for d in dettaglio)
    punti_tot_prec = sum(d.punti_periodo_precedente for d in dettaglio)

    return RiepilogoPeriodicoOut(
        studente_id=studente.id,
        studente_nome=studente.nome,
        cadenza=cadenza_effettiva,
        giorni_periodo=giorni,
        inizio_periodo_precedente=inizio_precedente,
        inizio_periodo_corrente=inizio_corrente,
        fine_periodo_corrente=fine_corrente,
        punteggio_totale_assoluto=sum(d.punti_assoluti_totali for d in dettaglio),
        punti_totali_corrente=punti_tot_corr,
        punti_totali_precedente=punti_tot_prec,
        incremento_totale=punti_tot_corr - punti_tot_prec,
        materie_punteggio_piu_alto=materie_top,
        materie_maggior_incremento=materie_inc,
        dettaglio_materie=dettaglio,
    )