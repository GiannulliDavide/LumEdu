from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from .auth import ContestoAutenticato, ottieni_contesto_corrente

router = APIRouter(tags=["Materie, Classi e Materiali"])

VisibilitaMateriale = Literal[
    "tutte_classi_materia",
    "singola_classe",
    "singolo_studente",
]


# ---------------------------------------------------------------------------
# Schemi di richiesta e risposta
# ---------------------------------------------------------------------------


class MateriaOut(BaseModel):
    id: str
    nome: str
    is_linguistica: bool


class StudenteMinOut(BaseModel):
    id: int
    nome: str
    email: str
    classe: str


class GruppoClasseOut(BaseModel):
    id: int
    istituto_id: int
    nome: str
    materia_id: str
    materia_nome: str
    docente_id: int | None
    docente_nome: str | None
    is_linguistica: bool
    soglia_punti_cooperativa: int
    num_studenti: int
    is_cooperativo_attivo: bool
    studenti: list[StudenteMinOut] = []


class CreaGruppoRequest(BaseModel):
    nome: str = Field(min_length=1, max_length=20)
    materia_id: str
    is_linguistica: bool | None = None
    soglia_punti_cooperativa: int = Field(default=300, ge=1)
    studenti_ids: list[int] = []


class IscriviStudenteRequest(BaseModel):
    studente_id: int


class MaterialeOut(BaseModel):
    id: int
    istituto_id: int | None
    autore_id: int | None
    autore_nome: str
    materia_id: str
    classe_id: str | None
    origine: str
    titolo: str
    contenuto: str
    contenuto_semplificato: str | None
    parole_chiave: list[str]
    visibilita: str
    destinatario_classe: str | None
    destinatario_studente_id: int | None
    destinatario_studente_nome: str | None
    pubblico: bool
    is_bozza: bool
    likes_count: int
    piaciuto_da_me: bool
    consigliato_da_me: bool
    creato_il: datetime
    aggiornato_il: datetime


class CreaMaterialeRequest(BaseModel):
    materia_id: str
    titolo: str = Field(min_length=1, max_length=200)
    contenuto: str = Field(min_length=1)
    contenuto_semplificato: str | None = None
    parole_chiave: list[str] = []
    visibilita: VisibilitaMateriale = "tutte_classi_materia"
    classe_id: str | None = None
    destinatario_classe: str | None = None
    destinatario_studente_id: int | None = None
    pubblico: bool = False
    is_bozza: bool = False


class AggiornaMaterialeRequest(BaseModel):
    titolo: str | None = Field(default=None, min_length=1, max_length=200)
    contenuto: str | None = Field(default=None, min_length=1)
    contenuto_semplificato: str | None = None
    parole_chiave: list[str] | None = None
    visibilita: VisibilitaMateriale | None = None
    classe_id: str | None = None
    destinatario_classe: str | None = None
    destinatario_studente_id: int | None = None
    pubblico: bool | None = None
    is_bozza: bool | None = None


class LikeResponse(BaseModel):
    materiale_id: int
    likes_count: int
    piaciuto_da_me: bool


class ConsigliaResponse(BaseModel):
    materiale_id: int
    consigliato_da_me: bool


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


def _recupera_studente_per_famiglia(
    famiglia: models.Famiglia,
    studente_id: int | None,
    db: Session,
) -> models.Studente | None:
    query = (
        db.query(models.Studente)
        .join(
            models.FamigliaStudente,
            models.FamigliaStudente.studente_id == models.Studente.id,
        )
        .filter(models.FamigliaStudente.famiglia_id == famiglia.id)
    )
    if studente_id is not None:
        studente = query.filter(models.Studente.id == studente_id).first()
        if studente is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Questo studente non è collegato al tuo account famiglia.",
            )
        return studente
    return query.order_by(models.Studente.nome).first()


def _materiale_visibile_a_studente(
    materiale: models.MaterialeDidattico,
    studente: models.Studente,
    gruppi_studente: list[models.GruppoClasse],
    consigliati_per_docente: dict[int, set[int]],
) -> bool:
    """Applica esattamente le regole di visibilità dei materiali per uno studente."""
    if materiale.is_bozza:
        return False

    gruppi_materia = [
        g
        for g in gruppi_studente
        if g.materia_id == materiale.materia_id and g.docente_id is not None
    ]
    if not gruppi_materia:
        return False

    consigliato_da_mio_docente = any(
        materiale.id in consigliati_per_docente.get(g.docente_id, set())
        for g in gruppi_materia
    )

    if materiale.origine == "archivio_pubblico":
        return bool(materiale.pubblico and consigliato_da_mio_docente)

    # materiale.origine == "docente": se pubblico e consigliato dal docente della materia è visibile
    if materiale.pubblico and consigliato_da_mio_docente:
        return True

    if materiale.istituto_id != studente.istituto_id:
        return False

    for g in gruppi_materia:
        if materiale.autore_id != g.docente_id:
            continue
        if materiale.visibilita == "tutte_classi_materia":
            return True
        if (
            materiale.visibilita == "singola_classe"
            and materiale.destinatario_classe
            and materiale.destinatario_classe.strip().upper() == g.nome.strip().upper()
        ):
            return True
        if (
            materiale.visibilita == "singolo_studente"
            and materiale.destinatario_studente_id == studente.id
        ):
            return True

    return False


def _costruisci_mappa_consigliati(
    db: Session,
    docenti_ids: set[int],
) -> dict[int, set[int]]:
    if not docenti_ids:
        return {}
    righe = (
        db.query(models.MaterialeConsigliato)
        .filter(models.MaterialeConsigliato.docente_id.in_(docenti_ids))
        .all()
    )
    mappa: dict[int, set[int]] = {}
    for riga in righe:
        mappa.setdefault(riga.docente_id, set()).add(riga.materiale_id)
    return mappa


def _serializza_materiali(
    db: Session,
    materiali: list[models.MaterialeDidattico],
    utente_corrente: models.Utente,
) -> list[MaterialeOut]:
    if not materiali:
        return []

    ids = [m.id for m in materiali]
    utenti_ids = {
        uid
        for m in materiali
        for uid in (m.autore_id, m.destinatario_studente_id)
        if uid is not None
    }
    nomi_utenti = {}
    if utenti_ids:
        righe_utenti = (
            db.query(models.Utente.id, models.Utente.nome)
            .filter(models.Utente.id.in_(utenti_ids))
            .all()
        )
        nomi_utenti = {uid: nome for uid, nome in righe_utenti}

    likes_rows = (
        db.query(
            models.MaterialeLike.materiale_id,
            func.count(models.MaterialeLike.utente_id),
        )
        .filter(models.MaterialeLike.materiale_id.in_(ids))
        .group_by(models.MaterialeLike.materiale_id)
        .all()
    )
    likes_counts = {mid: cnt for mid, cnt in likes_rows}

    miei_likes = {
        r[0]
        for r in db.query(models.MaterialeLike.materiale_id)
        .filter(
            models.MaterialeLike.materiale_id.in_(ids),
            models.MaterialeLike.utente_id == utente_corrente.id,
        )
        .all()
    }

    miei_consigliati: set[int] = set()
    if isinstance(utente_corrente, models.Docente):
        miei_consigliati = {
            r[0]
            for r in db.query(models.MaterialeConsigliato.materiale_id)
            .filter(
                models.MaterialeConsigliato.materiale_id.in_(ids),
                models.MaterialeConsigliato.docente_id == utente_corrente.id,
            )
            .all()
        }

    risultato: list[MaterialeOut] = []
    for m in materiali:
        autore_nome = (
            nomi_utenti.get(m.autore_id, "Docente")
            if m.autore_id is not None
            else ("Archivio LumEdu" if m.origine == "archivio_pubblico" else "Docente")
        )
        risultato.append(
            MaterialeOut(
                id=m.id,
                istituto_id=m.istituto_id,
                autore_id=m.autore_id,
                autore_nome=autore_nome,
                materia_id=m.materia_id,
                classe_id=m.classe_id,
                origine=m.origine,
                titolo=m.titolo,
                contenuto=m.contenuto,
                contenuto_semplificato=m.contenuto_semplificato,
                parole_chiave=list(m.parole_chiave or []),
                visibilita=m.visibilita,
                destinatario_classe=m.destinatario_classe,
                destinatario_studente_id=m.destinatario_studente_id,
                destinatario_studente_nome=(
                    nomi_utenti.get(m.destinatario_studente_id)
                    if m.destinatario_studente_id is not None
                    else None
                ),
                pubblico=m.pubblico,
                is_bozza=m.is_bozza,
                likes_count=likes_counts.get(m.id, 0),
                piaciuto_da_me=m.id in miei_likes,
                consigliato_da_me=m.id in miei_consigliati,
                creato_il=m.creato_il,
                aggiornato_il=m.aggiornato_il,
            )
        )
    return risultato


def _serializza_gruppi(
    db: Session,
    gruppi: list[models.GruppoClasse],
) -> list[GruppoClasseOut]:
    if not gruppi:
        return []

    gruppi_ids = [g.id for g in gruppi]
    materie_map = {m.id: m for m in db.query(models.Materia).all()}
    docenti_ids = {g.docente_id for g in gruppi if g.docente_id is not None}
    docenti_map = {}
    if docenti_ids:
        docenti_map = {
            uid: nome
            for uid, nome in db.query(models.Utente.id, models.Utente.nome)
            .filter(models.Utente.id.in_(docenti_ids))
            .all()
        }

    righe_studenti = (
        db.query(models.IscrizioneGruppo.gruppo_id, models.Studente)
        .join(
            models.Studente,
            models.Studente.id == models.IscrizioneGruppo.studente_id,
        )
        .filter(models.IscrizioneGruppo.gruppo_id.in_(gruppi_ids))
        .order_by(models.Studente.nome)
        .all()
    )
    studenti_per_gruppo: dict[int, list[StudenteMinOut]] = {}
    dsa_per_gruppo: dict[int, int] = {}
    for gid, stu in righe_studenti:
        studenti_per_gruppo.setdefault(gid, []).append(
            StudenteMinOut(
                id=stu.id,
                nome=stu.nome,
                email=stu.email,
                classe=stu.classe,
            )
        )
        if stu.profilo_dsa:
            dsa_per_gruppo[gid] = dsa_per_gruppo.get(gid, 0) + 1

    out: list[GruppoClasseOut] = []
    for g in gruppi:
        materia = materie_map.get(g.materia_id)
        iscritti = studenti_per_gruppo.get(g.id, [])
        is_ling = (
            g.is_linguistica
            if g.is_linguistica is not None
            else (materia.is_linguistica if materia else False)
        )
        out.append(
            GruppoClasseOut(
                id=g.id,
                istituto_id=g.istituto_id,
                nome=g.nome,
                materia_id=g.materia_id,
                materia_nome=materia.nome if materia else g.materia_id,
                docente_id=g.docente_id,
                docente_nome=docenti_map.get(g.docente_id) if g.docente_id else None,
                is_linguistica=is_ling,
                soglia_punti_cooperativa=g.soglia_punti_cooperativa,
                num_studenti=len(iscritti),
                is_cooperativo_attivo=dsa_per_gruppo.get(g.id, 0) >= 2,
                studenti=iscritti,
            )
        )
    return out


def _notifica_nuovo_materiale(
    db: Session,
    materiale: models.MaterialeDidattico,
    docente: models.Docente,
) -> None:
    if materiale.is_bozza or materiale.origine != "docente":
        return

    destinatari_ids: set[int] = set()
    if (
        materiale.visibilita == "singolo_studente"
        and materiale.destinatario_studente_id is not None
    ):
        destinatari_ids.add(materiale.destinatario_studente_id)
    else:
        query_gruppi = db.query(models.GruppoClasse).filter(
            models.GruppoClasse.istituto_id == materiale.istituto_id,
            models.GruppoClasse.docente_id == docente.id,
            models.GruppoClasse.materia_id == materiale.materia_id,
        )
        if materiale.visibilita == "singola_classe" and materiale.destinatario_classe:
            query_gruppi = query_gruppi.filter(
                models.GruppoClasse.nome == materiale.destinatario_classe
            )
        gruppi_ids = [g.id for g in query_gruppi.all()]
        if gruppi_ids:
            righe = (
                db.query(models.IscrizioneGruppo.studente_id)
                .filter(models.IscrizioneGruppo.gruppo_id.in_(gruppi_ids))
                .all()
            )
            destinatari_ids = {r[0] for r in righe}

    for stu_id in destinatari_ids:
        db.add(
            models.NotificaDidattica(
                tipo="nuovo_materiale",
                destinatario_ruolo="studente",
                istituto_id=materiale.istituto_id,
                docente_id=docente.id,
                studente_id=stu_id,
                classe_id=materiale.destinatario_classe or materiale.classe_id,
                materia_id=materiale.materia_id,
                titolo="Nuovo materiale disponibile",
                messaggio=f"{docente.nome} ha condiviso '{materiale.titolo}'.",
                letta=False,
            )
        )


def _valida_destinatario_materiale(
    db: Session,
    visibilita: str,
    istituto_id: int,
    destinatario_classe: str | None,
    destinatario_studente_id: int | None,
) -> tuple[str | None, int | None]:
    if visibilita == "tutte_classi_materia":
        return None, None
    if visibilita == "singola_classe":
        if not destinatario_classe or not destinatario_classe.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Per visibilità 'singola_classe' devi indicare destinatario_classe.",
            )
        return destinatario_classe.strip().upper(), None

    # singolo_studente
    if destinatario_studente_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Per visibilità 'singolo_studente' devi indicare destinatario_studente_id.",
        )
    studente = (
        db.query(models.Studente)
        .filter(
            models.Studente.id == destinatario_studente_id,
            models.Studente.istituto_id == istituto_id,
        )
        .first()
    )
    if studente is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Studente destinatario non trovato nel tuo istituto attivo.",
        )
    return None, studente.id


# ---------------------------------------------------------------------------
# Endpoints — Materie e Gruppi Classe
# ---------------------------------------------------------------------------


@router.get("/materie", response_model=list[MateriaOut])
def elenco_materie(
    _contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    materie = db.query(models.Materia).order_by(models.Materia.nome).all()
    return [
        MateriaOut(id=m.id, nome=m.nome, is_linguistica=m.is_linguistica)
        for m in materie
    ]


@router.get("/gruppi", response_model=list[GruppoClasseOut])
def elenco_gruppi(
    materia_id: str | None = Query(default=None),
    studente_id: int | None = Query(default=None, description="Usato dall'account famiglia"),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    utente = contesto.utente

    if isinstance(utente, models.Docente):
        query = db.query(models.GruppoClasse).filter(
            models.GruppoClasse.istituto_id == contesto.istituto_attivo_id,
            models.GruppoClasse.docente_id == utente.id,
        )
    elif isinstance(utente, models.Studente):
        query = (
            db.query(models.GruppoClasse)
            .join(
                models.IscrizioneGruppo,
                models.IscrizioneGruppo.gruppo_id == models.GruppoClasse.id,
            )
            .filter(
                models.IscrizioneGruppo.studente_id == utente.id,
                models.GruppoClasse.istituto_id == utente.istituto_id,
            )
        )
    elif isinstance(utente, models.Famiglia):
        figlio = _recupera_studente_per_famiglia(utente, studente_id, db)
        if figlio is None:
            return []
        query = (
            db.query(models.GruppoClasse)
            .join(
                models.IscrizioneGruppo,
                models.IscrizioneGruppo.gruppo_id == models.GruppoClasse.id,
            )
            .filter(
                models.IscrizioneGruppo.studente_id == figlio.id,
                models.GruppoClasse.istituto_id == figlio.istituto_id,
            )
        )
    else:
        return []

    if materia_id:
        query = query.filter(models.GruppoClasse.materia_id == materia_id)

    gruppi = query.order_by(models.GruppoClasse.nome, models.GruppoClasse.materia_id).all()
    return _serializza_gruppi(db, gruppi)


@router.post("/gruppi", response_model=GruppoClasseOut, status_code=status.HTTP_201_CREATED)
def crea_gruppo(
    dati: CreaGruppoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    nome_pulito = dati.nome.strip().upper()

    materia = db.query(models.Materia).filter(models.Materia.id == dati.materia_id).first()
    if materia is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Materia non trovata.",
        )

    if not _docente_insegna_materia(db, docente.id, contesto.istituto_attivo_id, materia):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"La materia '{materia.nome}' non risulta tra quelle attribuite "
                "al tuo profilo nell'istituto attivo."
            ),
        )

    duplicato = (
        db.query(models.GruppoClasse)
        .filter(
            models.GruppoClasse.istituto_id == contesto.istituto_attivo_id,
            models.GruppoClasse.nome == nome_pulito,
            models.GruppoClasse.materia_id == materia.id,
        )
        .first()
    )
    if duplicato is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Il gruppo '{nome_pulito}' per {materia.nome} esiste già in questo istituto.",
        )

    gruppo = models.GruppoClasse(
        istituto_id=contesto.istituto_attivo_id,
        nome=nome_pulito,
        materia_id=materia.id,
        docente_id=docente.id,
        is_linguistica=dati.is_linguistica,
        soglia_punti_cooperativa=dati.soglia_punti_cooperativa,
    )
    db.add(gruppo)
    db.flush()

    if dati.studenti_ids:
        studenti_validi = (
            db.query(models.Studente.id)
            .filter(
                models.Studente.id.in_(set(dati.studenti_ids)),
                models.Studente.istituto_id == contesto.istituto_attivo_id,
            )
            .all()
        )
        for (sid,) in studenti_validi:
            db.add(models.IscrizioneGruppo(gruppo_id=gruppo.id, studente_id=sid))

    # Crea automaticamente la stanza chat se non esiste già
    stanza_esistente = (
        db.query(models.StanzaChat)
        .filter(
            models.StanzaChat.istituto_id == contesto.istituto_attivo_id,
            models.StanzaChat.classe_id == nome_pulito,
            models.StanzaChat.materia_id == materia.id,
        )
        .first()
    )
    if stanza_esistente is None:
        db.add(
            models.StanzaChat(
                istituto_id=contesto.istituto_attivo_id,
                gruppo_id=gruppo.id,
                classe_id=nome_pulito,
                materia_id=materia.id,
                docente_id=docente.id,
                nome_stanza=f"{nome_pulito} — {materia.nome}",
            )
        )

    db.commit()
    return _serializza_gruppi(db, [gruppo])[0]


@router.post("/gruppi/{gruppo_id}/studenti", response_model=GruppoClasseOut)
def iscrivi_studente_a_gruppo(
    gruppo_id: int,
    dati: IscriviStudenteRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    gruppo = (
        db.query(models.GruppoClasse)
        .filter(
            models.GruppoClasse.id == gruppo_id,
            models.GruppoClasse.istituto_id == contesto.istituto_attivo_id,
            models.GruppoClasse.docente_id == docente.id,
        )
        .first()
    )
    if gruppo is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Gruppo non trovato o non gestito da te.",
        )

    studente = (
        db.query(models.Studente)
        .filter(
            models.Studente.id == dati.studente_id,
            models.Studente.istituto_id == contesto.istituto_attivo_id,
        )
        .first()
    )
    if studente is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Studente non trovato nel tuo istituto attivo.",
        )

    esistente = (
        db.query(models.IscrizioneGruppo)
        .filter(
            models.IscrizioneGruppo.gruppo_id == gruppo.id,
            models.IscrizioneGruppo.studente_id == studente.id,
        )
        .first()
    )
    if esistente is None:
        db.add(models.IscrizioneGruppo(gruppo_id=gruppo.id, studente_id=studente.id))
        db.commit()

    return _serializza_gruppi(db, [gruppo])[0]


@router.delete("/gruppi/{gruppo_id}/studenti/{studente_id}", response_model=GruppoClasseOut)
def rimuovi_studente_da_gruppo(
    gruppo_id: int,
    studente_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    gruppo = (
        db.query(models.GruppoClasse)
        .filter(
            models.GruppoClasse.id == gruppo_id,
            models.GruppoClasse.istituto_id == contesto.istituto_attivo_id,
            models.GruppoClasse.docente_id == docente.id,
        )
        .first()
    )
    if gruppo is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Gruppo non trovato o non gestito da te.",
        )

    iscrizione = (
        db.query(models.IscrizioneGruppo)
        .filter(
            models.IscrizioneGruppo.gruppo_id == gruppo.id,
            models.IscrizioneGruppo.studente_id == studente_id,
        )
        .first()
    )
    if iscrizione is not None:
        db.delete(iscrizione)
        db.commit()

    return _serializza_gruppi(db, [gruppo])[0]


# ---------------------------------------------------------------------------
# Endpoints — Materiali Didattici, Like e Consigliati
# ---------------------------------------------------------------------------


@router.get("/materiali", response_model=list[MaterialeOut])
def elenco_materiali(
    materia_id: str | None = Query(default=None),
    archivio: bool = Query(
        default=False,
        description="Solo docenti: se true mostra tutto l'archivio pubblico",
    ),
    includi_bozze: bool = Query(default=True, description="Solo docenti"),
    studente_id: int | None = Query(default=None, description="Usato dall'account famiglia"),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    utente = contesto.utente

    if isinstance(utente, models.Docente):
        if archivio:
            query = db.query(models.MaterialeDidattico).filter(
                models.MaterialeDidattico.is_bozza.is_(False),
                models.MaterialeDidattico.pubblico.is_(True),
            )
            if materia_id:
                query = query.filter(models.MaterialeDidattico.materia_id == materia_id)
            materiali = query.order_by(
                models.MaterialeDidattico.aggiornato_il.desc(),
                models.MaterialeDidattico.id.desc(),
            ).all()
            return _serializza_materiali(db, materiali, utente)

        query_propri = db.query(models.MaterialeDidattico).filter(
            models.MaterialeDidattico.origine == "docente",
            models.MaterialeDidattico.istituto_id == contesto.istituto_attivo_id,
            models.MaterialeDidattico.autore_id == utente.id,
        )
        if not includi_bozze:
            query_propri = query_propri.filter(models.MaterialeDidattico.is_bozza.is_(False))
        if materia_id:
            query_propri = query_propri.filter(models.MaterialeDidattico.materia_id == materia_id)

        query_consigliati = (
            db.query(models.MaterialeDidattico)
            .join(
                models.MaterialeConsigliato,
                models.MaterialeConsigliato.materiale_id == models.MaterialeDidattico.id,
            )
            .filter(
                models.MaterialeConsigliato.docente_id == utente.id,
                models.MaterialeDidattico.is_bozza.is_(False),
                models.MaterialeDidattico.pubblico.is_(True),
            )
        )
        if materia_id:
            query_consigliati = query_consigliati.filter(
                models.MaterialeDidattico.materia_id == materia_id
            )

        combinati = {m.id: m for m in query_propri.all() + query_consigliati.all()}
        ordinati = sorted(
            combinati.values(),
            key=lambda m: (m.aggiornato_il, m.id),
            reverse=True,
        )
        return _serializza_materiali(db, ordinati, utente)

    # Studente o Famiglia -> stesse regole di visibilità dello studente
    target_studente: models.Studente | None
    if isinstance(utente, models.Studente):
        target_studente = utente
    elif isinstance(utente, models.Famiglia):
        target_studente = _recupera_studente_per_famiglia(utente, studente_id, db)
    else:
        return []

    if target_studente is None:
        return []

    gruppi_studente = (
        db.query(models.GruppoClasse)
        .join(
            models.IscrizioneGruppo,
            models.IscrizioneGruppo.gruppo_id == models.GruppoClasse.id,
        )
        .filter(
            models.IscrizioneGruppo.studente_id == target_studente.id,
            models.GruppoClasse.istituto_id == target_studente.istituto_id,
        )
        .all()
    )
    docenti_ids = {g.docente_id for g in gruppi_studente if g.docente_id is not None}
    consigliati_mappa = _costruisci_mappa_consigliati(db, docenti_ids)

    query = db.query(models.MaterialeDidattico).filter(
        models.MaterialeDidattico.is_bozza.is_(False)
    )
    if materia_id:
        query = query.filter(models.MaterialeDidattico.materia_id == materia_id)

    candidati = query.order_by(
        models.MaterialeDidattico.aggiornato_il.desc(),
        models.MaterialeDidattico.id.desc(),
    ).all()
    visibili = [
        m
        for m in candidati
        if _materiale_visibile_a_studente(m, target_studente, gruppi_studente, consigliati_mappa)
    ]
    return _serializza_materiali(db, visibili, utente)


@router.post("/materiali", response_model=MaterialeOut, status_code=status.HTTP_201_CREATED)
def crea_materiale(
    dati: CreaMaterialeRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)

    materia = db.query(models.Materia).filter(models.Materia.id == dati.materia_id).first()
    if materia is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Materia non trovata.",
        )

    dest_classe, dest_studente_id = _valida_destinatario_materiale(
        db=db,
        visibilita=dati.visibilita,
        istituto_id=contesto.istituto_attivo_id,
        destinatario_classe=dati.destinatario_classe,
        destinatario_studente_id=dati.destinatario_studente_id,
    )

    pubblico_finale = False if dati.is_bozza else dati.pubblico
    classe_rif = (
        dati.classe_id.strip().upper()
        if dati.classe_id
        else dest_classe
    )

    materiale = models.MaterialeDidattico(
        istituto_id=contesto.istituto_attivo_id,
        autore_id=docente.id,
        materia_id=materia.id,
        classe_id=classe_rif,
        origine="docente",
        titolo=dati.titolo.strip(),
        contenuto=dati.contenuto.strip(),
        contenuto_semplificato=(
            dati.contenuto_semplificato.strip()
            if dati.contenuto_semplificato
            else None
        ),
        parole_chiave=dati.parole_chiave,
        visibilita=dati.visibilita,
        destinatario_classe=dest_classe,
        destinatario_studente_id=dest_studente_id,
        pubblico=pubblico_finale,
        is_bozza=dati.is_bozza,
    )
    db.add(materiale)
    db.flush()

    _notifica_nuovo_materiale(db, materiale, docente)
    db.commit()
    db.refresh(materiale)
    return _serializza_materiali(db, [materiale], docente)[0]


@router.patch("/materiali/{materiale_id}", response_model=MaterialeOut)
def aggiorna_materiale(
    materiale_id: int,
    dati: AggiornaMaterialeRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    materiale = (
        db.query(models.MaterialeDidattico)
        .filter(
            models.MaterialeDidattico.id == materiale_id,
            models.MaterialeDidattico.origine == "docente",
            models.MaterialeDidattico.istituto_id == contesto.istituto_attivo_id,
            models.MaterialeDidattico.autore_id == docente.id,
        )
        .first()
    )
    if materiale is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Materiale non trovato o non modificabile.",
        )

    era_bozza = materiale.is_bozza
    campi = dati.model_dump(exclude_unset=True)

    nuova_visibilita = campi.get("visibilita", materiale.visibilita)
    nuova_dest_classe = campi.get("destinatario_classe", materiale.destinatario_classe)
    nuovo_dest_stu = campi.get(
        "destinatario_studente_id",
        materiale.destinatario_studente_id,
    )
    dest_classe, dest_studente_id = _valida_destinatario_materiale(
        db=db,
        visibilita=nuova_visibilita,
        istituto_id=contesto.istituto_attivo_id,
        destinatario_classe=nuova_dest_classe,
        destinatario_studente_id=nuovo_dest_stu,
    )

    if "titolo" in campi and campi["titolo"] is not None:
        materiale.titolo = campi["titolo"].strip()
    if "contenuto" in campi and campi["contenuto"] is not None:
        materiale.contenuto = campi["contenuto"].strip()
    if "contenuto_semplificato" in campi:
        val = campi["contenuto_semplificato"]
        materiale.contenuto_semplificato = val.strip() if isinstance(val, str) and val.strip() else None
    if "parole_chiave" in campi and campi["parole_chiave"] is not None:
        materiale.parole_chiave = campi["parole_chiave"]
    if "classe_id" in campi:
        val = campi["classe_id"]
        materiale.classe_id = val.strip().upper() if isinstance(val, str) and val.strip() else None
    if "is_bozza" in campi and campi["is_bozza"] is not None:
        materiale.is_bozza = campi["is_bozza"]
    if "pubblico" in campi and campi["pubblico"] is not None:
        materiale.pubblico = campi["pubblico"]

    materiale.visibilita = nuova_visibilita
    materiale.destinatario_classe = dest_classe
    materiale.destinatario_studente_id = dest_studente_id

    if materiale.is_bozza:
        materiale.pubblico = False

    if era_bozza and not materiale.is_bozza:
        _notifica_nuovo_materiale(db, materiale, docente)

    db.commit()
    db.refresh(materiale)
    return _serializza_materiali(db, [materiale], docente)[0]


@router.delete("/materiali/{materiale_id}")
def elimina_materiale(
    materiale_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    materiale = (
        db.query(models.MaterialeDidattico)
        .filter(
            models.MaterialeDidattico.id == materiale_id,
            models.MaterialeDidattico.origine == "docente",
            models.MaterialeDidattico.istituto_id == contesto.istituto_attivo_id,
            models.MaterialeDidattico.autore_id == docente.id,
        )
        .first()
    )
    if materiale is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Materiale non trovato o non eliminabile.",
        )

    db.delete(materiale)
    db.commit()
    return {"messaggio": "Materiale eliminato correttamente.", "materiale_id": materiale_id}


@router.post("/materiali/{materiale_id}/like", response_model=LikeResponse)
def toggle_like_materiale(
    materiale_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    materiale = (
        db.query(models.MaterialeDidattico)
        .filter(models.MaterialeDidattico.id == materiale_id)
        .first()
    )
    if materiale is None or materiale.is_bozza:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Materiale non trovato.",
        )

    utente = contesto.utente
    if isinstance(utente, models.Docente):
        e_proprietario = (
            materiale.origine == "docente"
            and materiale.autore_id == utente.id
            and materiale.istituto_id == contesto.istituto_attivo_id
        )
        if not e_proprietario and not materiale.pubblico:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Non hai accesso a questo materiale.",
            )
    elif isinstance(utente, models.Studente):
        gruppi = (
            db.query(models.GruppoClasse)
            .join(
                models.IscrizioneGruppo,
                models.IscrizioneGruppo.gruppo_id == models.GruppoClasse.id,
            )
            .filter(
                models.IscrizioneGruppo.studente_id == utente.id,
                models.GruppoClasse.istituto_id == utente.istituto_id,
            )
            .all()
        )
        consigliati = _costruisci_mappa_consigliati(
            db,
            {g.docente_id for g in gruppi if g.docente_id is not None},
        )
        if not _materiale_visibile_a_studente(materiale, utente, gruppi, consigliati):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Non hai accesso a questo materiale.",
            )
    elif isinstance(utente, models.Famiglia):
        figli = (
            db.query(models.Studente)
            .join(
                models.FamigliaStudente,
                models.FamigliaStudente.studente_id == models.Studente.id,
            )
            .filter(
                models.FamigliaStudente.famiglia_id == utente.id,
                models.Studente.istituto_id == models.FamigliaStudente.istituto_id,
            )
            .all()
        )
        visibile = False
        for figlio in figli:
            gruppi = (
                db.query(models.GruppoClasse)
                .join(
                    models.IscrizioneGruppo,
                    models.IscrizioneGruppo.gruppo_id == models.GruppoClasse.id,
                )
                .filter(
                    models.IscrizioneGruppo.studente_id == figlio.id,
                    models.GruppoClasse.istituto_id == figlio.istituto_id,
                )
                .all()
            )
            consigliati = _costruisci_mappa_consigliati(
                db,
                {g.docente_id for g in gruppi if g.docente_id is not None},
            )
            if _materiale_visibile_a_studente(materiale, figlio, gruppi, consigliati):
                visibile = True
                break
        if not visibile:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Non hai accesso a questo materiale.",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accesso non consentito.",
        )

    esistente = (
        db.query(models.MaterialeLike)
        .filter(
            models.MaterialeLike.materiale_id == materiale_id,
            models.MaterialeLike.utente_id == utente.id,
        )
        .first()
    )
    if esistente is not None:
        db.delete(esistente)
        piaciuto = False
    else:
        db.add(models.MaterialeLike(materiale_id=materiale_id, utente_id=utente.id))
        piaciuto = True

    db.commit()
    likes_count = (
        db.query(func.count(models.MaterialeLike.utente_id))
        .filter(models.MaterialeLike.materiale_id == materiale_id)
        .scalar()
        or 0
    )
    return LikeResponse(
        materiale_id=materiale_id,
        likes_count=likes_count,
        piaciuto_da_me=piaciuto,
    )


@router.post("/materiali/{materiale_id}/consiglia", response_model=ConsigliaResponse)
def toggle_consiglia_materiale(
    materiale_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    materiale = (
        db.query(models.MaterialeDidattico)
        .filter(
            models.MaterialeDidattico.id == materiale_id,
            models.MaterialeDidattico.is_bozza.is_(False),
            models.MaterialeDidattico.pubblico.is_(True),
        )
        .first()
    )
    if materiale is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Risorsa dell'archivio pubblico non trovata.",
        )

    esistente = (
        db.query(models.MaterialeConsigliato)
        .filter(
            models.MaterialeConsigliato.materiale_id == materiale_id,
            models.MaterialeConsigliato.docente_id == docente.id,
        )
        .first()
    )
    if esistente is not None:
        db.delete(esistente)
        consigliato = False
    else:
        db.add(
            models.MaterialeConsigliato(
                materiale_id=materiale_id,
                docente_id=docente.id,
            )
        )
        consigliato = True

    db.commit()
    return ConsigliaResponse(
        materiale_id=materiale_id,
        consigliato_da_me=consigliato,
    )