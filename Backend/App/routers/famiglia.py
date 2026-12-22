import re
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import crea_hash_password, crea_token_jwt, genera_codice_token
from .auth import ContestoAutenticato, ottieni_contesto_corrente

router = APIRouter(prefix="/famiglia", tags=["Famiglia e Token"])


def _valida_e_recupera_token(
    codice_token: str,
    db: Session,
) -> tuple[models.TokenFamiglia, models.Studente, models.Istituto]:
    codice_pulito = codice_token.strip().upper()
    if not re.fullmatch(r"[A-Z0-9]{8,32}", codice_pulito):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il codice di attivazione deve contenere almeno 8 caratteri alfanumerici.",
        )

    token = (
        db.query(models.TokenFamiglia)
        .filter(models.TokenFamiglia.codice == codice_pulito)
        .first()
    )
    if token is None or not token.attivo:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Codice di attivazione non valido o non più attivo.",
        )

    # SQLite restituisce date senza fuso orario: lo normalizziamo a UTC
    scadenza = token.scadenza
    if scadenza.tzinfo is None:
        scadenza = scadenza.replace(tzinfo=timezone.utc)

    if scadenza <= datetime.now(timezone.utc):
        token.attivo = False
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il codice di attivazione è scaduto.",
        )

    if token.utilizzi_attuali >= token.max_utilizzi:
        token.attivo = False
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il codice ha raggiunto il numero massimo di utilizzi.",
        )

    studente = (
        db.query(models.Studente)
        .filter(
            models.Studente.id == token.studente_id,
            models.Studente.istituto_id == token.istituto_id,
        )
        .first()
    )
    istituto = (
        db.query(models.Istituto)
        .filter(models.Istituto.id == token.istituto_id)
        .first()
    )
    if studente is None or istituto is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il token non è collegato a uno studente valido.",
        )

    return token, studente, istituto


def _costruisci_lista_figli(
    famiglia_id: int,
    db: Session,
) -> list[schemas.FiglioCollegatoOut]:
    righe = (
        db.query(models.Studente, models.Istituto)
        .join(
            models.FamigliaStudente,
            models.FamigliaStudente.studente_id == models.Studente.id,
        )
        .join(
            models.Istituto,
            models.Istituto.id == models.FamigliaStudente.istituto_id,
        )
        .filter(
            models.FamigliaStudente.famiglia_id == famiglia_id,
            models.Studente.istituto_id == models.FamigliaStudente.istituto_id,
        )
        .order_by(models.Studente.nome)
        .all()
    )

    return [
        schemas.FiglioCollegatoOut(
            id=studente.id,
            nome=studente.nome,
            email=studente.email,
            classe=studente.classe,
            profilo_dsa=studente.profilo_dsa,
            onboarding_completato=studente.onboarding_completato,
            istituto=istituto,
        )
        for studente, istituto in righe
    ]


@router.post(
    "/token",
    response_model=schemas.TokenFamigliaOut,
    status_code=status.HTTP_201_CREATED,
)
def genera_token_famiglia(
    dati: schemas.GeneraTokenRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Docente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo i docenti possono generare token famiglia.",
        )

    # Cerca lo studente SOLO nell'istituto attivo del docente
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

    codice = genera_codice_token(10)
    while (
        db.query(models.TokenFamiglia)
        .filter(models.TokenFamiglia.codice == codice)
        .first()
        is not None
    ):
        codice = genera_codice_token(10)

    nuovo_token = models.TokenFamiglia(
        codice=codice,
        studente_id=studente.id,
        istituto_id=studente.istituto_id,
        max_utilizzi=dati.max_utilizzi,
        utilizzi_attuali=0,
        scadenza=datetime.now(timezone.utc) + timedelta(days=dati.durata_giorni),
        attivo=True,
    )
    db.add(nuovo_token)
    db.commit()
    db.refresh(nuovo_token)

    return schemas.TokenFamigliaOut(
        codice=nuovo_token.codice,
        studente_id=studente.id,
        studente_nome=studente.nome,
        istituto_id=nuovo_token.istituto_id,
        max_utilizzi=nuovo_token.max_utilizzi,
        utilizzi_attuali=nuovo_token.utilizzi_attuali,
        scadenza=nuovo_token.scadenza,
        attivo=nuovo_token.attivo,
    )


@router.post(
    "/attiva-token",
    response_model=schemas.AttivaTokenResponse,
    status_code=status.HTTP_201_CREATED,
)
def attiva_account_famiglia(
    dati: schemas.AttivaTokenRequest,
    db: Session = Depends(get_db),
):
    nome_pulito = dati.nome.strip()
    email_pulita = dati.email.strip().lower()
    parti_email = email_pulita.split("@")

    if len(nome_pulito) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inserisci nome e cognome validi.",
        )
    if (
        " " in email_pulita
        or len(parti_email) != 2
        or not parti_email[0]
        or "." not in parti_email[1]
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inserisci un indirizzo e-mail valido.",
        )
    if len(dati.password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La password deve contenere almeno 8 caratteri.",
        )

    token, studente, istituto = _valida_e_recupera_token(dati.codice_token, db)

    email_esistente = (
        db.query(models.Utente).filter(models.Utente.email == email_pulita).first()
        is not None
        or db.query(models.DocenteIstituto)
        .filter(models.DocenteIstituto.email_istituzionale == email_pulita)
        .first()
        is not None
    )
    if email_esistente:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Questa e-mail è già registrata.",
        )

    try:
        nuova_famiglia = models.Famiglia(
            nome=nome_pulito,
            email=email_pulita,
            password_hash=crea_hash_password(dati.password),
        )
        db.add(nuova_famiglia)
        db.flush()

        db.add(
            models.FamigliaStudente(
                famiglia_id=nuova_famiglia.id,
                studente_id=studente.id,
                istituto_id=token.istituto_id,
            )
        )

        token.utilizzi_attuali += 1
        if token.utilizzi_attuali >= token.max_utilizzi:
            token.attivo = False

        db.commit()
        db.refresh(nuova_famiglia)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Impossibile completare la registrazione: dati già presenti.",
        )

    access_token = crea_token_jwt(
        {
            "sub": str(nuova_famiglia.id),
            "ruolo": nuova_famiglia.ruolo,
            "istituto_id": None,
        }
    )

    return schemas.AttivaTokenResponse(
        id=nuova_famiglia.id,
        nome=nuova_famiglia.nome,
        email=nuova_famiglia.email,
        ruolo=nuova_famiglia.ruolo,
        studente_collegato=schemas.FiglioCollegatoOut(
            id=studente.id,
            nome=studente.nome,
            email=studente.email,
            classe=studente.classe,
            profilo_dsa=studente.profilo_dsa,
            onboarding_completato=studente.onboarding_completato,
            istituto=istituto,
        ),
        utilizzi_rimasti=token.max_utilizzi - token.utilizzi_attuali,
        access_token=access_token,
        token_type="bearer",
    )


@router.post(
    "/collega-figlio",
    response_model=schemas.CollegaFiglioResponse,
)
def collega_figlio_esistente(
    dati: schemas.CollegaFiglioRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Famiglia):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operazione consentita solo agli account famiglia.",
        )

    token, studente, istituto = _valida_e_recupera_token(dati.codice_token, db)

    gia_collegato = (
        db.query(models.FamigliaStudente)
        .filter(
            models.FamigliaStudente.famiglia_id == contesto.utente.id,
            models.FamigliaStudente.studente_id == studente.id,
        )
        .first()
    )
    if gia_collegato is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Questo studente è già collegato al tuo account.",
        )

    try:
        db.add(
            models.FamigliaStudente(
                famiglia_id=contesto.utente.id,
                studente_id=studente.id,
                istituto_id=token.istituto_id,
            )
        )

        token.utilizzi_attuali += 1
        if token.utilizzi_attuali >= token.max_utilizzi:
            token.attivo = False

        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Impossibile completare il collegamento: studente già associato.",
        )

    return schemas.CollegaFiglioResponse(
        studente_collegato=schemas.FiglioCollegatoOut(
            id=studente.id,
            nome=studente.nome,
            email=studente.email,
            classe=studente.classe,
            profilo_dsa=studente.profilo_dsa,
            onboarding_completato=studente.onboarding_completato,
            istituto=istituto,
        ),
        utilizzi_rimasti=token.max_utilizzi - token.utilizzi_attuali,
        figli_associati=_costruisci_lista_figli(contesto.utente.id, db),
    )


@router.get("/figli", response_model=list[schemas.FiglioCollegatoOut])
def elenco_figli_collegati(
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Famiglia):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accesso riservato agli account famiglia.",
        )

    return _costruisci_lista_figli(contesto.utente.id, db)