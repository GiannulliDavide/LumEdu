from datetime import datetime, timezone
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

TipoDomanda = Literal["chiusa", "aperta", "numerica"]
SottotipoChiusa = Literal["scelta_multipla", "risposta_breve"]
StatoTentativo = Literal["inviato_in_attesa", "revisionato_docente"]


# ---------------------------------------------------------------------------
# Schemi di richiesta e risposta
# ---------------------------------------------------------------------------


class CreaDomandaRequest(BaseModel):
    materia_id: str
    tipo: TipoDomanda
    sottotipo_chiusa: SottotipoChiusa | None = None
    testo: str = Field(min_length=1)
    opzioni: list[str] | None = None
    indice_corretto: int | None = None
    risposta_attesa: str | None = None
    valore_numerico: float | None = None
    sinonimi_accettati: list[str] = []
    punti_max: int = Field(default=10, ge=1)
    spiegazione: str | None = None
    tolleranza_ortografica: bool = False
    materiale_riferimento_id: int | None = None


class DomandaOut(BaseModel):
    id: int
    materia_id: str
    autore_id: int | None
    tipo: str
    sottotipo_chiusa: str | None
    testo: str
    opzioni: list[str] | None = None
    indice_corretto: int | None = None
    risposta_attesa: str | None = None
    valore_numerico: float | None = None
    sinonimi_accettati: list[str] = []
    punti_max: int
    spiegazione: str | None = None
    tolleranza_ortografica: bool
    materiale_riferimento_id: int | None = None
    ordine: int | None = None


class CreaQuizRequest(BaseModel):
    classe_id: str = Field(min_length=1, max_length=20)
    materia_id: str
    titolo: str = Field(min_length=1, max_length=200)
    argomento: str | None = None
    is_materia_linguistica: bool | None = None
    pubblico: bool = False
    pubblicato: bool = False
    is_compito_in_classe: bool = False
    accumulo_punti_ripetizione: bool = False
    soglia_errori_allerta: int = Field(default=3, ge=1)
    domande_ids: list[int] = Field(min_length=1)


class AggiornaQuizRequest(BaseModel):
    titolo: str | None = Field(default=None, min_length=1, max_length=200)
    argomento: str | None = None
    pubblico: bool | None = None
    pubblicato: bool | None = None
    is_compito_in_classe: bool | None = None
    accumulo_punti_ripetizione: bool | None = None
    soglia_errori_allerta: int | None = Field(default=None, ge=1)


class QuizOut(BaseModel):
    id: int
    istituto_id: int
    classe_id: str
    materia_id: str
    docente_id: int
    docente_nome: str
    is_materia_linguistica: bool
    titolo: str
    argomento: str | None
    pubblico: bool
    pubblicato: bool
    is_compito_in_classe: bool
    accumulo_punti_ripetizione: bool
    soglia_errori_allerta: int
    num_domande: int
    punteggio_massimo: int
    data_pubblicazione: datetime | None
    creato_il: datetime


class QuizDettaglioOut(QuizOut):
    domande: list[DomandaOut]


class OverrideDsaQuizPayload(BaseModel):
    override_json: dict[str, Any]


class OverrideDsaQuizOut(BaseModel):
    studente_id: int
    quiz_id: int
    override_json: dict[str, Any]
    aggiornato_il: datetime


class RispostaInviaIn(BaseModel):
    domanda_id: int
    indice_selezionato: int | None = None
    testo_risposta: str | None = None
    usata_dettatura: bool = False


class ConsegnaQuizRequest(BaseModel):
    risposte: list[RispostaInviaIn] = Field(min_length=1)
    override_dsa_usati: dict[str, Any] | None = None


class RispostaOut(BaseModel):
    id: int
    domanda_id: int
    ordine: int | None
    testo_domanda: str
    tipo: str
    opzioni: list[str] | None = None
    indice_selezionato: int | None
    indice_corretto: int | None = None
    testo_risposta: str | None
    risposta_corretta: str | None = None
    valore_numerico_corretto: float | None = None
    usata_dettatura: bool
    esito_automatico: str
    stato_valutazione: str
    punteggio_max: float
    punteggio_automatico: float | None
    punteggio_finale: float | None
    tipo_errore_ortografico: str | None
    avviso_ortografico: str | None
    grafia_corretta_suggerita: str | None
    feedback_docente: str | None
    spiegazione_sbloccata: bool
    spiegazione: str | None = None


class TentativoOut(BaseModel):
    id: int
    quiz_id: int
    quiz_titolo: str
    studente_id: int
    studente_nome: str
    classe_id: str
    materia_id: str
    numero_tentativo: int
    is_ripasso: bool
    conteggia_nel_percorso: bool
    inviato_al_docente: bool
    stato: str
    punteggio_auto_chiuse: float
    punteggio_docente_totale: float | None
    punteggio_massimo_totale: float
    punti_assegnati: float
    override_dsa_usati: dict[str, Any] | None
    data_invio: datetime
    data_revisione_docente: datetime | None
    docente_revisore_id: int | None


class TentativoDettaglioOut(TentativoOut):
    risposte: list[RispostaOut]
    delta_punti: float | None = None
    badge_sbloccati: list[str] = []


class ValutazioneRispostaIn(BaseModel):
    risposta_id: int
    punteggio_finale: float = Field(ge=0.0)
    feedback_docente: str | None = None


class RevisioneTentativoRequest(BaseModel):
    valutazioni: list[ValutazioneRispostaIn] = Field(min_length=1)


# ---------------------------------------------------------------------------
# Helper interni
# ---------------------------------------------------------------------------


def _verifica_docente(contesto: ContestoAutenticato) -> models.Docente:
    if not isinstance(contesto.utente, models.Docente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Funzione riservata agli account docente.",
        )
    if contesto.istituto_attivo_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nessun istituto attivo selezionato.",
        )
    return contesto.utente


def _recupera_studente_per_famiglia(
    famiglia: models.Famiglia,
    studente_id: int | None,
    db: Session,
) -> models.Studente | None:
    query = (
        db.query(models.Studente)
        .join(
            models.FamigliaStudente,
            models.FamigliaStudente.studente_id == models.Studente.id,
        )
        .filter(models.FamigliaStudente.famiglia_id == famiglia.id)
    )
    if studente_id is not None:
        studente = query.filter(models.Studente.id == studente_id).first()
        if studente is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Questo studente non è collegato al tuo account famiglia.",
            )
        return studente
    return query.order_by(models.Studente.nome).first()


def _quiz_visibile_a_studente(
    db: Session,
    quiz: models.QuizDidattico,
    studente: models.Studente,
) -> bool:
    if not quiz.pubblicato or quiz.istituto_id != studente.istituto_id:
        return False

    gruppo = (
        db.query(models.GruppoClasse)
        .join(
            models.IscrizioneGruppo,
            models.IscrizioneGruppo.gruppo_id == models.GruppoClasse.id,
        )
        .filter(
            models.IscrizioneGruppo.studente_id == studente.id,
            models.GruppoClasse.istituto_id == studente.istituto_id,
            models.GruppoClasse.nome == quiz.classe_id,
            models.GruppoClasse.materia_id == quiz.materia_id,
            models.GruppoClasse.docente_id == quiz.docente_id,
        )
        .first()
    )
    return gruppo is not None


def _quiz_fruibile_da_studente(
    db: Session,
    quiz: models.QuizDidattico,
    studente: models.Studente,
) -> bool:
    if _quiz_visibile_a_studente(db, quiz, studente):
        return True
    return bool(quiz.pubblico and quiz.pubblicato)


def _parse_numero(testo: str | None) -> float | None:
    if testo is None:
        return None
    pulito = testo.strip().replace(",", ".")
    if not pulito:
        return None
    try:
        return float(pulito)
    except ValueError:
        return None


def _risolvi_tolleranza_ortografica(
    quiz: models.QuizDidattico,
    domanda: models.DomandaQuiz,
    studente: models.Studente,
    override_dsa: dict[str, Any] | None,
) -> bool:
    if quiz.is_materia_linguistica:
        return False
    if not domanda.tolleranza_ortografica:
        return False

    for fonte in (override_dsa, studente.configurazione_dsa):
        if isinstance(fonte, dict):
            for chiave in ("tolleranza_ortografica", "tolleranzaOrtografica"):
                if chiave in fonte and isinstance(fonte[chiave], bool):
                    return fonte[chiave]
    return True


def _aggiorna_tracciamento_errori(
    db: Session,
    studente: models.Studente,
    quiz: models.QuizDidattico,
    domanda_id: int,
    numero_domanda: int | None,
    risposta_corretta: bool,
) -> None:
    traccia = (
        db.query(models.TracciamentoErroriEsercizio)
        .filter(
            models.TracciamentoErroriEsercizio.studente_id == studente.id,
            models.TracciamentoErroriEsercizio.quiz_id == quiz.id,
            models.TracciamentoErroriEsercizio.domanda_id == domanda_id,
        )
        .first()
    )
    if traccia is None:
        traccia = models.TracciamentoErroriEsercizio(
            studente_id=studente.id,
            quiz_id=quiz.id,
            domanda_id=domanda_id,
            errori_consecutivi=0,
            notifica_inviata_per_serie=False,
        )
        db.add(traccia)

    if risposta_corretta:
        traccia.errori_consecutivi = 0
        traccia.notifica_inviata_per_serie = False
        return

    traccia.errori_consecutivi += 1
    traccia.ultimo_errore_at = datetime.now(timezone.utc)

    if (
        traccia.errori_consecutivi >= quiz.soglia_errori_allerta
        and not traccia.notifica_inviata_per_serie
    ):
        etichetta_domanda = (
            f"domanda n° {numero_domanda}"
            if numero_domanda is not None
            else f"domanda #{domanda_id}"
        )
        db.add(
            models.NotificaDidattica(
                tipo="allerta_errori",
                destinatario_ruolo="docente",
                istituto_id=quiz.istituto_id,
                docente_id=quiz.docente_id,
                studente_id=studente.id,
                classe_id=quiz.classe_id,
                materia_id=quiz.materia_id,
                quiz_id=quiz.id,
                domanda_id=domanda_id,
                numero_domanda=numero_domanda,
                titolo=f"Allerta errori consecutivi — {studente.nome}",
                messaggio=(
                    f"{studente.nome} ha sbagliato {traccia.errori_consecutivi} volte "
                    f"consecutive la {etichetta_domanda} del quiz '{quiz.titolo}'."
                ),
                letta=False,
            )
        )
        traccia.notifica_inviata_per_serie = True


def _verifica_e_sblocca_badge(
    db: Session,
    studente: models.Studente,
) -> list[str]:
    """Calcola punti da tentativi_quiz.punti_assegnati e sblocca eventuali nuovi badge."""
    db.flush()
    catalogo = db.query(models.BadgeTraguardo).all()
    if not catalogo:
        return []

    tentativi_stu = (
        db.query(models.TentativoQuiz)
        .filter(
            models.TentativoQuiz.studente_id == studente.id,
            models.TentativoQuiz.conteggia_nel_percorso.is_(True),
        )
        .all()
    )
    punti_totali = sum(t.punti_assegnati for t in tentativi_stu)
    punti_per_materia: dict[str, float] = {}
    for t in tentativi_stu:
        punti_per_materia[t.materia_id] = (
            punti_per_materia.get(t.materia_id, 0.0) + t.punti_assegnati
        )
    quiz_completati = len({t.quiz_id for t in tentativi_stu})

    gia_sbloccati_stu = {
        r[0]
        for r in db.query(models.BadgeSbloccato.badge_id)
        .filter(models.BadgeSbloccato.studente_id == studente.id)
        .all()
    }

    # Obiettivo cooperativo attivo solo se la classe ha almeno 2 studenti DSA unici
    num_studenti_classe = (
        db.query(func.count(func.distinct(models.IscrizioneGruppo.studente_id)))
        .join(
            models.GruppoClasse,
            models.GruppoClasse.id == models.IscrizioneGruppo.gruppo_id,
        )
        .filter(
            models.GruppoClasse.istituto_id == studente.istituto_id,
            models.GruppoClasse.nome == studente.classe,
        )
        .scalar()
        or 0
    )
    cooperativo_attivo = num_studenti_classe >= 2
    punti_classe_totali = 0.0
    punti_classe_per_materia: dict[str, float] = {}
    gia_sbloccati_classe: set[str] = set()

    if cooperativo_attivo:
        tentativi_classe = (
            db.query(models.TentativoQuiz)
            .join(
                models.Studente,
                models.Studente.id == models.TentativoQuiz.studente_id,
            )
            .filter(
                models.Studente.istituto_id == studente.istituto_id,
                models.TentativoQuiz.classe_id == studente.classe,
                models.TentativoQuiz.conteggia_nel_percorso.is_(True),
            )
            .all()
        )
        punti_classe_totali = sum(t.punti_assegnati for t in tentativi_classe)
        for t in tentativi_classe:
            punti_classe_per_materia[t.materia_id] = (
                punti_classe_per_materia.get(t.materia_id, 0.0) + t.punti_assegnati
            )
        gia_sbloccati_classe = {
            r[0]
            for r in db.query(models.BadgeSbloccato.badge_id)
            .filter(
                models.BadgeSbloccato.studente_id.is_(None),
                models.BadgeSbloccato.istituto_id == studente.istituto_id,
                models.BadgeSbloccato.classe_id == studente.classe,
            )
            .all()
        }

    nuovi_sbloccati: list[str] = []
    for badge in catalogo:
        if badge.ambito == "individuale":
            if badge.id in gia_sbloccati_stu:
                continue
            raggiunto = False
            if badge.regola_tipo == "punti_totali":
                raggiunto = punti_totali >= badge.soglia_punti
            elif badge.regola_tipo == "punti_materia" and badge.materia_id:
                raggiunto = punti_per_materia.get(badge.materia_id, 0.0) >= badge.soglia_punti
            elif badge.regola_tipo == "quiz_completati":
                raggiunto = quiz_completati >= badge.soglia_punti

            if raggiunto:
                db.add(
                    models.BadgeSbloccato(
                        badge_id=badge.id,
                        studente_id=studente.id,
                        istituto_id=studente.istituto_id,
                        classe_id=studente.classe,
                    )
                )
                for ruolo in ("studente", "famiglia"):
                    db.add(
                        models.NotificaDidattica(
                            tipo="traguardo_raggiunto",
                            destinatario_ruolo=ruolo,
                            istituto_id=studente.istituto_id,
                            studente_id=studente.id,
                            classe_id=studente.classe,
                            materia_id=badge.materia_id,
                            titolo=f"Nuovo badge sbloccato: {badge.titolo}",
                            messaggio=f"{studente.nome} ha sbloccato '{badge.titolo}'!",
                            letta=False,
                        )
                    )
                nuovi_sbloccati.append(badge.id)

        elif badge.ambito == "cooperativo" and cooperativo_attivo:
            if badge.id in gia_sbloccati_classe:
                continue
            raggiunto = False
            if badge.regola_tipo == "punti_totali":
                raggiunto = punti_classe_totali >= badge.soglia_punti
            elif badge.regola_tipo == "punti_materia" and badge.materia_id:
                raggiunto = (
                    punti_classe_per_materia.get(badge.materia_id, 0.0)
                    >= badge.soglia_punti
                )

            if raggiunto:
                db.add(
                    models.BadgeSbloccato(
                        badge_id=badge.id,
                        studente_id=None,
                        istituto_id=studente.istituto_id,
                        classe_id=studente.classe,
                    )
                )
                db.add(
                    models.NotificaDidattica(
                        tipo="traguardo_raggiunto",
                        destinatario_ruolo="tutti",
                        istituto_id=studente.istituto_id,
                        classe_id=studente.classe,
                        materia_id=badge.materia_id,
                        titolo=f"Traguardo di classe: {badge.titolo}",
                        messaggio=f"La classe {studente.classe} ha sbloccato '{badge.titolo}'!",
                        letta=False,
                    )
                )
                nuovi_sbloccati.append(badge.id)

    return nuovi_sbloccati


def _serializza_domanda(
    d: models.DomandaQuiz,
    includi_soluzioni: bool,
    ordine: int | None = None,
) -> DomandaOut:
    return DomandaOut(
        id=d.id,
        materia_id=d.materia_id,
        autore_id=d.autore_id,
        tipo=d.tipo,
        sottotipo_chiusa=d.sottotipo_chiusa,
        testo=d.testo,
        opzioni=list(d.opzioni) if d.opzioni is not None else None,
        indice_corretto=d.indice_corretto if includi_soluzioni else None,
        risposta_attesa=d.risposta_attesa if includi_soluzioni else None,
        valore_numerico=d.valore_numerico if includi_soluzioni else None,
        sinonimi_accettati=list(d.sinonimi_accettati or []) if includi_soluzioni else [],
        punti_max=d.punti_max,
        spiegazione=d.spiegazione if includi_soluzioni else None,
        tolleranza_ortografica=d.tolleranza_ortografica,
        materiale_riferimento_id=d.materiale_riferimento_id,
        ordine=ordine,
    )


def _serializza_quiz(
    db: Session,
    quiz_list: list[models.QuizDidattico],
) -> list[QuizOut]:
    if not quiz_list:
        return []
    quiz_ids = [q.id for q in quiz_list]
    docenti_ids = {q.docente_id for q in quiz_list}
    docenti_map = {
        uid: nome
        for uid, nome in db.query(models.Utente.id, models.Utente.nome)
        .filter(models.Utente.id.in_(docenti_ids))
        .all()
    }
    stats_rows = (
        db.query(
            models.QuizDomanda.quiz_id,
            func.count(models.QuizDomanda.domanda_id),
            func.coalesce(func.sum(models.DomandaQuiz.punti_max), 0),
        )
        .join(models.DomandaQuiz, models.DomandaQuiz.id == models.QuizDomanda.domanda_id)
        .filter(models.QuizDomanda.quiz_id.in_(quiz_ids))
        .group_by(models.QuizDomanda.quiz_id)
        .all()
    )
    stats_map = {qid: (cnt, int(tot)) for qid, cnt, tot in stats_rows}

    out: list[QuizOut] = []
    for q in quiz_list:
        num_dom, pt_max = stats_map.get(q.id, (0, 0))
        out.append(
            QuizOut(
                id=q.id,
                istituto_id=q.istituto_id,
                classe_id=q.classe_id,
                materia_id=q.materia_id,
                docente_id=q.docente_id,
                docente_nome=docenti_map.get(q.docente_id, "Docente"),
                is_materia_linguistica=q.is_materia_linguistica,
                titolo=q.titolo,
                argomento=q.argomento,
                pubblico=q.pubblico,
                pubblicato=q.pubblicato,
                is_compito_in_classe=q.is_compito_in_classe,
                accumulo_punti_ripetizione=q.accumulo_punti_ripetizione,
                soglia_errori_allerta=q.soglia_errori_allerta,
                num_domande=num_dom,
                punteggio_massimo=pt_max,
                data_pubblicazione=q.data_pubblicazione,
                creato_il=q.creato_il,
            )
        )
    return out


def _serializza_tentativo_dettaglio(
    db: Session,
    tentativo: models.TentativoQuiz,
    is_docente: bool,
    delta_punti: float | None = None,
    badge_sbloccati: list[str] | None = None,
) -> TentativoDettaglioOut:
    quiz = db.query(models.QuizDidattico).filter_by(id=tentativo.quiz_id).first()
    studente = db.query(models.Utente).filter_by(id=tentativo.studente_id).first()

    ordine_map = {
        r.domanda_id: r.ordine
        for r in db.query(models.QuizDomanda)
        .filter(models.QuizDomanda.quiz_id == tentativo.quiz_id)
        .all()
    }
    righe_risposte = (
        db.query(models.RispostaQuiz, models.DomandaQuiz)
        .join(models.DomandaQuiz, models.DomandaQuiz.id == models.RispostaQuiz.domanda_id)
        .filter(models.RispostaQuiz.tentativo_id == tentativo.id)
        .all()
    )
    righe_risposte.sort(key=lambda pair: (ordine_map.get(pair[1].id, 9999), pair[0].id))

    risposte_out: list[RispostaOut] = []
    for r, d in righe_risposte:
        mostra_soluzione = is_docente or r.spiegazione_sbloccata
        sol_testuale: str | None = None
        if mostra_soluzione:
            if (
                d.tipo == "chiusa"
                and d.opzioni
                and d.indice_corretto is not None
                and 0 <= d.indice_corretto < len(d.opzioni)
            ):
                sol_testuale = d.opzioni[d.indice_corretto]
            elif d.risposta_attesa:
                sol_testuale = d.risposta_attesa
            elif d.valore_numerico is not None:
                sol_testuale = f"{d.valore_numerico:g}"

        risposte_out.append(
            RispostaOut(
                id=r.id,
                domanda_id=r.domanda_id,
                ordine=ordine_map.get(r.domanda_id),
                testo_domanda=d.testo,
                tipo=r.tipo,
                opzioni=list(d.opzioni) if d.opzioni is not None else None,
                indice_selezionato=r.indice_selezionato,
                indice_corretto=d.indice_corretto if mostra_soluzione else None,
                testo_risposta=r.testo_risposta,
                risposta_corretta=sol_testuale,
                valore_numerico_corretto=(
                    d.valore_numerico if mostra_soluzione else None
                ),
                usata_dettatura=r.usata_dettatura,
                esito_automatico=r.esito_automatico,
                stato_valutazione=r.stato_valutazione,
                punteggio_max=r.punteggio_max,
                punteggio_automatico=r.punteggio_automatico,
                punteggio_finale=r.punteggio_finale,
                tipo_errore_ortografico=r.tipo_errore_ortografico,
                avviso_ortografico=r.avviso_ortografico,
                grafia_corretta_suggerita=r.grafia_corretta_suggerita,
                feedback_docente=r.feedback_docente,
                spiegazione_sbloccata=r.spiegazione_sbloccata,
                spiegazione=d.spiegazione if mostra_soluzione else None,
            )
        )

    return TentativoDettaglioOut(
        id=tentativo.id,
        quiz_id=tentativo.quiz_id,
        quiz_titolo=quiz.titolo if quiz else f"Quiz #{tentativo.quiz_id}",
        studente_id=tentativo.studente_id,
        studente_nome=studente.nome if studente else f"Studente #{tentativo.studente_id}",
        classe_id=tentativo.classe_id,
        materia_id=tentativo.materia_id,
        numero_tentativo=tentativo.numero_tentativo,
        is_ripasso=tentativo.is_ripasso,
        conteggia_nel_percorso=tentativo.conteggia_nel_percorso,
        inviato_al_docente=tentativo.inviato_al_docente,
        stato=tentativo.stato,
        punteggio_auto_chiuse=tentativo.punteggio_auto_chiuse,
        punteggio_docente_totale=tentativo.punteggio_docente_totale,
        punteggio_massimo_totale=tentativo.punteggio_massimo_totale,
        punti_assegnati=tentativo.punti_assegnati,
        override_dsa_usati=tentativo.override_dsa_usati,
        data_invio=tentativo.data_invio,
        data_revisione_docente=tentativo.data_revisione_docente,
        docente_revisore_id=tentativo.docente_revisore_id,
        risposte=risposte_out,
        delta_punti=delta_punti,
        badge_sbloccati=badge_sbloccati or [],
    )


# ---------------------------------------------------------------------------
# Endpoints — Banca Domande
# ---------------------------------------------------------------------------


@router.get("/domande", response_model=list[DomandaOut])
def elenco_domande(
    materia_id: str | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    query = db.query(models.DomandaQuiz).filter(
        models.DomandaQuiz.autore_id == docente.id
    )
    if materia_id:
        query = query.filter(models.DomandaQuiz.materia_id == materia_id)
    domande = query.order_by(models.DomandaQuiz.id.desc()).all()
    return [_serializza_domanda(d, includi_soluzioni=True) for d in domande]


@router.post("/domande", response_model=DomandaOut, status_code=status.HTTP_201_CREATED)
def crea_domanda(
    dati: CreaDomandaRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    materia = db.query(models.Materia).filter_by(id=dati.materia_id).first()
    if materia is None:
        raise HTTPException(status_code=404, detail="Materia non trovata.")

    sottotipo = dati.sottotipo_chiusa
    if dati.tipo == "chiusa":
        if sottotipo is None:
            sottotipo = "risposta_breve" if dati.risposta_attesa and not dati.opzioni else "scelta_multipla"
        if sottotipo == "scelta_multipla":
            if not dati.opzioni or len(dati.opzioni) < 2:
                raise HTTPException(status_code=400, detail="Indica almeno 2 opzioni per scelta multipla.")
            if dati.indice_corretto is None or not (0 <= dati.indice_corretto < len(dati.opzioni)):
                raise HTTPException(status_code=400, detail="indice_corretto non valido per le opzioni indicate.")
        elif not dati.risposta_attesa or not dati.risposta_attesa.strip():
            raise HTTPException(status_code=400, detail="Indica risposta_attesa per le domande a risposta breve.")
    else:
        sottotipo = None

    if dati.tipo == "numerica" and dati.valore_numerico is None:
        if _parse_numero(dati.risposta_attesa) is None:
            raise HTTPException(status_code=400, detail="Indica valore_numerico per le domande numeriche.")

    valore_num = dati.valore_numerico
    if dati.tipo == "numerica" and valore_num is None:
        valore_num = _parse_numero(dati.risposta_attesa)

    domanda = models.DomandaQuiz(
        materia_id=materia.id,
        autore_id=docente.id,
        tipo=dati.tipo,
        sottotipo_chiusa=sottotipo,
        testo=dati.testo.strip(),
        opzioni=dati.opzioni,
        indice_corretto=dati.indice_corretto,
        risposta_attesa=dati.risposta_attesa.strip() if dati.risposta_attesa else None,
        valore_numerico=valore_num,
        sinonimi_accettati=dati.sinonimi_accettati,
        punti_max=dati.punti_max,
        spiegazione=dati.spiegazione.strip() if dati.spiegazione else None,
        tolleranza_ortografica=False if materia.is_linguistica else dati.tolleranza_ortografica,
        materiale_riferimento_id=dati.materiale_riferimento_id,
    )
    db.add(domanda)
    db.commit()
    db.refresh(domanda)
    return _serializza_domanda(domanda, includi_soluzioni=True)


# ---------------------------------------------------------------------------
# Endpoints — Quiz
# ---------------------------------------------------------------------------


@router.get("/quiz", response_model=list[QuizOut])
def elenco_quiz(
    materia_id: str | None = Query(default=None),
    classe_id: str | None = Query(default=None),
    solo_pubblicati: bool = Query(default=False, description="Solo docenti"),
    studente_id: int | None = Query(default=None, description="Usato dall'account famiglia"),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    utente = contesto.utente

    if isinstance(utente, models.Docente):
        query = db.query(models.QuizDidattico).filter(
            models.QuizDidattico.istituto_id == contesto.istituto_attivo_id,
            models.QuizDidattico.docente_id == utente.id,
        )
        if solo_pubblicati:
            query = query.filter(models.QuizDidattico.pubblicato.is_(True))
        if materia_id:
            query = query.filter(models.QuizDidattico.materia_id == materia_id)
        if classe_id:
            query = query.filter(models.QuizDidattico.classe_id == classe_id.strip().upper())
        quizzes = query.order_by(models.QuizDidattico.creato_il.desc(), models.QuizDidattico.id.desc()).all()
        return _serializza_quiz(db, quizzes)

    target_studente = (
        utente
        if isinstance(utente, models.Studente)
        else _recupera_studente_per_famiglia(utente, studente_id, db)
        if isinstance(utente, models.Famiglia)
        else None
    )
    if target_studente is None:
        return []

    query = db.query(models.QuizDidattico).filter(
        models.QuizDidattico.istituto_id == target_studente.istituto_id,
        models.QuizDidattico.pubblicato.is_(True),
    )
    if materia_id:
        query = query.filter(models.QuizDidattico.materia_id == materia_id)

    candidati = query.order_by(
        models.QuizDidattico.data_pubblicazione.desc(),
        models.QuizDidattico.id.desc(),
    ).all()
    visibili = [q for q in candidati if _quiz_visibile_a_studente(db, q, target_studente)]
    return _serializza_quiz(db, visibili)


@router.get("/quiz/archivio-pubblico", response_model=list[QuizOut])
def archivio_pubblico_quiz(
    materia_id: str | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    query = db.query(models.QuizDidattico).filter(
        models.QuizDidattico.pubblico.is_(True),
        models.QuizDidattico.pubblicato.is_(True),
    )
    if materia_id:
        query = query.filter(models.QuizDidattico.materia_id == materia_id)

    quizzes = query.order_by(
        models.QuizDidattico.data_pubblicazione.desc(),
        models.QuizDidattico.id.desc(),
    ).all()
    return _serializza_quiz(db, quizzes)


@router.get("/quiz/{quiz_id}", response_model=QuizDettaglioOut)
def dettaglio_quiz(
    quiz_id: int,
    studente_id: int | None = Query(default=None, description="Usato dall'account famiglia"),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    quiz = db.query(models.QuizDidattico).filter_by(id=quiz_id).first()
    if quiz is None:
        raise HTTPException(status_code=404, detail="Quiz non trovato.")

    utente = contesto.utente
    is_docente = False
    if isinstance(utente, models.Docente):
        e_proprietario = (
            quiz.istituto_id == contesto.istituto_attivo_id
            and quiz.docente_id == utente.id
        )
        if not e_proprietario and not (quiz.pubblico and quiz.pubblicato):
            raise HTTPException(status_code=403, detail="Non hai accesso a questo quiz.")
        is_docente = True
    elif isinstance(utente, models.Studente):
        if not _quiz_fruibile_da_studente(db, quiz, utente):
            raise HTTPException(status_code=403, detail="Non hai accesso a questo quiz.")
    elif isinstance(utente, models.Famiglia):
        figlio = _recupera_studente_per_famiglia(utente, studente_id, db)
        if figlio is None or not _quiz_fruibile_da_studente(db, quiz, figlio):
            raise HTTPException(status_code=403, detail="Non hai accesso a questo quiz.")
    else:
        raise HTTPException(status_code=403, detail="Accesso non consentito.")

    righe = (
        db.query(models.QuizDomanda.ordine, models.DomandaQuiz)
        .join(models.DomandaQuiz, models.DomandaQuiz.id == models.QuizDomanda.domanda_id)
        .filter(models.QuizDomanda.quiz_id == quiz.id)
        .order_by(models.QuizDomanda.ordine.asc())
        .all()
    )
    meta = _serializza_quiz(db, [quiz])[0]
    return QuizDettaglioOut(
        **meta.model_dump(),
        domande=[
            _serializza_domanda(d, includi_soluzioni=is_docente, ordine=ordine)
            for ordine, d in righe
        ],
    )


@router.post("/quiz", response_model=QuizDettaglioOut, status_code=status.HTTP_201_CREATED)
def crea_quiz(
    dati: CreaQuizRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    classe_norm = dati.classe_id.strip().upper()
    materia = db.query(models.Materia).filter_by(id=dati.materia_id).first()
    if materia is None:
        raise HTTPException(status_code=404, detail="Materia non trovata.")

    if len(dati.domande_ids) != len(set(dati.domande_ids)):
        raise HTTPException(status_code=400, detail="domande_ids contiene ID duplicati.")

    domande = (
        db.query(models.DomandaQuiz)
        .filter(models.DomandaQuiz.id.in_(dati.domande_ids))
        .all()
    )
    domande_map = {d.id: d for d in domande}
    mancanti = [did for did in dati.domande_ids if did not in domande_map]
    if mancanti:
        raise HTTPException(status_code=404, detail=f"Domande non trovate: {mancanti}")

    gruppo = (
        db.query(models.GruppoClasse)
        .filter(
            models.GruppoClasse.istituto_id == contesto.istituto_attivo_id,
            models.GruppoClasse.nome == classe_norm,
            models.GruppoClasse.materia_id == materia.id,
        )
        .first()
    )
    is_ling = (
        dati.is_materia_linguistica
        if dati.is_materia_linguistica is not None
        else (
            gruppo.is_linguistica
            if gruppo is not None and gruppo.is_linguistica is not None
            else materia.is_linguistica
        )
    )

    quiz = models.QuizDidattico(
        istituto_id=contesto.istituto_attivo_id,
        classe_id=classe_norm,
        materia_id=materia.id,
        docente_id=docente.id,
        is_materia_linguistica=is_ling,
        titolo=dati.titolo.strip(),
        argomento=dati.argomento.strip() if dati.argomento else None,
        pubblico=dati.pubblico,
        pubblicato=dati.pubblicato,
        is_compito_in_classe=dati.is_compito_in_classe,
        accumulo_punti_ripetizione=dati.accumulo_punti_ripetizione,
        soglia_errori_allerta=dati.soglia_errori_allerta,
        data_pubblicazione=datetime.now(timezone.utc) if dati.pubblicato else None,
    )
    db.add(quiz)
    db.flush()

    for idx, did in enumerate(dati.domande_ids, start=1):
        db.add(models.QuizDomanda(quiz_id=quiz.id, domanda_id=did, ordine=idx))

    db.commit()
    meta = _serializza_quiz(db, [quiz])[0]
    return QuizDettaglioOut(
        **meta.model_dump(),
        domande=[
            _serializza_domanda(domande_map[did], includi_soluzioni=True, ordine=idx)
            for idx, did in enumerate(dati.domande_ids, start=1)
        ],
    )


@router.patch("/quiz/{quiz_id}", response_model=QuizOut)
def aggiorna_quiz(
    quiz_id: int,
    dati: AggiornaQuizRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    quiz = (
        db.query(models.QuizDidattico)
        .filter(
            models.QuizDidattico.id == quiz_id,
            models.QuizDidattico.istituto_id == contesto.istituto_attivo_id,
            models.QuizDidattico.docente_id == docente.id,
        )
        .first()
    )
    if quiz is None:
        raise HTTPException(status_code=404, detail="Quiz non trovato o non modificabile.")

    campi = dati.model_dump(exclude_unset=True)
    era_pubblicato = quiz.pubblicato

    for chiave in (
        "titolo",
        "argomento",
        "pubblico",
        "pubblicato",
        "is_compito_in_classe",
        "accumulo_punti_ripetizione",
        "soglia_errori_allerta",
    ):
        if chiave in campi and campi[chiave] is not None:
            val = campi[chiave].strip() if isinstance(campi[chiave], str) else campi[chiave]
            setattr(quiz, chiave, val)

    if not era_pubblicato and quiz.pubblicato and quiz.data_pubblicazione is None:
        quiz.data_pubblicazione = datetime.now(timezone.utc)

    db.commit()
    return _serializza_quiz(db, [quiz])[0]


# ---------------------------------------------------------------------------
# Endpoints — Override DSA per Quiz
# ---------------------------------------------------------------------------


@router.get("/quiz/{quiz_id}/override-dsa", response_model=OverrideDsaQuizOut | None)
def ottieni_override_dsa_quiz(
    quiz_id: int,
    studente_id: int | None = Query(default=None, description="Obbligatorio per i docenti"),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    utente = contesto.utente
    if isinstance(utente, models.Studente):
        target_id = utente.id
    elif isinstance(utente, models.Docente):
        if studente_id is None:
            raise HTTPException(status_code=400, detail="Specifica studente_id.")
        quiz = db.query(models.QuizDidattico).filter_by(id=quiz_id).first()
        if (
            quiz is None
            or quiz.istituto_id != contesto.istituto_attivo_id
            or quiz.docente_id != utente.id
        ):
            raise HTTPException(status_code=403, detail="Non hai accesso a questo quiz.")
        studente = (
            db.query(models.Studente)
            .filter_by(id=studente_id, istituto_id=contesto.istituto_attivo_id)
            .first()
        )
        if studente is None or not _quiz_visibile_a_studente(db, quiz, studente):
            raise HTTPException(
                status_code=403,
                detail="Studente non associato a questo quiz nel tuo istituto attivo.",
            )
        target_id = studente.id
    else:
        raise HTTPException(status_code=403, detail="Accesso non consentito.")

    return (
        db.query(models.OverrideDsaQuiz)
        .filter_by(studente_id=target_id, quiz_id=quiz_id)
        .first()
    )


@router.put("/quiz/{quiz_id}/override-dsa", response_model=OverrideDsaQuizOut)
def salva_override_dsa_quiz(
    quiz_id: int,
    dati: OverrideDsaQuizPayload,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Studente):
        raise HTTPException(status_code=403, detail="Funzione riservata agli studenti.")

    quiz = db.query(models.QuizDidattico).filter_by(id=quiz_id).first()
    if quiz is None or not _quiz_fruibile_da_studente(db, quiz, contesto.utente):
        raise HTTPException(status_code=404, detail="Quiz non trovato.")

    record = (
        db.query(models.OverrideDsaQuiz)
        .filter_by(studente_id=contesto.utente.id, quiz_id=quiz_id)
        .first()
    )
    if record is None:
        record = models.OverrideDsaQuiz(
            studente_id=contesto.utente.id,
            quiz_id=quiz_id,
            override_json=dict(dati.override_json),
        )
        db.add(record)
    else:
        record.override_json = dict(dati.override_json)

    db.commit()
    db.refresh(record)
    return record


# ---------------------------------------------------------------------------
# Endpoints — Consegna, Elenco e Revisione Tentativi
# ---------------------------------------------------------------------------


@router.post(
    "/quiz/{quiz_id}/tentativi",
    response_model=TentativoDettaglioOut,
    status_code=status.HTTP_201_CREATED,
)
def consegna_tentativo_quiz(
    quiz_id: int,
    dati: ConsegnaQuizRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    if not isinstance(contesto.utente, models.Studente):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo gli studenti possono consegnare un tentativo di quiz.",
        )
    studente = contesto.utente

    quiz = db.query(models.QuizDidattico).filter_by(id=quiz_id).first()
    if quiz is None:
        raise HTTPException(status_code=404, detail="Quiz non trovato.")
    assegnato = _quiz_visibile_a_studente(db, quiz, studente)
    if not assegnato and not (quiz.pubblico and quiz.pubblicato):
        raise HTTPException(status_code=404, detail="Quiz non disponibile per questo studente.")

    righe_quiz = (
        db.query(models.QuizDomanda.ordine, models.DomandaQuiz)
        .join(models.DomandaQuiz, models.DomandaQuiz.id == models.QuizDomanda.domanda_id)
        .filter(models.QuizDomanda.quiz_id == quiz.id)
        .all()
    )
    domande_map = {d.id: (ordine, d) for ordine, d in righe_quiz}
    punteggio_massimo_quiz = float(sum(d.punti_max for _, d in righe_quiz))

    ids_inviati = [r.domanda_id for r in dati.risposte]
    if len(ids_inviati) != len(set(ids_inviati)):
        raise HTTPException(status_code=400, detail="Hai inviato due risposte per la stessa domanda.")
    non_valide = [did for did in ids_inviati if did not in domande_map]
    if non_valide:
        raise HTTPException(status_code=400, detail=f"Domande non appartenenti al quiz: {non_valide}")

    override_salvato = (
        db.query(models.OverrideDsaQuiz)
        .filter_by(studente_id=studente.id, quiz_id=quiz.id)
        .first()
    )
    override_effettivo = (
        dict(dati.override_dsa_usati)
        if dati.override_dsa_usati is not None
        else (dict(override_salvato.override_json) if override_salvato else None)
    )

    ultimo_num = (
        db.query(func.max(models.TentativoQuiz.numero_tentativo))
        .filter_by(quiz_id=quiz.id, studente_id=studente.id)
        .scalar()
        or 0
    )
    numero_tentativo = ultimo_num + 1
    is_ripasso = numero_tentativo > 1

    tentativo = models.TentativoQuiz(
        quiz_id=quiz.id,
        studente_id=studente.id,
        classe_id=quiz.classe_id if assegnato else studente.classe,
        materia_id=quiz.materia_id,
        numero_tentativo=numero_tentativo,
        is_ripasso=is_ripasso,
        conteggia_nel_percorso=True,
        inviato_al_docente=assegnato,
        stato="inviato_in_attesa",
        punteggio_auto_chiuse=0.0,
        punteggio_docente_totale=None,
        punteggio_massimo_totale=punteggio_massimo_quiz,
        punti_assegnati=0.0,
        override_dsa_usati=override_effettivo,
    )
    db.add(tentativo)
    db.flush()

    punteggio_auto_tot = 0.0
    ha_aperte = False

    for item in dati.risposte:
        ordine, domanda = domande_map[item.domanda_id]
        tolleranza_attiva = _risolvi_tolleranza_ortografica(
            quiz=quiz,
            domanda=domanda,
            studente=studente,
            override_dsa=override_effettivo,
        )

        tipo_errore: str | None = None
        avviso_ort: str | None = None
        grafia_sugg: str | None = None
        punteggio_auto: float | None = None
        spiegazione_sbloccata = False

        if domanda.tipo == "aperta":
            ha_aperte = True
            esito_auto = "in_attesa_docente"
            stato_val = "in_attesa_docente"
            if (
                not quiz.is_materia_linguistica
                and tolleranza_attiva
                and domanda.risposta_attesa
                and item.testo_risposta
            ):
                check_ort = valuta_risposta_testuale(
                    risposta_studente=item.testo_risposta,
                    soluzione_attesa=domanda.risposta_attesa,
                    is_materia_linguistica=False,
                    tolleranza_attiva=True,
                    sinonimi_accettati=list(domanda.sinonimi_accettati or []),
                )
                if check_ort.esito == "esatta_con_avviso":
                    tipo_errore = check_ort.motivo_tolleranza
                    avviso_ort = check_ort.avviso_non_punitivo
                    grafia_sugg = check_ort.grafia_corretta

        elif domanda.tipo == "numerica":
            val_atteso = (
                domanda.valore_numerico
                if domanda.valore_numerico is not None
                else _parse_numero(domanda.risposta_attesa)
            )
            val_inserito = _parse_numero(item.testo_risposta)
            corretta = (
                val_atteso is not None
                and val_inserito is not None
                and abs(val_atteso - val_inserito) < 0.0001
            )
            esito_auto = "esatta" if corretta else "errata"
            punteggio_auto = float(domanda.punti_max) if corretta else 0.0
            punteggio_auto_tot += punteggio_auto
            stato_val = "provvisoria_automatica"
            spiegazione_sbloccata = True
            if assegnato:
                _aggiorna_tracciamento_errori(db, studente, quiz, domanda.id, ordine, corretta)

        else:
            # domanda.tipo == "chiusa"
            if domanda.sottotipo_chiusa == "risposta_breve" or (
                not domanda.opzioni and domanda.risposta_attesa
            ):
                ris = valuta_risposta_testuale(
                    risposta_studente=item.testo_risposta or "",
                    soluzione_attesa=domanda.risposta_attesa or "",
                    is_materia_linguistica=quiz.is_materia_linguistica,
                    tolleranza_attiva=tolleranza_attiva,
                    sinonimi_accettati=list(domanda.sinonimi_accettati or []),
                )
                esito_auto = ris.esito
                corretta = ris.punteggio_pieno
                tipo_errore = ris.motivo_tolleranza
                avviso_ort = ris.avviso_non_punitivo
                grafia_sugg = ris.grafia_corretta
            else:
                corretta = (
                    item.indice_selezionato is not None
                    and domanda.indice_corretto is not None
                    and item.indice_selezionato == domanda.indice_corretto
                )
                esito_auto = "esatta" if corretta else "errata"

            punteggio_auto = float(domanda.punti_max) if corretta else 0.0
            punteggio_auto_tot += punteggio_auto
            stato_val = "provvisoria_automatica"
            spiegazione_sbloccata = True
            if assegnato:
                _aggiorna_tracciamento_errori(db, studente, quiz, domanda.id, ordine, corretta)

        db.add(
            models.RispostaQuiz(
                tentativo_id=tentativo.id,
                domanda_id=domanda.id,
                tipo=domanda.tipo,
                indice_selezionato=item.indice_selezionato,
                testo_risposta=item.testo_risposta.strip() if item.testo_risposta else None,
                usata_dettatura=item.usata_dettatura,
                esito_automatico=esito_auto,
                stato_valutazione=stato_val,
                punteggio_max=float(domanda.punti_max),
                punteggio_automatico=punteggio_auto,
                punteggio_finale=None,
                tipo_errore_ortografico=tipo_errore,
                avviso_ortografico=avviso_ort,
                grafia_corretta_suggerita=grafia_sugg,
                spiegazione_sbloccata=spiegazione_sbloccata,
            )
        )

    tentativo.punteggio_auto_chiuse = punteggio_auto_tot
    assegna_punti = (numero_tentativo == 1) or quiz.accumulo_punti_ripetizione
    tentativo.punti_assegnati = punteggio_auto_tot if assegna_punti else 0.0

    if not ha_aperte:
        tentativo.stato = "revisionato_docente"
        tentativo.punteggio_docente_totale = punteggio_auto_tot

    if ha_aperte and assegnato:
        db.add(
            models.NotificaDidattica(
                tipo="consegna_quiz",
                destinatario_ruolo="docente",
                istituto_id=quiz.istituto_id,
                docente_id=quiz.docente_id,
                studente_id=studente.id,
                classe_id=quiz.classe_id,
                materia_id=quiz.materia_id,
                quiz_id=quiz.id,
                titolo="Nuova consegna da revisionare",
                messaggio=(
                    f"{studente.nome} ha consegnato il quiz '{quiz.titolo}' "
                    f"(tentativo n° {numero_tentativo}). Sono presenti risposte aperte in attesa."
                ),
                letta=False,
            )
        )

    if numero_tentativo == 1:
        db.add(
            models.NotificaDidattica(
                tipo="traguardo_raggiunto",
                destinatario_ruolo="famiglia",
                istituto_id=studente.istituto_id,
                studente_id=studente.id,
                classe_id=studente.classe,
                materia_id=quiz.materia_id,
                quiz_id=quiz.id,
                titolo=f"Quiz completato da {studente.nome}",
                messaggio=f"{studente.nome} ha completato il quiz '{quiz.titolo}'.",
                letta=False,
            )
        )

    nuovi_badge = _verifica_e_sblocca_badge(db, studente)
    db.commit()
    db.refresh(tentativo)
    return _serializza_tentativo_dettaglio(
        db=db,
        tentativo=tentativo,
        is_docente=False,
        badge_sbloccati=nuovi_badge,
    )


@router.get("/tentativi", response_model=list[TentativoOut])
def elenco_tentativi(
    quiz_id: int | None = Query(default=None),
    studente_id: int | None = Query(default=None),
    stato: StatoTentativo | None = Query(default=None),
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    utente = contesto.utente
    query = db.query(models.TentativoQuiz).join(
        models.QuizDidattico,
        models.QuizDidattico.id == models.TentativoQuiz.quiz_id,
    )

    if isinstance(utente, models.Docente):
        query = query.filter(
            models.QuizDidattico.istituto_id == contesto.istituto_attivo_id,
            models.QuizDidattico.docente_id == utente.id,
            models.TentativoQuiz.inviato_al_docente.is_(True),
        )
        if studente_id is not None:
            query = query.filter(models.TentativoQuiz.studente_id == studente_id)
    elif isinstance(utente, models.Studente):
        query = query.filter(models.TentativoQuiz.studente_id == utente.id)
    elif isinstance(utente, models.Famiglia):
        figlio = _recupera_studente_per_famiglia(utente, studente_id, db)
        if figlio is None:
            return []
        query = query.filter(models.TentativoQuiz.studente_id == figlio.id)
    else:
        return []

    if quiz_id is not None:
        query = query.filter(models.TentativoQuiz.quiz_id == quiz_id)
    if stato is not None:
        query = query.filter(models.TentativoQuiz.stato == stato)

    tentativi = query.order_by(
        models.TentativoQuiz.data_invio.desc(),
        models.TentativoQuiz.id.desc(),
    ).all()
    if not tentativi:
        return []

    q_ids = {t.quiz_id for t in tentativi}
    s_ids = {t.studente_id for t in tentativi}
    quiz_map = {
        q.id: q.titolo
        for q in db.query(models.QuizDidattico).filter(models.QuizDidattico.id.in_(q_ids)).all()
    }
    stu_map = {
        u.id: u.nome
        for u in db.query(models.Utente).filter(models.Utente.id.in_(s_ids)).all()
    }

    return [
        TentativoOut(
            id=t.id,
            quiz_id=t.quiz_id,
            quiz_titolo=quiz_map.get(t.quiz_id, f"Quiz #{t.quiz_id}"),
            studente_id=t.studente_id,
            studente_nome=stu_map.get(t.studente_id, f"Studente #{t.studente_id}"),
            classe_id=t.classe_id,
            materia_id=t.materia_id,
            numero_tentativo=t.numero_tentativo,
            is_ripasso=t.is_ripasso,
            conteggia_nel_percorso=t.conteggia_nel_percorso,
            inviato_al_docente=t.inviato_al_docente,
            stato=t.stato,
            punteggio_auto_chiuse=t.punteggio_auto_chiuse,
            punteggio_docente_totale=t.punteggio_docente_totale,
            punteggio_massimo_totale=t.punteggio_massimo_totale,
            punti_assegnati=t.punti_assegnati,
            override_dsa_usati=t.override_dsa_usati,
            data_invio=t.data_invio,
            data_revisione_docente=t.data_revisione_docente,
            docente_revisore_id=t.docente_revisore_id,
        )
        for t in tentativi
    ]


@router.get("/tentativi/{tentativo_id}", response_model=TentativoDettaglioOut)
def dettaglio_tentativo(
    tentativo_id: int,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    tentativo = db.query(models.TentativoQuiz).filter_by(id=tentativo_id).first()
    if tentativo is None:
        raise HTTPException(status_code=404, detail="Tentativo non trovato.")

    utente = contesto.utente
    is_docente = False
    if isinstance(utente, models.Docente):
        quiz = db.query(models.QuizDidattico).filter_by(id=tentativo.quiz_id).first()
        if (
            quiz is None
            or quiz.istituto_id != contesto.istituto_attivo_id
            or quiz.docente_id != utente.id
            or not tentativo.inviato_al_docente
        ):
            raise HTTPException(status_code=403, detail="Non hai accesso a questo tentativo.")
        is_docente = True
    elif isinstance(utente, models.Studente):
        if tentativo.studente_id != utente.id:
            raise HTTPException(status_code=403, detail="Non hai accesso a questo tentativo.")
    elif isinstance(utente, models.Famiglia):
        collegato = (
            db.query(models.FamigliaStudente)
            .filter_by(famiglia_id=utente.id, studente_id=tentativo.studente_id)
            .first()
        )
        if collegato is None:
            raise HTTPException(status_code=403, detail="Non hai accesso a questo tentativo.")
    else:
        raise HTTPException(status_code=403, detail="Accesso non consentito.")

    return _serializza_tentativo_dettaglio(db, tentativo, is_docente=is_docente)


@router.patch("/tentativi/{tentativo_id}/revisione", response_model=TentativoDettaglioOut)
def revisiona_tentativo(
    tentativo_id: int,
    dati: RevisioneTentativoRequest,
    contesto: ContestoAutenticato = Depends(ottieni_contesto_corrente),
    db: Session = Depends(get_db),
):
    docente = _verifica_docente(contesto)
    tentativo = db.query(models.TentativoQuiz).filter_by(id=tentativo_id).first()
    if tentativo is None:
        raise HTTPException(status_code=404, detail="Tentativo non trovato.")

    quiz = db.query(models.QuizDidattico).filter_by(id=tentativo.quiz_id).first()
    if (
        quiz is None
        or quiz.istituto_id != contesto.istituto_attivo_id
        or quiz.docente_id != docente.id
        or not tentativo.inviato_al_docente
    ):
        raise HTTPException(status_code=403, detail="Non puoi revisionare questo tentativo.")

    studente = db.query(models.Studente).filter_by(id=tentativo.studente_id).first()
    if studente is None:
        raise HTTPException(status_code=404, detail="Studente non trovato.")

    ordine_map = {
        r.domanda_id: r.ordine
        for r in db.query(models.QuizDomanda).filter_by(quiz_id=quiz.id).all()
    }
    risposte_map = {
        r.id: r
        for r in db.query(models.RispostaQuiz).filter_by(tentativo_id=tentativo.id).all()
    }

    for val in dati.valutazioni:
        risposta = risposte_map.get(val.risposta_id)
        if risposta is None:
            raise HTTPException(
                status_code=404,
                detail=f"Risposta {val.risposta_id} non appartenente al tentativo.",
            )
        if val.punteggio_finale > risposta.punteggio_max:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Il punteggio ({val.punteggio_finale}) supera il massimo "
                    f"della domanda ({risposta.punteggio_max})."
                ),
            )

        era_in_attesa = risposta.stato_valutazione == "in_attesa_docente"
        punteggio_prec = (
            risposta.punteggio_finale
            if risposta.punteggio_finale is not None
            else risposta.punteggio_automatico
        )
        era_esatta = punteggio_prec is not None and punteggio_prec > 0
        nuova_esatta = val.punteggio_finale > 0

        risposta.punteggio_finale = val.punteggio_finale
        if val.feedback_docente is not None:
            risposta.feedback_docente = val.feedback_docente.strip() or None
        risposta.spiegazione_sbloccata = True

        if era_in_attesa or (
            punteggio_prec is not None and abs(val.punteggio_finale - punteggio_prec) > 0.0001
        ):
            risposta.stato_valutazione = "revisionata_docente"
        else:
            risposta.stato_valutazione = "confermata_docente"

        # Anti-doppio conteggio: aggiorna la serie solo al primo voto di una domanda aperta
        # oppure se il docente inverte l'esito (esatta <-> errata).
        if era_in_attesa or era_esatta != nuova_esatta:
            _aggiorna_tracciamento_errori(
                db=db,
                studente=studente,
                quiz=quiz,
                domanda_id=risposta.domanda_id,
                numero_domanda=ordine_map.get(risposta.domanda_id),
                risposta_corretta=nuova_esatta,
            )

    tutte_risposte = list(risposte_map.values())
    totale_docente = sum(
        (
            r.punteggio_finale
            if r.punteggio_finale is not None
            else (r.punteggio_automatico or 0.0)
        )
        for r in tutte_risposte
    )
    vecchi_punti = tentativo.punti_assegnati
    assegna_punti = (tentativo.numero_tentativo == 1) or quiz.accumulo_punti_ripetizione
    nuovi_punti = totale_docente if assegna_punti else 0.0
    delta_punti = nuovi_punti - vecchi_punti

    tentativo.punteggio_docente_totale = totale_docente
    tentativo.punti_assegnati = nuovi_punti

    rimaste_in_attesa = any(r.stato_valutazione == "in_attesa_docente" for r in tutte_risposte)
    if not rimaste_in_attesa:
        tentativo.stato = "revisionato_docente"
        tentativo.data_revisione_docente = datetime.now(timezone.utc)
        tentativo.docente_revisore_id = docente.id

    nuovi_badge = _verifica_e_sblocca_badge(db, studente) if delta_punti > 0 else []

    db.add(
        models.NotificaDidattica(
            tipo="revisione_quiz",
            destinatario_ruolo="studente",
            istituto_id=quiz.istituto_id,
            docente_id=docente.id,
            studente_id=studente.id,
            classe_id=quiz.classe_id,
            materia_id=quiz.materia_id,
            quiz_id=quiz.id,
            titolo=f"Quiz corretto da {docente.nome}",
            messaggio=(
                f"Il quiz '{quiz.titolo}' è stato revisionato: "
                f"{totale_docente:g}/{tentativo.punteggio_massimo_totale:g} punti."
            ),
            letta=False,
        )
    )

    db.commit()
    db.refresh(tentativo)
    return _serializza_tentativo_dettaglio(
        db=db,
        tentativo=tentativo,
        is_docente=True,
        delta_punti=delta_punti,
        badge_sbloccati=nuovi_badge,
    )