-- =============================================================================
-- LumEdu — Schema Database PostgreSQL 16
-- =============================================================================
-- Copre tutti i requisiti funzionali (RF-01..RF-27), non funzionali (RNF-01..RNF-11)
-- e le specifiche richieste per l'architettura dati (istituti, indirizzi, materie,
-- utenti, classi/storico, token famiglia, gruppi, chat di gruppo e private,
-- quiz/domande/dispense, invio singolo/gruppo, preferenze strumenti compensativi,
-- punteggi per materia, badge, risultati per studente e notifiche automatiche).
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. STRUTTURA SCOLASTICA: Istituti, Indirizzi, Materie
-- =============================================================================

CREATE TABLE istituto (
    id              SERIAL PRIMARY KEY,
    nome            VARCHAR(200) NOT NULL,
    citta           VARCHAR(100) NOT NULL,
    dominio_email   VARCHAR(150) NOT NULL UNIQUE,
    creato_il       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE indirizzi (
    id      SERIAL PRIMARY KEY,
    nome    VARCHAR(150) NOT NULL,
    anno    SMALLINT     NOT NULL CHECK (anno BETWEEN 1 AND 5),
    CONSTRAINT uq_indirizzi_nome_anno UNIQUE (nome, anno)
);

-- Relazione N:M tra istituto e indirizzi
CREATE TABLE istituti_indirizzi (
    id_istituto     INT NOT NULL REFERENCES istituto(id) ON DELETE CASCADE,
    id_indirizzo    INT NOT NULL REFERENCES indirizzi(id) ON DELETE CASCADE,
    PRIMARY KEY (id_istituto, id_indirizzo)
);

CREATE TABLE materie (
    id              SERIAL PRIMARY KEY,
    codice          VARCHAR(60)  NOT NULL UNIQUE,
    nome            VARCHAR(120) NOT NULL,
    is_linguistica  BOOLEAN      NOT NULL DEFAULT FALSE
);

-- Relazione N:M tra materie e indirizzi
CREATE TABLE materie_indirizzi (
    id_materia      INT NOT NULL REFERENCES materie(id) ON DELETE CASCADE,
    id_indirizzo    INT NOT NULL REFERENCES indirizzi(id) ON DELETE CASCADE,
    PRIMARY KEY (id_materia, id_indirizzo)
);

-- =============================================================================
-- 2. UTENTI, STUDENTI, DOCENTI, CLASSI E STORICO
-- =============================================================================

-- Gli utenti scolastici si dividono in 'studente' e 'docente', collegati a istituto.
-- Gli account famiglia sono gestiti nella tabella dedicata `famiglia`.
CREATE TABLE utenti (
    id              SERIAL PRIMARY KEY,
    nome            VARCHAR(150) NOT NULL,
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    ruolo           VARCHAR(20)  NOT NULL CHECK (ruolo IN ('studente', 'docente')),
    id_istituto     INT          NOT NULL REFERENCES istituto(id) ON DELETE RESTRICT,
    creato_il       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_utenti_istituto ON utenti(id_istituto);
CREATE INDEX idx_utenti_ruolo ON utenti(ruolo);

CREATE TABLE studenti (
    id                          INT PRIMARY KEY REFERENCES utenti(id) ON DELETE CASCADE,
    id_istituto                 INT NOT NULL REFERENCES istituto(id) ON DELETE RESTRICT,
    profilo_dsa                 BOOLEAN NOT NULL DEFAULT TRUE,
    onboarding_completato       BOOLEAN NOT NULL DEFAULT FALSE,
    cadenza_riepilogo           VARCHAR(20) NOT NULL DEFAULT 'settimanale'
                                CHECK (cadenza_riepilogo IN ('settimanale', 'bisettimanale', 'mensile')),
    risultato_onboarding        JSONB,
    -- Snapshot rapido di compatibilità; le preferenze dettagliate sono in `preferenze_strumenti_studente`
    configurazione_dsa          JSONB,
    configurazione_strumenti    JSONB
);

CREATE INDEX idx_studenti_istituto ON studenti(id_istituto);

CREATE TABLE docenti (
    id          INT PRIMARY KEY REFERENCES utenti(id) ON DELETE CASCADE,
    id_istituto INT NOT NULL REFERENCES istituto(id) ON DELETE RESTRICT
);

CREATE INDEX idx_docenti_istituto ON docenti(id_istituto);

-- RF-04: Accesso multi-istituto per docente con contesto singolo attivo
CREATE TABLE docenti_istituti (
    id                  SERIAL PRIMARY KEY,
    id_docente          INT          NOT NULL REFERENCES docenti(id) ON DELETE CASCADE,
    id_istituto         INT          NOT NULL REFERENCES istituto(id) ON DELETE RESTRICT,
    email_istituzionale VARCHAR(255) NOT NULL UNIQUE,
    CONSTRAINT uq_docente_istituto UNIQUE (id_docente, id_istituto)
);

-- Relazione N:M tra docenti e materie (nell'ambito dell'istituto)
CREATE TABLE docente_materia (
    id          SERIAL PRIMARY KEY,
    id_docente  INT NOT NULL REFERENCES docenti(id) ON DELETE CASCADE,
    id_materia  INT NOT NULL REFERENCES materie(id) ON DELETE CASCADE,
    id_istituto INT NOT NULL REFERENCES istituto(id) ON DELETE RESTRICT,
    CONSTRAINT uq_docente_materia_istituto UNIQUE (id_docente, id_materia, id_istituto)
);

CREATE INDEX idx_docente_materia_docente ON docente_materia(id_docente);
CREATE INDEX idx_docente_materia_materia ON docente_materia(id_materia);

-- Classe scolastica amministrativa (collegata all'indirizzo, anno e flag attivo)
CREATE TABLE classe (
    id              SERIAL PRIMARY KEY,
    id_istituto     INT         NOT NULL REFERENCES istituto(id) ON DELETE RESTRICT,
    id_indirizzo    INT         NOT NULL REFERENCES indirizzi(id) ON DELETE RESTRICT,
    nome            VARCHAR(20) NOT NULL, -- es. '2A'
    anno            SMALLINT    NOT NULL CHECK (anno BETWEEN 1 AND 5),
    anno_scolastico VARCHAR(9)  NOT NULL DEFAULT '2026/2027',
    attivo          BOOLEAN     NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_classe_istituto_indirizzo_nome_anno
        UNIQUE (id_istituto, id_indirizzo, nome, anno, anno_scolastico)
);

CREATE INDEX idx_classe_indirizzo ON classe(id_indirizzo);
CREATE INDEX idx_classe_attivo ON classe(attivo);

-- Relazione N:M tra studente e classe (molti a molti per conservare lo storico)
CREATE TABLE studente_classe (
    id              SERIAL PRIMARY KEY,
    id_studente     INT         NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_classe       INT         NOT NULL REFERENCES classe(id) ON DELETE CASCADE,
    anno_scolastico VARCHAR(9)  NOT NULL DEFAULT '2026/2027',
    attivo          BOOLEAN     NOT NULL DEFAULT TRUE,
    data_inizio     DATE        NOT NULL DEFAULT CURRENT_DATE,
    data_fine       DATE,
    CONSTRAINT uq_studente_classe_storico UNIQUE (id_studente, id_classe, anno_scolastico)
);

CREATE INDEX idx_studente_classe_studente ON studente_classe(id_studente);
CREATE INDEX idx_studente_classe_classe ON studente_classe(id_classe);

-- Relazione tra docente, classe e materia insegnata in quella classe
CREATE TABLE docente_classe (
    id              SERIAL PRIMARY KEY,
    id_docente      INT        NOT NULL REFERENCES docenti(id) ON DELETE CASCADE,
    id_classe       INT        NOT NULL REFERENCES classe(id) ON DELETE CASCADE,
    id_materia      INT        NOT NULL REFERENCES materie(id) ON DELETE CASCADE,
    anno_scolastico VARCHAR(9) NOT NULL DEFAULT '2026/2027',
    attivo          BOOLEAN    NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_docente_classe_materia UNIQUE (id_docente, id_classe, id_materia, anno_scolastico)
);

CREATE INDEX idx_docente_classe_docente ON docente_classe(id_docente);
CREATE INDEX idx_docente_classe_classe ON docente_classe(id_classe);

-- =============================================================================
-- 3. TOKEN ATTIVAZIONE E ACCOUNT FAMIGLIA (RF-05, RF-06, RNF-09)
-- =============================================================================

-- Uno studente può avere più token nella storia, ma al massimo UNO attivo alla volta.
-- Il vincolo è garantito a livello DB dall'indice unico parziale `uq_token_studente_unico_attivo`.
CREATE TABLE token (
    id                  SERIAL PRIMARY KEY,
    codice              VARCHAR(32) NOT NULL UNIQUE
                        CHECK (char_length(codice) >= 8),
    id_studente         INT         NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    numero_utilizzi     INT         NOT NULL DEFAULT 2 CHECK (numero_utilizzi >= 1),
    utilizzi_effettuati INT         NOT NULL DEFAULT 0 CHECK (utilizzi_effettuati >= 0),
    scadenza            TIMESTAMPTZ NOT NULL,
    attivo              BOOLEAN     NOT NULL DEFAULT TRUE,
    creato_il           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_token_utilizzi_limite CHECK (utilizzi_effettuati <= numero_utilizzi)
);

CREATE UNIQUE INDEX uq_token_studente_unico_attivo
    ON token(id_studente)
    WHERE attivo = TRUE;

CREATE INDEX idx_token_studente ON token(id_studente);

-- Account famiglia: email, password e token con cui è stato creato
CREATE TABLE famiglia (
    id              SERIAL PRIMARY KEY,
    nome            VARCHAR(150) NOT NULL,
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    id_token        INT          NOT NULL REFERENCES token(id) ON DELETE RESTRICT,
    creato_il       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Relazione N:M tra studenti e famiglia (più figli nella stessa scuola o in scuole diverse)
CREATE TABLE studente_famiglia (
    id_studente     INT         NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_famiglia     INT         NOT NULL REFERENCES famiglia(id) ON DELETE CASCADE,
    id_token        INT         REFERENCES token(id) ON DELETE SET NULL,
    collegato_il    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_studente, id_famiglia)
);

CREATE INDEX idx_studente_famiglia_famiglia ON studente_famiglia(id_famiglia);

-- =============================================================================
-- 4. PREFERENZE STRUMENTI COMPENSATIVI E TRACCIAMENTO UTILIZZO (RF-15, RF-16, RF-25.3, RNF-01..02)
-- =============================================================================

CREATE TABLE preferenze_strumenti_studente (
    id_studente                     INT PRIMARY KEY REFERENCES studenti(id) ON DELETE CASCADE,
    -- Ergonomia visiva e tipografica (RNF-01, RNF-02)
    tema                            VARCHAR(20)  NOT NULL DEFAULT 'crema'
                                    CHECK (tema IN ('crema', 'azzurro', 'grigio')),
    tipo_font                       VARCHAR(15)  NOT NULL DEFAULT 'sans'
                                    CHECK (tipo_font IN ('sans', 'mono')),
    dimensione_testo                NUMERIC(4,1) NOT NULL DEFAULT 18.0
                                    CHECK (dimensione_testo BETWEEN 14 AND 28),
    spaziatura_lettere              NUMERIC(4,2) NOT NULL DEFAULT 0.05
                                    CHECK (spaziatura_lettere BETWEEN 0.00 AND 0.40),
    spaziatura_parole               NUMERIC(4,2) NOT NULL DEFAULT 0.12
                                    CHECK (spaziatura_parole BETWEEN 0.00 AND 0.80),
    interlinea                      NUMERIC(3,2) NOT NULL DEFAULT 1.60
                                    CHECK (interlinea BETWEEN 1.00 AND 3.00),
    bordi_alto_contrasto            BOOLEAN      NOT NULL DEFAULT FALSE,
    -- Strumenti compensativi integrati (RF-15)
    font_alta_leggibilita           BOOLEAN      NOT NULL DEFAULT TRUE,
    spaziatura_aumentata            BOOLEAN      NOT NULL DEFAULT FALSE,
    sintesi_vocale_attiva           BOOLEAN      NOT NULL DEFAULT FALSE,
    dettatura_vocale_attiva         BOOLEAN      NOT NULL DEFAULT FALSE,
    evidenziazione_riga_attiva      BOOLEAN      NOT NULL DEFAULT FALSE, -- righello di lettura
    mappa_concettuale_rapida        BOOLEAN      NOT NULL DEFAULT FALSE,
    linea_dei_numeri_attiva         BOOLEAN      NOT NULL DEFAULT FALSE,
    calcolatrice_supporto           BOOLEAN      NOT NULL DEFAULT FALSE,
    tolleranza_ortografica_attiva   BOOLEAN      NOT NULL DEFAULT TRUE,
    modalita_testo_semplificato     BOOLEAN      NOT NULL DEFAULT FALSE,
    -- Contatore per notifica automatica ai genitori (RF-25.3: soglia predefinita K = 3)
    sessioni_consecutive_strumenti  INT          NOT NULL DEFAULT 0 CHECK (sessioni_consecutive_strumenti >= 0),
    soglia_notifica_k               INT          NOT NULL DEFAULT 3 CHECK (soglia_notifica_k >= 1),
    ultima_notifica_k_inviata       INT          NOT NULL DEFAULT 0 CHECK (ultima_notifica_k_inviata >= 0),
    aggiornato_il                   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Storico delle sessioni in cui lo studente ha utilizzato strumenti compensativi
CREATE TABLE sessioni_strumenti_compensativi (
    id                          SERIAL PRIMARY KEY,
    id_studente                 INT         NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_materia                  INT         REFERENCES materie(id) ON DELETE SET NULL,
    strumenti_usati             JSONB       NOT NULL DEFAULT '[]'::jsonb,
    sessione_consecutiva_num    INT         NOT NULL CHECK (sessione_consecutiva_num >= 1),
    creata_il                   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessioni_strumenti_studente ON sessioni_strumenti_compensativi(id_studente, creata_il DESC);

-- =============================================================================
-- 5. COMUNICAZIONI SCUOLA-FAMIGLIA E NOTIFICHE (RF-25, RF-26, RF-27)
-- =============================================================================

CREATE TABLE comunicazione (
    id                  SERIAL PRIMARY KEY,
    id_docente          INT          REFERENCES docenti(id) ON DELETE SET NULL,
    id_materia          INT          REFERENCES materie(id) ON DELETE SET NULL,
    id_studente         INT          NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_famiglia         INT          REFERENCES famiglia(id) ON DELETE CASCADE,
    tipo                VARCHAR(40)  NOT NULL DEFAULT 'comunicazione'
                        CHECK (tipo IN (
                            'comunicazione',
                            'suggerimento_ripasso',
                            'nuovo_badge',
                            'percorso_quiz',
                            'strumenti_compensativi',
                            'allerta_errori'
                        )),
    titolo              VARCHAR(200),
    testo               TEXT         NOT NULL,
    orario              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    letta               BOOLEAN      NOT NULL DEFAULT FALSE,
    presa_visione_at    TIMESTAMPTZ
);

CREATE INDEX idx_comunicazione_studente ON comunicazione(id_studente, orario DESC);
CREATE INDEX idx_comunicazione_docente ON comunicazione(id_docente);
CREATE INDEX idx_comunicazione_materia ON comunicazione(id_materia);
CREATE INDEX idx_comunicazione_famiglia ON comunicazione(id_famiglia);

-- =============================================================================
-- 6. GRUPPI DIDATTICI, OBIETTIVI COOPERATIVI, CONVERSAZIONI E MESSAGGI
-- =============================================================================
-- Nota: nell'interfaccia utente ciò che compare per ogni materia sono i GRUPPI.

CREATE TABLE gruppo (
    id              SERIAL PRIMARY KEY,
    id_istituto     INT          NOT NULL REFERENCES istituto(id) ON DELETE RESTRICT,
    id_classe       INT          REFERENCES classe(id) ON DELETE SET NULL,
    id_docente      INT          NOT NULL REFERENCES docenti(id) ON DELETE CASCADE,
    id_materia      INT          NOT NULL REFERENCES materie(id) ON DELETE RESTRICT,
    nome            VARCHAR(100) NOT NULL, -- es. '2A - Matematica', 'Privata - Giulia Ferri (#4)'
    descrizione     TEXT,
    is_privato      BOOLEAN      NOT NULL DEFAULT FALSE,
    creato_il       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_gruppo_istituto_docente_materia_nome
    ON gruppo(id_istituto, id_docente, id_materia, nome);

CREATE INDEX idx_gruppo_docente ON gruppo(id_docente);
CREATE INDEX idx_gruppo_materia ON gruppo(id_materia);
CREATE INDEX idx_gruppo_classe ON gruppo(id_classe);
CREATE INDEX idx_gruppo_privato ON gruppo(is_privato);

-- Obiettivi cooperativi collegati a un gruppo (RF-23)
CREATE TABLE obbiettivo (
    id              SERIAL PRIMARY KEY,
    id_gruppo       INT          NOT NULL REFERENCES gruppo(id) ON DELETE CASCADE,
    nome            VARCHAR(200) NOT NULL,
    soglia_punti    INT          NOT NULL DEFAULT 200 CHECK (soglia_punti >= 1),
    raggiunto       BOOLEAN      NOT NULL DEFAULT FALSE,
    raggiunto_at    TIMESTAMPTZ,
    creato_il       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_obbiettivo_gruppo ON obbiettivo(id_gruppo);

-- Relazione N:M tra gruppo e studente
CREATE TABLE gruppo_studente (
    id_gruppo   INT         NOT NULL REFERENCES gruppo(id) ON DELETE CASCADE,
    id_studente INT         NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    iscritto_il TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_gruppo, id_studente)
);

CREATE INDEX idx_gruppo_studente_studente ON gruppo_studente(id_studente);

-- Conversazioni: entrambe collegate a un `gruppo`.
-- - 'gruppo': gruppo didattico di classe o personalizzato (`is_privato = FALSE`)
-- - 'privata': gruppo dedicato con un solo studente (`is_privato = TRUE`)
CREATE TABLE conversazione (
    id          SERIAL PRIMARY KEY,
    id_gruppo   INT          NOT NULL REFERENCES gruppo(id) ON DELETE CASCADE,
    tipo        VARCHAR(15)  NOT NULL DEFAULT 'gruppo'
                CHECK (tipo IN ('gruppo', 'privata')),
    testo       TEXT, -- titolo/descrizione o testo di apertura della conversazione
    id_docente  INT          REFERENCES docenti(id) ON DELETE CASCADE,
    id_studente INT          REFERENCES studenti(id) ON DELETE CASCADE,
    creata_il   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_conversazione_tipo_coerente CHECK (
        (tipo = 'gruppo' AND id_gruppo IS NOT NULL AND id_docente IS NULL AND id_studente IS NULL)
        OR
        (tipo = 'privata' AND id_gruppo IS NOT NULL AND id_docente IS NOT NULL AND id_studente IS NOT NULL)
    )
);

CREATE UNIQUE INDEX uq_conversazione_gruppo_unica
    ON conversazione(id_gruppo)
    WHERE tipo = 'gruppo';

CREATE UNIQUE INDEX uq_conversazione_privata_coppia
    ON conversazione(id_docente, id_studente, id_gruppo)
    WHERE tipo = 'privata';

CREATE INDEX idx_conversazione_gruppo ON conversazione(id_gruppo);
CREATE INDEX idx_conversazione_docente ON conversazione(id_docente);
CREATE INDEX idx_conversazione_studente ON conversazione(id_studente);

CREATE TABLE messaggio (
    id                  SERIAL PRIMARY KEY,
    testo               TEXT        NOT NULL,
    id_utente           INT         NOT NULL REFERENCES utenti(id) ON DELETE CASCADE,
    id_conversazione    INT         NOT NULL REFERENCES conversazione(id) ON DELETE CASCADE,
    orario              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messaggio_conversazione_orario ON messaggio(id_conversazione, orario);
CREATE INDEX idx_messaggio_utente ON messaggio(id_utente);

-- =============================================================================
-- 7. QUIZ, DOMANDE, DISPENSE (MATERIALI), ARCHIVIO PRIVATO E PUBBLICO
-- =============================================================================

CREATE TABLE quiz (
    id                          SERIAL PRIMARY KEY,
    id_docente                  INT          NOT NULL REFERENCES docenti(id) ON DELETE CASCADE,
    id_materia                  INT          NOT NULL REFERENCES materie(id) ON DELETE RESTRICT,
    titolo                      VARCHAR(200) NOT NULL,
    argomento                   VARCHAR(200),
    -- FALSE = esercitazione, TRUE = compito in classe (valutazione esclusiva docente)
    is_compito_in_classe        BOOLEAN      NOT NULL DEFAULT FALSE,
    -- FALSE = privato (archivio privato / gruppi assegnati), TRUE = archivio pubblico
    is_pubblico                 BOOLEAN      NOT NULL DEFAULT FALSE,
    is_bozza                    BOOLEAN      NOT NULL DEFAULT TRUE,
    -- RF-17: accumulo punti anche sui tentativi successivi
    accumulo_punti_ripetizione  BOOLEAN      NOT NULL DEFAULT FALSE,
    -- RF-26: soglia errori consecutivi per allerta al docente
    soglia_errori_allerta       INT          NOT NULL DEFAULT 3 CHECK (soglia_errori_allerta >= 1),
    num_like                    INT          NOT NULL DEFAULT 0 CHECK (num_like >= 0),
    creato_il                   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    aggiornato_il               TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_quiz_bozza_non_pubblica CHECK (NOT (is_bozza AND is_pubblico))
);

CREATE INDEX idx_quiz_docente ON quiz(id_docente);
CREATE INDEX idx_quiz_materia ON quiz(id_materia);
CREATE INDEX idx_quiz_pubblico ON quiz(is_pubblico) WHERE is_pubblico = TRUE;

CREATE TABLE domande (
    id                      SERIAL PRIMARY KEY,
    tipo                    VARCHAR(25)  NOT NULL
                            CHECK (tipo IN ('risposta_multipla', 'risposta_aperta', 'correzione_docente', 'numerica')),
    id_quiz                 INT          NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
    ordine                  INT          NOT NULL DEFAULT 1 CHECK (ordine >= 1),
    domanda                 TEXT         NOT NULL,
    soluzione               TEXT,
    opzioni                 JSONB,       -- array di opzioni in caso di 'risposta_multipla'
    punti_max               NUMERIC(6,2) NOT NULL DEFAULT 10.00 CHECK (punti_max >= 0),
    spiegazione             TEXT,
    tolleranza_ortografica  BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_domande_quiz ON domande(id_quiz, ordine);

-- Dispense / Materiali didattici
CREATE TABLE dispense (
    id                      SERIAL PRIMARY KEY,
    id_docente              INT          NOT NULL REFERENCES docenti(id) ON DELETE CASCADE,
    id_materia              INT          NOT NULL REFERENCES materie(id) ON DELETE RESTRICT,
    titolo                  VARCHAR(200) NOT NULL,
    contenuto               TEXT         NOT NULL,
    contenuto_semplificato  TEXT,        -- RF-13: versione semplificata lessicalmente e sintatticamente
    parole_chiave           JSONB        NOT NULL DEFAULT '[]'::jsonb,
    -- FALSE = privato, TRUE = archivio pubblico
    is_pubblico             BOOLEAN      NOT NULL DEFAULT FALSE,
    is_bozza                BOOLEAN      NOT NULL DEFAULT TRUE,
    num_like                INT          NOT NULL DEFAULT 0 CHECK (num_like >= 0),
    creato_il               TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    aggiornato_il           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_dispense_bozza_non_pubblica CHECK (NOT (is_bozza AND is_pubblico))
);

CREATE INDEX idx_dispense_docente ON dispense(id_docente);
CREATE INDEX idx_dispense_materia ON dispense(id_materia);
CREATE INDEX idx_dispense_pubblico ON dispense(is_pubblico) WHERE is_pubblico = TRUE;

-- Like per utente su quiz e dispense (impedisce like duplicati dallo stesso utente)
CREATE TABLE quiz_like (
    id_quiz     INT         NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
    id_utente   INT         NOT NULL REFERENCES utenti(id) ON DELETE CASCADE,
    creato_il   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_quiz, id_utente)
);

CREATE TABLE dispensa_like (
    id_dispensa INT         NOT NULL REFERENCES dispense(id) ON DELETE CASCADE,
    id_utente   INT         NOT NULL REFERENCES utenti(id) ON DELETE CASCADE,
    creato_il   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_dispensa, id_utente)
);

-- Archivio privato del docente: quiz e dispense salvati dall'archivio pubblico
CREATE TABLE archivio_privato_salvati (
    id              SERIAL PRIMARY KEY,
    id_docente      INT         NOT NULL REFERENCES docenti(id) ON DELETE CASCADE,
    tipo            VARCHAR(15) NOT NULL CHECK (tipo IN ('quiz', 'dispensa')),
    id_quiz         INT         REFERENCES quiz(id) ON DELETE CASCADE,
    id_dispensa     INT         REFERENCES dispense(id) ON DELETE CASCADE,
    salvato_il      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_salvati_tipo_coerente CHECK (
        (tipo = 'quiz' AND id_quiz IS NOT NULL AND id_dispensa IS NULL)
        OR
        (tipo = 'dispensa' AND id_dispensa IS NOT NULL AND id_quiz IS NULL)
    )
);

CREATE UNIQUE INDEX uq_archivio_salvati_quiz
    ON archivio_privato_salvati(id_docente, id_quiz)
    WHERE tipo = 'quiz';

CREATE UNIQUE INDEX uq_archivio_salvati_dispensa
    ON archivio_privato_salvati(id_docente, id_dispensa)
    WHERE tipo = 'dispensa';

-- =============================================================================
-- 8. INVIO QUIZ, INVIO MATERIALI, RISULTATI PER SINGOLO STUDENTE E OVERRIDE DSA
-- =============================================================================

-- Invio di un quiz a un gruppo (genera invii singoli per ogni studente tramite trigger)
CREATE TABLE invio_quiz (
    id              SERIAL PRIMARY KEY,
    id_quiz         INT         NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
    id_gruppo       INT         NOT NULL REFERENCES gruppo(id) ON DELETE CASCADE,
    orario_invio    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_invio_quiz_gruppo UNIQUE (id_quiz, id_gruppo)
);

-- Quando un quiz viene inviato a un gruppo viene gestito come invio singolo ad ogni studente.
-- Se id_gruppo è NULL si tratta di un invio diretto al singolo studente dall'archivio privato.
CREATE TABLE quiz_gruppo_studente (
    id                      SERIAL PRIMARY KEY,
    id_studente             INT          NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_gruppo               INT          REFERENCES gruppo(id) ON DELETE CASCADE,
    id_quiz                 INT          NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
    orario_invio            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    -- Numero variabile di campi in base alle domande del quiz
    risposte                JSONB        NOT NULL DEFAULT '{}'::jsonb,
    punteggio               NUMERIC(7,2),
    punteggio_provvisorio   NUMERIC(7,2),
    punteggio_massimo       NUMERIC(7,2),
    punti_xp_assegnati      NUMERIC(7,2) NOT NULL DEFAULT 0,
    num_tentativi           INT          NOT NULL DEFAULT 0 CHECK (num_tentativi >= 0),
    stato                   VARCHAR(25)  NOT NULL DEFAULT 'assegnato'
                            CHECK (stato IN ('assegnato', 'in_attesa_docente', 'valutato')),
    is_consigliato          BOOLEAN      NOT NULL DEFAULT FALSE,
    ultimo_tentativo_at     TIMESTAMPTZ
);

CREATE UNIQUE INDEX uq_quiz_gruppo_studente_con_gruppo
    ON quiz_gruppo_studente(id_studente, id_gruppo, id_quiz)
    WHERE id_gruppo IS NOT NULL;

CREATE UNIQUE INDEX uq_quiz_gruppo_studente_diretto
    ON quiz_gruppo_studente(id_studente, id_quiz)
    WHERE id_gruppo IS NULL;

CREATE INDEX idx_qgs_studente ON quiz_gruppo_studente(id_studente);
CREATE INDEX idx_qgs_gruppo ON quiz_gruppo_studente(id_gruppo);
CREATE INDEX idx_qgs_quiz ON quiz_gruppo_studente(id_quiz);

-- Storico completo dei risultati per ogni singolo tentativo di uno studente su un quiz
CREATE TABLE tentativi_quiz_studente (
    id                          SERIAL PRIMARY KEY,
    id_quiz_gruppo_studente     INT          NOT NULL REFERENCES quiz_gruppo_studente(id) ON DELETE CASCADE,
    id_studente                 INT          NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_quiz                     INT          NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
    numero_tentativo            INT          NOT NULL CHECK (numero_tentativo >= 1),
    risposte                    JSONB        NOT NULL DEFAULT '{}'::jsonb,
    avvisi_ortografici          JSONB        NOT NULL DEFAULT '[]'::jsonb, -- RF-20
    punteggio_auto              NUMERIC(7,2),
    punteggio_finale            NUMERIC(7,2),
    punteggio_massimo           NUMERIC(7,2) NOT NULL DEFAULT 0,
    punti_xp                    NUMERIC(7,2) NOT NULL DEFAULT 0,
    conteggia_nel_percorso      BOOLEAN      NOT NULL DEFAULT TRUE,
    stato                       VARCHAR(25)  NOT NULL DEFAULT 'in_attesa_docente'
                                CHECK (stato IN ('in_attesa_docente', 'revisionato_docente')),
    data_invio                  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    data_revisione_docente      TIMESTAMPTZ,
    id_docente_revisore         INT          REFERENCES docenti(id) ON DELETE SET NULL,
    CONSTRAINT uq_tentativo_qgs_numero UNIQUE (id_quiz_gruppo_studente, numero_tentativo)
);

CREATE INDEX idx_tentativi_studente ON tentativi_quiz_studente(id_studente, data_invio DESC);

-- Override locale degli strumenti compensativi per una singola sessione quiz (RF-16)
CREATE TABLE override_strumenti_quiz (
    id_studente     INT         NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_quiz         INT         NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
    override_json   JSONB       NOT NULL DEFAULT '{}'::jsonb,
    aggiornato_il   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_studente, id_quiz)
);

-- Assegnazione materiali (dispense) a un gruppo (con supporto flag consigliato)
CREATE TABLE materiale_gruppo (
    id              SERIAL PRIMARY KEY,
    id_gruppo       INT         NOT NULL REFERENCES gruppo(id) ON DELETE CASCADE,
    id_materiale    INT         NOT NULL REFERENCES dispense(id) ON DELETE CASCADE,
    is_consigliato  BOOLEAN     NOT NULL DEFAULT FALSE,
    orario_invio    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_materiale_gruppo UNIQUE (id_gruppo, id_materiale)
);

CREATE INDEX idx_materiale_gruppo_gruppo ON materiale_gruppo(id_gruppo);

-- Assegnazione diretta di un materiale (dispensa) a un singolo studente
CREATE TABLE materiale_studente (
    id              SERIAL PRIMARY KEY,
    id_studente     INT         NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_materiale    INT         NOT NULL REFERENCES dispense(id) ON DELETE CASCADE,
    id_docente      INT         REFERENCES docenti(id) ON DELETE SET NULL,
    is_consigliato  BOOLEAN     NOT NULL DEFAULT FALSE,
    orario_invio    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_materiale_studente UNIQUE (id_studente, id_materiale)
);

-- Tracciamento errori consecutivi per domanda per notifica docente (RF-26)
CREATE TABLE tracciamento_errori_domanda (
    id_studente         INT         NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_quiz             INT         NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
    id_domanda          INT         NOT NULL REFERENCES domande(id) ON DELETE CASCADE,
    errori_consecutivi  INT         NOT NULL DEFAULT 0 CHECK (errori_consecutivi >= 0),
    notifica_inviata    BOOLEAN     NOT NULL DEFAULT FALSE,
    ultimo_errore_at    TIMESTAMPTZ,
    PRIMARY KEY (id_studente, id_quiz, id_domanda)
);

-- =============================================================================
-- 9. PUNTEGGI PER SINGOLA MATERIA E BADGE (RF-22, RF-23, RF-24)
-- =============================================================================

CREATE TABLE punteggio_studente_materia (
    id_studente                     INT          NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_materia                      INT          NOT NULL REFERENCES materie(id) ON DELETE CASCADE,
    punteggio_totale                NUMERIC(9,2) NOT NULL DEFAULT 0,
    quiz_completati                 INT          NOT NULL DEFAULT 0 CHECK (quiz_completati >= 0),
    punteggio_periodo_corrente      NUMERIC(9,2) NOT NULL DEFAULT 0,
    punteggio_periodo_precedente    NUMERIC(9,2) NOT NULL DEFAULT 0,
    aggiornato_il                   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_studente, id_materia)
);

-- Vista RF-22: punteggio generale studente come somma aritmetica dei punteggi nelle singole materie
CREATE VIEW v_punteggio_generale_studente AS
SELECT
    s.id                                AS id_studente,
    COALESCE(SUM(p.punteggio_totale), 0) AS punteggio_generale,
    COALESCE(SUM(p.quiz_completati), 0)  AS quiz_completati_totali
FROM studenti s
LEFT JOIN punteggio_studente_materia p ON p.id_studente = s.id
GROUP BY s.id;

CREATE TABLE badge (
    id              SERIAL PRIMARY KEY,
    codice          VARCHAR(60)  NOT NULL UNIQUE,
    titolo          VARCHAR(120) NOT NULL,
    descrizione     TEXT         NOT NULL,
    icona           VARCHAR(50)  NOT NULL,
    ambito          VARCHAR(20)  NOT NULL CHECK (ambito IN ('individuale', 'cooperativo')),
    regola_tipo     VARCHAR(30)  NOT NULL
                    CHECK (regola_tipo IN ('punti_totali', 'punti_materia', 'quiz_completati', 'obbiettivo_gruppo')),
    soglia_punti    INT          NOT NULL CHECK (soglia_punti >= 1),
    id_materia      INT          REFERENCES materie(id) ON DELETE SET NULL
);

CREATE TABLE badge_studente (
    id              SERIAL PRIMARY KEY,
    id_badge        INT         NOT NULL REFERENCES badge(id) ON DELETE CASCADE,
    id_studente     INT         NOT NULL REFERENCES studenti(id) ON DELETE CASCADE,
    id_gruppo       INT         REFERENCES gruppo(id) ON DELETE SET NULL,
    id_obbiettivo   INT         REFERENCES obbiettivo(id) ON DELETE SET NULL,
    sbloccato_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_badge_studente UNIQUE NULLS NOT DISTINCT (id_badge, id_studente, id_gruppo)
);

CREATE INDEX idx_badge_studente_studente ON badge_studente(id_studente);

-- =============================================================================
-- 10. TRIGGER AUTOMATICI
-- =============================================================================

-- Trigger 1: quando un quiz viene inviato a un gruppo (`invio_quiz`),
-- crea automaticamente una riga individuale in `quiz_gruppo_studente` per ogni studente del gruppo.
CREATE OR REPLACE FUNCTION fn_espandi_invio_quiz_a_studenti()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO quiz_gruppo_studente (
        id_studente,
        id_gruppo,
        id_quiz,
        orario_invio,
        stato
    )
    SELECT
        gs.id_studente,
        NEW.id_gruppo,
        NEW.id_quiz,
        NEW.orario_invio,
        'assegnato'
    FROM gruppo_studente gs
    WHERE gs.id_gruppo = NEW.id_gruppo
    ON CONFLICT DO NOTHING;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_espandi_invio_quiz
AFTER INSERT ON invio_quiz
FOR EACH ROW
EXECUTE FUNCTION fn_espandi_invio_quiz_a_studenti();

-- Trigger 2 (RF-25.3): invia automaticamente una comunicazione ai genitori collegati
-- quando lo studente utilizza strumenti compensativi per K sessioni consecutive (default K = 3).
CREATE OR REPLACE FUNCTION fn_notifica_famiglia_strumenti_k()
RETURNS TRIGGER AS $$
DECLARE
    v_k         INT;
    v_ultimo_k  INT;
    v_nome      TEXT;
BEGIN
    SELECT
        p.soglia_notifica_k,
        p.ultima_notifica_k_inviata,
        u.nome
    INTO v_k, v_ultimo_k, v_nome
    FROM preferenze_strumenti_studente p
    JOIN utenti u ON u.id = p.id_studente
    WHERE p.id_studente = NEW.id_studente;

    IF v_k IS NULL THEN
        v_k := 3;
        v_ultimo_k := 0;
    END IF;

    IF NEW.sessione_consecutiva_num >= v_k AND NEW.sessione_consecutiva_num > v_ultimo_k THEN
        INSERT INTO comunicazione (
            id_studente,
            id_famiglia,
            id_materia,
            tipo,
            titolo,
            testo,
            orario
        )
        SELECT
            NEW.id_studente,
            sf.id_famiglia,
            NEW.id_materia,
            'strumenti_compensativi',
            'Uso costante degli strumenti compensativi',
            format(
                '%s ha utilizzato con costanza gli strumenti compensativi per %s sessioni consecutive.',
                COALESCE(v_nome, 'Lo studente'),
                NEW.sessione_consecutiva_num
            ),
            NOW()
        FROM studente_famiglia sf
        WHERE sf.id_studente = NEW.id_studente;

        UPDATE preferenze_strumenti_studente
        SET sessioni_consecutive_strumenti = NEW.sessione_consecutiva_num,
            ultima_notifica_k_inviata = NEW.sessione_consecutiva_num,
            aggiornato_il = NOW()
        WHERE id_studente = NEW.id_studente;
    ELSE
        UPDATE preferenze_strumenti_studente
        SET sessioni_consecutive_strumenti = NEW.sessione_consecutiva_num,
            aggiornato_il = NOW()
        WHERE id_studente = NEW.id_studente;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_notifica_famiglia_strumenti_k
AFTER INSERT ON sessioni_strumenti_compensativi
FOR EACH ROW
EXECUTE FUNCTION fn_notifica_famiglia_strumenti_k();

-- Trigger 3: garantisce che un gruppo privato (`is_privato = TRUE`) possa contenere
-- al massimo un solo studente.
CREATE OR REPLACE FUNCTION fn_vincolo_gruppo_privato_mono_studente()
RETURNS TRIGGER AS $$
DECLARE
    v_is_privato BOOLEAN;
    v_count      INT;
BEGIN
    SELECT is_privato INTO v_is_privato
    FROM gruppo
    WHERE id = NEW.id_gruppo;

    IF v_is_privato THEN
        SELECT COUNT(*) INTO v_count
        FROM gruppo_studente
        WHERE id_gruppo = NEW.id_gruppo
          AND id_studente <> NEW.id_studente;

        IF v_count >= 1 THEN
            RAISE EXCEPTION 'Un gruppo privato (id=%) può contenere un solo studente.', NEW.id_gruppo;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_vincolo_gruppo_privato_mono_studente
BEFORE INSERT ON gruppo_studente
FOR EACH ROW
EXECUTE FUNCTION fn_vincolo_gruppo_privato_mono_studente();

-- Helper: assicura esistenza del gruppo di classe e della relativa conversazione di gruppo.
CREATE OR REPLACE FUNCTION fn_assicura_gruppo_classe(
    p_id_istituto INT,
    p_id_classe   INT,
    p_id_docente  INT,
    p_id_materia  INT
) RETURNS INT AS $$
DECLARE
    v_classe_nome  VARCHAR(20);
    v_materia_nome VARCHAR(120);
    v_nome_gruppo  VARCHAR(100);
    v_gruppo_id    INT;
BEGIN
    SELECT nome INTO v_classe_nome FROM classe WHERE id = p_id_classe;
    SELECT nome INTO v_materia_nome FROM materie WHERE id = p_id_materia;

    v_nome_gruppo := left(format('%s - %s', v_classe_nome, v_materia_nome), 100);

    SELECT id INTO v_gruppo_id
    FROM gruppo
    WHERE id_istituto = p_id_istituto
      AND id_docente = p_id_docente
      AND id_materia = p_id_materia
      AND is_privato = FALSE
      AND (id_classe = p_id_classe OR nome = v_nome_gruppo)
    LIMIT 1;

    IF v_gruppo_id IS NULL THEN
        INSERT INTO gruppo (
            id_istituto,
            id_classe,
            id_docente,
            id_materia,
            nome,
            descrizione,
            is_privato
        )
        VALUES (
            p_id_istituto,
            p_id_classe,
            p_id_docente,
            p_id_materia,
            v_nome_gruppo,
            format('Gruppo classe %s per %s.', v_classe_nome, v_materia_nome),
            FALSE
        )
        RETURNING id INTO v_gruppo_id;
    END IF;

    INSERT INTO conversazione (id_gruppo, tipo, testo, id_docente, id_studente)
    VALUES (
        v_gruppo_id,
        'gruppo',
        format('Spazio domande e confronto del gruppo %s.', v_nome_gruppo),
        NULL,
        NULL
    )
    ON CONFLICT DO NOTHING;

    RETURN v_gruppo_id;
END;
$$ LANGUAGE plpgsql;

-- Helper: assicura esistenza di un gruppo privato con un solo studente
-- e della relativa conversazione privata per la coppia (docente, studente, materia).
CREATE OR REPLACE FUNCTION fn_crea_gruppo_privato_singolo(
    p_id_istituto INT,
    p_id_classe   INT,
    p_id_docente  INT,
    p_id_materia  INT,
    p_id_studente INT
) RETURNS INT AS $$
DECLARE
    v_gruppo_id INT;
    v_nome_stu  VARCHAR(150);
    v_nome_grp  VARCHAR(100);
BEGIN
    SELECT g.id INTO v_gruppo_id
    FROM gruppo g
    JOIN gruppo_studente gs ON gs.id_gruppo = g.id
    WHERE g.is_privato = TRUE
      AND g.id_istituto = p_id_istituto
      AND g.id_docente = p_id_docente
      AND g.id_materia = p_id_materia
      AND gs.id_studente = p_id_studente
    LIMIT 1;

    IF v_gruppo_id IS NULL THEN
        SELECT nome INTO v_nome_stu FROM utenti WHERE id = p_id_studente;
        v_nome_grp := format('Privata - %s (#%s)', left(COALESCE(v_nome_stu, 'Studente'), 70), p_id_studente);

        INSERT INTO gruppo (
            id_istituto,
            id_classe,
            id_docente,
            id_materia,
            nome,
            descrizione,
            is_privato
        )
        VALUES (
            p_id_istituto,
            p_id_classe,
            p_id_docente,
            p_id_materia,
            v_nome_grp,
            format('Gruppo privato individuale con %s.', COALESCE(v_nome_stu, 'Studente')),
            TRUE
        )
        RETURNING id INTO v_gruppo_id;

        INSERT INTO gruppo_studente (id_gruppo, id_studente)
        VALUES (v_gruppo_id, p_id_studente)
        ON CONFLICT DO NOTHING;
    END IF;

    INSERT INTO conversazione (id_gruppo, tipo, testo, id_docente, id_studente)
    VALUES (
        v_gruppo_id,
        'privata',
        format('Chat privata individuale (gruppo #%s).', v_gruppo_id),
        p_id_docente,
        p_id_studente
    )
    ON CONFLICT DO NOTHING;

    RETURN v_gruppo_id;
END;
$$ LANGUAGE plpgsql;

-- Trigger 4: ogni volta che un docente viene associato a una classe (attivo = TRUE),
-- crea subito il gruppo classe (con conversazione di gruppo) e un gruppo privato
-- mono-studente (con conversazione privata) per ogni studente attivo della classe.
CREATE OR REPLACE FUNCTION fn_docente_classe_crea_gruppi()
RETURNS TRIGGER AS $$
DECLARE
    v_id_istituto INT;
    v_gruppo_id   INT;
    v_stu         RECORD;
BEGIN
    IF NOT NEW.attivo THEN
        RETURN NEW;
    END IF;

    SELECT id_istituto INTO v_id_istituto
    FROM classe
    WHERE id = NEW.id_classe;

    v_gruppo_id := fn_assicura_gruppo_classe(
        v_id_istituto,
        NEW.id_classe,
        NEW.id_docente,
        NEW.id_materia
    );

    FOR v_stu IN
        SELECT sc.id_studente
        FROM studente_classe sc
        WHERE sc.id_classe = NEW.id_classe
          AND sc.attivo = TRUE
    LOOP
        INSERT INTO gruppo_studente (id_gruppo, id_studente)
        VALUES (v_gruppo_id, v_stu.id_studente)
        ON CONFLICT DO NOTHING;

        PERFORM fn_crea_gruppo_privato_singolo(
            v_id_istituto,
            NEW.id_classe,
            NEW.id_docente,
            NEW.id_materia,
            v_stu.id_studente
        );
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_docente_classe_crea_gruppi
AFTER INSERT OR UPDATE OF attivo ON docente_classe
FOR EACH ROW
EXECUTE FUNCTION fn_docente_classe_crea_gruppi();

-- Trigger 5: ogni volta che uno studente viene inserito in una classe (attivo = TRUE),
-- lo iscrive ai gruppi classe dei docenti attivi e crea subito un gruppo privato
-- mono-studente (con conversazione privata) per ciascun docente/materia della classe.
CREATE OR REPLACE FUNCTION fn_studente_classe_crea_gruppi()
RETURNS TRIGGER AS $$
DECLARE
    v_id_istituto INT;
    v_gruppo_id   INT;
    v_doc         RECORD;
BEGIN
    IF NOT NEW.attivo THEN
        RETURN NEW;
    END IF;

    SELECT id_istituto INTO v_id_istituto
    FROM classe
    WHERE id = NEW.id_classe;

    FOR v_doc IN
        SELECT dc.id_docente, dc.id_materia
        FROM docente_classe dc
        WHERE dc.id_classe = NEW.id_classe
          AND dc.attivo = TRUE
    LOOP
        v_gruppo_id := fn_assicura_gruppo_classe(
            v_id_istituto,
            NEW.id_classe,
            v_doc.id_docente,
            v_doc.id_materia
        );

        INSERT INTO gruppo_studente (id_gruppo, id_studente)
        VALUES (v_gruppo_id, NEW.id_studente)
        ON CONFLICT DO NOTHING;

        PERFORM fn_crea_gruppo_privato_singolo(
            v_id_istituto,
            NEW.id_classe,
            v_doc.id_docente,
            v_doc.id_materia,
            NEW.id_studente
        );
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_studente_classe_crea_gruppi
AFTER INSERT OR UPDATE OF attivo ON studente_classe
FOR EACH ROW
EXECUTE FUNCTION fn_studente_classe_crea_gruppi();

COMMIT;
