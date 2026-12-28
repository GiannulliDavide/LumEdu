from datetime import date, datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB

from .database import Base


def _adesso_utc() -> datetime:
    return datetime.now(timezone.utc)


JSONType = JSON().with_variant(JSONB(), "postgresql")


# ===========================================================================
# 1. STRUTTURA SCOLASTICA: Istituti, Indirizzi, Materie
# ===========================================================================


class Istituto(Base):
    __tablename__ = "istituto"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(200), nullable=False)
    citta = Column(String(100), nullable=False)
    dominio_email = Column(String(150), unique=True, nullable=False)
    creato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class Indirizzo(Base):
    __tablename__ = "indirizzi"
    __table_args__ = (
        CheckConstraint("anno BETWEEN 1 AND 5", name="ck_indirizzi_anno"),
        UniqueConstraint("nome", "anno", name="uq_indirizzi_nome_anno"),
    )

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(150), nullable=False)
    anno = Column(SmallInteger, nullable=False)


class IstitutoIndirizzo(Base):
    __tablename__ = "istituti_indirizzi"

    id_istituto = Column(
        Integer,
        ForeignKey("istituto.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_indirizzo = Column(
        Integer,
        ForeignKey("indirizzi.id", ondelete="CASCADE"),
        primary_key=True,
    )


class Materia(Base):
    __tablename__ = "materie"

    id = Column(Integer, primary_key=True, index=True)
    codice = Column(String(60), unique=True, nullable=False)
    nome = Column(String(120), nullable=False)
    is_linguistica = Column(Boolean, nullable=False, default=False)


class MateriaIndirizzo(Base):
    __tablename__ = "materie_indirizzi"

    id_materia = Column(
        Integer,
        ForeignKey("materie.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_indirizzo = Column(
        Integer,
        ForeignKey("indirizzi.id", ondelete="CASCADE"),
        primary_key=True,
    )


# ===========================================================================
# 2. UTENTI, STUDENTI, DOCENTI, CLASSI E STORICO
# ===========================================================================


class Utente(Base):
    __tablename__ = "utenti"
    __table_args__ = (
        CheckConstraint("ruolo IN ('studente', 'docente')", name="ck_utenti_ruolo"),
    )

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(150), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    ruolo = Column(String(20), nullable=False)
    id_istituto = Column(
        Integer,
        ForeignKey("istituto.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    creato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class Studente(Base):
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
    id_istituto = Column(
        Integer,
        ForeignKey("istituto.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    profilo_dsa = Column(Boolean, nullable=False, default=True)
    onboarding_completato = Column(Boolean, nullable=False, default=False)
    cadenza_riepilogo = Column(String(20), nullable=False, default="settimanale")
    risultato_onboarding = Column(JSONType, nullable=True)
    configurazione_dsa = Column(JSONType, nullable=True)
    configurazione_strumenti = Column(JSONType, nullable=True)


class Docente(Base):
    __tablename__ = "docenti"

    id = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_istituto = Column(
        Integer,
        ForeignKey("istituto.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )


class DocenteIstituto(Base):
    __tablename__ = "docenti_istituti"
    __table_args__ = (
        UniqueConstraint("id_docente", "id_istituto", name="uq_docente_istituto"),
    )

    id = Column(Integer, primary_key=True, index=True)
    id_docente = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=False,
    )
    id_istituto = Column(
        Integer,
        ForeignKey("istituto.id", ondelete="RESTRICT"),
        nullable=False,
    )
    email_istituzionale = Column(String(255), unique=True, nullable=False)


class DocenteMateria(Base):
    __tablename__ = "docente_materia"
    __table_args__ = (
        UniqueConstraint(
            "id_docente",
            "id_materia",
            "id_istituto",
            name="uq_docente_materia_istituto",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    id_docente = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_materia = Column(
        Integer,
        ForeignKey("materie.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_istituto = Column(
        Integer,
        ForeignKey("istituto.id", ondelete="RESTRICT"),
        nullable=False,
    )


class Classe(Base):
    __tablename__ = "classe"
    __table_args__ = (
        CheckConstraint("anno BETWEEN 1 AND 5", name="ck_classe_anno"),
        UniqueConstraint(
            "id_istituto",
            "id_indirizzo",
            "nome",
            "anno",
            "anno_scolastico",
            name="uq_classe_istituto_indirizzo_nome_anno",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    id_istituto = Column(
        Integer,
        ForeignKey("istituto.id", ondelete="RESTRICT"),
        nullable=False,
    )
    id_indirizzo = Column(
        Integer,
        ForeignKey("indirizzi.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    nome = Column(String(20), nullable=False)
    anno = Column(SmallInteger, nullable=False)
    anno_scolastico = Column(String(9), nullable=False, default="2026/2027")
    attivo = Column(Boolean, nullable=False, default=True)


class StudenteClasse(Base):
    __tablename__ = "studente_classe"
    __table_args__ = (
        UniqueConstraint(
            "id_studente",
            "id_classe",
            "anno_scolastico",
            name="uq_studente_classe_storico",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_classe = Column(
        Integer,
        ForeignKey("classe.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    anno_scolastico = Column(String(9), nullable=False, default="2026/2027")
    attivo = Column(Boolean, nullable=False, default=True)
    data_inizio = Column(Date, nullable=False, default=date.today)
    data_fine = Column(Date, nullable=True)


class DocenteClasse(Base):
    __tablename__ = "docente_classe"
    __table_args__ = (
        UniqueConstraint(
            "id_docente",
            "id_classe",
            "id_materia",
            "anno_scolastico",
            name="uq_docente_classe_materia",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    id_docente = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_classe = Column(
        Integer,
        ForeignKey("classe.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_materia = Column(
        Integer,
        ForeignKey("materie.id", ondelete="CASCADE"),
        nullable=False,
    )
    anno_scolastico = Column(String(9), nullable=False, default="2026/2027")
    attivo = Column(Boolean, nullable=False, default=True)


# ===========================================================================
# 3. TOKEN ATTIVAZIONE E ACCOUNT FAMIGLIA
# ===========================================================================


class Token(Base):
    __tablename__ = "token"
    __table_args__ = (
        CheckConstraint("char_length(codice) >= 8", name="ck_token_codice_len"),
        CheckConstraint("numero_utilizzi >= 1", name="ck_token_num_utilizzi"),
        CheckConstraint("utilizzi_effettuati >= 0", name="ck_token_utilizzi_eff"),
        CheckConstraint(
            "utilizzi_effettuati <= numero_utilizzi",
            name="ck_token_utilizzi_limite",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    codice = Column(String(32), unique=True, nullable=False)
    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    numero_utilizzi = Column(Integer, nullable=False, default=2)
    utilizzi_effettuati = Column(Integer, nullable=False, default=0)
    scadenza = Column(DateTime(timezone=True), nullable=False)
    attivo = Column(Boolean, nullable=False, default=True)
    creato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class Famiglia(Base):
    __tablename__ = "famiglia"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(150), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    id_token = Column(
        Integer,
        ForeignKey("token.id", ondelete="RESTRICT"),
        nullable=False,
    )
    creato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class StudenteFamiglia(Base):
    __tablename__ = "studente_famiglia"

    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_famiglia = Column(
        Integer,
        ForeignKey("famiglia.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_token = Column(
        Integer,
        ForeignKey("token.id", ondelete="SET NULL"),
        nullable=True,
    )
    collegato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


# ===========================================================================
# 4. PREFERENZE STRUMENTI COMPENSATIVI E SESSIONI
# ===========================================================================


class PreferenzeStrumentiStudente(Base):
    __tablename__ = "preferenze_strumenti_studente"

    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    tema = Column(String(20), nullable=False, default="crema")
    tipo_font = Column(String(15), nullable=False, default="sans")
    dimensione_testo = Column(Numeric(4, 1), nullable=False, default=18.0)
    spaziatura_lettere = Column(Numeric(4, 2), nullable=False, default=0.05)
    spaziatura_parole = Column(Numeric(4, 2), nullable=False, default=0.12)
    interlinea = Column(Numeric(3, 2), nullable=False, default=1.60)
    bordi_alto_contrasto = Column(Boolean, nullable=False, default=False)
    font_alta_leggibilita = Column(Boolean, nullable=False, default=True)
    spaziatura_aumentata = Column(Boolean, nullable=False, default=False)
    sintesi_vocale_attiva = Column(Boolean, nullable=False, default=False)
    dettatura_vocale_attiva = Column(Boolean, nullable=False, default=False)
    evidenziazione_riga_attiva = Column(Boolean, nullable=False, default=False)
    mappa_concettuale_rapida = Column(Boolean, nullable=False, default=False)
    linea_dei_numeri_attiva = Column(Boolean, nullable=False, default=False)
    calcolatrice_supporto = Column(Boolean, nullable=False, default=False)
    tolleranza_ortografica_attiva = Column(Boolean, nullable=False, default=True)
    modalita_testo_semplificato = Column(Boolean, nullable=False, default=False)
    sessioni_consecutive_strumenti = Column(Integer, nullable=False, default=0)
    soglia_notifica_k = Column(Integer, nullable=False, default=3)
    ultima_notifica_k_inviata = Column(Integer, nullable=False, default=0)
    aggiornato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
        onupdate=_adesso_utc,
    )


class SessioneStrumentiCompensativi(Base):
    __tablename__ = "sessioni_strumenti_compensativi"

    id = Column(Integer, primary_key=True, index=True)
    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_materia = Column(
        Integer,
        ForeignKey("materie.id", ondelete="SET NULL"),
        nullable=True,
    )
    strumenti_usati = Column(JSONType, nullable=False, default=list)
    sessione_consecutiva_num = Column(Integer, nullable=False)
    creata_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


# ===========================================================================
# 5. COMUNICAZIONI SCUOLA-FAMIGLIA E NOTIFICHE
# ===========================================================================


class Comunicazione(Base):
    __tablename__ = "comunicazione"

    id = Column(Integer, primary_key=True, index=True)
    id_docente = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    id_materia = Column(
        Integer,
        ForeignKey("materie.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_famiglia = Column(
        Integer,
        ForeignKey("famiglia.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    tipo = Column(String(40), nullable=False, default="comunicazione")
    titolo = Column(String(200), nullable=True)
    testo = Column(Text, nullable=False)
    orario = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)
    letta = Column(Boolean, nullable=False, default=False)
    presa_visione_at = Column(DateTime(timezone=True), nullable=True)


# ===========================================================================
# 6. GRUPPI DIDATTICI, OBIETTIVI, CONVERSAZIONI E MESSAGGI
# ===========================================================================


class Gruppo(Base):
    __tablename__ = "gruppo"

    id = Column(Integer, primary_key=True, index=True)
    id_istituto = Column(
        Integer,
        ForeignKey("istituto.id", ondelete="RESTRICT"),
        nullable=False,
    )
    id_classe = Column(
        Integer,
        ForeignKey("classe.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    id_docente = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_materia = Column(
        Integer,
        ForeignKey("materie.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    nome = Column(String(100), nullable=False)
    descrizione = Column(Text, nullable=True)
    is_privato = Column(Boolean, nullable=False, default=False, index=True)
    creato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class Obbiettivo(Base):
    __tablename__ = "obbiettivo"

    id = Column(Integer, primary_key=True, index=True)
    id_gruppo = Column(
        Integer,
        ForeignKey("gruppo.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    nome = Column(String(200), nullable=False)
    soglia_punti = Column(Integer, nullable=False, default=200)
    raggiunto = Column(Boolean, nullable=False, default=False)
    raggiunto_at = Column(DateTime(timezone=True), nullable=True)
    creato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class GruppoStudente(Base):
    __tablename__ = "gruppo_studente"

    id_gruppo = Column(
        Integer,
        ForeignKey("gruppo.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    iscritto_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class Conversazione(Base):
    __tablename__ = "conversazione"

    id = Column(Integer, primary_key=True, index=True)
    id_gruppo = Column(
        Integer,
        ForeignKey("gruppo.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    tipo = Column(String(15), nullable=False, default="gruppo")
    testo = Column(Text, nullable=True)
    id_docente = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    creata_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class Messaggio(Base):
    __tablename__ = "messaggio"

    id = Column(Integer, primary_key=True, index=True)
    testo = Column(Text, nullable=False)
    id_utente = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_conversazione = Column(
        Integer,
        ForeignKey("conversazione.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    orario = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


# ===========================================================================
# 7. QUIZ, DOMANDE, DISPENSE, LIKE E ARCHIVIO PRIVATO
# ===========================================================================


class Quiz(Base):
    __tablename__ = "quiz"

    id = Column(Integer, primary_key=True, index=True)
    id_docente = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_materia = Column(
        Integer,
        ForeignKey("materie.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    titolo = Column(String(200), nullable=False)
    argomento = Column(String(200), nullable=True)
    is_compito_in_classe = Column(Boolean, nullable=False, default=False)
    is_pubblico = Column(Boolean, nullable=False, default=False)
    is_bozza = Column(Boolean, nullable=False, default=True)
    accumulo_punti_ripetizione = Column(Boolean, nullable=False, default=False)
    soglia_errori_allerta = Column(Integer, nullable=False, default=3)
    num_like = Column(Integer, nullable=False, default=0)
    creato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)
    aggiornato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
        onupdate=_adesso_utc,
    )


class Domanda(Base):
    __tablename__ = "domande"

    id = Column(Integer, primary_key=True, index=True)
    tipo = Column(String(25), nullable=False)
    id_quiz = Column(
        Integer,
        ForeignKey("quiz.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    ordine = Column(Integer, nullable=False, default=1)
    domanda = Column(Text, nullable=False)
    soluzione = Column(Text, nullable=True)
    opzioni = Column(JSONType, nullable=True)
    punti_max = Column(Numeric(6, 2), nullable=False, default=10.00)
    spiegazione = Column(Text, nullable=True)
    tolleranza_ortografica = Column(Boolean, nullable=False, default=False)


class Dispensa(Base):
    __tablename__ = "dispense"

    id = Column(Integer, primary_key=True, index=True)
    id_docente = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_materia = Column(
        Integer,
        ForeignKey("materie.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    titolo = Column(String(200), nullable=False)
    contenuto = Column(Text, nullable=False)
    contenuto_semplificato = Column(Text, nullable=True)
    parole_chiave = Column(JSONType, nullable=False, default=list)
    is_pubblico = Column(Boolean, nullable=False, default=False)
    is_bozza = Column(Boolean, nullable=False, default=True)
    num_like = Column(Integer, nullable=False, default=0)
    creato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)
    aggiornato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
        onupdate=_adesso_utc,
    )


class QuizLike(Base):
    __tablename__ = "quiz_like"

    id_quiz = Column(
        Integer,
        ForeignKey("quiz.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_utente = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    creato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class DispensaLike(Base):
    __tablename__ = "dispensa_like"

    id_dispensa = Column(
        Integer,
        ForeignKey("dispense.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_utente = Column(
        Integer,
        ForeignKey("utenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    creato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class ArchivioPrivatoSalvato(Base):
    __tablename__ = "archivio_privato_salvati"

    id = Column(Integer, primary_key=True, index=True)
    id_docente = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="CASCADE"),
        nullable=False,
    )
    tipo = Column(String(15), nullable=False)
    id_quiz = Column(
        Integer,
        ForeignKey("quiz.id", ondelete="CASCADE"),
        nullable=True,
    )
    id_dispensa = Column(
        Integer,
        ForeignKey("dispense.id", ondelete="CASCADE"),
        nullable=True,
    )
    salvato_il = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


# ===========================================================================
# 8. INVIO QUIZ, MATERIALI, TENTATIVI, OVERRIDE E ERRORI
# ===========================================================================


class InvioQuiz(Base):
    __tablename__ = "invio_quiz"
    __table_args__ = (
        UniqueConstraint("id_quiz", "id_gruppo", name="uq_invio_quiz_gruppo"),
    )

    id = Column(Integer, primary_key=True, index=True)
    id_quiz = Column(
        Integer,
        ForeignKey("quiz.id", ondelete="CASCADE"),
        nullable=False,
    )
    id_gruppo = Column(
        Integer,
        ForeignKey("gruppo.id", ondelete="CASCADE"),
        nullable=False,
    )
    orario_invio = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class QuizGruppoStudente(Base):
    __tablename__ = "quiz_gruppo_studente"

    id = Column(Integer, primary_key=True, index=True)
    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_gruppo = Column(
        Integer,
        ForeignKey("gruppo.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    id_quiz = Column(
        Integer,
        ForeignKey("quiz.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    orario_invio = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)
    risposte = Column(JSONType, nullable=False, default=dict)
    punteggio = Column(Numeric(7, 2), nullable=True)
    punteggio_provvisorio = Column(Numeric(7, 2), nullable=True)
    punteggio_massimo = Column(Numeric(7, 2), nullable=True)
    punti_xp_assegnati = Column(Numeric(7, 2), nullable=False, default=0)
    num_tentativi = Column(Integer, nullable=False, default=0)
    stato = Column(String(25), nullable=False, default="assegnato")
    is_consigliato = Column(Boolean, nullable=False, default=False)
    ultimo_tentativo_at = Column(DateTime(timezone=True), nullable=True)


class TentativoQuizStudente(Base):
    __tablename__ = "tentativi_quiz_studente"
    __table_args__ = (
        UniqueConstraint(
            "id_quiz_gruppo_studente",
            "numero_tentativo",
            name="uq_tentativo_qgs_numero",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    id_quiz_gruppo_studente = Column(
        Integer,
        ForeignKey("quiz_gruppo_studente.id", ondelete="CASCADE"),
        nullable=False,
    )
    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_quiz = Column(
        Integer,
        ForeignKey("quiz.id", ondelete="CASCADE"),
        nullable=False,
    )
    numero_tentativo = Column(Integer, nullable=False)
    risposte = Column(JSONType, nullable=False, default=dict)
    avvisi_ortografici = Column(JSONType, nullable=False, default=list)
    punteggio_auto = Column(Numeric(7, 2), nullable=True)
    punteggio_finale = Column(Numeric(7, 2), nullable=True)
    punteggio_massimo = Column(Numeric(7, 2), nullable=False, default=0)
    punti_xp = Column(Numeric(7, 2), nullable=False, default=0)
    conteggia_nel_percorso = Column(Boolean, nullable=False, default=True)
    stato = Column(String(25), nullable=False, default="in_attesa_docente")
    data_invio = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)
    data_revisione_docente = Column(DateTime(timezone=True), nullable=True)
    id_docente_revisore = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="SET NULL"),
        nullable=True,
    )


class OverrideStrumentiQuiz(Base):
    __tablename__ = "override_strumenti_quiz"

    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_quiz = Column(
        Integer,
        ForeignKey("quiz.id", ondelete="CASCADE"),
        primary_key=True,
    )
    override_json = Column(JSONType, nullable=False, default=dict)
    aggiornato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
        onupdate=_adesso_utc,
    )


class MaterialeGruppo(Base):
    __tablename__ = "materiale_gruppo"
    __table_args__ = (
        UniqueConstraint("id_gruppo", "id_materiale", name="uq_materiale_gruppo"),
    )

    id = Column(Integer, primary_key=True, index=True)
    id_gruppo = Column(
        Integer,
        ForeignKey("gruppo.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_materiale = Column(
        Integer,
        ForeignKey("dispense.id", ondelete="CASCADE"),
        nullable=False,
    )
    is_consigliato = Column(Boolean, nullable=False, default=False)
    orario_invio = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class MaterialeStudente(Base):
    __tablename__ = "materiale_studente"
    __table_args__ = (
        UniqueConstraint(
            "id_studente",
            "id_materiale",
            name="uq_materiale_studente",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
    )
    id_materiale = Column(
        Integer,
        ForeignKey("dispense.id", ondelete="CASCADE"),
        nullable=False,
    )
    id_docente = Column(
        Integer,
        ForeignKey("docenti.id", ondelete="SET NULL"),
        nullable=True,
    )
    is_consigliato = Column(Boolean, nullable=False, default=False)
    orario_invio = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)


class TracciamentoErroriDomanda(Base):
    __tablename__ = "tracciamento_errori_domanda"

    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_quiz = Column(
        Integer,
        ForeignKey("quiz.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_domanda = Column(
        Integer,
        ForeignKey("domande.id", ondelete="CASCADE"),
        primary_key=True,
    )
    errori_consecutivi = Column(Integer, nullable=False, default=0)
    notifica_inviata = Column(Boolean, nullable=False, default=False)
    ultimo_errore_at = Column(DateTime(timezone=True), nullable=True)


# ===========================================================================
# 9. PUNTEGGI PER MATERIA E BADGE
# ===========================================================================


class PunteggioStudenteMateria(Base):
    __tablename__ = "punteggio_studente_materia"

    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_materia = Column(
        Integer,
        ForeignKey("materie.id", ondelete="CASCADE"),
        primary_key=True,
    )
    punteggio_totale = Column(Numeric(9, 2), nullable=False, default=0)
    quiz_completati = Column(Integer, nullable=False, default=0)
    punteggio_periodo_corrente = Column(Numeric(9, 2), nullable=False, default=0)
    punteggio_periodo_precedente = Column(Numeric(9, 2), nullable=False, default=0)
    aggiornato_il = Column(
        DateTime(timezone=True),
        nullable=False,
        default=_adesso_utc,
        onupdate=_adesso_utc,
    )


class Badge(Base):
    __tablename__ = "badge"

    id = Column(Integer, primary_key=True, index=True)
    codice = Column(String(60), unique=True, nullable=False)
    titolo = Column(String(120), nullable=False)
    descrizione = Column(Text, nullable=False)
    icona = Column(String(50), nullable=False)
    ambito = Column(String(20), nullable=False)
    regola_tipo = Column(String(30), nullable=False)
    soglia_punti = Column(Integer, nullable=False)
    id_materia = Column(
        Integer,
        ForeignKey("materie.id", ondelete="SET NULL"),
        nullable=True,
    )


class BadgeStudente(Base):
    __tablename__ = "badge_studente"

    id = Column(Integer, primary_key=True, index=True)
    id_badge = Column(
        Integer,
        ForeignKey("badge.id", ondelete="CASCADE"),
        nullable=False,
    )
    id_studente = Column(
        Integer,
        ForeignKey("studenti.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    id_gruppo = Column(
        Integer,
        ForeignKey("gruppo.id", ondelete="SET NULL"),
        nullable=True,
    )
    id_obbiettivo = Column(
        Integer,
        ForeignKey("obbiettivo.id", ondelete="SET NULL"),
        nullable=True,
    )
    sbloccato_at = Column(DateTime(timezone=True), nullable=False, default=_adesso_utc)
