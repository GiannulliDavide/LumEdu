from datetime import datetime, timedelta, timezone

from . import models
from .database import Base, SessionLocal, engine
from .security import crea_hash_password

PASSWORD_DEMO = "PasswordDemo123!"


def _recupera_o_crea_base(db):
    """Mantiene gli account e gli istituti già definiti nel seed originale."""
    salvemini = (
        db.query(models.Istituto)
        .filter_by(dominio_email="salvemini.edu.it")
        .first()
    )

    if salvemini is not None:
        print("Account e istituti base già presenti: li riutilizzo per i dati didattici.")
        return {
            "salvemini": salvemini,
            "panetti": db.query(models.Istituto).filter_by(dominio_email="panettipitagora.edu.it").first(),
            "duni": db.query(models.Istituto).filter_by(dominio_email="liceoduni.edu.it").first(),
            "elena": db.query(models.Docente).filter_by(email="elena.bianchi@salvemini.edu.it").first(),
            "lorenzo": db.query(models.Docente).filter_by(email="lorenzo.conti@salvemini.edu.it").first(),
            "giulia_doc": db.query(models.Docente).filter_by(email="giulia.ferri@salvemini.edu.it").first(),
            "marco": db.query(models.Studente).filter_by(email="marco.rossi@salvemini.edu.it").first(),
            "sara": db.query(models.Studente).filter_by(email="sara.neri@salvemini.edu.it").first(),
            "luca": db.query(models.Studente).filter_by(email="luca.verdi@salvemini.edu.it").first(),
            "giulia_stu": db.query(models.Studente).filter_by(email="giulia.rossi@panettipitagora.edu.it").first(),
            "davide": db.query(models.Studente).filter_by(email="davide.blu@panettipitagora.edu.it").first(),
            "laura": db.query(models.Famiglia).filter_by(email="famiglia.rossi@gmail.com").first(),
        }

    # 1. Istituti scolastici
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

    # 5. Secondo istituto per la Prof.ssa Elena Bianchi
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
            models.DocenteMateria(docente_id=elena.id, istituto_id=salvemini.id, materia="Scienze"),
            models.DocenteMateria(docente_id=elena.id, istituto_id=salvemini.id, materia="Matematica"),
            models.DocenteMateria(docente_id=elena.id, istituto_id=panetti.id, materia="Informatica"),
            models.DocenteMateria(docente_id=elena.id, istituto_id=panetti.id, materia="Matematica"),
            models.DocenteMateria(docente_id=lorenzo.id, istituto_id=salvemini.id, materia="Italiano"),
            models.DocenteMateria(docente_id=giulia_doc.id, istituto_id=salvemini.id, materia="Inglese"),
        ]
    )

    # 7. Collegamento Laura Rossi -> Marco Rossi
    db.add(
        models.FamigliaStudente(
            famiglia_id=laura.id,
            studente_id=marco.id,
            istituto_id=salvemini.id,
        )
    )

    # 8. Token famiglia
    scadenza = datetime.now(timezone.utc) + timedelta(days=30)
    db.add_all(
        [
            models.TokenFamiglia(
                codice="FAM89X2K",
                studente_id=marco.id,
                istituto_id=salvemini.id,
                max_utilizzi=2,
                utilizzi_attuali=1,
                scadenza=scadenza,
                attivo=True,
            ),
            models.TokenFamiglia(
                codice="LUM2026B",
                studente_id=giulia_stu.id,
                istituto_id=panetti.id,
                max_utilizzi=2,
                utilizzi_attuali=0,
                scadenza=scadenza,
                attivo=True,
            ),
        ]
    )
    db.flush()

    print("Creati istituti, docenti, studenti, famiglia e token.")
    return {
        "salvemini": salvemini,
        "panetti": panetti,
        "duni": duni,
        "elena": elena,
        "lorenzo": lorenzo,
        "giulia_doc": giulia_doc,
        "marco": marco,
        "sara": sara,
        "luca": luca,
        "giulia_stu": giulia_stu,
        "davide": davide,
        "laura": laura,
    }


def _popola_didattica(db, refs):
    """Popola le 18 tabelle didattiche con dati di prova coerenti tra loro."""
    if db.query(models.Materia).first() is not None:
        print("Dati didattici già presenti in lumedu.db.")
        return

    adesso = datetime.now(timezone.utc)
    salvemini = refs["salvemini"]
    panetti = refs["panetti"]
    elena = refs["elena"]
    lorenzo = refs["lorenzo"]
    giulia_doc = refs["giulia_doc"]
    marco = refs["marco"]
    sara = refs["sara"]
    luca = refs["luca"]
    giulia_stu = refs["giulia_stu"]
    davide = refs["davide"]

    # 1. Materie (slug semplici)
    db.add_all(
        [
            models.Materia(id="scienze", nome="Scienze", is_linguistica=False),
            models.Materia(id="matematica", nome="Matematica", is_linguistica=False),
            models.Materia(id="italiano", nome="Italiano", is_linguistica=True),
            models.Materia(id="inglese", nome="Inglese", is_linguistica=True),
            models.Materia(id="informatica", nome="Informatica", is_linguistica=False),
        ]
    )
    db.flush()

    # 2. Gruppi classe (2A Salvemini e 1B Panetti)
    g_2a_sci = models.GruppoClasse(
        istituto_id=salvemini.id,
        nome="2A",
        materia_id="scienze",
        docente_id=elena.id,
        soglia_punti_cooperativa=200,
    )
    g_2a_mat = models.GruppoClasse(
        istituto_id=salvemini.id,
        nome="2A",
        materia_id="matematica",
        docente_id=elena.id,
        soglia_punti_cooperativa=180,
    )
    g_2a_ita = models.GruppoClasse(
        istituto_id=salvemini.id,
        nome="2A",
        materia_id="italiano",
        docente_id=lorenzo.id,
        soglia_punti_cooperativa=150,
    )
    g_2a_ing = models.GruppoClasse(
        istituto_id=salvemini.id,
        nome="2A",
        materia_id="inglese",
        docente_id=giulia_doc.id,
        soglia_punti_cooperativa=150,
    )
    g_1b_inf = models.GruppoClasse(
        istituto_id=panetti.id,
        nome="1B",
        materia_id="informatica",
        docente_id=elena.id,
        soglia_punti_cooperativa=180,
    )
    g_1b_mat = models.GruppoClasse(
        istituto_id=panetti.id,
        nome="1B",
        materia_id="matematica",
        docente_id=elena.id,
        soglia_punti_cooperativa=180,
    )
    db.add_all([g_2a_sci, g_2a_mat, g_2a_ita, g_2a_ing, g_1b_inf, g_1b_mat])
    db.flush()

    # 3. Iscrizioni agli studenti ai gruppi
    iscrizioni = []
    for g in (g_2a_sci, g_2a_mat, g_2a_ita, g_2a_ing):
        for stu in (marco, sara, luca):
            iscrizioni.append(models.IscrizioneGruppo(gruppo_id=g.id, studente_id=stu.id))
    for g in (g_1b_inf, g_1b_mat):
        for stu in (giulia_stu, davide):
            iscrizioni.append(models.IscrizioneGruppo(gruppo_id=g.id, studente_id=stu.id))
    db.add_all(iscrizioni)

    # 4. Materiali didattici (inclusa 1 bozza, 1 singolo studente e 1 archivio pubblico)
    mat_cellula = models.MaterialeDidattico(
        istituto_id=salvemini.id,
        autore_id=elena.id,
        materia_id="scienze",
        classe_id="2A",
        origine="docente",
        titolo="La cellula animale e vegetale",
        contenuto=(
            "La cellula è l'unità fondamentale di tutti gli esseri viventi. "
            "I mitocondri producono energia per la cellula, mentre nelle piante "
            "i cloroplasti contengono la clorofilla e permettono la fotosintesi."
        ),
        contenuto_semplificato=(
            "Tutti gli esseri viventi sono fatti di cellule.\n"
            "- I mitocondri danno energia alla cellula.\n"
            "- Le piante hanno anche i cloroplasti con la clorofilla, che servono per fare la fotosintesi."
        ),
        parole_chiave=["cellula", "mitocondri", "cloroplasti", "clorofilla", "fotosintesi"],
        visibilita="tutte_classi_materia",
        pubblico=False,
        is_bozza=False,
    )
    mat_marco_scheda = models.MaterialeDidattico(
        istituto_id=salvemini.id,
        autore_id=elena.id,
        materia_id="scienze",
        classe_id="2A",
        origine="docente",
        titolo="Scheda guidata: mitocondri e fotosintesi",
        contenuto=(
            "Ripasso passo passo su come distinguere il ruolo dei mitocondri "
            "(energia) da quello della clorofilla (cattura la luce solare)."
        ),
        contenuto_semplificato=(
            "Ricorda questa coppia:\n"
            "- Mitocondri = batteria (energia).\n"
            "- Clorofilla = pannello solare (luce)."
        ),
        parole_chiave=["mitocondri", "clorofilla", "ripasso"],
        visibilita="singolo_studente",
        destinatario_studente_id=marco.id,
        pubblico=False,
        is_bozza=False,
    )
    mat_bozza = models.MaterialeDidattico(
        istituto_id=salvemini.id,
        autore_id=elena.id,
        materia_id="scienze",
        classe_id="2A",
        origine="docente",
        titolo="Bozza: il sistema solare",
        contenuto="Appunti in preparazione sui pianeti rocciosi e gassosi.",
        parole_chiave=["pianeti", "sole"],
        visibilita="singola_classe",
        destinatario_classe="2A",
        pubblico=False,
        is_bozza=True,
    )
    mat_archivio_acqua = models.MaterialeDidattico(
        istituto_id=None,
        autore_id=None,
        materia_id="scienze",
        origine="archivio_pubblico",
        titolo="Schema visivo: il ciclo dell'acqua",
        contenuto=(
            "Il ciclo dell'acqua comprende evaporazione, condensazione e precipitazione. "
            "Il calore del sole fa salire il vapore, che poi forma le nuvole e torna sulla terra."
        ),
        contenuto_semplificato=(
            "Tre fasi facili:\n"
            "1. Evaporazione: il sole scalda l'acqua che sale.\n"
            "2. Condensazione: il vapore diventa nuvole.\n"
            "3. Precipitazione: cade pioggia o neve."
        ),
        parole_chiave=["acqua", "evaporazione", "condensazione", "precipitazione"],
        visibilita="tutte_classi_materia",
        pubblico=True,
        is_bozza=False,
    )
    mat_equazioni = models.MaterialeDidattico(
        istituto_id=salvemini.id,
        autore_id=elena.id,
        materia_id="matematica",
        classe_id="2A",
        origine="docente",
        titolo="Guida facile alle equazioni di primo grado",
        contenuto=(
            "Per risolvere un'equazione di primo grado si spostano i termini con la x "
            "a sinistra e i numeri a destra, cambiando il segno quando si attraversa l'uguale."
        ),
        contenuto_semplificato=(
            "Esempio: 2x + 4 = 14\n"
            "1. Sposta +4 a destra -> diventa -4: 2x = 10\n"
            "2. Dividi per 2: x = 5"
        ),
        parole_chiave=["equazioni", "incognita", "segno"],
        visibilita="singola_classe",
        destinatario_classe="2A",
        pubblico=True,
        is_bozza=False,
    )
    mat_italiano = models.MaterialeDidattico(
        istituto_id=salvemini.id,
        autore_id=lorenzo.id,
        materia_id="italiano",
        classe_id="2A",
        origine="docente",
        titolo="Trucchi per accenti, apostrofi e doppie",
        contenuto=(
            "Scheda pratica per distinguere l'accento grave (caffè, è) da quello acuto "
            "(perché, né) e riconoscere l'uso corretto dell'apostrofo."
        ),
        parole_chiave=["accenti", "apostrofi", "doppie"],
        visibilita="tutte_classi_materia",
        pubblico=False,
        is_bozza=False,
    )
    mat_inglese = models.MaterialeDidattico(
        istituto_id=salvemini.id,
        autore_id=giulia_doc.id,
        materia_id="inglese",
        classe_id="2A",
        origine="docente",
        titolo="Present Simple: schema rapido con esempi",
        contenuto=(
            "Il Present Simple si usa per abitudini e fatti sempre veri. "
            "Con he/she/it si aggiunge la -s al verbo (es. She plays)."
        ),
        parole_chiave=["present simple", "third person", "habits"],
        visibilita="tutte_classi_materia",
        pubblico=False,
        is_bozza=False,
    )
    mat_algoritmi = models.MaterialeDidattico(
        istituto_id=panetti.id,
        autore_id=elena.id,
        materia_id="informatica",
        classe_id="1B",
        origine="docente",
        titolo="Cos'è un algoritmo: passi ed esempi",
        contenuto=(
            "Un algoritmo è una sequenza finita e ordinata di istruzioni chiare "
            "che permette di risolvere un problema, proprio come una ricetta."
        ),
        parole_chiave=["algoritmo", "istruzioni", "sequenza"],
        visibilita="singola_classe",
        destinatario_classe="1B",
        pubblico=False,
        is_bozza=False,
    )
    db.add_all(
        [
            mat_cellula,
            mat_marco_scheda,
            mat_bozza,
            mat_archivio_acqua,
            mat_equazioni,
            mat_italiano,
            mat_inglese,
            mat_algoritmi,
        ]
    )
    db.flush()

    # Like e consigliati
    db.add_all(
        [
            models.MaterialeLike(materiale_id=mat_cellula.id, utente_id=marco.id),
            models.MaterialeLike(materiale_id=mat_cellula.id, utente_id=sara.id),
            models.MaterialeLike(materiale_id=mat_equazioni.id, utente_id=luca.id),
            models.MaterialeConsigliato(materiale_id=mat_archivio_acqua.id, docente_id=elena.id),
        ]
    )

    # 5. Banca domande
    d_sci_1 = models.DomandaQuiz(
        materia_id="scienze",
        autore_id=elena.id,
        tipo="chiusa",
        sottotipo_chiusa="scelta_multipla",
        testo="Quale organulo fornisce energia alla cellula?",
        opzioni=["I ribosomi", "I mitocondri", "La membrana", "Il nucleolo"],
        indice_corretto=1,
        punti_max=10,
        spiegazione="I mitocondri trasformano i nutrienti in energia utilizzabile dalla cellula.",
        tolleranza_ortografica=False,
        materiale_riferimento_id=mat_cellula.id,
    )
    d_sci_2 = models.DomandaQuiz(
        materia_id="scienze",
        autore_id=elena.id,
        tipo="chiusa",
        sottotipo_chiusa="risposta_breve",
        testo="Come si chiama il pigmento verde delle piante che cattura la luce solare?",
        risposta_attesa="clorofilla",
        sinonimi_accettati=["la clorofilla"],
        punti_max=10,
        spiegazione="La clorofilla si trova nei cloroplasti e permette la fotosintesi.",
        tolleranza_ortografica=True,
        materiale_riferimento_id=mat_cellula.id,
    )
    d_sci_3 = models.DomandaQuiz(
        materia_id="scienze",
        autore_id=elena.id,
        tipo="aperta",
        testo="Spiega con parole tue a cosa serve la fotosintesi per le piante.",
        risposta_attesa="ossigeno e glucosio",
        punti_max=15,
        spiegazione="Con luce, acqua e anidride carbonica la pianta produce glucosio e libera ossigeno.",
        tolleranza_ortografica=True,
        materiale_riferimento_id=mat_cellula.id,
    )

    d_mat_1 = models.DomandaQuiz(
        materia_id="matematica",
        autore_id=elena.id,
        tipo="numerica",
        testo="Risolvi l'equazione: 2x + 4 = 14. Quanto vale x?",
        risposta_attesa="5",
        valore_numerico=5.0,
        punti_max=10,
        spiegazione="2x = 14 - 4 -> 2x = 10 -> x = 5.",
        materiale_riferimento_id=mat_equazioni.id,
    )
    d_mat_2 = models.DomandaQuiz(
        materia_id="matematica",
        autore_id=elena.id,
        tipo="numerica",
        testo="Quanto fa 5 diviso 2?",
        risposta_attesa="2,5",
        valore_numerico=2.5,
        punti_max=10,
        spiegazione="5 : 2 = 2,5 (accettiamo sia virgola che punto decimale).",
        materiale_riferimento_id=mat_equazioni.id,
    )
    d_mat_3 = models.DomandaQuiz(
        materia_id="matematica",
        autore_id=elena.id,
        tipo="chiusa",
        sottotipo_chiusa="scelta_multipla",
        testo="Qual è il risultato di 1/2 + 1/4?",
        opzioni=["3/4", "1/4", "2/3", "1/2"],
        indice_corretto=0,
        punti_max=10,
        spiegazione="1/2 equivale a 2/4, quindi 2/4 + 1/4 = 3/4.",
    )

    d_ita_1 = models.DomandaQuiz(
        materia_id="italiano",
        autore_id=lorenzo.id,
        tipo="chiusa",
        sottotipo_chiusa="scelta_multipla",
        testo="Quale di queste parole richiede l'accento acuto (é)?",
        opzioni=["Caffè", "Tè", "Perché", "Già"],
        indice_corretto=2,
        punti_max=10,
        spiegazione="Perché termina con una e chiusa e vuole quindi l'accento acuto.",
        materiale_riferimento_id=mat_italiano.id,
    )
    d_ita_2 = models.DomandaQuiz(
        materia_id="italiano",
        autore_id=lorenzo.id,
        tipo="chiusa",
        sottotipo_chiusa="risposta_breve",
        testo="Scrivi correttamente la bevanda calda scura con l'accento finale:",
        risposta_attesa="caffè",
        punti_max=10,
        spiegazione="Si scrive 'caffè', con doppia f e accento grave sulla e.",
        tolleranza_ortografica=False,
        materiale_riferimento_id=mat_italiano.id,
    )

    db.add_all([d_sci_1, d_sci_2, d_sci_3, d_mat_1, d_mat_2, d_mat_3, d_ita_1, d_ita_2])
    db.flush()

    # 6. Quiz didattici e collegamento ordinato alle domande
    quiz_scienze = models.QuizDidattico(
        istituto_id=salvemini.id,
        classe_id="2A",
        materia_id="scienze",
        docente_id=elena.id,
        is_materia_linguistica=False,
        titolo="La cellula e la fotosintesi",
        argomento="Biologia cellulare",
        pubblico=False,
        pubblicato=True,
        is_compito_in_classe=False,
        accumulo_punti_ripetizione=False,
        soglia_errori_allerta=3,
        data_pubblicazione=adesso - timedelta(days=6),
    )
    quiz_matematica = models.QuizDidattico(
        istituto_id=salvemini.id,
        classe_id="2A",
        materia_id="matematica",
        docente_id=elena.id,
        is_materia_linguistica=False,
        titolo="Equazioni e frazioni",
        argomento="Algebra di base",
        pubblico=True,
        pubblicato=True,
        is_compito_in_classe=False,
        accumulo_punti_ripetizione=False,
        soglia_errori_allerta=3,
        data_pubblicazione=adesso - timedelta(days=6),
    )
    quiz_italiano = models.QuizDidattico(
        istituto_id=salvemini.id,
        classe_id="2A",
        materia_id="italiano",
        docente_id=lorenzo.id,
        is_materia_linguistica=True,
        titolo="Accenti e doppie",
        argomento="Ortografia italiana",
        pubblico=False,
        pubblicato=True,
        is_compito_in_classe=False,
        accumulo_punti_ripetizione=False,
        soglia_errori_allerta=3,
        data_pubblicazione=adesso - timedelta(days=4),
    )
    db.add_all([quiz_scienze, quiz_matematica, quiz_italiano])
    db.flush()

    db.add_all(
        [
            models.QuizDomanda(quiz_id=quiz_scienze.id, domanda_id=d_sci_1.id, ordine=1),
            models.QuizDomanda(quiz_id=quiz_scienze.id, domanda_id=d_sci_2.id, ordine=2),
            models.QuizDomanda(quiz_id=quiz_scienze.id, domanda_id=d_sci_3.id, ordine=3),
            models.QuizDomanda(quiz_id=quiz_matematica.id, domanda_id=d_mat_1.id, ordine=1),
            models.QuizDomanda(quiz_id=quiz_matematica.id, domanda_id=d_mat_2.id, ordine=2),
            models.QuizDomanda(quiz_id=quiz_matematica.id, domanda_id=d_mat_3.id, ordine=3),
            models.QuizDomanda(quiz_id=quiz_italiano.id, domanda_id=d_ita_1.id, ordine=1),
            models.QuizDomanda(quiz_id=quiz_italiano.id, domanda_id=d_ita_2.id, ordine=2),
        ]
    )

    # 7. Tentativi e risposte (punti coerenti: Marco=55, Sara=70, Luca=30 -> 2A=155)
    t_marco_sci = models.TentativoQuiz(
        quiz_id=quiz_scienze.id,
        studente_id=marco.id,
        classe_id="2A",
        materia_id="scienze",
        numero_tentativo=1,
        is_ripasso=False,
        conteggia_nel_percorso=True,
        inviato_al_docente=True,
        stato="revisionato_docente",
        punteggio_auto_chiuse=20.0,
        punteggio_docente_totale=35.0,
        punteggio_massimo_totale=35.0,
        punti_assegnati=35.0,
        data_invio=adesso - timedelta(days=4),
        data_revisione_docente=adesso - timedelta(days=3),
        docente_revisore_id=elena.id,
    )
    t_sara_sci = models.TentativoQuiz(
        quiz_id=quiz_scienze.id,
        studente_id=sara.id,
        classe_id="2A",
        materia_id="scienze",
        numero_tentativo=1,
        is_ripasso=False,
        conteggia_nel_percorso=True,
        inviato_al_docente=True,
        stato="inviato_in_attesa",
        punteggio_auto_chiuse=20.0,
        punteggio_docente_totale=None,
        punteggio_massimo_totale=35.0,
        punti_assegnati=20.0,
        data_invio=adesso - timedelta(days=1),
    )
    t_marco_mat_1 = models.TentativoQuiz(
        quiz_id=quiz_matematica.id,
        studente_id=marco.id,
        classe_id="2A",
        materia_id="matematica",
        numero_tentativo=1,
        is_ripasso=False,
        conteggia_nel_percorso=True,
        inviato_al_docente=True,
        stato="revisionato_docente",
        punteggio_auto_chiuse=20.0,
        punteggio_docente_totale=20.0,
        punteggio_massimo_totale=30.0,
        punti_assegnati=20.0,
        data_invio=adesso - timedelta(days=3),
        data_revisione_docente=adesso - timedelta(days=2),
        docente_revisore_id=elena.id,
    )
    t_marco_mat_2 = models.TentativoQuiz(
        quiz_id=quiz_matematica.id,
        studente_id=marco.id,
        classe_id="2A",
        materia_id="matematica",
        numero_tentativo=2,
        is_ripasso=True,
        conteggia_nel_percorso=True,
        inviato_al_docente=True,
        stato="revisionato_docente",
        punteggio_auto_chiuse=20.0,
        punteggio_docente_totale=20.0,
        punteggio_massimo_totale=30.0,
        punti_assegnati=0.0,
        data_invio=adesso - timedelta(days=2),
    )
    t_marco_mat_3 = models.TentativoQuiz(
        quiz_id=quiz_matematica.id,
        studente_id=marco.id,
        classe_id="2A",
        materia_id="matematica",
        numero_tentativo=3,
        is_ripasso=True,
        conteggia_nel_percorso=True,
        inviato_al_docente=True,
        stato="revisionato_docente",
        punteggio_auto_chiuse=20.0,
        punteggio_docente_totale=20.0,
        punteggio_massimo_totale=30.0,
        punti_assegnati=0.0,
        data_invio=adesso - timedelta(hours=5),
    )
    t_sara_mat = models.TentativoQuiz(
        quiz_id=quiz_matematica.id,
        studente_id=sara.id,
        classe_id="2A",
        materia_id="matematica",
        numero_tentativo=1,
        is_ripasso=False,
        conteggia_nel_percorso=True,
        inviato_al_docente=True,
        stato="revisionato_docente",
        punteggio_auto_chiuse=30.0,
        punteggio_docente_totale=30.0,
        punteggio_massimo_totale=30.0,
        punti_assegnati=30.0,
        data_invio=adesso - timedelta(days=3),
        data_revisione_docente=adesso - timedelta(days=2),
        docente_revisore_id=elena.id,
    )
    t_luca_mat = models.TentativoQuiz(
        quiz_id=quiz_matematica.id,
        studente_id=luca.id,
        classe_id="2A",
        materia_id="matematica",
        numero_tentativo=1,
        is_ripasso=False,
        conteggia_nel_percorso=True,
        inviato_al_docente=True,
        stato="revisionato_docente",
        punteggio_auto_chiuse=30.0,
        punteggio_docente_totale=30.0,
        punteggio_massimo_totale=30.0,
        punti_assegnati=30.0,
        data_invio=adesso - timedelta(days=5),
        data_revisione_docente=adesso - timedelta(days=4),
        docente_revisore_id=elena.id,
    )
    t_sara_ita = models.TentativoQuiz(
        quiz_id=quiz_italiano.id,
        studente_id=sara.id,
        classe_id="2A",
        materia_id="italiano",
        numero_tentativo=1,
        is_ripasso=False,
        conteggia_nel_percorso=True,
        inviato_al_docente=True,
        stato="revisionato_docente",
        punteggio_auto_chiuse=20.0,
        punteggio_docente_totale=20.0,
        punteggio_massimo_totale=20.0,
        punti_assegnati=20.0,
        data_invio=adesso - timedelta(days=2),
        data_revisione_docente=adesso - timedelta(days=1),
        docente_revisore_id=lorenzo.id,
    )
    db.add_all(
        [
            t_marco_sci,
            t_sara_sci,
            t_marco_mat_1,
            t_marco_mat_2,
            t_marco_mat_3,
            t_sara_mat,
            t_luca_mat,
            t_sara_ita,
        ]
    )
    db.flush()

    db.add_all(
        [
            # Marco Scienze
            models.RispostaQuiz(
                tentativo_id=t_marco_sci.id,
                domanda_id=d_sci_1.id,
                tipo="chiusa",
                indice_selezionato=1,
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_marco_sci.id,
                domanda_id=d_sci_2.id,
                tipo="chiusa",
                testo_risposta="clorofila",
                esito_automatico="esatta_con_avviso",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                tipo_errore_ortografico="omissione_doppia",
                avviso_ortografico="Risposta esatta! Piccola nota: si scrive 'clorofilla' (con due 'l').",
                grafia_corretta_suggerita="clorofilla",
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_marco_sci.id,
                domanda_id=d_sci_3.id,
                tipo="aperta",
                testo_risposta="Le piante producono ossigeno e glucosio usando la luce.",
                usata_dettatura=True,
                esito_automatico="in_attesa_docente",
                stato_valutazione="revisionata_docente",
                punteggio_max=15.0,
                punteggio_automatico=None,
                punteggio_finale=15.0,
                feedback_docente="Risposta molto chiara e completa, bravo Marco!",
                spiegazione_sbloccata=True,
            ),
            # Sara Scienze (aperta in attesa del docente)
            models.RispostaQuiz(
                tentativo_id=t_sara_sci.id,
                domanda_id=d_sci_1.id,
                tipo="chiusa",
                indice_selezionato=1,
                esito_automatico="esatta",
                stato_valutazione="provvisoria_automatica",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_sara_sci.id,
                domanda_id=d_sci_2.id,
                tipo="chiusa",
                testo_risposta="clorofilla",
                esito_automatico="esatta",
                stato_valutazione="provvisoria_automatica",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_sara_sci.id,
                domanda_id=d_sci_3.id,
                tipo="aperta",
                testo_risposta="Serve la luce del sole e l'acqua per produrre energia e ossigeno.",
                esito_automatico="in_attesa_docente",
                stato_valutazione="in_attesa_docente",
                punteggio_max=15.0,
                spiegazione_sbloccata=False,
            ),
            # Marco Matematica (3 errori consecutivi su domanda 2: 5 : 2)
            models.RispostaQuiz(
                tentativo_id=t_marco_mat_1.id,
                domanda_id=d_mat_1.id,
                tipo="numerica",
                testo_risposta="5",
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_marco_mat_1.id,
                domanda_id=d_mat_2.id,
                tipo="numerica",
                testo_risposta="3",
                esito_automatico="errata",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=0.0,
                punteggio_finale=0.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_marco_mat_1.id,
                domanda_id=d_mat_3.id,
                tipo="chiusa",
                indice_selezionato=0,
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_marco_mat_2.id,
                domanda_id=d_mat_2.id,
                tipo="numerica",
                testo_risposta="2",
                esito_automatico="errata",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=0.0,
                punteggio_finale=0.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_marco_mat_3.id,
                domanda_id=d_mat_2.id,
                tipo="numerica",
                testo_risposta="1,5",
                esito_automatico="errata",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=0.0,
                punteggio_finale=0.0,
                spiegazione_sbloccata=True,
            ),
            # Sara e Luca Matematica
            models.RispostaQuiz(
                tentativo_id=t_sara_mat.id,
                domanda_id=d_mat_1.id,
                tipo="numerica",
                testo_risposta="5",
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_sara_mat.id,
                domanda_id=d_mat_2.id,
                tipo="numerica",
                testo_risposta="2,5",
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_sara_mat.id,
                domanda_id=d_mat_3.id,
                tipo="chiusa",
                indice_selezionato=0,
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_luca_mat.id,
                domanda_id=d_mat_1.id,
                tipo="numerica",
                testo_risposta="5",
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_luca_mat.id,
                domanda_id=d_mat_2.id,
                tipo="numerica",
                testo_risposta="2.5",
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_luca_mat.id,
                domanda_id=d_mat_3.id,
                tipo="chiusa",
                indice_selezionato=0,
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
            # Sara Italiano
            models.RispostaQuiz(
                tentativo_id=t_sara_ita.id,
                domanda_id=d_ita_1.id,
                tipo="chiusa",
                indice_selezionato=2,
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
            models.RispostaQuiz(
                tentativo_id=t_sara_ita.id,
                domanda_id=d_ita_2.id,
                tipo="chiusa",
                testo_risposta="caffè",
                esito_automatico="esatta",
                stato_valutazione="confermata_docente",
                punteggio_max=10.0,
                punteggio_automatico=10.0,
                punteggio_finale=10.0,
                spiegazione_sbloccata=True,
            ),
        ]
    )

    # 8. Tracciamento errori consecutivi (serie aperta per Marco su Matematica D2)
    db.add(
        models.TracciamentoErroriEsercizio(
            studente_id=marco.id,
            quiz_id=quiz_matematica.id,
            domanda_id=d_mat_2.id,
            errori_consecutivi=3,
            notifica_inviata_per_serie=True,
            ultimo_errore_at=adesso - timedelta(hours=5),
        )
    )

    # 9. Stanze chat e messaggi (classe + privato)
    stanza_sci = models.StanzaChat(
        istituto_id=salvemini.id,
        gruppo_id=g_2a_sci.id,
        classe_id="2A",
        materia_id="scienze",
        docente_id=elena.id,
        nome_stanza="2A — Scienze",
    )
    stanza_mat = models.StanzaChat(
        istituto_id=salvemini.id,
        gruppo_id=g_2a_mat.id,
        classe_id="2A",
        materia_id="matematica",
        docente_id=elena.id,
        nome_stanza="2A — Matematica",
    )
    stanza_inf = models.StanzaChat(
        istituto_id=panetti.id,
        gruppo_id=g_1b_inf.id,
        classe_id="1B",
        materia_id="informatica",
        docente_id=elena.id,
        nome_stanza="1B — Informatica",
    )
    db.add_all([stanza_sci, stanza_mat, stanza_inf])
    db.flush()

    db.add_all(
        [
            models.MessaggioChat(
                stanza_id=stanza_sci.id,
                tipo_canale="classe",
                mittente_id=elena.id,
                testo="Ciao 2A! Ho caricato la scheda semplificata sulla cellula.",
                creato_il=adesso - timedelta(days=5),
            ),
            models.MessaggioChat(
                stanza_id=stanza_sci.id,
                tipo_canale="classe",
                mittente_id=marco.id,
                testo="Grazie prof, lo schema con i colori aiuta tantissimo!",
                creato_il=adesso - timedelta(days=4, hours=20),
            ),
            models.MessaggioChat(
                stanza_id=stanza_mat.id,
                tipo_canale="privato",
                mittente_id=marco.id,
                destinatario_id=elena.id,
                testo="Prof, faccio fatica a ricordare le divisioni con la virgola.",
                creato_il=adesso - timedelta(hours=4),
            ),
            models.MessaggioChat(
                stanza_id=stanza_mat.id,
                tipo_canale="privato",
                mittente_id=elena.id,
                destinatario_id=marco.id,
                testo="Nessun problema Marco, domani facciamo due esempi insieme passo passo.",
                creato_il=adesso - timedelta(hours=3),
            ),
        ]
    )

    # 10. Notifiche didattiche
    db.add_all(
        [
            models.NotificaDidattica(
                tipo="allerta_errori",
                destinatario_ruolo="docente",
                istituto_id=salvemini.id,
                docente_id=elena.id,
                studente_id=marco.id,
                classe_id="2A",
                materia_id="matematica",
                quiz_id=quiz_matematica.id,
                domanda_id=d_mat_2.id,
                numero_domanda=2,
                titolo="Allerta errori consecutivi — Marco Rossi",
                messaggio="Marco Rossi ha sbagliato 3 volte consecutive la domanda n° 2 del quiz 'Equazioni e frazioni'.",
                letta=False,
                creata_il=adesso - timedelta(hours=5),
            ),
            models.NotificaDidattica(
                tipo="consegna_quiz",
                destinatario_ruolo="docente",
                istituto_id=salvemini.id,
                docente_id=elena.id,
                studente_id=sara.id,
                classe_id="2A",
                materia_id="scienze",
                quiz_id=quiz_scienze.id,
                titolo="Nuova consegna da revisionare",
                messaggio="Sara Neri ha consegnato il quiz 'La cellula e la fotosintesi'. C'è 1 domanda aperta in attesa.",
                letta=False,
                creata_il=adesso - timedelta(days=1),
            ),
            models.NotificaDidattica(
                tipo="revisione_quiz",
                destinatario_ruolo="studente",
                istituto_id=salvemini.id,
                studente_id=marco.id,
                classe_id="2A",
                materia_id="scienze",
                quiz_id=quiz_scienze.id,
                titolo="Quiz corretto dalla Prof.ssa Bianchi",
                messaggio="Hai ottenuto 35/35 in 'La cellula e la fotosintesi'! Leggi il feedback.",
                letta=False,
                creata_il=adesso - timedelta(days=3),
            ),
            models.NotificaDidattica(
                tipo="traguardo_raggiunto",
                destinatario_ruolo="famiglia",
                istituto_id=salvemini.id,
                studente_id=marco.id,
                classe_id="2A",
                titolo="Nuovo traguardo sbloccato da Marco",
                messaggio="Marco ha superato i 50 punti totali e sbloccato il badge 'Esploratore Costante'!",
                letta=False,
                creata_il=adesso - timedelta(days=2),
            ),
            models.NotificaDidattica(
                tipo="nuovo_materiale",
                destinatario_ruolo="studente",
                istituto_id=salvemini.id,
                studente_id=marco.id,
                classe_id="2A",
                materia_id="scienze",
                titolo="Nuova scheda dedicata a te",
                messaggio="La Prof.ssa Bianchi ha condiviso 'Scheda guidata: mitocondri e fotosintesi'.",
                letta=True,
                presa_visione_at=adesso - timedelta(days=2),
                creata_il=adesso - timedelta(days=4),
            ),
        ]
    )

    # 11. Catalogo badge e badge già sbloccati
    db.add_all(
        [
            models.BadgeTraguardo(
                id="bdg-primo-quiz",
                titolo="Primo Passo",
                descrizione="Completa il tuo primo quiz su LumEdu.",
                icona="sparkles",
                ambito="individuale",
                regola_tipo="quiz_completati",
                soglia_punti=1,
            ),
            models.BadgeTraguardo(
                id="bdg-ind-50",
                titolo="Esploratore Costante",
                descrizione="Raggiungi 50 punti totali nei quiz.",
                icona="award",
                ambito="individuale",
                regola_tipo="punti_totali",
                soglia_punti=50,
            ),
            models.BadgeTraguardo(
                id="bdg-scienze-30",
                titolo="Amico delle Scienze",
                descrizione="Raggiungi 30 punti in Scienze.",
                icona="microscope",
                ambito="individuale",
                regola_tipo="punti_materia",
                soglia_punti=30,
                materia_id="scienze",
            ),
            models.BadgeTraguardo(
                id="bdg-coop-100",
                titolo="Squadra 2A — 100 Punti",
                descrizione="Supera 100 punti insieme ai compagni di classe.",
                icona="users",
                ambito="cooperativo",
                regola_tipo="punti_totali",
                soglia_punti=100,
            ),
        ]
    )
    db.flush()

    db.add_all(
        [
            models.BadgeSbloccato(badge_id="bdg-primo-quiz", studente_id=marco.id, istituto_id=salvemini.id, classe_id="2A"),
            models.BadgeSbloccato(badge_id="bdg-primo-quiz", studente_id=sara.id, istituto_id=salvemini.id, classe_id="2A"),
            models.BadgeSbloccato(badge_id="bdg-primo-quiz", studente_id=luca.id, istituto_id=salvemini.id, classe_id="2A"),
            models.BadgeSbloccato(badge_id="bdg-ind-50", studente_id=marco.id, istituto_id=salvemini.id, classe_id="2A"),
            models.BadgeSbloccato(badge_id="bdg-ind-50", studente_id=sara.id, istituto_id=salvemini.id, classe_id="2A"),
            models.BadgeSbloccato(badge_id="bdg-scienze-30", studente_id=marco.id, istituto_id=salvemini.id, classe_id="2A"),
            models.BadgeSbloccato(badge_id="bdg-coop-100", istituto_id=salvemini.id, classe_id="2A"),
        ]
    )
    print("Dati didattici inseriti con successo (materie, gruppi, materiali, quiz, chat, notifiche, badge)!")


def popola_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        refs = _recupera_o_crea_base(db)
        _popola_didattica(db, refs)
        db.commit()
        print("Database lumedu.db pronto!")
        print(f"- Password demo per tutti gli account: {PASSWORD_DEMO}")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    popola_database()