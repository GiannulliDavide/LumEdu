from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from .auth import (
    ContestoAutenticato,
    _costruisci_profilo,
    ottieni_classe_attiva_studente,
    ottieni_contesto_corrente,
    preferenze_row_to_dicts,
)

router = APIRouter(prefix="/studenti", tags=["Studenti e Preferenze DSA"])


def _assicura_preferenze_row(
    db: Session,
    id_studente: int,
) -> models.PreferenzeStrumentiStudente:
    pref = (
        db.query(models.PreferenzeStrumentiStudente)
        .filter_by(id_studente=id_studente)
        .first()
    )
    if pref is None:
        pref = models.PreferenzeStrumentiStudente(id_studente=id_studente)
        db.add(pref)
        db.flush()
    return pref


def _applica_dict_a_preferenze(
    pref: models.PreferenzeStrumentiStudente,
    dsa_dict: dict | None,
    str_dict: dict | None,
) -> None:
    d = dsa_dict or {}
    s = str_dict or {}

    if d.get("tema") in {"crema", "azzurro", "grigio"}:
        pref.tema = d["tema"]
    if d.get("tipoFont") in {"sans", "mono"}:
        pref.tipo_font = d["tipoFont"]
    if isinstance(d.get("dimensioneTesto"), (int, float)):
        pref.dimensione_testo = max(14.0, min(28.0, float(d["dimensioneTesto"])))
    if isinstance(d.get("spaziaturaLettere"), (int, float)):
        pref.spaziatura_lettere = max(0.0, min(0.4, float(d["spaziaturaLettere"])))
    if isinstance(d.get("spaziaturaParole"), (int, float)):
        pref.spaziatura_parole = max(0.0, min(0.8, float(d["spaziaturaParole"])))
    if isinstance(d.get("interlinea"), (int, float)):
        pref.interlinea = max(1.0, min(3.0, float(d["interlinea"])))
    if isinstance(d.get("bordiAltoContrasto"), bool):
        pref.bordi_alto_contrasto = d["bordiAltoContrasto"]

    mappa_bool = [
        ("fontAltaLeggibilita", "font_alta_leggibilita"),
        ("spaziaturaAumentata", "spaziatura_aumentata"),
        ("sintesiVocaleAttiva", "sintesi_vocale_attiva"),
        ("sintesiVocaleAutomatica", "sintesi_vocale_attiva"),
        ("dettaturaVocaleAttiva", "dettatura_vocale_attiva"),
        ("dettaturaAttiva", "dettatura_vocale_attiva"),
        ("evidenziazioneRigaAttiva", "evidenziazione_riga_attiva"),
        ("righelloAttivo", "evidenziazione_riga_attiva"),
        ("mappaConcettualeRapida", "mappa_concettuale_rapida"),
        ("lineaDeiNumeriAttiva", "linea_dei_numeri_attiva"),
        ("supportoNumericoAttivo", "linea_dei_numeri_attiva"),
        ("calcolatriceSupporto", "calcolatrice_supporto"),
        ("tolleranzaOrtograficaAttiva", "tolleranza_ortografica_attiva"),
        ("tolleranzaOrtografica", "tolleranza_ortografica_attiva"),
        ("modalitaTestoSemplificato", "modalita_testo_semplificato"),
    ]
    for sorgente in (d, s):
        for chiave_json, colonna in mappa_bool:
            if isinstance(sorgente.get(chiave_json), bool):
                setattr(pref, colonna, sorgente[chiave_json])


@router.patch(
    "/me/onboarding",
    response_model=schemas.ProfiloUtenteResponse,
)
def aggiorna_onboarding_studente(
    dati: schemas.AggiornaOnboardingRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "studente" or contesto.studente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account studente.",
        )

    studente = contesto.studente
    studente.onboarding_completato = dati.onboarding_completato
    if dati.risultato_onboarding is not None:
        studente.risultato_onboarding = dict(dati.risultato_onboarding)

    db.commit()
    db.refresh(studente)
    return _costruisci_profilo(contesto=contesto, db=db)


@router.patch(
    "/me/preferenze-dsa",
    response_model=schemas.ProfiloUtenteResponse,
)
def aggiorna_preferenze_dsa(
    dati: schemas.AggiornaPreferenzeDsaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "studente" or contesto.studente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account studente.",
        )

    if dati.configurazione_dsa is None and dati.configurazione_strumenti is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invia almeno una tra configurazione_dsa e configurazione_strumenti.",
        )

    studente = contesto.studente
    pref = _assicura_preferenze_row(db, studente.id)
    _applica_dict_a_preferenze(pref, dati.configurazione_dsa, dati.configurazione_strumenti)
    pref_dsa, pref_str = preferenze_row_to_dicts(pref)

    if pref_dsa is not None:
        studente.configurazione_dsa = pref_dsa
    if pref_str is not None:
        studente.configurazione_strumenti = pref_str

    db.commit()
    db.refresh(studente)
    return _costruisci_profilo(contesto=contesto, db=db)


@router.patch(
    "/me/cadenza-riepilogo",
    response_model=schemas.ProfiloUtenteResponse,
)
def aggiorna_cadenza_riepilogo(
    dati: schemas.AggiornaCadenzaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "studente" or contesto.studente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account studente.",
        )

    studente = contesto.studente
    studente.cadenza_riepilogo = dati.cadenza_riepilogo
    db.commit()
    db.refresh(studente)
    return _costruisci_profilo(contesto=contesto, db=db)


@router.get(
    "/{studente_id}/preferenze-dsa",
    response_model=schemas.PreferenzeDsaOut,
)
def ottieni_preferenze_dsa_studente(
    studente_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    studente = db.query(models.Studente).filter_by(id=studente_id).first()
    utente_stu = db.query(models.Utente).filter_by(id=studente_id).first()

    if contesto.ruolo == "studente":
        if contesto.id_soggetto != studente_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Puoi consultare solo le tue preferenze DSA.",
            )
    elif contesto.ruolo == "docente":
        if studente is None or studente.id_istituto != contesto.istituto_attivo_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Studente non trovato nel tuo istituto attivo.",
            )
        associato = (
            db.query(models.GruppoStudente.id_studente)
            .join(models.Gruppo, models.Gruppo.id == models.GruppoStudente.id_gruppo)
            .filter(
                models.Gruppo.id_istituto == contesto.istituto_attivo_id,
                models.Gruppo.id_docente == contesto.id_soggetto,
                models.GruppoStudente.id_studente == studente.id,
            )
            .first()
            is not None
        )
        if not associato:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Puoi consultare le preferenze DSA solo degli studenti dei tuoi gruppi.",
            )
    elif contesto.ruolo == "famiglia":
        collegamento = (
            db.query(models.StudenteFamiglia)
            .filter_by(id_famiglia=contesto.id_soggetto, id_studente=studente_id)
            .first()
        )
        if collegamento is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Questo studente non è collegato al tuo account famiglia.",
            )
    else:
        raise HTTPException(status_code=403, detail="Accesso non consentito.")

    if studente is None or utente_stu is None:
        raise HTTPException(status_code=404, detail="Studente non trovato.")

    pref = (
        db.query(models.PreferenzeStrumentiStudente)
        .filter_by(id_studente=studente.id)
        .first()
    )
    pref_dsa, pref_str = preferenze_row_to_dicts(pref)

    return schemas.PreferenzeDsaOut(
        id=studente.id,
        nome=utente_stu.nome,
        classe=ottieni_classe_attiva_studente(db, studente.id) or "",
        istituto_id=studente.id_istituto,
        profilo_dsa=bool(studente.profilo_dsa),
        onboarding_completato=bool(studente.onboarding_completato),
        cadenza_riepilogo=studente.cadenza_riepilogo,
        risultato_onboarding=studente.risultato_onboarding,
        configurazione_dsa=pref_dsa or studente.configurazione_dsa,
        configurazione_strumenti=pref_str or studente.configurazione_strumenti,
    )
