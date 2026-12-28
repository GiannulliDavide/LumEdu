from dataclasses import dataclass

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import crea_token_jwt, verifica_password, verifica_token_jwt

router = APIRouter(prefix="/auth", tags=["Autenticazione e Istituti"])
schema_bearer = HTTPBearer()


@dataclass
class ContestoAutenticato:
    ruolo: str
    email_attiva: str
    istituto_attivo_id: int | None
    utente: models.Utente | None = None
    docente: models.Docente | None = None
    studente: models.Studente | None = None
    famiglia: models.Famiglia | None = None

    @property
    def id_soggetto(self) -> int:
        if self.utente is not None:
            return self.utente.id
        if self.famiglia is not None:
            return self.famiglia.id
        raise RuntimeError("Contesto autenticato privo di utente o famiglia.")

    @property
    def nome_soggetto(self) -> str:
        if self.utente is not None:
            return self.utente.nome
        if self.famiglia is not None:
            return self.famiglia.nome
        return ""


def ottieni_classe_attiva_studente(db: Session, id_studente: int) -> str | None:
    riga = (
        db.query(models.Classe.nome)
        .join(
            models.StudenteClasse,
            models.StudenteClasse.id_classe == models.Classe.id,
        )
        .filter(
            models.StudenteClasse.id_studente == id_studente,
            models.StudenteClasse.attivo.is_(True),
        )
        .order_by(models.StudenteClasse.data_inizio.desc(), models.Classe.id.desc())
        .first()
    )
    return riga[0] if riga else None


def preferenze_row_to_dicts(
    pref: models.PreferenzeStrumentiStudente | None,
) -> tuple[dict | None, dict | None]:
    if pref is None:
        return None, None
    config_dsa = {
        "tema": pref.tema,
        "tipoFont": pref.tipo_font,
        "dimensioneTesto": float(pref.dimensione_testo),
        "spaziaturaLettere": float(pref.spaziatura_lettere),
        "spaziaturaParole": float(pref.spaziatura_parole),
        "interlinea": float(pref.interlinea),
        "bordiAltoContrasto": bool(pref.bordi_alto_contrasto),
        "righelloAttivo": bool(pref.evidenziazione_riga_attiva),
        "supportoNumericoAttivo": bool(pref.linea_dei_numeri_attiva),
        "tolleranzaOrtografica": bool(pref.tolleranza_ortografica_attiva),
        "sintesiVocaleAutomatica": bool(pref.sintesi_vocale_attiva),
        "dettaturaAttiva": bool(pref.dettatura_vocale_attiva),
        "fontAltaLeggibilita": bool(pref.font_alta_leggibilita),
        "spaziaturaAumentata": bool(pref.spaziatura_aumentata),
        "mappaConcettualeRapida": bool(pref.mappa_concettuale_rapida),
        "calcolatriceSupporto": bool(pref.calcolatrice_supporto),
        "modalitaTestoSemplificato": bool(pref.modalita_testo_semplificato),
    }
    config_strumenti = {
        "fontAltaLeggibilita": bool(pref.font_alta_leggibilita),
        "spaziaturaAumentata": bool(pref.spaziatura_aumentata),
        "sintesiVocaleAttiva": bool(pref.sintesi_vocale_attiva),
        "dettaturaVocaleAttiva": bool(pref.dettatura_vocale_attiva),
        "evidenziazioneRigaAttiva": bool(pref.evidenziazione_riga_attiva),
        "mappaConcettualeRapida": bool(pref.mappa_concettuale_rapida),
        "lineaDeiNumeriAttiva": bool(pref.linea_dei_numeri_attiva),
        "calcolatriceSupporto": bool(pref.calcolatrice_supporto),
        "tolleranzaOrtograficaAttiva": bool(pref.tolleranza_ortografica_attiva),
        "modalitaTestoSemplificato": bool(pref.modalita_testo_semplificato),
    }
    return config_dsa, config_strumenti


def _costruisci_profilo(
    contesto: ContestoAutenticato,
    db: Session,
) -> schemas.ProfiloUtenteResponse:
    istituto_attivo: models.Istituto | None = None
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

    if contesto.ruolo == "docente" and contesto.docente is not None:
        docente = contesto.docente
        ist_id = contesto.istituto_attivo_id or docente.id_istituto

        secondari = (
            db.query(models.DocenteIstituto)
            .filter(models.DocenteIstituto.id_docente == docente.id)
            .all()
        )
        ids_istituti = {docente.id_istituto} | {r.id_istituto for r in secondari}
        righe_istituti = (
            db.query(models.Istituto)
            .filter(models.Istituto.id.in_(ids_istituti))
            .order_by(models.Istituto.nome)
            .all()
        )
        istituti_collegati = sorted(
            righe_istituti,
            key=lambda ist: (ist.id != docente.id_istituto, ist.nome),
        )
        istituto_attivo = next(
            (ist for ist in istituti_collegati if ist.id == ist_id),
            None,
        )

        righe_materie = (
            db.query(models.DocenteMateria.id_istituto, models.Materia.nome)
            .join(models.Materia, models.Materia.id == models.DocenteMateria.id_materia)
            .filter(models.DocenteMateria.id_docente == docente.id)
            .order_by(models.Materia.nome)
            .all()
        )
        for riga_ist_id, mat_nome in righe_materie:
            chiave = str(riga_ist_id)
            materie_per_istituto.setdefault(chiave, []).append(mat_nome)
        materie_attive = materie_per_istituto.get(str(ist_id), [])

    elif contesto.ruolo == "studente" and contesto.studente is not None:
        studente = contesto.studente
        ist_id = studente.id_istituto
        classe = ottieni_classe_attiva_studente(db, studente.id)
        profilo_dsa = bool(studente.profilo_dsa)
        onboarding_completato = bool(studente.onboarding_completato)
        cadenza_riepilogo = studente.cadenza_riepilogo
        risultato_onboarding = studente.risultato_onboarding

        pref = (
            db.query(models.PreferenzeStrumentiStudente)
            .filter(models.PreferenzeStrumentiStudente.id_studente == studente.id)
            .first()
        )
        pref_dsa, pref_str = preferenze_row_to_dicts(pref)
        configurazione_dsa = pref_dsa or studente.configurazione_dsa
        configurazione_strumenti = pref_str or studente.configurazione_strumenti

        istituto_attivo = (
            db.query(models.Istituto).filter(models.Istituto.id == ist_id).first()
        )
        if istituto_attivo is not None:
            istituti_collegati = [istituto_attivo]

        righe_materie = (
            db.query(models.Materia.nome)
            .join(models.Gruppo, models.Gruppo.id_materia == models.Materia.id)
            .join(models.GruppoStudente, models.GruppoStudente.id_gruppo == models.Gruppo.id)
            .filter(
                models.GruppoStudente.id_studente == studente.id,
                models.Gruppo.is_privato.is_(False),
            )
            .distinct()
            .order_by(models.Materia.nome)
            .all()
        )
        if not righe_materie:
            righe_materie = (
                db.query(models.Materia.nome)
                .join(models.DocenteMateria, models.DocenteMateria.id_materia == models.Materia.id)
                .filter(models.DocenteMateria.id_istituto == ist_id)
                .distinct()
                .order_by(models.Materia.nome)
                .all()
            )
        materie_attive = [r[0] for r in righe_materie]
        materie_per_istituto = {str(ist_id): materie_attive}

    elif contesto.ruolo == "famiglia" and contesto.famiglia is not None:
        famiglia = contesto.famiglia
        righe_figli = (
            db.query(models.Studente, models.Utente, models.Istituto)
            .join(models.Utente, models.Utente.id == models.Studente.id)
            .join(
                models.StudenteFamiglia,
                models.StudenteFamiglia.id_studente == models.Studente.id,
            )
            .join(models.Istituto, models.Istituto.id == models.Studente.id_istituto)
            .filter(models.StudenteFamiglia.id_famiglia == famiglia.id)
            .order_by(models.Utente.nome)
            .all()
        )
        istituti_mappa: dict[int, models.Istituto] = {}
        for studente, utente_stu, istituto in righe_figli:
            pref = (
                db.query(models.PreferenzeStrumentiStudente)
                .filter(models.PreferenzeStrumentiStudente.id_studente == studente.id)
                .first()
            )
            pref_dsa, pref_str = preferenze_row_to_dicts(pref)
            figli_associati.append(
                schemas.FiglioAssociatoOut(
                    id=studente.id,
                    nome=utente_stu.nome,
                    email=utente_stu.email,
                    istituto_id=studente.id_istituto,
                    classe=ottieni_classe_attiva_studente(db, studente.id) or "",
                    profilo_dsa=bool(studente.profilo_dsa),
                    onboarding_completato=bool(studente.onboarding_completato),
                    risultato_onboarding=studente.risultato_onboarding,
                    configurazione_dsa=pref_dsa or studente.configurazione_dsa,
                    configurazione_strumenti=pref_str or studente.configurazione_strumenti,
                )
            )
            istituti_mappa.setdefault(istituto.id, istituto)

        istituti_collegati = list(istituti_mappa.values())
        if figli_associati:
            figlio_attivo_id = figli_associati[0].id
            istituto_attivo = istituti_mappa.get(figli_associati[0].istituto_id)

    return schemas.ProfiloUtenteResponse(
        id=contesto.id_soggetto,
        nome=contesto.nome_soggetto,
        email=contesto.email_attiva,
        ruolo=contesto.ruolo,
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

    ruolo = payload.get("ruolo")
    try:
        soggetto_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise errore_auth

    if ruolo == "famiglia":
        famiglia = (
            db.query(models.Famiglia).filter(models.Famiglia.id == soggetto_id).first()
        )
        if famiglia is None:
            raise errore_auth
        return ContestoAutenticato(
            ruolo="famiglia",
            email_attiva=famiglia.email,
            istituto_attivo_id=None,
            famiglia=famiglia,
        )

    utente = db.query(models.Utente).filter(models.Utente.id == soggetto_id).first()
    if utente is None or utente.ruolo not in {"studente", "docente"}:
        raise errore_auth

    istituto_attivo_id = payload.get("istituto_id")
    email_attiva = utente.email

    if utente.ruolo == "docente":
        docente = db.query(models.Docente).filter(models.Docente.id == utente.id).first()
        if docente is None:
            raise errore_auth
        if istituto_attivo_id is None:
            istituto_attivo_id = docente.id_istituto
        elif istituto_attivo_id != docente.id_istituto:
            collegamento = (
                db.query(models.DocenteIstituto)
                .filter(
                    models.DocenteIstituto.id_docente == docente.id,
                    models.DocenteIstituto.id_istituto == istituto_attivo_id,
                )
                .first()
            )
            if collegamento is None:
                raise errore_auth
            email_attiva = collegamento.email_istituzionale
        return ContestoAutenticato(
            ruolo="docente",
            email_attiva=email_attiva,
            istituto_attivo_id=istituto_attivo_id,
            utente=utente,
            docente=docente,
        )

    studente = db.query(models.Studente).filter(models.Studente.id == utente.id).first()
    if studente is None:
        raise errore_auth
    return ContestoAutenticato(
        ruolo="studente",
        email_attiva=email_attiva,
        istituto_attivo_id=studente.id_istituto,
        utente=utente,
        studente=studente,
    )


@router.get("/istituti", response_model=list[schemas.IstitutoOut])
def elenco_istituti(db: Session = Depends(get_db)):
    return db.query(models.Istituto).order_by(models.Istituto.nome).all()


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
            or_(
                models.Istituto.dominio_email.ilike(f"%{dominio_parziale}%"),
                models.Istituto.nome.ilike(f"%{dominio_parziale}%"),
                models.Istituto.citta.ilike(f"%{dominio_parziale}%"),
            )
        )

    return query.order_by(models.Istituto.nome).limit(10).all()


@router.get(
    "/contatti/suggerimenti",
    response_model=list[schemas.ContattoSuggeritoOut],
)
def suggerisci_contatti_istituzionali(
    q: str = Query(default=""),
    ruolo: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    testo = q.strip().lower()
    query = db.query(models.Utente, models.Istituto).join(
        models.Istituto,
        models.Istituto.id == models.Utente.id_istituto,
    )
    if ruolo in {"studente", "docente"}:
        query = query.filter(models.Utente.ruolo == ruolo)
    if testo:
        query = query.filter(
            or_(
                models.Utente.email.ilike(f"%{testo}%"),
                models.Utente.nome.ilike(f"%{testo}%"),
                models.Istituto.nome.ilike(f"%{testo}%"),
                models.Istituto.citta.ilike(f"%{testo}%"),
                models.Istituto.dominio_email.ilike(f"%{testo}%"),
            )
        )

    righe = query.order_by(models.Utente.nome).limit(12).all()
    risultati = [
        schemas.ContattoSuggeritoOut(
            email=u.email,
            nome=u.nome,
            ruolo=u.ruolo,
            istituto=ist,
        )
        for u, ist in righe
    ]
    return risultati


@router.post("/login", response_model=schemas.LoginResponse)
def login(dati: schemas.LoginRequest, db: Session = Depends(get_db)):
    email_pulita = dati.email.strip().lower()

    # 1. Cerca prima tra gli account scolastici (docente / studente)
    utente = (
        db.query(models.Utente)
        .filter(func.lower(models.Utente.email) == email_pulita)
        .first()
    )
    istituto_attivo_id: int | None = None

    if utente is None:
        collegamento = (
            db.query(models.DocenteIstituto)
            .filter(func.lower(models.DocenteIstituto.email_istituzionale) == email_pulita)
            .first()
        )
        if collegamento is not None:
            utente = (
                db.query(models.Utente)
                .filter(models.Utente.id == collegamento.id_docente)
                .first()
            )
            istituto_attivo_id = collegamento.id_istituto

    if utente is not None:
        if not verifica_password(dati.password, utente.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="E-mail o password non validi.",
            )

        if utente.ruolo == "docente":
            docente = (
                db.query(models.Docente)
                .filter(models.Docente.id == utente.id)
                .first()
            )
            if docente is None:
                raise HTTPException(status_code=401, detail="Profilo docente non trovato.")
            if istituto_attivo_id is None:
                istituto_attivo_id = docente.id_istituto
            contesto = ContestoAutenticato(
                ruolo="docente",
                email_attiva=email_pulita,
                istituto_attivo_id=istituto_attivo_id,
                utente=utente,
                docente=docente,
            )
        else:
            studente = (
                db.query(models.Studente)
                .filter(models.Studente.id == utente.id)
                .first()
            )
            if studente is None:
                raise HTTPException(status_code=401, detail="Profilo studente non trovato.")
            istituto_attivo_id = studente.id_istituto
            contesto = ContestoAutenticato(
                ruolo="studente",
                email_attiva=email_pulita,
                istituto_attivo_id=istituto_attivo_id,
                utente=utente,
                studente=studente,
            )

        istituto_attivo = (
            db.query(models.Istituto)
            .filter(models.Istituto.id == istituto_attivo_id)
            .first()
        )
        if istituto_attivo is None or "@" not in email_pulita:
            raise HTTPException(status_code=401, detail="Istituto non valido.")
        dominio_email = email_pulita.split("@")[-1]
        if dominio_email != istituto_attivo.dominio_email.lower():
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Il dominio e-mail non corrisponde all'istituto associato.",
            )

        profilo = _costruisci_profilo(contesto=contesto, db=db)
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

    # 2. Altrimenti cerca nella tabella dedicata `famiglia`
    famiglia = (
        db.query(models.Famiglia)
        .filter(func.lower(models.Famiglia.email) == email_pulita)
        .first()
    )
    if famiglia is None or not verifica_password(dati.password, famiglia.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-mail o password non validi.",
        )

    contesto_fam = ContestoAutenticato(
        ruolo="famiglia",
        email_attiva=famiglia.email,
        istituto_attivo_id=None,
        famiglia=famiglia,
    )
    profilo = _costruisci_profilo(contesto=contesto_fam, db=db)
    access_token = crea_token_jwt(
        {
            "sub": str(famiglia.id),
            "ruolo": "famiglia",
            "istituto_id": None,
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
    return _costruisci_profilo(contesto=contesto, db=db)
