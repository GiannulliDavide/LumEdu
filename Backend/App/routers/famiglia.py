import re
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import crea_hash_password, crea_token_jwt, genera_codice_token
from .auth import (
    ContestoAutenticato,
    ottieni_classe_attiva_studente,
    ottieni_contesto_corrente,
)

router = APIRouter(prefix="/famiglia", tags=["Famiglia e Token"])


def _valida_e_recupera_token(
    codice_token: str,
    db: Session,
) -> tuple[models.Token, models.Studente, models.Utente, models.Istituto]:
    codice_pulito = codice_token.strip().upper()
    if not re.fullmatch(r"[A-Z0-9-]{8,32}", codice_pulito):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il codice di attivazione deve contenere almeno 8 caratteri.",
        )

    token = (
        db.query(models.Token)
        .filter(func.upper(models.Token.codice) == codice_pulito)
        .first()
    )
    if token is None or not token.attivo:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Codice di attivazione non valido o non più attivo.",
        )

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

    if token.utilizzi_effettuati >= token.numero_utilizzi:
        token.attivo = False
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il codice ha raggiunto il numero massimo di utilizzi.",
        )

    studente = (
        db.query(models.Studente)
        .filter(models.Studente.id == token.id_studente)
        .first()
    )
    utente_stu = (
        db.query(models.Utente)
        .filter(models.Utente.id == token.id_studente)
        .first()
    )
    if studente is None or utente_stu is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Il token non è collegato a uno studente valido.",
        )
    istituto = (
        db.query(models.Istituto)
        .filter(models.Istituto.id == studente.id_istituto)
        .first()
    )
    if istituto is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Istituto dello studente non trovato.",
        )

    return token, studente, utente_stu, istituto


def _costruisci_lista_figli(
    famiglia_id: int,
    db: Session,
) -> list[schemas.FiglioCollegatoOut]:
    righe = (
        db.query(models.Studente, models.Utente, models.Istituto)
        .join(models.Utente, models.Utente.id == models.Studente.id)
        .join(
            models.StudenteFamiglia,
            models.StudenteFamiglia.id_studente == models.Studente.id,
        )
        .join(models.Istituto, models.Istituto.id == models.Studente.id_istituto)
        .filter(models.StudenteFamiglia.id_famiglia == famiglia_id)
        .order_by(models.Utente.nome)
        .all()
    )

    return [
        schemas.FiglioCollegatoOut(
            id=studente.id,
            nome=utente_stu.nome,
            email=utente_stu.email,
            classe=ottieni_classe_attiva_studente(db, studente.id) or "",
            profilo_dsa=bool(studente.profilo_dsa),
            onboarding_completato=bool(studente.onboarding_completato),
            istituto=istituto,
        )
        for studente, utente_stu, istituto in righe
    ]


@router.get(
    "/token/{studente_id}",
    response_model=schemas.TokenFamigliaOut | None,
)
def ottieni_token_attivo_studente(
    studente_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo == "studente" and contesto.id_soggetto != studente_id:
        raise HTTPException(status_code=403, detail="Accesso non consentito.")
    if contesto.ruolo == "famiglia":
        col = (
            db.query(models.StudenteFamiglia)
            .filter_by(id_studente=studente_id, id_famiglia=contesto.id_soggetto)
            .first()
        )
        if col is None:
            raise HTTPException(status_code=403, detail="Studente non collegato.")

    token = (
        db.query(models.Token)
        .filter(
            models.Token.id_studente == studente_id,
            models.Token.attivo.is_(True),
        )
        .first()
    )
    if token is None:
        return None
    studente = db.query(models.Studente).filter_by(id=studente_id).first()
    utente_stu = db.query(models.Utente).filter_by(id=studente_id).first()
    if studente is None or utente_stu is None:
        return None
    return schemas.TokenFamigliaOut(
        codice=token.codice,
        studente_id=studente.id,
        studente_nome=utente_stu.nome,
        istituto_id=studente.id_istituto,
        max_utilizzi=token.numero_utilizzi,
        utilizzi_attuali=token.utilizzi_effettuati,
        scadenza=token.scadenza,
        attivo=bool(token.attivo),
    )


@router.get(
    "/studenti/{studente_id}/familiari",
    response_model=list[schemas.FamiliareAssociatoOut],
)
def elenco_familiari_studente(
    studente_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo == "studente" and contesto.id_soggetto != studente_id:
        raise HTTPException(status_code=403, detail="Accesso non consentito.")
    if contesto.ruolo == "famiglia":
        col = (
            db.query(models.StudenteFamiglia)
            .filter_by(id_studente=studente_id, id_famiglia=contesto.id_soggetto)
            .first()
        )
        if col is None:
            raise HTTPException(status_code=403, detail="Studente non collegato.")

    righe = (
        db.query(models.Famiglia)
        .join(
            models.StudenteFamiglia,
            models.StudenteFamiglia.id_famiglia == models.Famiglia.id,
        )
        .filter(models.StudenteFamiglia.id_studente == studente_id)
        .order_by(models.Famiglia.nome)
        .all()
    )
    return [
        schemas.FamiliareAssociatoOut(id=f.id, nome=f.nome, email=f.email)
        for f in righe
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
    if contesto.ruolo != "docente":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo i docenti possono generare token famiglia.",
        )

    studente = (
        db.query(models.Studente)
        .filter(
            models.Studente.id == dati.studente_id,
            models.Studente.id_istituto == contesto.istituto_attivo_id,
        )
        .first()
    )
    utente_stu = db.query(models.Utente).filter_by(id=dati.studente_id).first()
    if studente is None or utente_stu is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Studente non trovato nel tuo istituto attivo.",
        )

    # Garanzia vincolo uq_token_studente_unico_attivo: disattiva eventuali token precedenti
    db.query(models.Token).filter(
        models.Token.id_studente == studente.id,
        models.Token.attivo.is_(True),
    ).update({"attivo": False})
    db.flush()

    codice = genera_codice_token(10)
    while db.query(models.Token).filter_by(codice=codice).first() is not None:
        codice = genera_codice_token(10)

    nuovo_token = models.Token(
        codice=codice,
        id_studente=studente.id,
        numero_utilizzi=dati.max_utilizzi,
        utilizzi_effettuati=0,
        scadenza=datetime.now(timezone.utc) + timedelta(days=dati.durata_giorni),
        attivo=True,
    )
    db.add(nuovo_token)
    db.commit()
    db.refresh(nuovo_token)

    return schemas.TokenFamigliaOut(
        codice=nuovo_token.codice,
        studente_id=studente.id,
        studente_nome=utente_stu.nome,
        istituto_id=studente.id_istituto,
        max_utilizzi=nuovo_token.numero_utilizzi,
        utilizzi_attuali=nuovo_token.utilizzi_effettuati,
        scadenza=nuovo_token.scadenza,
        attivo=bool(nuovo_token.attivo),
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

    token, studente, utente_stu, istituto = _valida_e_recupera_token(
        dati.codice_token, db
    )

    email_esistente = (
        db.query(models.Famiglia)
        .filter(func.lower(models.Famiglia.email) == email_pulita)
        .first()
        is not None
        or db.query(models.Utente)
        .filter(func.lower(models.Utente.email) == email_pulita)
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
            id_token=token.id,
        )
        db.add(nuova_famiglia)
        db.flush()

        db.add(
            models.StudenteFamiglia(
                id_studente=studente.id,
                id_famiglia=nuova_famiglia.id,
                id_token=token.id,
            )
        )

        token.utilizzi_effettuati += 1
        if token.utilizzi_effettuati >= token.numero_utilizzi:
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
            "ruolo": "famiglia",
            "istituto_id": None,
        }
    )

    return schemas.AttivaTokenResponse(
        id=nuova_famiglia.id,
        nome=nuova_famiglia.nome,
        email=nuova_famiglia.email,
        ruolo="famiglia",
        studente_collegato=schemas.FiglioCollegatoOut(
            id=studente.id,
            nome=utente_stu.nome,
            email=utente_stu.email,
            classe=ottieni_classe_attiva_studente(db, studente.id) or "",
            profilo_dsa=bool(studente.profilo_dsa),
            onboarding_completato=bool(studente.onboarding_completato),
            istituto=istituto,
        ),
        utilizzi_rimasti=token.numero_utilizzi - token.utilizzi_effettuati,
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
    if contesto.ruolo != "famiglia" or contesto.famiglia is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operazione consentita solo agli account famiglia.",
        )

    token, studente, utente_stu, istituto = _valida_e_recupera_token(
        dati.codice_token, db
    )

    gia_collegato = (
        db.query(models.StudenteFamiglia)
        .filter_by(id_famiglia=contesto.famiglia.id, id_studente=studente.id)
        .first()
    )
    if gia_collegato is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Questo studente è già collegato al tuo account.",
        )

    try:
        db.add(
            models.StudenteFamiglia(
                id_studente=studente.id,
                id_famiglia=contesto.famiglia.id,
                id_token=token.id,
            )
        )
        token.utilizzi_effettuati += 1
        if token.utilizzi_effettuati >= token.numero_utilizzi:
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
            nome=utente_stu.nome,
            email=utente_stu.email,
            classe=ottieni_classe_attiva_studente(db, studente.id) or "",
            profilo_dsa=bool(studente.profilo_dsa),
            onboarding_completato=bool(studente.onboarding_completato),
            istituto=istituto,
        ),
        utilizzi_rimasti=token.numero_utilizzi - token.utilizzi_effettuati,
        figli_associati=_costruisci_lista_figli(contesto.famiglia.id, db),
    )


@router.get("/figli", response_model=list[schemas.FiglioCollegatoOut])
def elenco_figli_collegati(
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "famiglia" or contesto.famiglia is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accesso riservato agli account famiglia.",
        )

    return _costruisci_lista_figli(contesto.famiglia.id, db)
