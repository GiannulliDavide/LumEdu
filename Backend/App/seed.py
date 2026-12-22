from datetime import datetime, timedelta, timezone

from . import models
from .database import Base, SessionLocal, engine
from .security import crea_hash_password

PASSWORD_DEMO = "PasswordDemo123!"


def popola_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        esistente = (
            db.query(models.Istituto)
            .filter_by(dominio_email="salvemini.edu.it")
            .first()
        )
        if esistente:
            print("I dati di prova allineati sono già presenti in lumedu.db.")
            return

        # 1. Istituti scolastici (allineati a AuthContext.tsx)
        salvemini = models.Istituto(
            nome="Liceo Scientifico G. Salvemini",
            citta="Bari",
            dominio_email="salvemini.edu.it",
        )
        panetti = models.Istituto(
            nome="I.I.S.S. Panetti-Pitagora",
            citta="Bari",
            dominio_email="panettipitagora.edu.it",
        )
        duni = models.Istituto(
            nome="Liceo Classico E. Duni",
            citta="Matera",
            dominio_email="liceoduni.edu.it",
        )
        db.add_all([salvemini, panetti, duni])
        db.flush()

        # 2. Docenti
        elena = models.Docente(
            nome="Prof.ssa Elena Bianchi",
            email="elena.bianchi@salvemini.edu.it",
            password_hash=crea_hash_password(PASSWORD_DEMO),
            istituto_principale_id=salvemini.id,
        )
        lorenzo = models.Docente(
            nome="Prof. Lorenzo Conti",
            email="lorenzo.conti@salvemini.edu.it",
            password_hash=crea_hash_password(PASSWORD_DEMO),
            istituto_principale_id=salvemini.id,
        )
        giulia_doc = models.Docente(
            nome="Prof.ssa Giulia Ferri",
            email="giulia.ferri@salvemini.edu.it",
            password_hash=crea_hash_password(PASSWORD_DEMO),
            istituto_principale_id=salvemini.id,
        )

        # 3. Studenti (tutti gli studenti LumEdu hanno profilo DSA)
        marco = models.Studente(
            nome="Marco Rossi",
            email="marco.rossi@salvemini.edu.it",
            password_hash=crea_hash_password(PASSWORD_DEMO),
            istituto_id=salvemini.id,
            classe="2A",
            profilo_dsa=True,
            onboarding_completato=True,
            cadenza_riepilogo="settimanale",
        )
        sara = models.Studente(
            nome="Sara Neri",
            email="sara.neri@salvemini.edu.it",
            password_hash=crea_hash_password(PASSWORD_DEMO),
            istituto_id=salvemini.id,
            classe="2A",
            profilo_dsa=True,
            onboarding_completato=False,
            cadenza_riepilogo="settimanale",
        )
        luca = models.Studente(
            nome="Luca Verdi",
            email="luca.verdi@salvemini.edu.it",
            password_hash=crea_hash_password(PASSWORD_DEMO),
            istituto_id=salvemini.id,
            classe="2A",
            profilo_dsa=True,
            onboarding_completato=False,
            cadenza_riepilogo="settimanale",
        )
        giulia_stu = models.Studente(
            nome="Giulia Rossi",
            email="giulia.rossi@panettipitagora.edu.it",
            password_hash=crea_hash_password(PASSWORD_DEMO),
            istituto_id=panetti.id,
            classe="1B",
            profilo_dsa=True,
            onboarding_completato=True,
            cadenza_riepilogo="settimanale",
        )
        davide = models.Studente(
            nome="Davide Blu",
            email="davide.blu@panettipitagora.edu.it",
            password_hash=crea_hash_password(PASSWORD_DEMO),
            istituto_id=panetti.id,
            classe="1B",
            profilo_dsa=True,
            onboarding_completato=False,
            cadenza_riepilogo="settimanale",
        )

        # 4. Account Famiglia demo
        laura = models.Famiglia(
            nome="Laura Rossi (Genitore)",
            email="famiglia.rossi@gmail.com",
            password_hash=crea_hash_password(PASSWORD_DEMO),
        )

        db.add_all(
            [
                elena,
                lorenzo,
                giulia_doc,
                marco,
                sara,
                luca,
                giulia_stu,
                davide,
                laura,
            ]
        )
        db.flush()

        # 5. Secondo istituto per la Prof.ssa Elena Bianchi (test multi-istituto)
        db.add(
            models.DocenteIstituto(
                docente_id=elena.id,
                istituto_id=panetti.id,
                email_istituzionale="elena.bianchi@panettipitagora.edu.it",
            )
        )

        # 6. Materie dei docenti nei rispettivi istituti
        db.add_all(
            [
                models.DocenteMateria(
                    docente_id=elena.id,
                    istituto_id=salvemini.id,
                    materia="Scienze",
                ),
                models.DocenteMateria(
                    docente_id=elena.id,
                    istituto_id=salvemini.id,
                    materia="Matematica",
                ),
                models.DocenteMateria(
                    docente_id=elena.id,
                    istituto_id=panetti.id,
                    materia="Informatica",
                ),
                models.DocenteMateria(
                    docente_id=elena.id,
                    istituto_id=panetti.id,
                    materia="Matematica",
                ),
                models.DocenteMateria(
                    docente_id=lorenzo.id,
                    istituto_id=salvemini.id,
                    materia="Italiano",
                ),
                models.DocenteMateria(
                    docente_id=giulia_doc.id,
                    istituto_id=salvemini.id,
                    materia="Inglese",
                ),
            ]
        )

        # 7. Collegamento già attivo tra Laura Rossi e Marco Rossi
        db.add(
            models.FamigliaStudente(
                famiglia_id=laura.id,
                studente_id=marco.id,
                istituto_id=salvemini.id,
            )
        )

        # 8. Token famiglia allineati ad AuthContext.tsx
        scadenza = datetime.now(timezone.utc) + timedelta(days=30)
        db.add_all(
            [
                models.TokenFamiglia(
                    codice="FAM89X2K",
                    studente_id=marco.id,
                    istituto_id=salvemini.id,
                    max_utilizzi=2,
                    utilizzi_attuali=1,  # 1 già usato da Laura, 1 ancora libero
                    scadenza=scadenza,
                    attivo=True,
                ),
                models.TokenFamiglia(
                    codice="LUM2026B",
                    studente_id=giulia_stu.id,
                    istituto_id=panetti.id,
                    max_utilizzi=2,
                    utilizzi_attuali=0,  # 2 utilizzi ancora liberi
                    scadenza=scadenza,
                    attivo=True,
                ),
            ]
        )

        db.commit()
        print("Database lumedu.db popolato con i dati allineati ad AuthContext.tsx!")
        print(f"- Scuole: {salvemini.nome}, {panetti.nome}, {duni.nome}")
        print(f"- Docenti: {elena.email} (anche {panetti.dominio_email}), {lorenzo.email}, {giulia_doc.email}")
        print(f"- Studenti 2A Salvemini: {marco.email}, {sara.email}, {luca.email}")
        print(f"- Studenti 1B Panetti: {giulia_stu.email}, {davide.email}")
        print(f"- Famiglia: {laura.email} (collegata a Marco Rossi)")
        print("- Token famiglia: FAM89X2K (1 uso rimasto), LUM2026B (2 usi rimasti)")
        print(f"- Password demo per tutti gli account: {PASSWORD_DEMO}")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    popola_database()