from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from .auth import ContestoAutenticato, _costruisci_profilo, ottieni_contesto_corrente

router = APIRouter(prefix="/studenti", tags=["Studenti e Preferenze DSA"])


@router.patch(
    "/me/onboarding",
    response_model=schemas.ProfiloUtenteResponse,
)
def aggiorna_onboarding_studente(
    dati: schemas.AggiornaOnboardingRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Studente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account studente.",
        )

    studente = contesto.utente
    studente.onboarding_completato = dati.onboarding_completato
    if dati.risultato_onboarding is not None:
        studente.risultato_onboarding = dict(dati.risultato_onboarding)

    db.commit()
    db.refresh(studente)

    return _costruisci_profilo(
        utente=studente,
        email_attiva=contesto.email_attiva,
        istituto_attivo_id=contesto.istituto_attivo_id,
        db=db,
    )


@router.patch(
    "/me/preferenze-dsa",
    response_model=schemas.ProfiloUtenteResponse,
)
def aggiorna_preferenze_dsa(
    dati: schemas.AggiornaPreferenzeDsaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Studente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account studente.",
        )

    if dati.configurazione_dsa is None and dati.configurazione_strumenti is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invia almeno una tra configurazione_dsa e configurazione_strumenti.",
        )

    studente = contesto.utente

    if dati.configurazione_dsa is not None:
        corrente_dsa = (
            dict(studente.configurazione_dsa)
            if isinstance(studente.configurazione_dsa, dict)
            else {}
        )
        # Creiamo un nuovo dict così SQLAlchemy rileva sempre la modifica su JSON
        studente.configurazione_dsa = {**corrente_dsa, **dati.configurazione_dsa}

    if dati.configurazione_strumenti is not None:
        corrente_strumenti = (
            dict(studente.configurazione_strumenti)
            if isinstance(studente.configurazione_strumenti, dict)
            else {}
        )
        studente.configurazione_strumenti = {
            **corrente_strumenti,
            **dati.configurazione_strumenti,
        }

    db.commit()
    db.refresh(studente)

    return _costruisci_profilo(
        utente=studente,
        email_attiva=contesto.email_attiva,
        istituto_attivo_id=contesto.istituto_attivo_id,
        db=db,
    )


@router.patch(
    "/me/cadenza-riepilogo",
    response_model=schemas.ProfiloUtenteResponse,
)
def aggiorna_cadenza_riepilogo(
    dati: schemas.AggiornaCadenzaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Studente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account studente.",
        )

    studente = contesto.utente
    studente.cadenza_riepilogo = dati.cadenza_riepilogo

    db.commit()
    db.refresh(studente)

    return _costruisci_profilo(
        utente=studente,
        email_attiva=contesto.email_attiva,
        istituto_attivo_id=contesto.istituto_attivo_id,
        db=db,
    )


@router.get(
    "/{studente_id}/preferenze-dsa",
    response_model=schemas.PreferenzeDsaOut,
)
def ottieni_preferenze_dsa_studente(
    studente_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    studente = (
        db.query(models.Studente)
        .filter(models.Studente.id == studente_id)
        .first()
    )

    if isinstance(contesto.utente, models.Studente):
        if contesto.utente.id != studente_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Puoi consultare solo le tue preferenze DSA.",
            )
    elif isinstance(contesto.utente, models.Docente):
        if studente is None or studente.istituto_id != contesto.istituto_attivo_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Studente non trovato nel tuo istituto attivo.",
            )
        associato = (
            db.query(models.IscrizioneGruppo.studente_id)
            .join(
                models.GruppoClasse,
                models.GruppoClasse.id == models.IscrizioneGruppo.gruppo_id,
            )
            .filter(
                models.GruppoClasse.istituto_id == contesto.istituto_attivo_id,
                models.GruppoClasse.docente_id == contesto.utente.id,
                models.IscrizioneGruppo.studente_id == studente.id,
            )
            .first()
            is not None
        )
        if not associato:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Puoi consultare le preferenze DSA solo degli studenti dei tuoi gruppi classe.",
            )
    elif isinstance(contesto.utente, models.Famiglia):
        collegamento = (
            db.query(models.FamigliaStudente)
            .filter(
                models.FamigliaStudente.famiglia_id == contesto.utente.id,
                models.FamigliaStudente.studente_id == studente_id,
            )
            .first()
        )
        if collegamento is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Questo studente non è collegato al tuo account famiglia.",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accesso non consentito.",
        )

    if studente is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Studente non trovato.",
        )

    return studente