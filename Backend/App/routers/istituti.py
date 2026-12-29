from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import crea_token_jwt
from .auth import (
    ContestoAutenticato,
    _costruisci_profilo,
    ottieni_classe_attiva_studente,
    ottieni_contesto_corrente,
)

router = APIRouter(prefix="/istituti", tags=["Istituti, Classi e Studenti"])


class AssociaDocenteClasseRequest(BaseModel):
    id_classe: int
    id_materia: int
    anno_scolastico: str = Field(default="2026/2027", min_length=9, max_length=9)


@router.get("", response_model=list[schemas.IstitutoOut])
def elenco_istituti(db: Session = Depends(get_db)):
    return db.query(models.Istituto).order_by(models.Istituto.nome).all()


@router.get("/indirizzi", response_model=list[schemas.IndirizzoOut])
def elenco_indirizzi_istituto(
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.istituto_attivo_id is None:
        return db.query(models.Indirizzo).order_by(models.Indirizzo.nome, models.Indirizzo.anno).all()
    return (
        db.query(models.Indirizzo)
        .join(
            models.IstitutoIndirizzo,
            models.IstitutoIndirizzo.id_indirizzo == models.Indirizzo.id,
        )
        .filter(models.IstitutoIndirizzo.id_istituto == contesto.istituto_attivo_id)
        .order_by(models.Indirizzo.nome, models.Indirizzo.anno)
        .all()
    )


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
    if contesto.ruolo != "docente" or contesto.docente is None or contesto.utente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )

    docente = contesto.docente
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
        istituto.id == docente.id_istituto
        or db.query(models.DocenteIstituto)
        .filter(
            models.DocenteIstituto.id_docente == docente.id,
            models.DocenteIstituto.id_istituto == istituto.id,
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
        db.query(models.Utente)
        .filter(func.lower(models.Utente.email) == email_pulita)
        .first()
        is not None
        or db.query(models.DocenteIstituto)
        .filter(func.lower(models.DocenteIstituto.email_istituzionale) == email_pulita)
        .first()
        is not None
    )
    if email_occupata:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Questa e-mail istituzionale è già associata a un altro account.",
        )

    materie_trovate: list[models.Materia] = []
    if dati.materie:
        nomi_lower = {m.strip().lower() for m in dati.materie if m.strip()}
        if nomi_lower:
            materie_trovate = (
                db.query(models.Materia)
                .filter(
                    func.lower(models.Materia.nome).in_(nomi_lower)
                    | func.lower(models.Materia.codice).in_(nomi_lower)
                )
                .all()
            )
    if not materie_trovate:
        # Riprende le materie già insegnate dal docente nel suo istituto principale
        materie_trovate = (
            db.query(models.Materia)
            .join(models.DocenteMateria, models.DocenteMateria.id_materia == models.Materia.id)
            .filter(models.DocenteMateria.id_docente == docente.id)
            .distinct()
            .all()
        )

    try:
        db.add(
            models.DocenteIstituto(
                id_docente=docente.id,
                id_istituto=istituto.id,
                email_istituzionale=email_pulita,
            )
        )
        for mat in materie_trovate:
            esiste = (
                db.query(models.DocenteMateria)
                .filter_by(
                    id_docente=docente.id,
                    id_materia=mat.id,
                    id_istituto=istituto.id,
                )
                .first()
            )
            if esiste is None:
                db.add(
                    models.DocenteMateria(
                        id_docente=docente.id,
                        id_materia=mat.id,
                        id_istituto=istituto.id,
                    )
                )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Impossibile completare il collegamento: dati già presenti.",
        )

    nuovo_contesto = ContestoAutenticato(
        ruolo="docente",
        email_attiva=email_pulita,
        istituto_attivo_id=istituto.id,
        utente=contesto.utente,
        docente=docente,
    )
    profilo = _costruisci_profilo(contesto=nuovo_contesto, db=db)
    access_token = crea_token_jwt(
        {
            "sub": str(docente.id),
            "ruolo": "docente",
            "istituto_id": istituto.id,
        }
    )

    return schemas.LoginResponse(
        **profilo.model_dump(),
        access_token=access_token,
        token_type="bearer",
    )


@router.post("/cambia-attivo", response_model=schemas.LoginResponse)
def cambia_istituto_attivo(
    dati: schemas.CambiaIstitutoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "docente" or contesto.docente is None or contesto.utente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )

    docente = contesto.docente
    if dati.istituto_id == docente.id_istituto:
        email_attiva = contesto.utente.email
    else:
        collegamento = (
            db.query(models.DocenteIstituto)
            .filter(
                models.DocenteIstituto.id_docente == docente.id,
                models.DocenteIstituto.id_istituto == dati.istituto_id,
            )
            .first()
        )
        if collegamento is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Non risulti associato a questo istituto.",
            )
        email_attiva = collegamento.email_istituzionale

    nuovo_contesto = ContestoAutenticato(
        ruolo="docente",
        email_attiva=email_attiva,
        istituto_attivo_id=dati.istituto_id,
        utente=contesto.utente,
        docente=docente,
    )
    profilo = _costruisci_profilo(contesto=nuovo_contesto, db=db)
    access_token = crea_token_jwt(
        {
            "sub": str(docente.id),
            "ruolo": "docente",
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
    if contesto.ruolo not in {"docente", "studente"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accesso riservato agli account scolastici.",
        )

    righe = (
        db.query(models.Classe.nome)
        .filter(
            models.Classe.id_istituto == contesto.istituto_attivo_id,
            models.Classe.attivo.is_(True),
        )
        .distinct()
        .order_by(models.Classe.nome)
        .all()
    )
    return [riga[0] for riga in righe]


@router.get("/classi/dettaglio", response_model=list[schemas.ClasseOut])
def elenco_classi_dettaglio(
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo not in {"docente", "studente"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accesso riservato agli account scolastici.",
        )
    righe = (
        db.query(models.Classe, models.Indirizzo.nome)
        .join(models.Indirizzo, models.Indirizzo.id == models.Classe.id_indirizzo)
        .filter(
            models.Classe.id_istituto == contesto.istituto_attivo_id,
            models.Classe.attivo.is_(True),
        )
        .order_by(models.Classe.nome, models.Classe.anno)
        .all()
    )
    return [
        schemas.ClasseOut(
            id=c.id,
            id_istituto=c.id_istituto,
            id_indirizzo=c.id_indirizzo,
            indirizzo_nome=ind_nome,
            nome=c.nome,
            anno=c.anno,
            anno_scolastico=c.anno_scolastico,
            attivo=bool(c.attivo),
        )
        for c, ind_nome in righe
    ]


@router.post("/docente-classe", status_code=status.HTTP_201_CREATED)
def associa_docente_a_classe(
    dati: AssociaDocenteClasseRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    """Associa il docente a una classe/materia.

    I trigger PostgreSQL (`trg_docente_classe_crea_gruppi`) creano subito:
    - il gruppo classe e la relativa conversazione di gruppo;
    - un gruppo privato mono-studente (`is_privato = TRUE`) e la relativa
      conversazione privata per ciascuno studente attivo della classe.
    """
    if contesto.ruolo != "docente" or contesto.docente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )

    classe = (
        db.query(models.Classe)
        .filter(
            models.Classe.id == dati.id_classe,
            models.Classe.id_istituto == contesto.istituto_attivo_id,
        )
        .first()
    )
    if classe is None:
        raise HTTPException(status_code=404, detail="Classe non trovata nell'istituto attivo.")

    materia = db.query(models.Materia).filter(models.Materia.id == dati.id_materia).first()
    if materia is None:
        raise HTTPException(status_code=404, detail="Materia non trovata.")

    esistente = (
        db.query(models.DocenteClasse)
        .filter_by(
            id_docente=contesto.docente.id,
            id_classe=classe.id,
            id_materia=materia.id,
            anno_scolastico=dati.anno_scolastico,
        )
        .first()
    )
    if esistente is not None:
        esistente.attivo = True
        db.commit()
        return {"id": esistente.id, "stato": "aggiornato"}

    riga = models.DocenteClasse(
        id_docente=contesto.docente.id,
        id_classe=classe.id,
        id_materia=materia.id,
        anno_scolastico=dati.anno_scolastico,
        attivo=True,
    )
    db.add(riga)
    db.commit()
    db.refresh(riga)
    return {"id": riga.id, "stato": "creato"}


@router.delete("/classi/{classe_id}", status_code=status.HTTP_204_NO_CONTENT)
def elimina_classe(
    classe_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "docente" or contesto.docente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )

    classe = (
        db.query(models.Classe)
        .filter(
            models.Classe.id == classe_id,
            models.Classe.id_istituto == contesto.istituto_attivo_id,
        )
        .first()
    )
    if classe is None:
        raise HTTPException(status_code=404, detail="Classe non trovata nell'istituto attivo.")

    # Rimuove eventuali gruppi associati a questa classe del docente o imposta id_classe = None via FK
    db.delete(classe)
    db.commit()


@router.delete(
    "/classi/{classe_id}/studenti/{studente_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def rimuovi_studente_da_classe(
    classe_id: int,
    studente_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "docente" or contesto.docente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )

    classe = (
        db.query(models.Classe)
        .filter(
            models.Classe.id == classe_id,
            models.Classe.id_istituto == contesto.istituto_attivo_id,
        )
        .first()
    )
    if classe is None:
        raise HTTPException(status_code=404, detail="Classe non trovata nell'istituto attivo.")

    db.query(models.StudenteClasse).filter_by(
        id_classe=classe.id, id_studente=studente_id
    ).delete()

    # Rimuove lo studente anche dai gruppi collegati a questa classe
    gruppi_ids = [
        r[0]
        for r in db.query(models.Gruppo.id)
        .filter_by(id_classe=classe.id, id_istituto=contesto.istituto_attivo_id)
        .all()
    ]
    if gruppi_ids:
        db.query(models.GruppoStudente).filter(
            models.GruppoStudente.id_gruppo.in_(gruppi_ids),
            models.GruppoStudente.id_studente == studente_id,
        ).delete(synchronize_session=False)

    db.commit()


@router.get("/studenti", response_model=list[schemas.StudenteClasseOut])
def elenco_studenti_istituto_attivo(
    classe: str | None = Query(
        default=None,
        description="Filtro facoltativo per classe (es. 2A)",
    ),
    materia: str | None = Query(
        default=None,
        description="Filtra solo gli studenti a cui il docente insegna questa materia (nome o codice)",
    ),
    solo_miei_studenti: bool = Query(
        default=False,
        description="Se true, restituisce solo gli studenti delle classi assegnate al docente",
    ),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "docente" or contesto.docente is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accesso riservato agli account docente.",
        )

    q = (
        db.query(models.Studente, models.Utente)
        .join(models.Utente, models.Utente.id == models.Studente.id)
        .filter(models.Studente.id_istituto == contesto.istituto_attivo_id)
    )

    materia_pulita = materia.strip() if materia and materia.strip() else None
    if materia_pulita or solo_miei_studenti:
        id_classi_q = (
            db.query(models.DocenteClasse.id_classe)
            .join(models.Classe, models.Classe.id == models.DocenteClasse.id_classe)
            .filter(
                models.DocenteClasse.id_docente == contesto.docente.id,
                models.DocenteClasse.attivo.is_(True),
                models.Classe.id_istituto == contesto.istituto_attivo_id,
                models.Classe.attivo.is_(True),
            )
        )
        if materia_pulita:
            if materia_pulita.isdigit():
                id_classi_q = id_classi_q.filter(
                    models.DocenteClasse.id_materia == int(materia_pulita)
                )
            else:
                mat_row = (
                    db.query(models.Materia)
                    .filter(
                        (func.lower(models.Materia.nome) == materia_pulita.lower())
                        | (func.lower(models.Materia.codice) == materia_pulita.lower())
                    )
                    .first()
                )
                if mat_row is None:
                    return []
                id_classi_q = id_classi_q.filter(
                    models.DocenteClasse.id_materia == mat_row.id
                )

        classi_ids = [r[0] for r in id_classi_q.distinct().all()]
        if not classi_ids:
            return []

        studenti_ids_q = (
            db.query(models.StudenteClasse.id_studente)
            .filter(
                models.StudenteClasse.id_classe.in_(classi_ids),
                models.StudenteClasse.attivo.is_(True),
            )
            .distinct()
        )
        studenti_ids = [r[0] for r in studenti_ids_q.all()]
        if not studenti_ids:
            return []
        q = q.filter(models.Studente.id.in_(studenti_ids))

    righe = q.order_by(models.Utente.nome).all()

    classe_norm = classe.strip().upper() if classe and classe.strip() else None
    risultati: list[schemas.StudenteClasseOut] = []
    for stu, u in righe:
        cls_nome = ottieni_classe_attiva_studente(db, stu.id) or ""
        if classe_norm and cls_nome.upper() != classe_norm:
            continue
        risultati.append(
            schemas.StudenteClasseOut(
                id=stu.id,
                nome=u.nome,
                email=u.email,
                istituto_id=stu.id_istituto,
                classe=cls_nome,
                profilo_dsa=bool(stu.profilo_dsa),
                onboarding_completato=bool(stu.onboarding_completato),
            )
        )
    return risultati
