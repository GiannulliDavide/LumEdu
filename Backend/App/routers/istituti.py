from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import crea_token_jwt
from .auth import ContestoAutenticato, _costruisci_profilo, ottieni_contesto_corrente

router = APIRouter(prefix="/istituti", tags=["Istituti, Classi e Studenti"])


def _materie_default_per_dominio(dominio_email: str) -> list[str]:
    dominio = dominio_email.lower()
    if dominio == "salvemini.edu.it":
        return ["Scienze", "Matematica"]
    if dominio == "panettipitagora.edu.it":
        return ["Informatica", "Matematica"]
    return ["Italiano", "Storia"]


@router.post(
    "/collega-docente",
    response_model=schemas.LoginResponse,
    status_code=status.HTTP_201_CREATED,
)
def collega_nuovo_istituto(
    dati: schemas.CollegaIstitutoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Docente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )

    docente = contesto.utente
    email_pulita = dati.email_secondaria.strip().lower()
    parti_email = email_pulita.split("@")
    if (
        " " in email_pulita
        or len(parti_email) != 2
        or not parti_email[0]
        or "." not in parti_email[1]
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inserisci un indirizzo e-mail istituzionale valido.",
        )

    dominio = parti_email[1]
    istituto = (
        db.query(models.Istituto)
        .filter(func.lower(models.Istituto.dominio_email) == dominio)
        .first()
    )
    if istituto is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nessun istituto registrato corrisponde a questo dominio e-mail.",
        )

    gia_collegato = (
        istituto.id == docente.istituto_principale_id
        or db.query(models.DocenteIstituto)
        .filter(
            models.DocenteIstituto.docente_id == docente.id,
            models.DocenteIstituto.istituto_id == istituto.id,
        )
        .first()
        is not None
    )
    if gia_collegato:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Questo istituto risulta già collegato al tuo profilo.",
        )

    email_occupata = (
        db.query(models.Utente).filter(models.Utente.email == email_pulita).first()
        is not None
        or db.query(models.DocenteIstituto)
        .filter(models.DocenteIstituto.email_istituzionale == email_pulita)
        .first()
        is not None
    )
    if email_occupata:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Questa e-mail istituzionale è già associata a un altro account.",
        )

    materie_grezze = (
        dati.materie
        if dati.materie is not None and any(m.strip() for m in dati.materie)
        else _materie_default_per_dominio(istituto.dominio_email)
    )
    materie_pulite: list[str] = []
    viste: set[str] = set()
    for voce in materie_grezze:
        pulita = voce.strip()
        if not pulita:
            continue
        if len(pulita) > 100:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Il nome di ogni materia non può superare i 100 caratteri.",
            )
        chiave = pulita.lower()
        if chiave not in viste:
            viste.add(chiave)
            materie_pulite.append(pulita)

    try:
        db.add(
            models.DocenteIstituto(
                docente_id=docente.id,
                istituto_id=istituto.id,
                email_istituzionale=email_pulita,
            )
        )
        for materia in materie_pulite:
            db.add(
                models.DocenteMateria(
                    docente_id=docente.id,
                    istituto_id=istituto.id,
                    materia=materia,
                )
            )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Impossibile completare il collegamento: dati già presenti.",
        )

    profilo = _costruisci_profilo(
        utente=docente,
        email_attiva=email_pulita,
        istituto_attivo_id=istituto.id,
        db=db,
    )
    access_token = crea_token_jwt(
        {
            "sub": str(docente.id),
            "ruolo": docente.ruolo,
            "istituto_id": istituto.id,
        }
    )

    return schemas.LoginResponse(
        **profilo.model_dump(),
        access_token=access_token,
        token_type="bearer",
    )


@router.post(
    "/cambia-attivo",
    response_model=schemas.LoginResponse,
)
def cambia_istituto_attivo(
    dati: schemas.CambiaIstitutoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Docente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )

    docente = contesto.utente
    if dati.istituto_id == docente.istituto_principale_id:
        email_attiva = docente.email
    else:
        collegamento = (
            db.query(models.DocenteIstituto)
            .filter(
                models.DocenteIstituto.docente_id == docente.id,
                models.DocenteIstituto.istituto_id == dati.istituto_id,
            )
            .first()
        )
        if collegamento is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Non risulti associato a questo istituto.",
            )
        email_attiva = collegamento.email_istituzionale

    profilo = _costruisci_profilo(
        utente=docente,
        email_attiva=email_attiva,
        istituto_attivo_id=dati.istituto_id,
        db=db,
    )
    access_token = crea_token_jwt(
        {
            "sub": str(docente.id),
            "ruolo": docente.ruolo,
            "istituto_id": dati.istituto_id,
        }
    )

    return schemas.LoginResponse(
        **profilo.model_dump(),
        access_token=access_token,
        token_type="bearer",
    )


@router.get("/classi", response_model=list[str])
def elenco_classi_istituto_attivo(
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, (models.Docente, models.Studente)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accesso riservato agli account scolastici.",
        )

    righe = (
        db.query(models.Studente.classe)
        .filter(models.Studente.istituto_id == contesto.istituto_attivo_id)
        .distinct()
        .order_by(models.Studente.classe)
        .all()
    )
    return [riga[0] for riga in righe]


@router.get("/studenti", response_model=list[schemas.StudenteClasseOut])
def elenco_studenti_istituto_attivo(
    classe: str | None = Query(
        default=None,
        description="Filtro facoltativo per classe (es. 2A)",
    ),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Docente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accesso riservato agli account docente.",
        )

    query = db.query(models.Studente).filter(
        models.Studente.istituto_id == contesto.istituto_attivo_id
    )
    if classe is not None and classe.strip():
        query = query.filter(
            func.upper(models.Studente.classe) == classe.strip().upper()
        )

    return query.order_by(models.Studente.classe, models.Studente.nome).all()