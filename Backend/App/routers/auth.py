from dataclasses import dataclass

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import crea_token_jwt, verifica_password, verifica_token_jwt

router = APIRouter(prefix="/auth", tags=["Autenticazione e Istituti"])
schema_bearer = HTTPBearer()


@dataclass
class ContestoAutenticato:
    utente: models.Utente
    email_attiva: str
    istituto_attivo_id: int | None


def _costruisci_profilo(
    utente: models.Utente,
    email_attiva: str,
    istituto_attivo_id: int | None,
    db: Session,
) -> schemas.ProfiloUtenteResponse:
    istituto_attivo = None
    istituti_collegati: list[models.Istituto] = []
    materie_attive: list[str] = []
    materie_per_istituto: dict[str, list[str]] = {}
    classe: str | None = None
    profilo_dsa = False
    onboarding_completato: bool | None = None
    cadenza_riepilogo: str | None = None
    risultato_onboarding = None
    configurazione_dsa = None
    configurazione_strumenti = None
    figli_associati: list[schemas.FiglioAssociatoOut] = []
    figlio_attivo_id: int | None = None

    if isinstance(utente, models.Docente):
        if istituto_attivo_id is None:
            istituto_attivo_id = utente.istituto_principale_id

        secondari = (
            db.query(models.DocenteIstituto)
            .filter(models.DocenteIstituto.docente_id == utente.id)
            .all()
        )
        ids_istituti = {utente.istituto_principale_id} | {
            riga.istituto_id for riga in secondari
        }
        righe_istituti = (
            db.query(models.Istituto)
            .filter(models.Istituto.id.in_(ids_istituti))
            .order_by(models.Istituto.nome)
            .all()
        )
        istituti_collegati = sorted(
            righe_istituti,
            key=lambda ist: (ist.id != utente.istituto_principale_id, ist.nome),
        )
        istituto_attivo = next(
            (ist for ist in istituti_collegati if ist.id == istituto_attivo_id),
            None,
        )

        righe_materie = (
            db.query(models.DocenteMateria)
            .filter(models.DocenteMateria.docente_id == utente.id)
            .order_by(models.DocenteMateria.materia)
            .all()
        )
        for riga in righe_materie:
            chiave = str(riga.istituto_id)
            materie_per_istituto.setdefault(chiave, []).append(riga.materia)

        if istituto_attivo_id is not None:
            materie_attive = materie_per_istituto.get(str(istituto_attivo_id), [])

    elif isinstance(utente, models.Studente):
        istituto_attivo_id = utente.istituto_id
        classe = utente.classe
        profilo_dsa = utente.profilo_dsa
        onboarding_completato = utente.onboarding_completato
        cadenza_riepilogo = utente.cadenza_riepilogo
        risultato_onboarding = utente.risultato_onboarding
        configurazione_dsa = utente.configurazione_dsa
        configurazione_strumenti = utente.configurazione_strumenti

        istituto_attivo = (
            db.query(models.Istituto)
            .filter(models.Istituto.id == istituto_attivo_id)
            .first()
        )
        if istituto_attivo is not None:
            istituti_collegati = [istituto_attivo]

        righe_materie = (
            db.query(models.DocenteMateria.materia)
            .filter(models.DocenteMateria.istituto_id == istituto_attivo_id)
            .distinct()
            .order_by(models.DocenteMateria.materia)
            .all()
        )
        materie_attive = [riga[0] for riga in righe_materie]
        materie_per_istituto = {str(istituto_attivo_id): materie_attive}

    elif isinstance(utente, models.Famiglia):
        righe_figli = (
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
                models.FamigliaStudente.famiglia_id == utente.id,
                models.Studente.istituto_id == models.FamigliaStudente.istituto_id,
            )
            .order_by(models.Studente.nome)
            .all()
        )
        istituti_mappa: dict[int, models.Istituto] = {}
        for studente, istituto in righe_figli:
            figli_associati.append(
                schemas.FiglioAssociatoOut(
                    id=studente.id,
                    nome=studente.nome,
                    email=studente.email,
                    istituto_id=studente.istituto_id,
                    classe=studente.classe,
                    profilo_dsa=studente.profilo_dsa,
                    onboarding_completato=studente.onboarding_completato,
                    risultato_onboarding=studente.risultato_onboarding,
                    configurazione_dsa=studente.configurazione_dsa,
                    configurazione_strumenti=studente.configurazione_strumenti,
                )
            )
            istituti_mappa.setdefault(istituto.id, istituto)

        istituti_collegati = list(istituti_mappa.values())
        if figli_associati:
            figlio_attivo_id = figli_associati[0].id
            istituto_attivo = istituti_mappa.get(figli_associati[0].istituto_id)

    return schemas.ProfiloUtenteResponse(
        id=utente.id,
        nome=utente.nome,
        email=email_attiva,
        ruolo=utente.ruolo,
        istituto_attivo=istituto_attivo,
        istituti_collegati=istituti_collegati,
        materie_attive=materie_attive,
        materie_per_istituto=materie_per_istituto,
        classe=classe,
        profilo_dsa=profilo_dsa,
        onboarding_completato=onboarding_completato,
        cadenza_riepilogo=cadenza_riepilogo,
        risultato_onboarding=risultato_onboarding,
        configurazione_dsa=configurazione_dsa,
        configurazione_strumenti=configurazione_strumenti,
        figli_associati=figli_associati,
        figlio_attivo_id=figlio_attivo_id,
    )


def ottieni_contesto_corrente(
    credenziali: HTTPAuthorizationCredentials = Depends(schema_bearer),
    db: Session = Depends(get_db),
) -> ContestoAutenticato:
    errore_auth = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token non valido o scaduto. Effettua nuovamente il login.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    payload = verifica_token_jwt(credenziali.credentials)
    if payload is None:
        raise errore_auth

    try:
        utente_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise errore_auth

    utente = db.query(models.Utente).filter(models.Utente.id == utente_id).first()
    if utente is None:
        raise errore_auth

    istituto_attivo_id = payload.get("istituto_id")
    email_attiva = utente.email

    if isinstance(utente, models.Docente):
        if istituto_attivo_id is None:
            istituto_attivo_id = utente.istituto_principale_id
        elif istituto_attivo_id != utente.istituto_principale_id:
            collegamento = (
                db.query(models.DocenteIstituto)
                .filter(
                    models.DocenteIstituto.docente_id == utente.id,
                    models.DocenteIstituto.istituto_id == istituto_attivo_id,
                )
                .first()
            )
            if collegamento is None:
                raise errore_auth
            email_attiva = collegamento.email_istituzionale
    elif isinstance(utente, models.Studente):
        istituto_attivo_id = utente.istituto_id
    else:
        istituto_attivo_id = None

    return ContestoAutenticato(
        utente=utente,
        email_attiva=email_attiva,
        istituto_attivo_id=istituto_attivo_id,
    )


@router.get(
    "/istituti/suggerimenti",
    response_model=list[schemas.IstitutoOut],
)
def suggerisci_istituti(
    q: str = Query(
        default="",
        description="Testo digitato nel campo e-mail o parte del dominio scolastico",
    ),
    db: Session = Depends(get_db),
):
    testo = q.strip().lower()
    dominio_parziale = testo.split("@")[-1].strip() if "@" in testo else testo

    query = db.query(models.Istituto)
    if dominio_parziale:
        query = query.filter(
            models.Istituto.dominio_email.ilike(f"%{dominio_parziale}%")
        )

    return query.order_by(models.Istituto.nome).limit(10).all()


@router.post("/login", response_model=schemas.LoginResponse)
def login(dati: schemas.LoginRequest, db: Session = Depends(get_db)):
    email_pulita = dati.email.strip().lower()
    utente = (
        db.query(models.Utente)
        .filter(models.Utente.email == email_pulita)
        .first()
    )
    istituto_attivo_id: int | None = None

    if utente is None:
        collegamento = (
            db.query(models.DocenteIstituto)
            .filter(models.DocenteIstituto.email_istituzionale == email_pulita)
            .first()
        )
        if collegamento is not None:
            utente = (
                db.query(models.Docente)
                .filter(models.Docente.id == collegamento.docente_id)
                .first()
            )
            istituto_attivo_id = collegamento.istituto_id

    if utente is None or not verifica_password(dati.password, utente.password_hash):
        raise HTTPException(
            status_code=401,
            detail="E-mail o password non validi.",
        )

    if isinstance(utente, models.Docente) and istituto_attivo_id is None:
        istituto_attivo_id = utente.istituto_principale_id
    elif isinstance(utente, models.Studente):
        istituto_attivo_id = utente.istituto_id

    if istituto_attivo_id is not None:
        istituto_attivo = (
            db.query(models.Istituto)
            .filter(models.Istituto.id == istituto_attivo_id)
            .first()
        )
        if "@" not in email_pulita or istituto_attivo is None:
            raise HTTPException(
                status_code=401,
                detail="E-mail o password non validi.",
            )
        dominio_email = email_pulita.split("@")[-1]
        if dominio_email != istituto_attivo.dominio_email.lower():
            raise HTTPException(
                status_code=403,
                detail="Il dominio e-mail non corrisponde all'istituto associato.",
            )

    profilo = _costruisci_profilo(
        utente=utente,
        email_attiva=email_pulita,
        istituto_attivo_id=istituto_attivo_id,
        db=db,
    )

    access_token = crea_token_jwt(
        {
            "sub": str(utente.id),
            "ruolo": utente.ruolo,
            "istituto_id": istituto_attivo_id,
        }
    )

    return schemas.LoginResponse(
        **profilo.model_dump(),
        access_token=access_token,
        token_type="bearer",
    )


@router.get("/me", response_model=schemas.ProfiloUtenteResponse)
def profilo_corrente(
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    return _costruisci_profilo(
        utente=contesto.utente,
        email_attiva=contesto.email_attiva,
        istituto_attivo_id=contesto.istituto_attivo_id,
        db=db,
    )