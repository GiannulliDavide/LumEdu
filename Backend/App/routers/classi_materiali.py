from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from .auth import (
    ContestoAutenticato,
    ottieni_classe_attiva_studente,
    ottieni_contesto_corrente,
)

router = APIRouter(tags=["Materie, Classi e Materiali"])

VisibilitaMateriale = Literal[
    "tutte_classi_materia",
    "singola_classe",
    "piu_classi",
    "singolo_studente",
    "alunni_specifici",
    "solo_archivio_pubblico",
]


class MateriaOut(BaseModel):
    id: int
    codice: str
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
    id_classe: int | None
    nome: str
    descrizione: str | None
    materia_id: int
    materia_codice: str
    materia_nome: str
    docente_id: int
    docente_nome: str
    is_linguistica: bool
    is_privato: bool
    soglia_punti_cooperativa: int
    obbiettivo_nome: str | None = None
    obbiettivo_raggiunto: bool = False
    num_studenti: int
    is_cooperativo_attivo: bool
    conversazione_id: int | None = None
    studenti: list[StudenteMinOut] = []


class CreaGruppoRequest(BaseModel):
    nome: str = Field(min_length=1, max_length=100)
    materia_id: int | str
    descrizione: str | None = None
    id_classe: int | None = None
    soglia_punti_cooperativa: int = Field(default=200, ge=1)
    studenti_ids: list[int] = []


class IscriviStudenteRequest(BaseModel):
    studente_id: int | None = None
    email: str | None = None


class MaterialeOut(BaseModel):
    id: int
    autore_id: int
    autore_nome: str
    materia_id: int
    materia_codice: str
    materia_nome: str
    titolo: str
    contenuto: str
    contenuto_semplificato: str | None
    parole_chiave: list[str]
    is_pubblico: bool
    is_bozza: bool
    num_like: int
    piaciuto_da_me: bool
    salvato_da_me: bool
    consigliato: bool
    gruppi_ids: list[int] = []
    gruppi_nomi: list[str] = []
    studenti_ids: list[int] = []
    studenti_nomi: list[str] = []
    creato_il: datetime
    aggiornato_il: datetime


class CreaMaterialeRequest(BaseModel):
    materia_id: int | str
    titolo: str = Field(min_length=1, max_length=200)
    contenuto: str = Field(min_length=1)
    contenuto_semplificato: str | None = None
    parole_chiave: list[str] = []
    is_pubblico: bool = False
    is_bozza: bool = False
    gruppi_ids: list[int] = []
    studenti_ids: list[int] = []
    is_consigliato: bool = False


class AggiornaMaterialeRequest(BaseModel):
    titolo: str | None = Field(default=None, min_length=1, max_length=200)
    contenuto: str | None = Field(default=None, min_length=1)
    contenuto_semplificato: str | None = None
    parole_chiave: list[str] | None = None
    is_pubblico: bool | None = None
    is_bozza: bool | None = None
    gruppi_ids: list[int] | None = None
    studenti_ids: list[int] | None = None
    is_consigliato: bool | None = None


class LikeResponse(BaseModel):
    materiale_id: int
    num_like: int
    piaciuto_da_me: bool


class SalvatoResponse(BaseModel):
    tipo: str
    id_elemento: int
    salvato_da_me: bool


class ArchivioSalvatiOut(BaseModel):
    quiz_ids: list[int]
    dispense_ids: list[int]


def _verifica_docente(contesto: ContestoAutenticato) -> models.Docente:
    if contesto.ruolo != "docente" or contesto.docente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )
    if contesto.istituto_attivo_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nessun istituto attivo selezionato.",
        )
    return contesto.docente


def _risolvi_materia(db: Session, valore: int | str) -> models.Materia | None:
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


def _costruisci_gruppo_out(db: Session, gruppo: models.Gruppo) -> GruppoClasseOut:
    materia = db.query(models.Materia).filter_by(id=gruppo.id_materia).first()
    docente_u = db.query(models.Utente).filter_by(id=gruppo.id_docente).first()
    obb = (
        db.query(models.Obbiettivo)
        .filter_by(id_gruppo=gruppo.id)
        .order_by(models.Obbiettivo.id.asc())
        .first()
    )
    conv = (
        db.query(models.Conversazione)
        .filter(
            models.Conversazione.id_gruppo == gruppo.id,
            models.Conversazione.tipo == ("privata" if gruppo.is_privato else "gruppo"),
        )
        .first()
    )
    righe_stu = (
        db.query(models.Studente, models.Utente)
        .join(models.Utente, models.Utente.id == models.Studente.id)
        .join(
            models.GruppoStudente,
            models.GruppoStudente.id_studente == models.Studente.id,
        )
        .filter(models.GruppoStudente.id_gruppo == gruppo.id)
        .order_by(models.Utente.nome)
        .all()
    )
    studenti_out = [
        StudenteMinOut(
            id=s.id,
            nome=u.nome,
            email=u.email,
            classe=ottieni_classe_attiva_studente(db, s.id) or "",
        )
        for s, u in righe_stu
    ]
    return GruppoClasseOut(
        id=gruppo.id,
        istituto_id=gruppo.id_istituto,
        id_classe=gruppo.id_classe,
        nome=gruppo.nome,
        descrizione=gruppo.descrizione,
        materia_id=gruppo.id_materia,
        materia_codice=materia.codice if materia else "",
        materia_nome=materia.nome if materia else "",
        docente_id=gruppo.id_docente,
        docente_nome=docente_u.nome if docente_u else "Docente",
        is_linguistica=bool(materia.is_linguistica) if materia else False,
        is_privato=bool(gruppo.is_privato),
        soglia_punti_cooperativa=obb.soglia_punti if obb else 200,
        obbiettivo_nome=obb.nome if obb else None,
        obbiettivo_raggiunto=bool(obb.raggiunto) if obb else False,
        num_studenti=len(studenti_out),
        is_cooperativo_attivo=(not gruppo.is_privato) and len(studenti_out) >= 2,
        conversazione_id=conv.id if conv else None,
        studenti=studenti_out,
    )


def _costruisci_materiale_out(
    db: Session,
    disp: models.Dispensa,
    contesto: ContestoAutenticato,
) -> MaterialeOut:
    materia = db.query(models.Materia).filter_by(id=disp.id_materia).first()
    autore = db.query(models.Utente).filter_by(id=disp.id_docente).first()

    piaciuto = False
    if contesto.utente is not None:
        piaciuto = (
            db.query(models.DispensaLike)
            .filter_by(id_dispensa=disp.id, id_utente=contesto.utente.id)
            .first()
            is not None
        )

    salvato = False
    if contesto.ruolo == "docente" and contesto.docente is not None:
        salvato = (
            db.query(models.ArchivioPrivatoSalvato)
            .filter_by(
                id_docente=contesto.docente.id,
                tipo="dispensa",
                id_dispensa=disp.id,
            )
            .first()
            is not None
        )

    mg_righe = (
        db.query(models.MaterialeGruppo, models.Gruppo)
        .join(models.Gruppo, models.Gruppo.id == models.MaterialeGruppo.id_gruppo)
        .filter(models.MaterialeGruppo.id_materiale == disp.id)
        .all()
    )
    ms_righe = (
        db.query(models.MaterialeStudente, models.Utente)
        .join(models.Utente, models.Utente.id == models.MaterialeStudente.id_studente)
        .filter(models.MaterialeStudente.id_materiale == disp.id)
        .all()
    )

    consigliato = any(mg.is_consigliato for mg, _ in mg_righe) or any(
        ms.is_consigliato for ms, _ in ms_righe
    )

    return MaterialeOut(
        id=disp.id,
        autore_id=disp.id_docente,
        autore_nome=autore.nome if autore else "Docente",
        materia_id=disp.id_materia,
        materia_codice=materia.codice if materia else "",
        materia_nome=materia.nome if materia else "",
        titolo=disp.titolo,
        contenuto=disp.contenuto,
        contenuto_semplificato=disp.contenuto_semplificato,
        parole_chiave=list(disp.parole_chiave) if isinstance(disp.parole_chiave, list) else [],
        is_pubblico=bool(disp.is_pubblico),
        is_bozza=bool(disp.is_bozza),
        num_like=int(disp.num_like or 0),
        piaciuto_da_me=piaciuto,
        salvato_da_me=salvato,
        consigliato=consigliato,
        gruppi_ids=[g.id for _, g in mg_righe],
        gruppi_nomi=[g.nome for _, g in mg_righe],
        studenti_ids=[u.id for _, u in ms_righe],
        studenti_nomi=[u.nome for _, u in ms_righe],
        creato_il=disp.creato_il,
        aggiornato_il=disp.aggiornato_il,
    )


def _docente_insegna_allo_studente(
    db: Session,
    docente_id: int,
    istituto_id: int | None,
    studente_id: int,
    materia_id: int | None = None,
) -> bool:
    """Verifica che lo studente appartenga a una classe attiva in cui il docente insegna (opz. nella stessa materia)."""
    q = (
        db.query(models.DocenteClasse.id)
        .join(models.Classe, models.Classe.id == models.DocenteClasse.id_classe)
        .join(
            models.StudenteClasse,
            models.StudenteClasse.id_classe == models.Classe.id,
        )
        .filter(
            models.DocenteClasse.id_docente == docente_id,
            models.DocenteClasse.attivo.is_(True),
            models.Classe.attivo.is_(True),
            models.StudenteClasse.id_studente == studente_id,
            models.StudenteClasse.attivo.is_(True),
        )
    )
    if istituto_id is not None:
        q = q.filter(models.Classe.id_istituto == istituto_id)
    if materia_id is not None:
        q = q.filter(models.DocenteClasse.id_materia == materia_id)
    return q.first() is not None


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
            raise HTTPException(
                status_code=403,
                detail="Studente non collegato al tuo account famiglia.",
            )
        return s
    return q.first()


@router.get("/materie", response_model=list[MateriaOut])
def elenco_materie(db: Session = Depends(get_db)):
    righe = db.query(models.Materia).order_by(models.Materia.nome).all()
    return [
        MateriaOut(
            id=m.id,
            codice=m.codice,
            nome=m.nome,
            is_linguistica=bool(m.is_linguistica),
        )
        for m in righe
    ]


@router.get("/gruppi", response_model=list[GruppoClasseOut])
def elenco_gruppi(
    materia_id: str | None = Query(default=None),
    studente_id: int | None = Query(default=None),
    includi_privati: bool = Query(default=False),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    q = db.query(models.Gruppo)
    if not includi_privati:
        q = q.filter(models.Gruppo.is_privato.is_(False))

    if materia_id:
        mat = _risolvi_materia(db, materia_id)
        if mat is None:
            return []
        q = q.filter(models.Gruppo.id_materia == mat.id)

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
    elif contesto.ruolo == "famiglia" and contesto.famiglia is not None:
        stu = _studente_per_famiglia(db, contesto.famiglia.id, studente_id)
        if stu is None:
            return []
        q = q.join(
            models.GruppoStudente,
            models.GruppoStudente.id_gruppo == models.Gruppo.id,
        ).filter(models.GruppoStudente.id_studente == stu.id)
    else:
        return []

    gruppi = q.order_by(models.Gruppo.nome).all()
    return [_costruisci_gruppo_out(db, g) for g in gruppi]


@router.post("/gruppi", response_model=GruppoClasseOut, status_code=status.HTTP_201_CREATED)
def crea_gruppo(
    dati: CreaGruppoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    materia = _risolvi_materia(db, dati.materia_id)
    if materia is None:
        raise HTTPException(status_code=404, detail="Materia non trovata.")

    nome_pulito = dati.nome.strip()
    esistente = (
        db.query(models.Gruppo)
        .filter_by(
            id_istituto=contesto.istituto_attivo_id,
            id_docente=docente.id,
            id_materia=materia.id,
            nome=nome_pulito,
        )
        .first()
    )
    if esistente is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Esiste già un gruppo con questo nome per questa materia.",
        )

    gruppo = models.Gruppo(
        id_istituto=contesto.istituto_attivo_id,
        id_classe=dati.id_classe,
        id_docente=docente.id,
        id_materia=materia.id,
        nome=nome_pulito,
        descrizione=dati.descrizione,
        is_privato=False,
    )
    db.add(gruppo)
    db.flush()

    db.add(
        models.Conversazione(
            id_gruppo=gruppo.id,
            tipo="gruppo",
            testo=f"Spazio domande e confronto del gruppo {nome_pulito}.",
            id_docente=None,
            id_studente=None,
        )
    )
    db.add(
        models.Obbiettivo(
            id_gruppo=gruppo.id,
            nome=f"Traguardo cooperativo {nome_pulito}",
            soglia_punti=dati.soglia_punti_cooperativa,
        )
    )

    for stu_id in dict.fromkeys(dati.studenti_ids):
        stu = (
            db.query(models.Studente)
            .filter_by(id=stu_id, id_istituto=contesto.istituto_attivo_id)
            .first()
        )
        if stu is None:
            continue
        if not _docente_insegna_allo_studente(
            db,
            docente_id=docente.id,
            istituto_id=contesto.istituto_attivo_id,
            studente_id=stu.id,
            materia_id=materia.id,
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"Puoi inserire nel gruppo solo gli studenti a cui insegni {materia.nome}."
                ),
            )
        db.add(models.GruppoStudente(id_gruppo=gruppo.id, id_studente=stu.id))

    db.commit()
    db.refresh(gruppo)
    return _costruisci_gruppo_out(db, gruppo)


@router.post("/gruppi/{gruppo_id}/studenti", response_model=GruppoClasseOut)
def iscrivi_studente_gruppo(
    gruppo_id: int,
    dati: IscriviStudenteRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    gruppo = (
        db.query(models.Gruppo)
        .filter_by(id=gruppo_id, id_docente=docente.id, id_istituto=contesto.istituto_attivo_id)
        .first()
    )
    if gruppo is None:
        raise HTTPException(status_code=404, detail="Gruppo non trovato.")
    if gruppo.is_privato:
        raise HTTPException(
            status_code=400,
            detail="Non è possibile aggiungere altri studenti a un gruppo privato individuale.",
        )

    studente: models.Studente | None = None
    if dati.studente_id is not None:
        studente = db.query(models.Studente).filter_by(id=dati.studente_id).first()
    elif dati.email:
        u = (
            db.query(models.Utente)
            .filter(func.lower(models.Utente.email) == dati.email.strip().lower())
            .first()
        )
        if u is not None and u.ruolo == "studente":
            studente = db.query(models.Studente).filter_by(id=u.id).first()

    if studente is None:
        raise HTTPException(status_code=404, detail="Studente non trovato nel database.")

    if not _docente_insegna_allo_studente(
        db,
        docente_id=docente.id,
        istituto_id=contesto.istituto_attivo_id,
        studente_id=studente.id,
        materia_id=gruppo.id_materia,
    ):
        materia_row = db.query(models.Materia).filter_by(id=gruppo.id_materia).first()
        mat_label = f" {materia_row.nome}" if materia_row else ""
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"Puoi aggiungere a questo gruppo solo gli studenti a cui insegni{mat_label}."
            ),
        )

    esiste = (
        db.query(models.GruppoStudente)
        .filter_by(id_gruppo=gruppo.id, id_studente=studente.id)
        .first()
    )
    if esiste is None:
        db.add(models.GruppoStudente(id_gruppo=gruppo.id, id_studente=studente.id))
        db.commit()

    return _costruisci_gruppo_out(db, gruppo)


@router.delete("/gruppi/{gruppo_id}/studenti/{studente_id}", response_model=GruppoClasseOut)
def rimuovi_studente_gruppo(
    gruppo_id: int,
    studente_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    gruppo = (
        db.query(models.Gruppo)
        .filter_by(id=gruppo_id, id_docente=docente.id, id_istituto=contesto.istituto_attivo_id)
        .first()
    )
    if gruppo is None:
        raise HTTPException(status_code=404, detail="Gruppo non trovato.")

    db.query(models.GruppoStudente).filter_by(
        id_gruppo=gruppo.id, id_studente=studente_id
    ).delete()
    db.commit()
    return _costruisci_gruppo_out(db, gruppo)


@router.delete("/gruppi/{gruppo_id}", status_code=status.HTTP_204_NO_CONTENT)
def elimina_gruppo(
    gruppo_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    gruppo = (
        db.query(models.Gruppo)
        .filter_by(id=gruppo_id, id_docente=docente.id, id_istituto=contesto.istituto_attivo_id)
        .first()
    )
    if gruppo is None:
        raise HTTPException(status_code=404, detail="Gruppo non trovato.")
    if gruppo.is_privato:
        raise HTTPException(
            status_code=400,
            detail="I gruppi privati individuali sono gestiti automaticamente dal database.",
        )
    db.delete(gruppo)
    db.commit()


@router.get("/materiali", response_model=list[MaterialeOut])
def elenco_materiali(
    materia_id: str | None = Query(default=None),
    solo_pubblici: bool = Query(default=False),
    solo_bozze: bool = Query(default=False),
    gruppo_id: int | None = Query(default=None),
    studente_id: int | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    q = db.query(models.Dispensa)
    if materia_id:
        mat = _risolvi_materia(db, materia_id)
        if mat is None:
            return []
        q = q.filter(models.Dispensa.id_materia == mat.id)

    if solo_pubblici:
        dispense = (
            q.filter(models.Dispensa.is_pubblico.is_(True), models.Dispensa.is_bozza.is_(False))
            .order_by(models.Dispensa.aggiornato_il.desc())
            .all()
        )
        return [_costruisci_materiale_out(db, d, contesto) for d in dispense]

    if contesto.ruolo == "docente" and contesto.docente is not None:
        q = q.filter(models.Dispensa.id_docente == contesto.docente.id)
        if solo_bozze:
            q = q.filter(models.Dispensa.is_bozza.is_(True))
        if gruppo_id is not None:
            q = q.join(
                models.MaterialeGruppo,
                models.MaterialeGruppo.id_materiale == models.Dispensa.id,
            ).filter(models.MaterialeGruppo.id_gruppo == gruppo_id)
        dispense = q.order_by(models.Dispensa.aggiornato_il.desc()).all()
        return [_costruisci_materiale_out(db, d, contesto) for d in dispense]

    target_stu: models.Studente | None = None
    if contesto.ruolo == "studente":
        target_stu = contesto.studente
    elif contesto.ruolo == "famiglia" and contesto.famiglia is not None:
        target_stu = _studente_per_famiglia(db, contesto.famiglia.id, studente_id)

    if target_stu is None:
        return []

    gruppi_ids_stu = [
        r[0]
        for r in db.query(models.GruppoStudente.id_gruppo)
        .filter(models.GruppoStudente.id_studente == target_stu.id)
        .all()
    ]
    if gruppo_id is not None:
        gruppi_ids_stu = [gid for gid in gruppi_ids_stu if gid == gruppo_id]

    ids_da_gruppo = set()
    if gruppi_ids_stu:
        ids_da_gruppo = {
            r[0]
            for r in db.query(models.MaterialeGruppo.id_materiale)
            .filter(models.MaterialeGruppo.id_gruppo.in_(gruppi_ids_stu))
            .all()
        }
    ids_diretti = {
        r[0]
        for r in db.query(models.MaterialeStudente.id_materiale)
        .filter(models.MaterialeStudente.id_studente == target_stu.id)
        .all()
    }
    tutti_ids = ids_da_gruppo | ids_diretti
    if not tutti_ids:
        return []

    dispense = (
        q.filter(
            models.Dispensa.id.in_(tutti_ids),
            models.Dispensa.is_bozza.is_(False),
        )
        .order_by(models.Dispensa.aggiornato_il.desc())
        .all()
    )
    return [_costruisci_materiale_out(db, d, contesto) for d in dispense]


@router.post("/materiali", response_model=MaterialeOut, status_code=status.HTTP_201_CREATED)
def crea_materiale(
    dati: CreaMaterialeRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    materia = _risolvi_materia(db, dati.materia_id)
    if materia is None:
        raise HTTPException(status_code=404, detail="Materia non trovata.")
    if dati.is_bozza and dati.is_pubblico:
        raise HTTPException(
            status_code=400,
            detail="Una bozza non può essere pubblicata nell'archivio pubblico.",
        )

    disp = models.Dispensa(
        id_docente=docente.id,
        id_materia=materia.id,
        titolo=dati.titolo.strip(),
        contenuto=dati.contenuto.strip(),
        contenuto_semplificato=dati.contenuto_semplificato,
        parole_chiave=dati.parole_chiave or [],
        is_pubblico=dati.is_pubblico,
        is_bozza=dati.is_bozza,
    )
    db.add(disp)
    db.flush()

    if not dati.is_bozza:
        for gid in dict.fromkeys(dati.gruppi_ids):
            g = db.query(models.Gruppo).filter_by(id=gid, id_docente=docente.id).first()
            if g is not None:
                db.add(
                    models.MaterialeGruppo(
                        id_gruppo=g.id,
                        id_materiale=disp.id,
                        is_consigliato=dati.is_consigliato,
                    )
                )
        for sid in dict.fromkeys(dati.studenti_ids):
            s = db.query(models.Studente).filter_by(id=sid).first()
            if s is not None:
                db.add(
                    models.MaterialeStudente(
                        id_studente=s.id,
                        id_materiale=disp.id,
                        id_docente=docente.id,
                        is_consigliato=dati.is_consigliato,
                    )
                )

    db.commit()
    db.refresh(disp)
    return _costruisci_materiale_out(db, disp, contesto)


@router.patch("/materiali/{materiale_id}", response_model=MaterialeOut)
def aggiorna_materiale(
    materiale_id: int,
    dati: AggiornaMaterialeRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    disp = (
        db.query(models.Dispensa)
        .filter_by(id=materiale_id, id_docente=docente.id)
        .first()
    )
    if disp is None:
        raise HTTPException(status_code=404, detail="Materiale non trovato.")

    nuova_bozza = disp.is_bozza if dati.is_bozza is None else dati.is_bozza
    nuovo_pubblico = disp.is_pubblico if dati.is_pubblico is None else dati.is_pubblico
    if nuova_bozza and nuovo_pubblico:
        raise HTTPException(
            status_code=400,
            detail="Una bozza non può essere pubblica.",
        )

    if dati.titolo is not None:
        disp.titolo = dati.titolo.strip()
    if dati.contenuto is not None:
        disp.contenuto = dati.contenuto.strip()
    if dati.contenuto_semplificato is not None:
        disp.contenuto_semplificato = dati.contenuto_semplificato
    if dati.parole_chiave is not None:
        disp.parole_chiave = dati.parole_chiave
    disp.is_bozza = nuova_bozza
    disp.is_pubblico = nuovo_pubblico

    if dati.gruppi_ids is not None:
        db.query(models.MaterialeGruppo).filter_by(id_materiale=disp.id).delete()
        for gid in dict.fromkeys(dati.gruppi_ids):
            g = db.query(models.Gruppo).filter_by(id=gid, id_docente=docente.id).first()
            if g is not None:
                db.add(
                    models.MaterialeGruppo(
                        id_gruppo=g.id,
                        id_materiale=disp.id,
                        is_consigliato=bool(dati.is_consigliato),
                    )
                )
    elif dati.is_consigliato is not None:
        db.query(models.MaterialeGruppo).filter_by(id_materiale=disp.id).update(
            {"is_consigliato": bool(dati.is_consigliato)}
        )

    if dati.studenti_ids is not None:
        db.query(models.MaterialeStudente).filter_by(id_materiale=disp.id).delete()
        for sid in dict.fromkeys(dati.studenti_ids):
            s = db.query(models.Studente).filter_by(id=sid).first()
            if s is not None:
                db.add(
                    models.MaterialeStudente(
                        id_studente=s.id,
                        id_materiale=disp.id,
                        id_docente=docente.id,
                        is_consigliato=bool(dati.is_consigliato),
                    )
                )
    elif dati.is_consigliato is not None:
        db.query(models.MaterialeStudente).filter_by(id_materiale=disp.id).update(
            {"is_consigliato": bool(dati.is_consigliato)}
        )

    db.commit()
    db.refresh(disp)
    return _costruisci_materiale_out(db, disp, contesto)


@router.delete("/materiali/{materiale_id}", status_code=status.HTTP_204_NO_CONTENT)
def elimina_materiale(
    materiale_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    disp = (
        db.query(models.Dispensa)
        .filter_by(id=materiale_id, id_docente=docente.id)
        .first()
    )
    if disp is None:
        raise HTTPException(status_code=404, detail="Materiale non trovato.")
    db.delete(disp)
    db.commit()


@router.post("/materiali/{materiale_id}/like", response_model=LikeResponse)
def toggle_like_materiale(
    materiale_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.utente is None:
        raise HTTPException(status_code=403, detail="Funzione riservata agli account scolastici.")
    disp = db.query(models.Dispensa).filter_by(id=materiale_id).first()
    if disp is None:
        raise HTTPException(status_code=404, detail="Materiale non trovato.")

    esiste = (
        db.query(models.DispensaLike)
        .filter_by(id_dispensa=disp.id, id_utente=contesto.utente.id)
        .first()
    )
    if esiste is not None:
        db.delete(esiste)
        piaciuto = False
    else:
        db.add(models.DispensaLike(id_dispensa=disp.id, id_utente=contesto.utente.id))
        piaciuto = True

    db.flush()
    conteggio = (
        db.query(func.count(models.DispensaLike.id_utente))
        .filter(models.DispensaLike.id_dispensa == disp.id)
        .scalar()
        or 0
    )
    disp.num_like = int(conteggio)
    db.commit()
    return LikeResponse(materiale_id=disp.id, num_like=disp.num_like, piaciuto_da_me=piaciuto)


@router.post("/materiali/{materiale_id}/salva", response_model=SalvatoResponse)
def toggle_salva_materiale(
    materiale_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    disp = db.query(models.Dispensa).filter_by(id=materiale_id).first()
    if disp is None:
        raise HTTPException(status_code=404, detail="Materiale non trovato.")

    esiste = (
        db.query(models.ArchivioPrivatoSalvato)
        .filter_by(id_docente=docente.id, tipo="dispensa", id_dispensa=disp.id)
        .first()
    )
    if esiste is not None:
        db.delete(esiste)
        salvato = False
    else:
        db.add(
            models.ArchivioPrivatoSalvato(
                id_docente=docente.id,
                tipo="dispensa",
                id_dispensa=disp.id,
            )
        )
        salvato = True
    db.commit()
    return SalvatoResponse(tipo="dispensa", id_elemento=disp.id, salvato_da_me=salvato)


@router.post("/materiali/{materiale_id}/consigliato")
def toggle_consigliato_materiale(
    materiale_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    """RF-12: permette al docente di contrassegnare/rimuovere un materiale come consigliato per i propri studenti."""
    docente = _verifica_docente(contesto)
    disp = db.query(models.Dispensa).filter_by(id=materiale_id).first()
    if disp is None:
        raise HTTPException(status_code=404, detail="Materiale non trovato.")

    gruppi_doc = (
        db.query(models.Gruppo.id)
        .filter_by(
            id_docente=docente.id,
            id_materia=disp.id_materia,
            id_istituto=contesto.istituto_attivo_id,
            is_privato=False,
        )
        .all()
    )
    gruppi_ids = [r[0] for r in gruppi_doc]

    righe_mg = (
        db.query(models.MaterialeGruppo)
        .filter(
            models.MaterialeGruppo.id_materiale == disp.id,
            models.MaterialeGruppo.id_gruppo.in_(gruppi_ids) if gruppi_ids else False,
        )
        .all()
        if gruppi_ids
        else []
    )
    righe_ms = (
        db.query(models.MaterialeStudente)
        .filter_by(id_materiale=disp.id, id_docente=docente.id)
        .all()
    )

    attualmente_consigliato = any(r.is_consigliato for r in righe_mg) or any(
        r.is_consigliato for r in righe_ms
    )
    nuovo_stato = not attualmente_consigliato

    if righe_mg:
        for r in righe_mg:
            r.is_consigliato = nuovo_stato
    elif nuovo_stato and gruppi_ids:
        for gid in gruppi_ids:
            esiste = (
                db.query(models.MaterialeGruppo)
                .filter_by(id_gruppo=gid, id_materiale=disp.id)
                .first()
            )
            if esiste is None:
                db.add(
                    models.MaterialeGruppo(
                        id_gruppo=gid,
                        id_materiale=disp.id,
                        is_consigliato=True,
                    )
                )
            else:
                esiste.is_consigliato = True

    for r in righe_ms:
        r.is_consigliato = nuovo_stato

    db.commit()
    return {"materiale_id": disp.id, "consigliato": nuovo_stato}


@router.get("/archivio-privato/salvati", response_model=ArchivioSalvatiOut)
def elenco_archivio_salvati(
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    righe = (
        db.query(models.ArchivioPrivatoSalvato)
        .filter_by(id_docente=docente.id)
        .all()
    )
    return ArchivioSalvatiOut(
        quiz_ids=[r.id_quiz for r in righe if r.tipo == "quiz" and r.id_quiz is not None],
        dispense_ids=[
            r.id_dispensa
            for r in righe
            if r.tipo == "dispensa" and r.id_dispensa is not None
        ],
    )
