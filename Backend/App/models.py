from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)

from .database import Base


def _adesso_utc() -> datetime:
    return datetime.now(timezone.utc)


# ===========================================================================
# TABELLE GIÀ ESISTENTI (9) — Istituti, Utenti e Famiglie
# ===========================================================================


class Istituto(Base):
    __tablename__ = "istituti"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(200), nullable=False)
    citta = Column(String(100), nullable=False)
    dominio_email = Column(String(150), unique=True, index=True, nullable=False)


class Utente(Base):
    __tablename__ = "utenti"
    __table_args__ = (
        CheckConstraint(
            "ruolo IN ('studente', 'docente', 'famiglia')",
            name="ck_utenti_ruolo",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(150), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    ruolo = Column(String(20), nullable=False)
    creato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    __mapper_args__ = {
        "polymorphic_on": ruolo,
    }


class Studente(Utente):
    __tablename__ = "studenti"
    __table_args__ = (
        CheckConstraint(
            "cadenza_riepilogo IN ('settimanale', 'bisettimanale', 'mensile')",
            name="ck_studenti_cadenza_riepilogo",
        ),
    )

    id = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    classe = Column(String(20), nullable=False)
    profilo_dsa = Column(Boolean, nullable=False, default=True)
    onboarding_completato = Column(Boolean, nullable=False, default=False)
    cadenza_riepilogo = Column(
        String(20),
        nullable=False,
        default="settimanale",
    )
    risultato_onboarding = Column(JSON, nullable=True)
    configurazione_dsa = Column(JSON, nullable=True)
    configurazione_strumenti = Column(JSON, nullable=True)

    __mapper_args__ = {
        "polymorphic_identity": "studente",
    }


class Docente(Utente):
    __tablename__ = "docenti"

    id = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    istituto_principale_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    __mapper_args__ = {
        "polymorphic_identity": "docente",
    }


class Famiglia(Utente):
    __tablename__ = "famiglie"

    id = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="CASCADE"),
        primary_key=True,
    )

    __mapper_args__ = {
        "polymorphic_identity": "famiglia",
    }


class DocenteIstituto(Base):
    __tablename__ = "docenti_istituti"
    __table_args__ = (
        UniqueConstraint(
            "docente_id",
            "istituto_id",
            name="uq_docente_istituto",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    docente_id = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    email_istituzionale = Column(String(255), unique=True, index=True, nullable=False)


class DocenteMateria(Base):
    __tablename__ = "docenti_materie"
    __table_args__ = (
        UniqueConstraint(
            "docente_id",
            "istituto_id",
            "materia",
            name="uq_docente_istituto_materia",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    docente_id = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    materia = Column(String(100), nullable=False)


class TokenFamiglia(Base):
    __tablename__ = "token_famiglia"
    __table_args__ = (
        CheckConstraint("max_utilizzi >= 1", name="ck_token_max_utilizzi"),
        CheckConstraint("utilizzi_attuali >= 0", name="ck_token_utilizzi_attuali"),
    )

    id = Column(Integer, primary_key=True, index=True)
    codice = Column(String(32), unique=True, index=True, nullable=False)
    studente_id = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    max_utilizzi = Column(Integer, nullable=False, default=2)
    utilizzi_attuali = Column(Integer, nullable=False, default=0)
    scadenza = Column(DateTime(timezone=True), nullable=False)
    attivo = Column(Boolean, nullable=False, default=True)
    creato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class FamigliaStudente(Base):
    __tablename__ = "famiglie_studenti"
    __table_args__ = (
        UniqueConstraint(
            "famiglia_id",
            "studente_id",
            name="uq_famiglia_studente",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    famiglia_id = Column(
        Integer,
        ForeignKey("famiglie.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    studente_id = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    collegato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


# ===========================================================================
# NUOVE TABELLE (18) — Didattica, Quiz, Chat, Notifiche e Badge
# ===========================================================================


class Materia(Base):
    __tablename__ = "materie"

    id = Column(String(60), primary_key=True, index=True)
    nome = Column(String(100), nullable=False)
    is_linguistica = Column(Boolean, nullable=False, default=False)


class GruppoClasse(Base):
    __tablename__ = "gruppi_classe"
    __table_args__ = (
        UniqueConstraint(
            "istituto_id",
            "nome",
            "materia_id",
            name="uq_gruppo_istituto_nome_materia",
        ),
        CheckConstraint(
            "soglia_punti_cooperativa >= 1",
            name="ck_gruppo_soglia_cooperativa",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    nome = Column(String(20), nullable=False)
    materia_id = Column(
        String(60),
        ForeignKey("materie.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    docente_id = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    is_linguistica = Column(Boolean, nullable=True)
    soglia_punti_cooperativa = Column(Integer, nullable=False, default=300)


class IscrizioneGruppo(Base):
    __tablename__ = "iscrizioni_gruppo"

    gruppo_id = Column(
        Integer,
        ForeignKey("gruppi_classe.id", ondelete="CASCADE"),
        primary_key=True,
    )
    studente_id = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    iscritto_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )


class MaterialeDidattico(Base):
    __tablename__ = "materiali_didattici"
    __table_args__ = (
        CheckConstraint(
            "origine IN ('docente', 'archivio_pubblico')",
            name="ck_materiale_origine",
        ),
        CheckConstraint(
            "visibilita IN ('tutte_classi_materia', 'singola_classe', 'singolo_studente')",
            name="ck_materiale_visibilita",
        ),
        CheckConstraint(
            "NOT (is_bozza AND pubblico)",
            name="ck_materiale_bozza_non_pubblica",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    autore_id = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    materia_id = Column(
        String(60),
        ForeignKey("materie.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    classe_id = Column(String(20), nullable=True)
    origine = Column(String(30), nullable=False, default="docente")
    titolo = Column(String(200), nullable=False)
    contenuto = Column(Text, nullable=False)
    contenuto_semplificato = Column(Text, nullable=True)
    parole_chiave = Column(JSON, nullable=True)
    visibilita = Column(String(30), nullable=False, default="tutte_classi_materia")
    destinatario_classe = Column(String(20), nullable=True)
    destinatario_studente_id = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    pubblico = Column(Boolean, nullable=False, default=False)
    is_bozza = Column(Boolean, nullable=False, default=False)
    creato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )
    aggiornato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
        onupdate=_adesso_utc,
    )


class MaterialeLike(Base):
    __tablename__ = "materiali_likes"

    materiale_id = Column(
        Integer,
        ForeignKey("materiali_didattici.id", ondelete="CASCADE"),
        primary_key=True,
    )
    utente_id = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    creato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )


class MaterialeConsigliato(Base):
    __tablename__ = "materiali_consigliati"

    materiale_id = Column(
        Integer,
        ForeignKey("materiali_didattici.id", ondelete="CASCADE"),
        primary_key=True,
    )
    docente_id = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    consigliato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )


class DomandaQuiz(Base):
    __tablename__ = "domande_quiz"
    __table_args__ = (
        CheckConstraint(
            "tipo IN ('chiusa', 'aperta', 'numerica')",
            name="ck_domanda_tipo",
        ),
        CheckConstraint(
            "sottotipo_chiusa IS NULL OR sottotipo_chiusa IN ('scelta_multipla', 'risposta_breve')",
            name="ck_domanda_sottotipo_chiusa",
        ),
        CheckConstraint(
            "punti_max >= 1",
            name="ck_domanda_punti_max",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    materia_id = Column(
        String(60),
        ForeignKey("materie.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    autore_id = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    tipo = Column(String(20), nullable=False)
    sottotipo_chiusa = Column(String(25), nullable=True)
    testo = Column(Text, nullable=False)
    opzioni = Column(JSON, nullable=True)
    indice_corretto = Column(Integer, nullable=True)
    risposta_attesa = Column(Text, nullable=True)
    valore_numerico = Column(Float, nullable=True)
    sinonimi_accettati = Column(JSON, nullable=True)
    punti_max = Column(Integer, nullable=False, default=10)
    spiegazione = Column(Text, nullable=True)
    tolleranza_ortografica = Column(Boolean, nullable=False, default=False)
    materiale_riferimento_id = Column(
        Integer,
        ForeignKey("materiali_didattici.id", ondelete="SET NULL"),
        nullable=True,
    )
    creata_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )


class QuizDidattico(Base):
    __tablename__ = "quiz_didattici"
    __table_args__ = (
        CheckConstraint(
            "soglia_errori_allerta >= 1",
            name="ck_quiz_soglia_errori",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    classe_id = Column(String(20), nullable=False, index=True)
    materia_id = Column(
        String(60),
        ForeignKey("materie.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    docente_id = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    is_materia_linguistica = Column(Boolean, nullable=False, default=False)
    titolo = Column(String(200), nullable=False)
    argomento = Column(String(200), nullable=True)
    pubblico = Column(Boolean, nullable=False, default=False)
    pubblicato = Column(Boolean, nullable=False, default=False)
    is_compito_in_classe = Column(Boolean, nullable=False, default=False)
    accumulo_punti_ripetizione = Column(Boolean, nullable=False, default=False)
    soglia_errori_allerta = Column(Integer, nullable=False, default=3)
    data_pubblicazione = Column(DateTime(timezone=True), nullable=True)
    creato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )


class QuizDomanda(Base):
    __tablename__ = "quiz_domande"
    __table_args__ = (
        UniqueConstraint("quiz_id", "ordine", name="uq_quiz_domande_ordine"),
        CheckConstraint("ordine >= 1", name="ck_quiz_domande_ordine"),
    )

    quiz_id = Column(
        Integer,
        ForeignKey("quiz_didattici.id", ondelete="CASCADE"),
        primary_key=True,
    )
    domanda_id = Column(
        Integer,
        ForeignKey("domande_quiz.id", ondelete="CASCADE"),
        primary_key=True,
    )
    ordine = Column(Integer, nullable=False)


class OverrideDsaQuiz(Base):
    __tablename__ = "override_dsa_quiz"

    studente_id = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    quiz_id = Column(
        Integer,
        ForeignKey("quiz_didattici.id", ondelete="CASCADE"),
        primary_key=True,
    )
    override_json = Column(JSON, nullable=False)
    aggiornato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
        onupdate=_adesso_utc,
    )


class TentativoQuiz(Base):
    __tablename__ = "tentativi_quiz"
    __table_args__ = (
        UniqueConstraint(
            "quiz_id",
            "studente_id",
            "numero_tentativo",
            name="uq_tentativo_quiz_studente_numero",
        ),
        CheckConstraint(
            "numero_tentativo >= 1",
            name="ck_tentativo_numero",
        ),
        CheckConstraint(
            "stato IN ('inviato_in_attesa', 'revisionato_docente')",
            name="ck_tentativo_stato",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(
        Integer,
        ForeignKey("quiz_didattici.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    studente_id = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    classe_id = Column(String(20), nullable=False)
    materia_id = Column(
        String(60),
        ForeignKey("materie.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    numero_tentativo = Column(Integer, nullable=False)
    is_ripasso = Column(Boolean, nullable=False, default=False)
    conteggia_nel_percorso = Column(Boolean, nullable=False, default=True)
    inviato_al_docente = Column(Boolean, nullable=False, default=True)
    stato = Column(String(30), nullable=False, default="inviato_in_attesa")
    punteggio_auto_chiuse = Column(Float, nullable=False, default=0.0)
    punteggio_docente_totale = Column(Float, nullable=True)
    punteggio_massimo_totale = Column(Float, nullable=False)
    punti_assegnati = Column(Float, nullable=False, default=0.0)
    override_dsa_usati = Column(JSON, nullable=True)
    data_invio = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )
    data_revisione_docente = Column(DateTime(timezone=True), nullable=True)
    docente_revisore_id = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="SET NULL"),
        nullable=True,
    )


class RispostaQuiz(Base):
    __tablename__ = "risposte_quiz"
    __table_args__ = (
        UniqueConstraint(
            "tentativo_id",
            "domanda_id",
            name="uq_risposta_tentativo_domanda",
        ),
        CheckConstraint(
            "tipo IN ('chiusa', 'aperta', 'numerica')",
            name="ck_risposta_tipo",
        ),
        CheckConstraint(
            "esito_automatico IN ('esatta', 'esatta_con_avviso', 'errata', 'in_attesa_docente')",
            name="ck_risposta_esito_auto",
        ),
        CheckConstraint(
            "stato_valutazione IN ('provvisoria_automatica', 'in_attesa_docente', 'confermata_docente', 'revisionata_docente')",
            name="ck_risposta_stato_valutazione",
        ),
        CheckConstraint(
            "tipo_errore_ortografico IS NULL OR tipo_errore_ortografico IN ('omissione_doppia', 'inversione_adiacente', 'grafema_omofono', 'combinazione_minore')",
            name="ck_risposta_tipo_errore_ortografico",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    tentativo_id = Column(
        Integer,
        ForeignKey("tentativi_quiz.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    domanda_id = Column(
        Integer,
        ForeignKey("domande_quiz.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    tipo = Column(String(20), nullable=False)
    indice_selezionato = Column(Integer, nullable=True)
    testo_risposta = Column(Text, nullable=True)
    usata_dettatura = Column(Boolean, nullable=False, default=False)
    esito_automatico = Column(String(30), nullable=False)
    stato_valutazione = Column(String(30), nullable=False)
    punteggio_max = Column(Float, nullable=False)
    punteggio_automatico = Column(Float, nullable=True)
    punteggio_finale = Column(Float, nullable=True)
    tipo_errore_ortografico = Column(String(30), nullable=True)
    avviso_ortografico = Column(Text, nullable=True)
    grafia_corretta_suggerita = Column(Text, nullable=True)
    feedback_docente = Column(Text, nullable=True)
    spiegazione_sbloccata = Column(Boolean, nullable=False, default=False)


class TracciamentoErroriEsercizio(Base):
    __tablename__ = "tracciamento_errori_esercizio"
    __table_args__ = (
        CheckConstraint(
            "errori_consecutivi >= 0",
            name="ck_errori_consecutivi_non_neg",
        ),
    )

    studente_id = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    quiz_id = Column(
        Integer,
        ForeignKey("quiz_didattici.id", ondelete="CASCADE"),
        primary_key=True,
    )
    domanda_id = Column(
        Integer,
        ForeignKey("domande_quiz.id", ondelete="CASCADE"),
        primary_key=True,
    )
    errori_consecutivi = Column(Integer, nullable=False, default=0)
    notifica_inviata_per_serie = Column(Boolean, nullable=False, default=False)
    ultimo_errore_at = Column(DateTime(timezone=True), nullable=True)


class StanzaChat(Base):
    __tablename__ = "stanze_chat"
    __table_args__ = (
        UniqueConstraint(
            "istituto_id",
            "classe_id",
            "materia_id",
            name="uq_stanza_istituto_classe_materia",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    gruppo_id = Column(
        Integer,
        ForeignKey("gruppi_classe.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    classe_id = Column(String(20), nullable=False)
    materia_id = Column(
        String(60),
        ForeignKey("materie.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    docente_id = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    nome_stanza = Column(String(150), nullable=False)
    creata_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )


class MessaggioChat(Base):
    __tablename__ = "messaggi_chat"
    __table_args__ = (
        CheckConstraint(
            "tipo_canale IN ('classe', 'privato')",
            name="ck_messaggio_tipo_canale",
        ),
        CheckConstraint(
            "(tipo_canale = 'classe' AND destinatario_id IS NULL) OR "
            "(tipo_canale = 'privato' AND destinatario_id IS NOT NULL)",
            name="ck_messaggio_destinatario_coerente",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    stanza_id = Column(
        Integer,
        ForeignKey("stanze_chat.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    tipo_canale = Column(String(15), nullable=False)
    mittente_id = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    destinatario_id = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    testo = Column(Text, nullable=False)
    creato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )


class NotificaDidattica(Base):
    __tablename__ = "notifiche_didattiche"
    __table_args__ = (
        CheckConstraint(
            "tipo IN ('allerta_errori', 'consegna_quiz', 'revisione_quiz', 'nuovo_materiale', 'traguardo_raggiunto', 'suggerimento_ripasso', 'comunicazione')",
            name="ck_notifica_tipo",
        ),
        CheckConstraint(
            "destinatario_ruolo IN ('docente', 'studente', 'famiglia', 'tutti')",
            name="ck_notifica_destinatario_ruolo",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    tipo = Column(String(30), nullable=False)
    destinatario_ruolo = Column(String(20), nullable=False)
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    docente_id = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    studente_id = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    classe_id = Column(String(20), nullable=True)
    materia_id = Column(
        String(60),
        ForeignKey("materie.id", ondelete="SET NULL"),
        nullable=True,
    )
    quiz_id = Column(
        Integer,
        ForeignKey("quiz_didattici.id", ondelete="SET NULL"),
        nullable=True,
    )
    domanda_id = Column(
        Integer,
        ForeignKey("domande_quiz.id", ondelete="SET NULL"),
        nullable=True,
    )
    numero_domanda = Column(Integer, nullable=True)
    titolo = Column(String(200), nullable=False)
    messaggio = Column(Text, nullable=False)
    letta = Column(Boolean, nullable=False, default=False)
    presa_visione_at = Column(DateTime(timezone=True), nullable=True)
    creata_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )


class BadgeTraguardo(Base):
    __tablename__ = "badge_traguardo"
    __table_args__ = (
        CheckConstraint(
            "ambito IN ('individuale', 'cooperativo')",
            name="ck_badge_ambito",
        ),
        CheckConstraint(
            "regola_tipo IN ('punti_totali', 'punti_materia', 'quiz_completati')",
            name="ck_badge_regola_tipo",
        ),
        CheckConstraint(
            "soglia_punti >= 1",
            name="ck_badge_soglia_punti",
        ),
    )

    id = Column(String(60), primary_key=True, index=True)
    titolo = Column(String(120), nullable=False)
    descrizione = Column(Text, nullable=False)
    icona = Column(String(50), nullable=False)
    ambito = Column(String(20), nullable=False)
    regola_tipo = Column(String(30), nullable=False)
    soglia_punti = Column(Integer, nullable=False)
    materia_id = Column(
        String(60),
        ForeignKey("materie.id", ondelete="SET NULL"),
        nullable=True,
    )


class BadgeSbloccato(Base):
    __tablename__ = "badge_sbloccati"

    id = Column(Integer, primary_key=True, index=True)
    badge_id = Column(
        String(60),
        ForeignKey("badge_traguardo.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    studente_id = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    istituto_id = Column(
        Integer,
        ForeignKey("istituti.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    classe_id = Column(String(20), nullable=True)
    sbloccato_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
    )