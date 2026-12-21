from datetime import datetime, timedelta, timezone

from . import models
from .database import Base, SessionLocal, engine
from .security import crea_hash_password, genera_codice_token


def popola_database():
    # Assicura che le 9 tabelle esistano prima di inserire i dati
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # Evita doppioni se esegui lo script più di una volta
        esistente = (
            db.query(models.Istituto)
            .filter_by(dominio_email="liceomatera.edu.it")
            .first()
        )
        if esistente:
            print("I dati di prova sono già presenti in lumedu.db.")
            return

        # 1. Istituti scolastici di prova (per autocompletamento e multi-istituto)
        dante = models.Istituto(
            nome="Liceo Scientifico Dante Alighieri",
            dominio_email="liceomatera.edu.it",
        )
        salvemini = models.Istituto(
            nome="I.I.S. Salvemini",
            dominio_email="salvemini.edu.it",
        )
        db.add_all([dante, salvemini])
        db.flush()  # Ottiene gli ID senza chiudere la transazione

        # 2. Utenti di prova (password solo per test locali!)
        docente = models.Docente(
            nome="Prof.ssa Elena Conti",
            email="elena.conti@liceomatera.edu.it",
            password_hash=crea_hash_password("PasswordDemo123!"),
            istituto_principale_id=dante.id,
        )
        studente = models.Studente(
            nome="Marco Rossi",
            email="marco.rossi@liceomatera.edu.it",
            password_hash=crea_hash_password("PasswordDemo123!"),
            istituto_id=dante.id,
            classe="2A",
            profilo_dsa=True,
        )
        famiglia = models.Famiglia(
            nome="Laura Bianchi",
            email="famiglia.rossi@esempio.it",
            password_hash=crea_hash_password("PasswordDemo123!"),
        )
        db.add_all([docente, studente, famiglia])
        db.flush()

        # 3. Secondo istituto collegato al docente (multi-istituto)
        secondo_istituto = models.DocenteIstituto(
            docente_id=docente.id,
            istituto_id=salvemini.id,
            email_istituzionale="elena.conti@salvemini.edu.it",
        )
        db.add(secondo_istituto)

        # 4. Materie insegnate dal docente nei due istituti
        materie = [
            models.DocenteMateria(
                docente_id=docente.id,
                istituto_id=dante.id,
                materia="Scienze",
            ),
            models.DocenteMateria(
                docente_id=docente.id,
                istituto_id=dante.id,
                materia="Matematica",
            ),
            models.DocenteMateria(
                docente_id=docente.id,
                istituto_id=salvemini.id,
                materia="Fisica",
            ),
        ]
        db.add_all(materie)

        # 5. Collegamento già attivo tra Laura Bianchi e Marco Rossi
        collegamento_famiglia = models.FamigliaStudente(
            famiglia_id=famiglia.id,
            studente_id=studente.id,
            istituto_id=dante.id,
        )
        db.add(collegamento_famiglia)

        # 6. Token famiglia sicuro (max 2 utilizzi: 1 già usato da Laura, 1 ancora libero)
        token_demo = models.TokenFamiglia(
            codice=genera_codice_token(10),
            studente_id=studente.id,
            istituto_id=dante.id,
            max_utilizzi=2,
            utilizzi_attuali=1,
            scadenza=datetime.now(timezone.utc) + timedelta(days=30),
            attivo=True,
        )
        db.add(token_demo)

        db.commit()
        print("Dati di prova inseriti correttamente in lumedu.db!")
        print(f"- Scuola 1: {dante.nome} ({dante.dominio_email})")
        print(f"- Scuola 2: {salvemini.nome} ({salvemini.dominio_email})")
        print(f"- Docente: {docente.email}")
        print(f"- Studente: {studente.email} (classe {studente.classe})")
        print(f"- Famiglia: {famiglia.email}")
        print(f"- Token famiglia (1 uso rimasto): {token_demo.codice}")
        print("- Password demo per tutti gli account di prova: PasswordDemo123!")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    popola_database()