from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)

from .database import Base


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