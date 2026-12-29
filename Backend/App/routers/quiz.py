from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from ..services.ortografia import valuta_risposta_testuale
from .auth import ContestoAutenticato, ottieni_contesto_corrente

router = APIRouter(tags=["Domande, Quiz e Valutazioni"])

TipoDomandaDB = Literal[
    "risposta_multipla",
    "risposta_aperta",
    "correzione_docente",
    "numerica",
]


class DomandaIn(BaseModel):
    tipo: TipoDomandaDB
    ordine: int = Field(default=1, ge=1)
    domanda: str = Field(min_length=1)
    soluzione: str | None = None
    opzioni: list[str] | None = None
    punti_max: float = Field(default=10.0, ge=0.0)
    spiegazione: str | None = None
    tolleranza_ortografica: bool = False


class DomandaOut(BaseModel):
    id: int
    tipo: str
    id_quiz: int
    ordine: int
    domanda: str
    soluzione: str | None = None
    opzioni: list[str] | None = None
    punti_max: float
    spiegazione: str | None = None
    tolleranza_ortografica: bool


class QuizOut(BaseModel):
    id: int
    id_docente: int
    docente_nome: str
    id_materia: int
    materia_codice: str
    materia_nome: str
    is_materia_linguistica: bool
    titolo: str
    argomento: str | None
    is_compito_in_classe: bool
    is_pubblico: bool
    is_bozza: bool
    accumulo_punti_ripetizione: bool
    soglia_errori_allerta: int
    num_like: int
    piaciuto_da_me: bool
    salvato_da_me: bool
    gruppi_ids: list[int] = []
    gruppi_nomi: list[str] = []
    is_consigliato: bool = False
    is_assegnato_classe: bool = False
    gruppi_assegnati_ids: list[int] = []
    stato_studente: str | None = None
    num_domande: int
    punteggio_massimo: float
    creato_il: datetime
    aggiornato_il: datetime
    domande: list[DomandaOut] = []


class CreaQuizRequest(BaseModel):
    materia_id: int | str
    titolo: str = Field(min_length=1, max_length=200)
    argomento: str | None = None
    is_compito_in_classe: bool = False
    is_pubblico: bool = False
    is_bozza: bool = True
    is_consigliato: bool = False
    accumulo_punti_ripetizione: bool = False
    soglia_errori_allerta: int = Field(default=3, ge=1)
    domande: list[DomandaIn] = Field(min_length=1)
    gruppi_ids: list[int] = []
    studenti_ids: list[int] = []


class AggiornaQuizRequest(BaseModel):
    titolo: str | None = Field(default=None, min_length=1, max_length=200)
    argomento: str | None = None
    is_compito_in_classe: bool | None = None
    is_pubblico: bool | None = None
    is_bozza: bool | None = None
    accumulo_punti_ripetizione: bool | None = None
    soglia_errori_allerta: int | None = Field(default=None, ge=1)


class InviaQuizRequest(BaseModel):
    gruppi_ids: list[int] = []
    studenti_ids: list[int] = []
    is_consigliato: bool = False


class OverrideDsaQuizPayload(BaseModel):
    override_json: dict[str, Any]


class OverrideDsaQuizOut(BaseModel):
    id_studente: int
    id_quiz: int
    override_json: dict[str, Any]
    aggiornato_il: datetime


class ConsegnaQuizRequest(BaseModel):
    risposte: dict[str, Any]
    tolleranza_ortografica_attiva: bool = True
    override_json: dict[str, Any] | None = None


class DettaglioRispostaOut(BaseModel):
    domanda_id: int
    ordine: int
    tipo: str
    domanda: str
    risposta_studente: str
    soluzione_corretta: str | None = None
    spiegazione: str | None = None
    esito: str
    punteggio_auto: float | None = None
    punti_max: float
    avviso_ortografico: str | None = None
    grafia_corretta: str | None = None
    motivo_tolleranza: str | None = None


class TentativoOut(BaseModel):
    id: int
    id_quiz_gruppo_studente: int
    id_studente: int
    studente_nome: str
    id_quiz: int
    quiz_titolo: str
    id_materia: int
    materia_nome: str
    id_gruppo: int | None = None
    numero_tentativo: int
    risposte: dict[str, Any]
    avvisi_ortografici: list[dict[str, Any]]
    dettaglio_risposte: list[DettaglioRispostaOut] = []
    punteggio_auto: float | None
    punteggio_finale: float | None
    punteggio_massimo: float
    punti_xp: float
    conteggia_nel_percorso: bool
    stato: str
    data_invio: datetime
    data_revisione_docente: datetime | None
    id_docente_revisore: int | None


class RevisioneTentativoRequest(BaseModel):
    punteggio_finale: float = Field(ge=0.0)
    invia_in_chat: bool = False
    messaggio_chat: str | None = None


def _verifica_docente(contesto: ContestoAutenticato) -> models.Docente:
    if contesto.ruolo != "docente" or contesto.docente is None:
        raise HTTPException(status_code=403, detail="Funzione riservata agli account docente.")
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


def _costruisci_quiz_out(
    db: Session,
    quiz: models.Quiz,
    contesto: ContestoAutenticato,
    includi_soluzioni: bool = True,
    target_studente_id: int | None = None,
    gruppo_id_filtro: int | None = None,
) -> QuizOut:
    materia = db.query(models.Materia).filter_by(id=quiz.id_materia).first()
    doc_u = db.query(models.Utente).filter_by(id=quiz.id_docente).first()
    domande = (
        db.query(models.Domanda)
        .filter_by(id_quiz=quiz.id)
        .order_by(models.Domanda.ordine, models.Domanda.id)
        .all()
    )
    invii = (
        db.query(models.InvioQuiz, models.Gruppo)
        .join(models.Gruppo, models.Gruppo.id == models.InvioQuiz.id_gruppo)
        .filter(models.InvioQuiz.id_quiz == quiz.id)
        .all()
    )
    piaciuto = False
    if contesto.utente is not None:
        piaciuto = (
            db.query(models.QuizLike)
            .filter_by(id_quiz=quiz.id, id_utente=contesto.utente.id)
            .first()
            is not None
        )
    salvato = False
    if contesto.ruolo == "docente" and contesto.docente is not None:
        salvato = (
            db.query(models.ArchivioPrivatoSalvato)
            .filter_by(id_docente=contesto.docente.id, tipo="quiz", id_quiz=quiz.id)
            .first()
            is not None
        )

    is_consigliato = False
    is_assegnato_classe = False
    gruppi_assegnati_ids: list[int] = []
    stato_studente: str | None = None
    stu_id_eff = target_studente_id or (
        contesto.studente.id
        if contesto.ruolo == "studente" and contesto.studente is not None
        else None
    )
    if stu_id_eff is not None:
        qgs_q = db.query(models.QuizGruppoStudente).filter_by(
            id_studente=stu_id_eff,
            id_quiz=quiz.id,
        )
        if gruppo_id_filtro is not None:
            qgs_q = qgs_q.filter(models.QuizGruppoStudente.id_gruppo == gruppo_id_filtro)
        qgs_rows = qgs_q.all()
        if qgs_rows:
            gruppi_assegnati_ids = [r.id_gruppo for r in qgs_rows if r.id_gruppo is not None]
            has_non_consigliato_gruppo = any(
                r.id_gruppo is not None and not r.is_consigliato for r in qgs_rows
            )
            has_consigliato = any(bool(r.is_consigliato) for r in qgs_rows)
            is_assegnato_classe = has_non_consigliato_gruppo
            is_consigliato = has_consigliato and not has_non_consigliato_gruppo
            stato_studente = qgs_rows[0].stato

    dom_out = [
        DomandaOut(
            id=d.id,
            tipo=d.tipo,
            id_quiz=d.id_quiz,
            ordine=d.ordine,
            domanda=d.domanda,
            soluzione=d.soluzione if includi_soluzioni else None,
            opzioni=list(d.opzioni) if isinstance(d.opzioni, list) else None,
            punti_max=float(d.punti_max),
            spiegazione=d.spiegazione if includi_soluzioni else None,
            tolleranza_ortografica=bool(d.tolleranza_ortografica),
        )
        for d in domande
    ]

    return QuizOut(
        id=quiz.id,
        id_docente=quiz.id_docente,
        docente_nome=doc_u.nome if doc_u else "Docente",
        id_materia=quiz.id_materia,
        materia_codice=materia.codice if materia else "",
        materia_nome=materia.nome if materia else "",
        is_materia_linguistica=bool(materia.is_linguistica) if materia else False,
        titolo=quiz.titolo,
        argomento=quiz.argomento,
        is_compito_in_classe=bool(quiz.is_compito_in_classe),
        is_pubblico=bool(quiz.is_pubblico),
        is_bozza=bool(quiz.is_bozza),
        accumulo_punti_ripetizione=bool(quiz.accumulo_punti_ripetizione),
        soglia_errori_allerta=int(quiz.soglia_errori_allerta),
        num_like=int(quiz.num_like or 0),
        piaciuto_da_me=piaciuto,
        salvato_da_me=salvato,
        gruppi_ids=[g.id for _, g in invii],
        gruppi_nomi=[g.nome for _, g in invii],
        is_consigliato=is_consigliato,
        is_assegnato_classe=is_assegnato_classe,
        gruppi_assegnati_ids=gruppi_assegnati_ids,
        stato_studente=stato_studente,
        num_domande=len(dom_out),
        punteggio_massimo=sum(d.punti_max for d in dom_out),
        creato_il=quiz.creato_il,
        aggiornato_il=quiz.aggiornato_il,
        domande=dom_out,
    )


def _costruisci_tentativo_out(
    db: Session,
    t: models.TentativoQuizStudente,
    includi_dettagli: bool = True,
) -> TentativoOut:
    quiz = db.query(models.Quiz).filter_by(id=t.id_quiz).first()
    materia = db.query(models.Materia).filter_by(id=quiz.id_materia).first() if quiz else None
    stu_u = db.query(models.Utente).filter_by(id=t.id_studente).first()
    qgs = db.query(models.QuizGruppoStudente).filter_by(id=t.id_quiz_gruppo_studente).first()
    risposte_dict = dict(t.risposte) if isinstance(t.risposte, dict) else {}
    avvisi_list = list(t.avvisi_ortografici) if isinstance(t.avvisi_ortografici, list) else []

    dettaglio_risposte: list[DettaglioRispostaOut] = []
    if includi_dettagli and quiz is not None and not (
        quiz.is_compito_in_classe and t.stato != "revisionato_docente"
    ):
        domande = (
            db.query(models.Domanda)
            .filter_by(id_quiz=quiz.id)
            .order_by(models.Domanda.ordine, models.Domanda.id)
            .all()
        )
        avvisi_map: dict[int, dict[str, Any]] = {}
        for av in avvisi_list:
            if isinstance(av, dict) and av.get("domanda_id") is not None:
                try:
                    avvisi_map[int(av["domanda_id"])] = av
                except (TypeError, ValueError):
                    pass

        for dom in domande:
            raw = risposte_dict.get(str(dom.id), risposte_dict.get(f"d{dom.ordine}", ""))
            risp_str = str(raw).strip() if raw is not None else ""
            av = avvisi_map.get(dom.id)
            p_max = float(dom.punti_max)
            p_auto: float | None = None

            if dom.tipo in {"risposta_aperta", "correzione_docente"}:
                esito = "in_attesa_docente"
            elif dom.tipo == "numerica":
                val_ris = valuta_risposta_testuale(
                    risposta_studente=risp_str,
                    soluzione_attesa=dom.soluzione or "",
                    is_materia_linguistica=False,
                    tolleranza_attiva=False,
                )
                esito = val_ris.esito
                p_auto = p_max if esito != "errata" else 0.0
            elif dom.tipo == "risposta_multipla" and isinstance(dom.opzioni, list) and len(dom.opzioni) > 0:
                esatta = risp_str.lower() == (dom.soluzione or "").strip().lower()
                esito = "esatta" if esatta else "errata"
                p_auto = p_max if esatta else 0.0
            else:
                val_ris = valuta_risposta_testuale(
                    risposta_studente=risp_str,
                    soluzione_attesa=dom.soluzione or "",
                    is_materia_linguistica=bool(materia.is_linguistica) if materia else False,
                    tolleranza_attiva=bool(dom.tolleranza_ortografica),
                )
                esito = val_ris.esito
                p_auto = p_max if esito != "errata" else 0.0

            dettaglio_risposte.append(
                DettaglioRispostaOut(
                    domanda_id=dom.id,
                    ordine=dom.ordine,
                    tipo=dom.tipo,
                    domanda=dom.domanda,
                    risposta_studente=risp_str or "Nessuna risposta",
                    soluzione_corretta=dom.soluzione,
                    spiegazione=dom.spiegazione,
                    esito=esito,
                    punteggio_auto=p_auto,
                    punti_max=p_max,
                    avviso_ortografico=str(av.get("avviso")) if av and av.get("avviso") else None,
                    grafia_corretta=(
                        str(av.get("grafia_corretta") or av.get("suggerimento"))
                        if av and (av.get("grafia_corretta") or av.get("suggerimento"))
                        else None
                    ),
                    motivo_tolleranza=(
                        str(av.get("motivo_tolleranza"))
                        if av and av.get("motivo_tolleranza")
                        else None
                    ),
                )
            )

    return TentativoOut(
        id=t.id,
        id_quiz_gruppo_studente=t.id_quiz_gruppo_studente,
        id_studente=t.id_studente,
        studente_nome=stu_u.nome if stu_u else "Studente",
        id_quiz=t.id_quiz,
        quiz_titolo=quiz.titolo if quiz else "",
        id_materia=materia.id if materia else 0,
        materia_nome=materia.nome if materia else "",
        id_gruppo=qgs.id_gruppo if qgs else None,
        numero_tentativo=t.numero_tentativo,
        risposte=risposte_dict,
        avvisi_ortografici=avvisi_list,
        dettaglio_risposte=dettaglio_risposte,
        punteggio_auto=float(t.punteggio_auto) if t.punteggio_auto is not None else None,
        punteggio_finale=float(t.punteggio_finale) if t.punteggio_finale is not None else None,
        punteggio_massimo=float(t.punteggio_massimo),
        punti_xp=float(t.punti_xp),
        conteggia_nel_percorso=bool(t.conteggia_nel_percorso),
        stato=t.stato,
        data_invio=t.data_invio,
        data_revisione_docente=t.data_revisione_docente,
        id_docente_revisore=t.id_docente_revisore,
    )


def _valuta_badge_e_percorso_e_notifica(
    db: Session,
    studente: models.Studente,
    quiz: models.Quiz,
    id_gruppo: int | None,
) -> None:
    """RF-23, RF-25.1, RF-25.2: sblocca badge individuali/cooperativi e invia notifiche positive alle famiglie."""
    if quiz.is_compito_in_classe:
        return

    stu_u = db.query(models.Utente).filter_by(id=studente.id).first()
    stu_nome = stu_u.nome if stu_u else "Lo studente"
    famiglie_ids = [
        r[0]
        for r in db.query(models.StudenteFamiglia.id_famiglia)
        .filter_by(id_studente=studente.id)
        .all()
    ]

    db.flush()
    psm_rows = (
        db.query(models.PunteggioStudenteMateria)
        .filter_by(id_studente=studente.id)
        .all()
    )
    punti_totali = sum(float(p.punteggio_totale) for p in psm_rows)
    quiz_tot = sum(int(p.quiz_completati) for p in psm_rows)
    punti_per_mat = {p.id_materia: float(p.punteggio_totale) for p in psm_rows}

    tutti_badge = db.query(models.Badge).all()
    sbloccati_ids = {
        r[0]
        for r in db.query(models.BadgeStudente.id_badge)
        .filter_by(id_studente=studente.id)
        .all()
    }

    for b in tutti_badge:
        if b.id in sbloccati_ids:
            continue
        if b.ambito == "cooperativo":
            continue
        soddisfatto = False
        if b.regola_tipo == "quiz_completati" and quiz_tot >= b.soglia_punti:
            soddisfatto = True
        elif b.regola_tipo == "punti_totali" and punti_totali >= b.soglia_punti:
            soddisfatto = True
        elif (
            b.regola_tipo == "punti_materia"
            and b.id_materia is not None
            and punti_per_mat.get(b.id_materia, 0.0) >= b.soglia_punti
        ):
            soddisfatto = True

        if soddisfatto:
            db.add(
                models.BadgeStudente(
                    id_badge=b.id,
                    id_studente=studente.id,
                    id_gruppo=None,
                    id_obbiettivo=None,
                )
            )
            for fid in famiglie_ids:
                db.add(
                    models.Comunicazione(
                        id_docente=quiz.id_docente,
                        id_materia=b.id_materia or quiz.id_materia,
                        id_studente=studente.id,
                        id_famiglia=fid,
                        tipo="nuovo_badge",
                        titolo=f"Nuovo badge sbloccato: {b.titolo}",
                        testo=f"{stu_nome} ha sbloccato il badge \"{b.titolo}\": {b.descrizione}",
                    )
                )

    # RF-25.2: completamento percorso di quiz della materia
    quiz_assegnati_mat = (
        db.query(models.QuizGruppoStudente, models.Quiz)
        .join(models.Quiz, models.Quiz.id == models.QuizGruppoStudente.id_quiz)
        .filter(
            models.QuizGruppoStudente.id_studente == studente.id,
            models.Quiz.id_materia == quiz.id_materia,
            models.Quiz.is_compito_in_classe.is_(False),
            models.Quiz.is_bozza.is_(False),
        )
        .all()
    )
    if quiz_assegnati_mat and all(int(qgs.num_tentativi or 0) >= 1 for qgs, _ in quiz_assegnati_mat):
        mat = db.query(models.Materia).filter_by(id=quiz.id_materia).first()
        mat_nome = mat.nome if mat else "questa materia"
        for fid in famiglie_ids:
            esiste_not = (
                db.query(models.Comunicazione.id)
                .filter_by(
                    id_studente=studente.id,
                    id_famiglia=fid,
                    id_materia=quiz.id_materia,
                    tipo="percorso_quiz",
                )
                .first()
            )
            if esiste_not is None:
                db.add(
                    models.Comunicazione(
                        id_docente=quiz.id_docente,
                        id_materia=quiz.id_materia,
                        id_studente=studente.id,
                        id_famiglia=fid,
                        tipo="percorso_quiz",
                        titolo=f"Percorso quiz completato in {mat_nome}",
                        testo=(
                            f"{stu_nome} ha completato tutti i quiz assegnati nel percorso di "
                            f"{mat_nome} ({len(quiz_assegnati_mat)}/{len(quiz_assegnati_mat)})."
                        ),
                    )
                )

    # RF-23: obiettivi cooperativi di gruppo
    if id_gruppo is not None:
        obb = (
            db.query(models.Obbiettivo)
            .filter_by(id_gruppo=id_gruppo, raggiunto=False)
            .first()
        )
        if obb is not None:
            punti_grp = float(
                db.query(func.coalesce(func.sum(models.QuizGruppoStudente.punti_xp_assegnati), 0))
                .filter(models.QuizGruppoStudente.id_gruppo == id_gruppo)
                .scalar()
                or 0
            )
            if punti_grp >= obb.soglia_punti:
                obb.raggiunto = True
                obb.raggiunto_at = datetime.now(timezone.utc)
                badge_coop = (
                    db.query(models.Badge)
                    .filter_by(ambito="cooperativo", regola_tipo="obbiettivo_gruppo")
                    .first()
                )
                studenti_grp = [
                    r[0]
                    for r in db.query(models.GruppoStudente.id_studente)
                    .filter_by(id_gruppo=id_gruppo)
                    .all()
                ]
                if badge_coop is not None:
                    for sid in studenti_grp:
                        gia = (
                            db.query(models.BadgeStudente.id)
                            .filter_by(
                                id_badge=badge_coop.id,
                                id_studente=sid,
                                id_gruppo=id_gruppo,
                            )
                            .first()
                        )
                        if gia is None:
                            db.add(
                                models.BadgeStudente(
                                    id_badge=badge_coop.id,
                                    id_studente=sid,
                                    id_gruppo=id_gruppo,
                                    id_obbiettivo=obb.id,
                                )
                            )
                            fam_s = [
                                r[0]
                                for r in db.query(models.StudenteFamiglia.id_famiglia)
                                .filter_by(id_studente=sid)
                                .all()
                            ]
                            u_s = db.query(models.Utente).filter_by(id=sid).first()
                            for fid in fam_s:
                                db.add(
                                    models.Comunicazione(
                                        id_docente=quiz.id_docente,
                                        id_materia=quiz.id_materia,
                                        id_studente=sid,
                                        id_famiglia=fid,
                                        tipo="nuovo_badge",
                                        titolo=f"Badge cooperativo sbloccato: {badge_coop.titolo}",
                                        testo=(
                                            f"{u_s.nome if u_s else 'Lo studente'} e il suo gruppo hanno "
                                            f"raggiunto l'obiettivo \"{obb.nome}\"!"
                                        ),
                                    )
                                )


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
            raise HTTPException(status_code=403, detail="Studente non collegato.")
        return s
    return q.first()


@router.get("/quiz", response_model=list[QuizOut])
def elenco_quiz(
    materia_id: str | None = Query(default=None),
    gruppo_id: int | None = Query(default=None),
    solo_bozze: bool = Query(default=False),
    studente_id: int | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    q = db.query(models.Quiz)
    if materia_id:
        mat = _risolvi_materia(db, materia_id)
        if mat is None:
            return []
        q = q.filter(models.Quiz.id_materia == mat.id)

    if contesto.ruolo == "docente" and contesto.docente is not None:
        q = q.filter(models.Quiz.id_docente == contesto.docente.id)
        if solo_bozze:
            q = q.filter(models.Quiz.is_bozza.is_(True))
        if gruppo_id is not None:
            q = q.join(models.InvioQuiz, models.InvioQuiz.id_quiz == models.Quiz.id).filter(
                models.InvioQuiz.id_gruppo == gruppo_id
            )
        quizzes = q.order_by(models.Quiz.aggiornato_il.desc()).all()
        return [_costruisci_quiz_out(db, qz, contesto, includi_soluzioni=True) for qz in quizzes]

    target_stu: models.Studente | None = None
    if contesto.ruolo == "studente":
        target_stu = contesto.studente
    elif contesto.ruolo == "famiglia" and contesto.famiglia is not None:
        target_stu = _studente_per_famiglia(db, contesto.famiglia.id, studente_id)

    if target_stu is None:
        return []

    qgs_q = db.query(models.QuizGruppoStudente.id_quiz).filter(
        models.QuizGruppoStudente.id_studente == target_stu.id
    )
    if gruppo_id is not None:
        qgs_q = qgs_q.filter(models.QuizGruppoStudente.id_gruppo == gruppo_id)
    quiz_ids = [r[0] for r in qgs_q.distinct().all()]
    if not quiz_ids:
        return []

    quizzes = (
        q.filter(models.Quiz.id.in_(quiz_ids), models.Quiz.is_bozza.is_(False))
        .order_by(models.Quiz.aggiornato_il.desc())
        .all()
    )
    return [
        _costruisci_quiz_out(
            db,
            qz,
            contesto,
            includi_soluzioni=False,
            target_studente_id=target_stu.id,
            gruppo_id_filtro=gruppo_id,
        )
        for qz in quizzes
    ]


@router.get("/quiz/archivio-pubblico", response_model=list[QuizOut])
def quiz_archivio_pubblico(
    materia_id: str | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    q = db.query(models.Quiz).filter(
        models.Quiz.is_pubblico.is_(True),
        models.Quiz.is_bozza.is_(False),
    )
    if materia_id:
        mat = _risolvi_materia(db, materia_id)
        if mat is None:
            return []
        q = q.filter(models.Quiz.id_materia == mat.id)
    quizzes = q.order_by(models.Quiz.aggiornato_il.desc()).all()
    includi_sol = contesto.ruolo == "docente"
    return [_costruisci_quiz_out(db, qz, contesto, includi_soluzioni=includi_sol) for qz in quizzes]


@router.get("/quiz/{quiz_id}", response_model=QuizOut)
def dettaglio_quiz(
    quiz_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    qz = db.query(models.Quiz).filter_by(id=quiz_id).first()
    if qz is None:
        raise HTTPException(status_code=404, detail="Quiz non trovato.")
    includi_sol = contesto.ruolo == "docente"
    return _costruisci_quiz_out(db, qz, contesto, includi_soluzioni=includi_sol)


@router.post("/quiz", response_model=QuizOut, status_code=status.HTTP_201_CREATED)
def crea_quiz(
    dati: CreaQuizRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    materia = _risolvi_materia(db, dati.materia_id)
    if materia is None:
        raise HTTPException(status_code=404, detail="Materia non trovata.")
    if dati.is_bozza and dati.is_pubblico:
        raise HTTPException(status_code=400, detail="Una bozza non può essere pubblica.")

    qz = models.Quiz(
        id_docente=docente.id,
        id_materia=materia.id,
        titolo=dati.titolo.strip(),
        argomento=dati.argomento,
        is_compito_in_classe=dati.is_compito_in_classe,
        is_pubblico=dati.is_pubblico,
        is_bozza=dati.is_bozza,
        accumulo_punti_ripetizione=dati.accumulo_punti_ripetizione,
        soglia_errori_allerta=dati.soglia_errori_allerta,
    )
    db.add(qz)
    db.flush()

    punteggio_max_tot = Decimal("0.00")
    for idx, d in enumerate(dati.domande, start=1):
        p_max = Decimal(str(d.punti_max))
        punteggio_max_tot += p_max
        db.add(
            models.Domanda(
                tipo=d.tipo,
                id_quiz=qz.id,
                ordine=d.ordine or idx,
                domanda=d.domanda.strip(),
                soluzione=d.soluzione,
                opzioni=d.opzioni,
                punti_max=p_max,
                spiegazione=d.spiegazione,
                tolleranza_ortografica=d.tolleranza_ortografica,
            )
        )
    db.flush()

    if not dati.is_bozza:
        # L'inserimento in `invio_quiz` attiva il trigger `trg_espandi_invio_quiz`
        for gid in dict.fromkeys(dati.gruppi_ids):
            g = db.query(models.Gruppo).filter_by(id=gid, id_docente=docente.id).first()
            if g is not None:
                db.add(models.InvioQuiz(id_quiz=qz.id, id_gruppo=g.id))
                db.flush()
                # Rete di sicurezza: assicura una riga `quiz_gruppo_studente` per ogni studente del gruppo
                membri = (
                    db.query(models.GruppoStudente.id_studente)
                    .filter_by(id_gruppo=g.id)
                    .all()
                )
                for (m_sid,) in membri:
                    esiste_qgs = (
                        db.query(models.QuizGruppoStudente.id)
                        .filter_by(id_studente=m_sid, id_gruppo=g.id, id_quiz=qz.id)
                        .first()
                    )
                    if esiste_qgs is None:
                        db.add(
                            models.QuizGruppoStudente(
                                id_studente=m_sid,
                                id_gruppo=g.id,
                                id_quiz=qz.id,
                                punteggio_massimo=punteggio_max_tot,
                                is_consigliato=dati.is_consigliato,
                                stato="assegnato",
                            )
                        )
                    elif dati.is_consigliato:
                        db.query(models.QuizGruppoStudente).filter_by(id=esiste_qgs[0]).update(
                            {"is_consigliato": True}
                        )
        for sid in dict.fromkeys(dati.studenti_ids):
            s = db.query(models.Studente).filter_by(id=sid).first()
            if s is not None:
                db.add(
                    models.QuizGruppoStudente(
                        id_studente=s.id,
                        id_gruppo=None,
                        id_quiz=qz.id,
                        punteggio_massimo=punteggio_max_tot,
                        is_consigliato=dati.is_consigliato,
                        stato="assegnato",
                    )
                )

    db.commit()
    db.refresh(qz)
    return _costruisci_quiz_out(db, qz, contesto, includi_soluzioni=True)


@router.patch("/quiz/{quiz_id}", response_model=QuizOut)
def aggiorna_quiz(
    quiz_id: int,
    dati: AggiornaQuizRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    qz = db.query(models.Quiz).filter_by(id=quiz_id, id_docente=docente.id).first()
    if qz is None:
        raise HTTPException(status_code=404, detail="Quiz non trovato.")

    nuova_bozza = qz.is_bozza if dati.is_bozza is None else dati.is_bozza
    nuovo_pubblico = qz.is_pubblico if dati.is_pubblico is None else dati.is_pubblico
    if nuova_bozza and nuovo_pubblico:
        raise HTTPException(status_code=400, detail="Una bozza non può essere pubblica.")

    if dati.titolo is not None:
        qz.titolo = dati.titolo.strip()
    if dati.argomento is not None:
        qz.argomento = dati.argomento
    if dati.is_compito_in_classe is not None:
        qz.is_compito_in_classe = dati.is_compito_in_classe
    if dati.accumulo_punti_ripetizione is not None:
        qz.accumulo_punti_ripetizione = dati.accumulo_punti_ripetizione
    if dati.soglia_errori_allerta is not None:
        qz.soglia_errori_allerta = dati.soglia_errori_allerta
    qz.is_bozza = nuova_bozza
    qz.is_pubblico = nuovo_pubblico

    db.commit()
    db.refresh(qz)
    return _costruisci_quiz_out(db, qz, contesto, includi_soluzioni=True)


@router.post("/quiz/{quiz_id}/invia")
def invia_quiz(
    quiz_id: int,
    dati: InviaQuizRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    qz = db.query(models.Quiz).filter_by(id=quiz_id, id_docente=docente.id).first()
    if qz is None:
        raise HTTPException(status_code=404, detail="Quiz non trovato.")
    if qz.is_bozza:
        qz.is_bozza = False

    inviati_gruppi = 0
    for gid in dict.fromkeys(dati.gruppi_ids):
        esiste = db.query(models.InvioQuiz).filter_by(id_quiz=qz.id, id_gruppo=gid).first()
        if esiste is None:
            db.add(models.InvioQuiz(id_quiz=qz.id, id_gruppo=gid))
            inviati_gruppi += 1
        db.flush()
        # Rete di sicurezza: assicura righe individuali per tutti gli studenti del gruppo
        membri = (
            db.query(models.GruppoStudente.id_studente)
            .filter_by(id_gruppo=gid)
            .all()
        )
        for (m_sid,) in membri:
            esiste_qgs = (
                db.query(models.QuizGruppoStudente.id)
                .filter_by(id_studente=m_sid, id_gruppo=gid, id_quiz=qz.id)
                .first()
            )
            if esiste_qgs is None:
                db.add(
                    models.QuizGruppoStudente(
                        id_studente=m_sid,
                        id_gruppo=gid,
                        id_quiz=qz.id,
                        is_consigliato=dati.is_consigliato,
                        stato="assegnato",
                    )
                )
            elif dati.is_consigliato:
                db.query(models.QuizGruppoStudente).filter_by(id=esiste_qgs[0]).update(
                    {"is_consigliato": True}
                )

    inviati_studenti = 0
    for sid in dict.fromkeys(dati.studenti_ids):
        esiste = (
            db.query(models.QuizGruppoStudente)
            .filter(
                models.QuizGruppoStudente.id_studente == sid,
                models.QuizGruppoStudente.id_gruppo.is_(None),
                models.QuizGruppoStudente.id_quiz == qz.id,
            )
            .first()
        )
        if esiste is None:
            db.add(
                models.QuizGruppoStudente(
                    id_studente=sid,
                    id_gruppo=None,
                    id_quiz=qz.id,
                    is_consigliato=dati.is_consigliato,
                    stato="assegnato",
                )
            )
            inviati_studenti += 1

    db.commit()
    return {"gruppi_aggiunti": inviati_gruppi, "studenti_aggiunti": inviati_studenti}


@router.delete("/quiz/{quiz_id}", status_code=status.HTTP_204_NO_CONTENT)
def elimina_quiz(
    quiz_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    qz = db.query(models.Quiz).filter_by(id=quiz_id, id_docente=docente.id).first()
    if qz is None:
        raise HTTPException(status_code=404, detail="Quiz non trovato.")
    db.delete(qz)
    db.commit()


@router.post("/quiz/{quiz_id}/like")
def toggle_like_quiz(
    quiz_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.utente is None:
        raise HTTPException(status_code=403, detail="Funzione riservata agli account scolastici.")
    qz = db.query(models.Quiz).filter_by(id=quiz_id).first()
    if qz is None:
        raise HTTPException(status_code=404, detail="Quiz non trovato.")
    esiste = (
        db.query(models.QuizLike)
        .filter_by(id_quiz=qz.id, id_utente=contesto.utente.id)
        .first()
    )
    if esiste is not None:
        db.delete(esiste)
        piaciuto = False
    else:
        db.add(models.QuizLike(id_quiz=qz.id, id_utente=contesto.utente.id))
        piaciuto = True
    db.flush()
    conteggio = (
        db.query(func.count(models.QuizLike.id_utente))
        .filter(models.QuizLike.id_quiz == qz.id)
        .scalar()
        or 0
    )
    qz.num_like = int(conteggio)
    db.commit()
    return {"quiz_id": qz.id, "num_like": qz.num_like, "piaciuto_da_me": piaciuto}


@router.post("/quiz/{quiz_id}/salva")
def toggle_salva_quiz(
    quiz_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    qz = db.query(models.Quiz).filter_by(id=quiz_id).first()
    if qz is None:
        raise HTTPException(status_code=404, detail="Quiz non trovato.")
    esiste = (
        db.query(models.ArchivioPrivatoSalvato)
        .filter_by(id_docente=docente.id, tipo="quiz", id_quiz=qz.id)
        .first()
    )
    if esiste is not None:
        db.delete(esiste)
        salvato = False
    else:
        db.add(models.ArchivioPrivatoSalvato(id_docente=docente.id, tipo="quiz", id_quiz=qz.id))
        salvato = True
    db.commit()
    return {"tipo": "quiz", "id_elemento": qz.id, "salvato_da_me": salvato}


@router.get("/quiz/{quiz_id}/override-dsa", response_model=OverrideDsaQuizOut | None)
def ottieni_override_dsa(
    quiz_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "studente" or contesto.studente is None:
        raise HTTPException(status_code=403, detail="Funzione riservata agli studenti.")
    ov = (
        db.query(models.OverrideStrumentiQuiz)
        .filter_by(id_studente=contesto.studente.id, id_quiz=quiz_id)
        .first()
    )
    if ov is None:
        return None
    return OverrideDsaQuizOut(
        id_studente=ov.id_studente,
        id_quiz=ov.id_quiz,
        override_json=dict(ov.override_json) if isinstance(ov.override_json, dict) else {},
        aggiornato_il=ov.aggiornato_il,
    )


@router.put("/quiz/{quiz_id}/override-dsa", response_model=OverrideDsaQuizOut)
def salva_override_dsa(
    quiz_id: int,
    dati: OverrideDsaQuizPayload,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "studente" or contesto.studente is None:
        raise HTTPException(status_code=403, detail="Funzione riservata agli studenti.")
    ov = (
        db.query(models.OverrideStrumentiQuiz)
        .filter_by(id_studente=contesto.studente.id, id_quiz=quiz_id)
        .first()
    )
    if ov is None:
        ov = models.OverrideStrumentiQuiz(
            id_studente=contesto.studente.id,
            id_quiz=quiz_id,
            override_json=dict(dati.override_json),
        )
        db.add(ov)
    else:
        ov.override_json = dict(dati.override_json)
    db.commit()
    db.refresh(ov)
    return OverrideDsaQuizOut(
        id_studente=ov.id_studente,
        id_quiz=ov.id_quiz,
        override_json=dict(ov.override_json) if isinstance(ov.override_json, dict) else {},
        aggiornato_il=ov.aggiornato_il,
    )


@router.post("/quiz/{quiz_id}/consegna", response_model=TentativoOut)
def consegna_quiz(
    quiz_id: int,
    dati: ConsegnaQuizRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if contesto.ruolo != "studente" or contesto.studente is None or contesto.utente is None:
        raise HTTPException(status_code=403, detail="Solo gli studenti possono consegnare quiz.")

    studente = contesto.studente
    qz = db.query(models.Quiz).filter_by(id=quiz_id).first()
    if qz is None:
        raise HTTPException(status_code=404, detail="Quiz non trovato.")
    materia = db.query(models.Materia).filter_by(id=qz.id_materia).first()
    domande = (
        db.query(models.Domanda)
        .filter_by(id_quiz=qz.id)
        .order_by(models.Domanda.ordine, models.Domanda.id)
        .all()
    )

    qgs = (
        db.query(models.QuizGruppoStudente)
        .filter_by(id_studente=studente.id, id_quiz=qz.id)
        .order_by(models.QuizGruppoStudente.id.asc())
        .first()
    )
    if qgs is None:
        qgs = models.QuizGruppoStudente(
            id_studente=studente.id,
            id_gruppo=None,
            id_quiz=qz.id,
            stato="assegnato",
        )
        db.add(qgs)
        db.flush()

    punteggio_auto = Decimal("0.00")
    punteggio_max = Decimal("0.00")
    avvisi_ort: list[dict[str, Any]] = []
    ha_domande_docente = False

    for dom in domande:
        p_max = Decimal(str(dom.punti_max))
        punteggio_max += p_max
        chiave_id = str(dom.id)
        chiave_ord = f"d{dom.ordine}"
        raw = dati.risposte.get(chiave_id, dati.risposte.get(chiave_ord, ""))
        risposta_str = str(raw).strip() if raw is not None else ""

        if dom.tipo in {"risposta_aperta", "correzione_docente"}:
            ha_domande_docente = True
            # RF-20: nelle materie non linguistiche mostra comunque un avviso ortografico non punitivo
            if (
                risposta_str
                and dom.soluzione
                and materia is not None
                and not bool(materia.is_linguistica)
                and dati.tolleranza_ortografica_attiva
                and bool(dom.tolleranza_ortografica)
            ):
                val_ort = valuta_risposta_testuale(
                    risposta_studente=risposta_str,
                    soluzione_attesa=dom.soluzione,
                    is_materia_linguistica=False,
                    tolleranza_attiva=True,
                )
                if val_ort.esito == "esatta_con_avviso" and val_ort.avviso_non_punitivo:
                    avvisi_ort.append(
                        {
                            "domanda_id": dom.id,
                            "ordine": dom.ordine,
                            "avviso": val_ort.avviso_non_punitivo,
                            "grafia_corretta": val_ort.grafia_corretta,
                            "suggerimento": val_ort.grafia_corretta,
                            "motivo_tolleranza": val_ort.motivo_tolleranza,
                        }
                    )
            continue

        corretta = False
        has_opzioni = isinstance(dom.opzioni, list) and len(dom.opzioni) > 0
        if dom.tipo == "risposta_multipla" and has_opzioni:
            sol = (dom.soluzione or "").strip().lower()
            corretta = risposta_str.lower() == sol
        elif dom.tipo == "numerica":
            val_ris = valuta_risposta_testuale(
                risposta_studente=risposta_str,
                soluzione_attesa=dom.soluzione or "",
                is_materia_linguistica=False,
                tolleranza_attiva=False,
            )
            corretta = val_ris.esito != "errata"
        else:
            # Risposta breve (senza opzioni) — applica tolleranza ortografica RF-20
            val_ris = valuta_risposta_testuale(
                risposta_studente=risposta_str,
                soluzione_attesa=dom.soluzione or "",
                is_materia_linguistica=bool(materia.is_linguistica) if materia else False,
                tolleranza_attiva=(
                    dati.tolleranza_ortografica_attiva and bool(dom.tolleranza_ortografica)
                ),
            )
            corretta = val_ris.esito != "errata"
            if val_ris.avviso_non_punitivo:
                avvisi_ort.append(
                    {
                        "domanda_id": dom.id,
                        "ordine": dom.ordine,
                        "avviso": val_ris.avviso_non_punitivo,
                        "grafia_corretta": val_ris.grafia_corretta,
                        "suggerimento": val_ris.grafia_corretta,
                        "motivo_tolleranza": val_ris.motivo_tolleranza,
                    }
                )

        err_row = (
            db.query(models.TracciamentoErroriDomanda)
            .filter_by(id_studente=studente.id, id_quiz=qz.id, id_domanda=dom.id)
            .first()
        )
        if corretta:
            punteggio_auto += p_max
            if err_row is not None:
                err_row.errori_consecutivi = 0
                err_row.notifica_inviata = False
        else:
            if err_row is None:
                err_row = models.TracciamentoErroriDomanda(
                    id_studente=studente.id,
                    id_quiz=qz.id,
                    id_domanda=dom.id,
                    errori_consecutivi=1,
                    notifica_inviata=False,
                    ultimo_errore_at=datetime.now(timezone.utc),
                )
                db.add(err_row)
            else:
                err_row.errori_consecutivi += 1
                err_row.ultimo_errore_at = datetime.now(timezone.utc)

            if (
                err_row.errori_consecutivi >= qz.soglia_errori_allerta
                and not err_row.notifica_inviata
            ):
                err_row.notifica_inviata = True
                db.add(
                    models.Comunicazione(
                        id_docente=qz.id_docente,
                        id_materia=qz.id_materia,
                        id_studente=studente.id,
                        id_famiglia=None,
                        tipo="allerta_errori",
                        titolo=f"Allerta errori consecutivi ({qz.titolo})",
                        testo=(
                            f"{contesto.utente.nome} ha registrato {err_row.errori_consecutivi} "
                            f"errori consecutivi nella domanda {dom.ordine} del quiz \"{qz.titolo}\"."
                        ),
                    )
                )

    numero_tentativo = int(qgs.num_tentativi or 0) + 1
    stato_t = "in_attesa_docente" if ha_domande_docente else "revisionato_docente"
    conteggia = numero_tentativo == 1 or bool(qz.accumulo_punti_ripetizione)
    xp = punteggio_auto if (conteggia and not ha_domande_docente) else Decimal("0.00")

    tentativo = models.TentativoQuizStudente(
        id_quiz_gruppo_studente=qgs.id,
        id_studente=studente.id,
        id_quiz=qz.id,
        numero_tentativo=numero_tentativo,
        risposte=dict(dati.risposte),
        avvisi_ortografici=avvisi_ort,
        punteggio_auto=punteggio_auto,
        punteggio_finale=None if ha_domande_docente else punteggio_auto,
        punteggio_massimo=punteggio_max,
        punti_xp=xp,
        conteggia_nel_percorso=conteggia,
        stato=stato_t,
        data_revisione_docente=None if ha_domande_docente else datetime.now(timezone.utc),
    )
    db.add(tentativo)

    qgs.risposte = dict(dati.risposte)
    qgs.punteggio_provvisorio = punteggio_auto
    qgs.punteggio_massimo = punteggio_max
    qgs.num_tentativi = numero_tentativo
    qgs.ultimo_tentativo_at = datetime.now(timezone.utc)
    if ha_domande_docente:
        qgs.stato = "in_attesa_docente"
    else:
        qgs.stato = "valutato"
        qgs.punteggio = punteggio_auto
        qgs.punti_xp_assegnati = Decimal(str(qgs.punti_xp_assegnati or 0)) + xp

    if dati.override_json is not None:
        ov = (
            db.query(models.OverrideStrumentiQuiz)
            .filter_by(id_studente=studente.id, id_quiz=qz.id)
            .first()
        )
        if ov is None:
            db.add(
                models.OverrideStrumentiQuiz(
                    id_studente=studente.id,
                    id_quiz=qz.id,
                    override_json=dict(dati.override_json),
                )
            )
        else:
            ov.override_json = dict(dati.override_json)

    if xp > 0:
        psm = (
            db.query(models.PunteggioStudenteMateria)
            .filter_by(id_studente=studente.id, id_materia=qz.id_materia)
            .first()
        )
        if psm is None:
            db.add(
                models.PunteggioStudenteMateria(
                    id_studente=studente.id,
                    id_materia=qz.id_materia,
                    punteggio_totale=xp,
                    quiz_completati=1,
                    punteggio_periodo_corrente=xp,
                    punteggio_periodo_precedente=Decimal("0.00"),
                )
            )
        else:
            psm.punteggio_totale = Decimal(str(psm.punteggio_totale)) + xp
            psm.punteggio_periodo_corrente = Decimal(str(psm.punteggio_periodo_corrente)) + xp
            if numero_tentativo == 1:
                psm.quiz_completati += 1

    # RF-23, RF-25.1, RF-25.2: valuta sblocco badge, completamento percorso e obiettivi cooperativi
    _valuta_badge_e_percorso_e_notifica(
        db=db,
        studente=studente,
        quiz=qz,
        id_gruppo=qgs.id_gruppo,
    )

    db.commit()
    db.refresh(tentativo)
    return _costruisci_tentativo_out(db, tentativo)


@router.get("/tentativi", response_model=list[TentativoOut])
def elenco_tentativi(
    quiz_id: int | None = Query(default=None),
    studente_id: int | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    q = db.query(models.TentativoQuizStudente)
    if quiz_id is not None:
        q = q.filter(models.TentativoQuizStudente.id_quiz == quiz_id)

    if contesto.ruolo == "docente" and contesto.docente is not None:
        q = q.join(
            models.Quiz, models.Quiz.id == models.TentativoQuizStudente.id_quiz
        ).filter(models.Quiz.id_docente == contesto.docente.id)
        if studente_id is not None:
            q = q.filter(models.TentativoQuizStudente.id_studente == studente_id)
    elif contesto.ruolo == "studente" and contesto.studente is not None:
        q = q.filter(models.TentativoQuizStudente.id_studente == contesto.studente.id)
    elif contesto.ruolo == "famiglia" and contesto.famiglia is not None:
        stu = _studente_per_famiglia(db, contesto.famiglia.id, studente_id)
        if stu is None:
            return []
        q = q.filter(models.TentativoQuizStudente.id_studente == stu.id)
    else:
        return []

    righe = q.order_by(models.TentativoQuizStudente.data_invio.desc()).all()
    return [_costruisci_tentativo_out(db, t) for t in righe]


@router.patch("/tentativi/{tentativo_id}/revisione", response_model=TentativoOut)
def revisiona_tentativo(
    tentativo_id: int,
    dati: RevisioneTentativoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    t = db.query(models.TentativoQuizStudente).filter_by(id=tentativo_id).first()
    if t is None:
        raise HTTPException(status_code=404, detail="Tentativo non trovato.")
    qz = db.query(models.Quiz).filter_by(id=t.id_quiz, id_docente=docente.id).first()
    if qz is None:
        raise HTTPException(status_code=403, detail="Non sei il docente di questo quiz.")

    nuovo_p = Decimal(str(min(dati.punteggio_finale, float(t.punteggio_massimo))))
    vecchio_xp = Decimal(str(t.punti_xp or 0))
    nuovo_xp = nuovo_p if t.conteggia_nel_percorso else Decimal("0.00")
    delta_xp = nuovo_xp - vecchio_xp

    t.punteggio_finale = nuovo_p
    t.punti_xp = nuovo_xp
    t.stato = "revisionato_docente"
    t.data_revisione_docente = datetime.now(timezone.utc)
    t.id_docente_revisore = docente.id

    qgs = db.query(models.QuizGruppoStudente).filter_by(id=t.id_quiz_gruppo_studente).first()
    if qgs is not None:
        qgs.punteggio = nuovo_p
        qgs.stato = "valutato"
        qgs.punti_xp_assegnati = max(
            Decimal("0.00"), Decimal(str(qgs.punti_xp_assegnati or 0)) + delta_xp
        )

    if delta_xp != 0:
        psm = (
            db.query(models.PunteggioStudenteMateria)
            .filter_by(id_studente=t.id_studente, id_materia=qz.id_materia)
            .first()
        )
        if psm is None:
            db.add(
                models.PunteggioStudenteMateria(
                    id_studente=t.id_studente,
                    id_materia=qz.id_materia,
                    punteggio_totale=max(Decimal("0.00"), delta_xp),
                    quiz_completati=1,
                    punteggio_periodo_corrente=max(Decimal("0.00"), delta_xp),
                    punteggio_periodo_precedente=Decimal("0.00"),
                )
            )
        else:
            psm.punteggio_totale = max(
                Decimal("0.00"), Decimal(str(psm.punteggio_totale)) + delta_xp
            )
            psm.punteggio_periodo_corrente = max(
                Decimal("0.00"), Decimal(str(psm.punteggio_periodo_corrente)) + delta_xp
            )

    # RF-23, RF-25.1, RF-25.2: sblocca badge e notifica famiglia anche dopo revisione docente
    stu_obj = db.query(models.Studente).filter_by(id=t.id_studente).first()
    if stu_obj is not None and not qz.is_compito_in_classe:
        _valuta_badge_e_percorso_e_notifica(
            db=db,
            studente=stu_obj,
            quiz=qz,
            id_gruppo=qgs.id_gruppo if qgs else None,
        )

    # RF-26: se il punteggio revisionato è sotto la soglia di superamento (60%), traccia errore
    if (
        not qz.is_compito_in_classe
        and float(t.punteggio_massimo) > 0
        and float(nuovo_p) < float(t.punteggio_massimo) * 0.6
    ):
        prima_dom = (
            db.query(models.Domanda)
            .filter_by(id_quiz=qz.id)
            .order_by(models.Domanda.ordine.asc())
            .first()
        )
        if prima_dom is not None:
            err_row = (
                db.query(models.TracciamentoErroriDomanda)
                .filter_by(id_studente=t.id_studente, id_quiz=qz.id, id_domanda=prima_dom.id)
                .first()
            )
            if err_row is None:
                err_row = models.TracciamentoErroriDomanda(
                    id_studente=t.id_studente,
                    id_quiz=qz.id,
                    id_domanda=prima_dom.id,
                    errori_consecutivi=1,
                    notifica_inviata=False,
                    ultimo_errore_at=datetime.now(timezone.utc),
                )
                db.add(err_row)
            else:
                err_row.errori_consecutivi += 1
                err_row.ultimo_errore_at = datetime.now(timezone.utc)
            if err_row.errori_consecutivi >= qz.soglia_errori_allerta and not err_row.notifica_inviata:
                err_row.notifica_inviata = True
                stu_u = db.query(models.Utente).filter_by(id=t.id_studente).first()
                db.add(
                    models.Comunicazione(
                        id_docente=qz.id_docente,
                        id_materia=qz.id_materia,
                        id_studente=t.id_studente,
                        id_famiglia=None,
                        tipo="allerta_errori",
                        titolo=f"Allerta errori consecutivi ({qz.titolo})",
                        testo=(
                            f"{stu_u.nome if stu_u else 'Lo studente'} ha registrato "
                            f"{err_row.errori_consecutivi} tentativi consecutivi sotto soglia "
                            f"nel quiz \"{qz.titolo}\"."
                        ),
                    )
                )

    # Salvataggio effettivo del messaggio di valutazione nella chat privata docente-studente
    if dati.invia_in_chat and dati.messaggio_chat and dati.messaggio_chat.strip():
        testo_chat = dati.messaggio_chat.strip()
        conv_priv = (
            db.query(models.Conversazione)
            .join(models.Gruppo, models.Gruppo.id == models.Conversazione.id_gruppo)
            .filter(
                models.Conversazione.tipo == "privata",
                models.Conversazione.id_docente == docente.id,
                models.Conversazione.id_studente == t.id_studente,
                models.Gruppo.id_materia == qz.id_materia,
            )
            .first()
        )
        if conv_priv is None:
            conv_priv = (
                db.query(models.Conversazione)
                .filter(
                    models.Conversazione.tipo == "privata",
                    models.Conversazione.id_docente == docente.id,
                    models.Conversazione.id_studente == t.id_studente,
                )
                .first()
            )
        if conv_priv is None:
            stu_obj_chat = db.query(models.Studente).filter_by(id=t.id_studente).first()
            stu_u_chat = db.query(models.Utente).filter_by(id=t.id_studente).first()
            ist_id_chat = (
                stu_obj_chat.id_istituto
                if stu_obj_chat is not None
                else contesto.istituto_attivo_id
            )
            gruppo_priv = models.Gruppo(
                id_istituto=ist_id_chat,
                id_classe=None,
                id_docente=docente.id,
                id_materia=qz.id_materia,
                nome=f"Privata - {stu_u_chat.nome if stu_u_chat else 'Studente'}",
                descrizione="Canale individuale docente-studente",
                is_privato=True,
            )
            db.add(gruppo_priv)
            db.flush()
            db.add(models.GruppoStudente(id_gruppo=gruppo_priv.id, id_studente=t.id_studente))
            conv_priv = models.Conversazione(
                id_gruppo=gruppo_priv.id,
                tipo="privata",
                testo=f"Chat privata con {stu_u_chat.nome if stu_u_chat else 'Studente'}.",
                id_docente=docente.id,
                id_studente=t.id_studente,
            )
            db.add(conv_priv)
            db.flush()

        db.add(
            models.Messaggio(
                testo=testo_chat,
                id_utente=contesto.utente.id,
                id_conversazione=conv_priv.id,
            )
        )
        db.add(
            models.Comunicazione(
                id_docente=docente.id,
                id_materia=qz.id_materia,
                id_studente=t.id_studente,
                id_famiglia=None,
                tipo="comunicazione",
                titolo=f"Valutazione: {qz.titolo}",
                testo=testo_chat[:500],
            )
        )

    db.commit()
    db.refresh(t)
    return _costruisci_tentativo_out(db, t)
