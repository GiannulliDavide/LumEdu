-- =============================================================================
-- LumEdu — Dati di prova (seed) per PostgreSQL 16
-- =============================================================================
-- Da eseguire DOPO `01_schema.sql` su un database vuoto.
-- Popola tutte le 40 tabelle dello schema e sfrutta in modo nativo i trigger:
--   1. `trg_espandi_invio_quiz`            (genera `quiz_gruppo_studente` da `invio_quiz`)
--   2. `trg_notifica_famiglia_strumenti_k` (genera `comunicazione` al raggiungimento di K = 3)
--   3. `trg_docente_classe_crea_gruppi`    (crea gruppi classe e gruppi privati mono-studente)
--   4. `trg_studente_classe_crea_gruppi`   (aggiorna gruppi classe e crea gruppi privati mono-studente)
--
-- Password per tutti gli account demo di sviluppo locale: PasswordDemo123!
-- (hash PBKDF2-SHA256 compatibili con `Backend/App/security.py`, formato salt$digest).
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. STRUTTURA SCOLASTICA: Istituti, Indirizzi, Materie
-- =============================================================================

INSERT INTO istituto (nome, citta, dominio_email) VALUES
    ('Liceo Scientifico Galileo Galilei', 'Napoli', 'galilei.edu.it'),
    ('ISIS Alessandro Volta', 'Bari', 'volta.edu.it');

INSERT INTO indirizzi (nome, anno) VALUES
    ('Liceo Scientifico', 2),
    ('Liceo Scientifico', 3),
    ('Informatica e Telecomunicazioni', 2);

INSERT INTO istituti_indirizzi (id_istituto, id_indirizzo)
SELECT i.id, ind.id
FROM (VALUES
    ('galilei.edu.it', 'Liceo Scientifico', 2),
    ('galilei.edu.it', 'Liceo Scientifico', 3),
    ('volta.edu.it',   'Liceo Scientifico', 2),
    ('volta.edu.it',   'Informatica e Telecomunicazioni', 2)
) AS v(dominio, ind_nome, ind_anno)
JOIN istituto i ON i.dominio_email = v.dominio
JOIN indirizzi ind ON ind.nome = v.ind_nome AND ind.anno = v.ind_anno;

INSERT INTO materie (codice, nome, is_linguistica) VALUES
    ('MAT', 'Matematica', FALSE),
    ('ITA', 'Italiano',   TRUE),
    ('ING', 'Inglese',    TRUE),
    ('STO', 'Storia',     FALSE);

INSERT INTO materie_indirizzi (id_materia, id_indirizzo)
SELECT m.id, ind.id
FROM (VALUES
    ('MAT', 'Liceo Scientifico', 2),
    ('ITA', 'Liceo Scientifico', 2),
    ('ING', 'Liceo Scientifico', 2),
    ('STO', 'Liceo Scientifico', 2),
    ('MAT', 'Liceo Scientifico', 3),
    ('ITA', 'Liceo Scientifico', 3),
    ('ING', 'Liceo Scientifico', 3),
    ('STO', 'Liceo Scientifico', 3),
    ('MAT', 'Informatica e Telecomunicazioni', 2),
    ('ITA', 'Informatica e Telecomunicazioni', 2),
    ('ING', 'Informatica e Telecomunicazioni', 2)
) AS v(codice, ind_nome, ind_anno)
JOIN materie m ON m.codice = v.codice
JOIN indirizzi ind ON ind.nome = v.ind_nome AND ind.anno = v.ind_anno;

-- =============================================================================
-- 2. UTENTI, STUDENTI, DOCENTI, CLASSI E STORICO
-- =============================================================================

INSERT INTO utenti (nome, email, password_hash, ruolo, id_istituto)
SELECT v.nome, v.email, v.password_hash, v.ruolo, i.id
FROM (VALUES
    -- Docenti (password: PasswordDemo123!)
    ('Prof.ssa Elena Conti',     'e.conti@galilei.edu.it',     'fac7b315440e47e72e41cc97326336fe$09c66d6632b660b744625ad9bf609bffa2fbd1c5fbfbf55dd5a3c0fe52858c5b', 'docente',  'galilei.edu.it'),
    ('Prof. Marco Bellini',      'm.bellini@galilei.edu.it',   '75603c1f6e9b6822102bc3e017caf19d$7e7aa612f3792b6d7488bc069baea501398c968515fd92488f4298ef23f5f97d', 'docente',  'galilei.edu.it'),
    ('Prof.ssa Sara Pellegrini', 's.pellegrini@volta.edu.it',  'bced05e21380de28861cf42a0ac523bd$cac8fd711956a65936de66d09e1254e03330877163e4c603622f3bc7e9b58423', 'docente',  'volta.edu.it'),
    -- Studenti (password: PasswordDemo123!)
    ('Giulia Ferri',             'g.ferri@galilei.edu.it',     '5688c0f6c8cb0eb6855965859e69c8f5$77c00f8551f5f48a1e24a0559600c859f887322b67407f7307ecdef9cfea1b9b', 'studente', 'galilei.edu.it'),
    ('Luca Rinaldi',             'l.rinaldi@galilei.edu.it',   'b5c6e7bac7dc3119cd750320c90bcb87$f44b85a26ed9d9f6ce3930a9d02cb5c31ecee9b1e7f0fc201c17c74a529fc6ab', 'studente', 'galilei.edu.it'),
    ('Sofia Marino',             's.marino@galilei.edu.it',    '9d431e9714238a7bdff617618b86b212$21dc0ad474cd1cd269e17a7f3adbf244bf31bd8409cb0f1d9bf19edc8e369bf0', 'studente', 'galilei.edu.it'),
    ('Matteo De Luca',           'm.deluca@volta.edu.it',      'bec9560b5d282f08cc5033ecdd30bef0$86bdc772365e24e19b32356bcd07d26e39ec7c88d2b49c56b76543a9061a8e37', 'studente', 'volta.edu.it')
) AS v(nome, email, password_hash, ruolo, dominio)
JOIN istituto i ON i.dominio_email = v.dominio;

INSERT INTO studenti (
    id, id_istituto, profilo_dsa, onboarding_completato,
    cadenza_riepilogo, risultato_onboarding, configurazione_dsa, configurazione_strumenti
)
SELECT
    u.id, u.id_istituto, v.profilo_dsa, v.onboarding_completato,
    v.cadenza_riepilogo, v.risultato_onboarding::jsonb,
    v.configurazione_dsa::jsonb, v.configurazione_strumenti::jsonb
FROM (VALUES
    (
        'g.ferri@galilei.edu.it', TRUE, TRUE, 'settimanale',
        '{"preferenza_visiva": "alta", "preferenza_audio": true, "livello_affaticamento": "medio"}',
        '{"dislessia": true, "disortografia": true}',
        '{"tema": "crema", "sintesi_vocale": true, "righello_lettura": true}'
    ),
    (
        'l.rinaldi@galilei.edu.it', TRUE, TRUE, 'bisettimanale',
        '{"preferenza_visiva": "media", "preferenza_audio": false, "livello_affaticamento": "basso"}',
        '{"disortografia": true}',
        '{"tema": "grigio", "tolleranza_ortografica": true, "spaziatura_aumentata": true}'
    ),
    (
        's.marino@galilei.edu.it', FALSE, TRUE, 'mensile',
        '{"preferenza_visiva": "standard", "preferenza_audio": false}',
        '{}',
        '{"tema": "crema", "font_alta_leggibilita": false}'
    ),
    (
        'm.deluca@volta.edu.it', TRUE, FALSE, 'settimanale',
        NULL,
        '{"discalculia": true}',
        '{"tema": "azzurro", "calcolatrice_supporto": true, "linea_dei_numeri": true}'
    )
) AS v(email, profilo_dsa, onboarding_completato, cadenza_riepilogo, risultato_onboarding, configurazione_dsa, configurazione_strumenti)
JOIN utenti u ON u.email = v.email;

INSERT INTO docenti (id, id_istituto)
SELECT id, id_istituto
FROM utenti
WHERE ruolo = 'docente';

-- Accesso multi-istituto per Prof.ssa Elena Conti (RF-04)
INSERT INTO docenti_istituti (id_docente, id_istituto, email_istituzionale)
SELECT u.id, i.id, v.email_ist
FROM (VALUES
    ('e.conti@galilei.edu.it',    'galilei.edu.it', 'e.conti@galilei.edu.it'),
    ('e.conti@galilei.edu.it',    'volta.edu.it',   'e.conti@volta.edu.it'),
    ('m.bellini@galilei.edu.it',  'galilei.edu.it', 'm.bellini@galilei.edu.it'),
    ('s.pellegrini@volta.edu.it', 'volta.edu.it',   's.pellegrini@volta.edu.it')
) AS v(email_utente, dominio, email_ist)
JOIN utenti u ON u.email = v.email_utente
JOIN istituto i ON i.dominio_email = v.dominio;

INSERT INTO docente_materia (id_docente, id_materia, id_istituto)
SELECT u.id, m.id, i.id
FROM (VALUES
    ('e.conti@galilei.edu.it',    'MAT', 'galilei.edu.it'),
    ('e.conti@galilei.edu.it',    'MAT', 'volta.edu.it'),
    ('m.bellini@galilei.edu.it',  'ITA', 'galilei.edu.it'),
    ('m.bellini@galilei.edu.it',  'STO', 'galilei.edu.it'),
    ('s.pellegrini@volta.edu.it', 'ING', 'volta.edu.it')
) AS v(email, codice, dominio)
JOIN utenti u ON u.email = v.email
JOIN materie m ON m.codice = v.codice
JOIN istituto i ON i.dominio_email = v.dominio;

INSERT INTO classe (id_istituto, id_indirizzo, nome, anno, anno_scolastico, attivo)
SELECT i.id, ind.id, v.nome, v.anno, v.anno_scolastico, v.attivo
FROM (VALUES
    ('galilei.edu.it', 'Liceo Scientifico', 2,               '2A', 2, '2025/2026', FALSE),
    ('galilei.edu.it', 'Liceo Scientifico', 2,               '2A', 2, '2026/2027', TRUE),
    ('galilei.edu.it', 'Liceo Scientifico', 3,               '3A', 3, '2026/2027', TRUE),
    ('volta.edu.it',   'Informatica e Telecomunicazioni', 2, '2B', 2, '2026/2027', TRUE)
) AS v(dominio, ind_nome, ind_anno, nome, anno, anno_scolastico, attivo)
JOIN istituto i ON i.dominio_email = v.dominio
JOIN indirizzi ind ON ind.nome = v.ind_nome AND ind.anno = v.ind_anno;

INSERT INTO studente_classe (id_studente, id_classe, anno_scolastico, attivo, data_inizio, data_fine)
SELECT u.id, c.id, v.anno_scolastico, v.attivo, v.data_inizio::date, v.data_fine::date
FROM (VALUES
    ('g.ferri@galilei.edu.it',   'galilei.edu.it', '2A', '2025/2026', FALSE, '2025-09-15', '2026-06-10'),
    ('g.ferri@galilei.edu.it',   'galilei.edu.it', '2A', '2026/2027', TRUE,  '2026-09-14', NULL),
    ('l.rinaldi@galilei.edu.it', 'galilei.edu.it', '2A', '2026/2027', TRUE,  '2026-09-14', NULL),
    ('s.marino@galilei.edu.it',  'galilei.edu.it', '3A', '2026/2027', TRUE,  '2026-09-14', NULL),
    ('m.deluca@volta.edu.it',    'volta.edu.it',   '2B', '2026/2027', TRUE,  '2026-09-14', NULL)
) AS v(email, dominio, classe_nome, anno_scolastico, attivo, data_inizio, data_fine)
JOIN utenti u ON u.email = v.email
JOIN istituto i ON i.dominio_email = v.dominio
JOIN classe c ON c.id_istituto = i.id AND c.nome = v.classe_nome AND c.anno_scolastico = v.anno_scolastico;

INSERT INTO docente_classe (id_docente, id_classe, id_materia, anno_scolastico, attivo)
SELECT u.id, c.id, m.id, v.anno_scolastico, TRUE
FROM (VALUES
    ('e.conti@galilei.edu.it',    'galilei.edu.it', '2A', 'MAT', '2026/2027'),
    ('e.conti@galilei.edu.it',    'galilei.edu.it', '3A', 'MAT', '2026/2027'),
    ('e.conti@galilei.edu.it',    'volta.edu.it',   '2B', 'MAT', '2026/2027'),
    ('m.bellini@galilei.edu.it',  'galilei.edu.it', '2A', 'ITA', '2026/2027'),
    ('m.bellini@galilei.edu.it',  'galilei.edu.it', '2A', 'STO', '2026/2027'),
    ('m.bellini@galilei.edu.it',  'galilei.edu.it', '3A', 'ITA', '2026/2027'),
    ('s.pellegrini@volta.edu.it', 'volta.edu.it',   '2B', 'ING', '2026/2027')
) AS v(email, dominio, classe_nome, codice_mat, anno_scolastico)
JOIN utenti u ON u.email = v.email
JOIN istituto i ON i.dominio_email = v.dominio
JOIN classe c ON c.id_istituto = i.id AND c.nome = v.classe_nome AND c.anno_scolastico = v.anno_scolastico
JOIN materie m ON m.codice = v.codice_mat;

-- =============================================================================
-- 3. TOKEN ATTIVAZIONE E ACCOUNT FAMIGLIA (RF-05, RF-06, RNF-09)
-- =============================================================================

INSERT INTO token (codice, id_studente, numero_utilizzi, utilizzi_effettuati, scadenza, attivo)
SELECT v.codice, u.id, v.numero_utilizzi, v.utilizzi_effettuati, v.scadenza::timestamptz, v.attivo
FROM (VALUES
    -- Token storico disattivato per Giulia (mostra il vincolo di un solo token attivo per studente)
    ('LUM-GF-2025',  'g.ferri@galilei.edu.it',   2, 1, '2026-06-30T23:59:59+02:00', FALSE),
    ('LUM-GF-2026A', 'g.ferri@galilei.edu.it',   2, 2, '2027-06-30T23:59:59+02:00', TRUE),
    ('LUM-LR-2026A', 'l.rinaldi@galilei.edu.it', 2, 1, '2027-06-30T23:59:59+02:00', TRUE),
    ('LUM-SM-2026A', 's.marino@galilei.edu.it',  2, 0, '2027-06-30T23:59:59+02:00', TRUE),
    ('LUM-MD-2026A', 'm.deluca@volta.edu.it',    2, 1, '2027-06-30T23:59:59+02:00', TRUE)
) AS v(codice, email, numero_utilizzi, utilizzi_effettuati, scadenza, attivo)
JOIN utenti u ON u.email = v.email;

INSERT INTO famiglia (nome, email, password_hash, id_token)
SELECT v.nome, v.email, v.password_hash, t.id
FROM (VALUES
    ('Chiara Ferri',  'c.ferri@famiglia.example',   'abc822480477a8b80fd22ddc39682c2b$8cdf46eebec851fa6b2fa79fbc5d5076d2450590f9a95ec63440045807ef6681', 'LUM-GF-2026A'),
    ('Antonio Ferri', 'a.ferri@famiglia.example',   '8876c8963ad5733cbd56d093f9743c97$5592fb46e824e811e989553c20f549dbfe4bac0a6eef95396f5e41f70630bfde', 'LUM-GF-2026A'),
    ('Paolo Rinaldi', 'p.rinaldi@famiglia.example', '6160baeaab10995a25837e0298724134$a0e4b6fe5d4f9143ddc4ed2bb5976202949e501c351fd33da04b6a7f5dccc891', 'LUM-LR-2026A')
) AS v(nome, email, password_hash, codice_token)
JOIN token t ON t.codice = v.codice_token;

-- Paolo Rinaldi è collegato anche a Matteo De Luca (esempio famiglia con due studenti in scuole diverse)
INSERT INTO studente_famiglia (id_studente, id_famiglia, id_token)
SELECT u.id, f.id, t.id
FROM (VALUES
    ('g.ferri@galilei.edu.it',   'c.ferri@famiglia.example',   'LUM-GF-2026A'),
    ('g.ferri@galilei.edu.it',   'a.ferri@famiglia.example',   'LUM-GF-2026A'),
    ('l.rinaldi@galilei.edu.it', 'p.rinaldi@famiglia.example', 'LUM-LR-2026A'),
    ('m.deluca@volta.edu.it',    'p.rinaldi@famiglia.example', 'LUM-MD-2026A')
) AS v(email_stu, email_fam, codice_token)
JOIN utenti u ON u.email = v.email_stu
JOIN famiglia f ON f.email = v.email_fam
JOIN token t ON t.codice = v.codice_token;

-- =============================================================================
-- 4. PREFERENZE STRUMENTI COMPENSATIVI E SESSIONI (RF-15, RF-16, RF-25.3)
-- =============================================================================

INSERT INTO preferenze_strumenti_studente (
    id_studente, tema, tipo_font, dimensione_testo, spaziatura_lettere,
    spaziatura_parole, interlinea, bordi_alto_contrasto, font_alta_leggibilita,
    spaziatura_aumentata, sintesi_vocale_attiva, dettatura_vocale_attiva,
    evidenziazione_riga_attiva, mappa_concettuale_rapida, linea_dei_numeri_attiva,
    calcolatrice_supporto, tolleranza_ortografica_attiva, modalita_testo_semplificato,
    sessioni_consecutive_strumenti, soglia_notifica_k, ultima_notifica_k_inviata
)
SELECT
    u.id, v.tema, v.tipo_font, v.dimensione_testo, v.spaziatura_lettere,
    v.spaziatura_parole, v.interlinea, v.bordi_alto_contrasto, v.font_alta_leggibilita,
    v.spaziatura_aumentata, v.sintesi_vocale_attiva, v.dettatura_vocale_attiva,
    v.evidenziazione_riga_attiva, v.mappa_concettuale_rapida, v.linea_dei_numeri_attiva,
    v.calcolatrice_supporto, v.tolleranza_ortografica_attiva, v.modalita_testo_semplificato,
    v.sessioni_consecutive, v.soglia_k, v.ultima_notifica
FROM (VALUES
    ('g.ferri@galilei.edu.it',   'crema',   'sans', 20.0, 0.08, 0.16, 1.80, FALSE, TRUE,  TRUE,  TRUE,  FALSE, TRUE,  TRUE,  FALSE, FALSE, TRUE,  TRUE,  0, 3, 0),
    ('l.rinaldi@galilei.edu.it', 'grigio',  'sans', 18.0, 0.06, 0.14, 1.60, TRUE,  TRUE,  TRUE,  FALSE, TRUE,  FALSE, FALSE, FALSE, FALSE, TRUE,  FALSE, 1, 3, 0),
    ('s.marino@galilei.edu.it',  'crema',   'sans', 16.0, 0.02, 0.08, 1.40, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 0, 3, 0),
    ('m.deluca@volta.edu.it',    'azzurro', 'mono', 19.0, 0.10, 0.20, 1.75, FALSE, TRUE,  FALSE, FALSE, FALSE, FALSE, FALSE, TRUE,  TRUE,  TRUE,  FALSE, 0, 3, 0)
) AS v(
    email, tema, tipo_font, dimensione_testo, spaziatura_lettere,
    spaziatura_parole, interlinea, bordi_alto_contrasto, font_alta_leggibilita,
    spaziatura_aumentata, sintesi_vocale_attiva, dettatura_vocale_attiva,
    evidenziazione_riga_attiva, mappa_concettuale_rapida, linea_dei_numeri_attiva,
    calcolatrice_supporto, tolleranza_ortografica_attiva, modalita_testo_semplificato,
    sessioni_consecutive, soglia_k, ultima_notifica
)
JOIN utenti u ON u.email = v.email;

-- La 3a sessione consecutiva di Giulia attiva automaticamente `trg_notifica_famiglia_strumenti_k`,
-- creando una comunicazione di tipo 'strumenti_compensativi' per Chiara e Antonio Ferri
-- e aggiornando `preferenze_strumenti_studente` (sessioni_consecutive = 3, ultima_notifica = 3).
INSERT INTO sessioni_strumenti_compensativi (id_studente, id_materia, strumenti_usati, sessione_consecutiva_num, creata_il)
SELECT u.id, m.id, v.strumenti::jsonb, v.num, v.creata_il::timestamptz
FROM (VALUES
    ('g.ferri@galilei.edu.it',   'MAT', '["sintesi_vocale", "evidenziazione_riga"]', 1, '2026-12-20T15:30:00+01:00'),
    ('g.ferri@galilei.edu.it',   'MAT', '["sintesi_vocale", "mappa_concettuale"]',   2, '2026-12-22T16:10:00+01:00'),
    ('g.ferri@galilei.edu.it',   'MAT', '["sintesi_vocale", "testo_semplificato"]',  3, '2026-12-26T17:00:00+01:00'),
    ('l.rinaldi@galilei.edu.it', 'ITA', '["tolleranza_ortografica", "dettatura"]',   1, '2026-12-23T18:00:00+01:00')
) AS v(email, codice_mat, strumenti, num, creata_il)
JOIN utenti u ON u.email = v.email
JOIN materie m ON m.codice = v.codice_mat;

-- =============================================================================
-- 5. COMUNICAZIONI SCUOLA-FAMIGLIA E NOTIFICHE (RF-25, RF-26, RF-27)
--    (le notifiche 'strumenti_compensativi' per Giulia sono già create dal trigger sopra)
-- =============================================================================

INSERT INTO comunicazione (id_docente, id_materia, id_studente, id_famiglia, tipo, titolo, testo, orario, letta, presa_visione_at)
SELECT
    d.id,
    m.id,
    s.id,
    f.id,
    v.tipo,
    v.titolo,
    v.testo,
    v.orario::timestamptz,
    v.letta,
    v.presa_visione::timestamptz
FROM (VALUES
    ('e.conti@galilei.edu.it',   'MAT', 'g.ferri@galilei.edu.it',   'c.ferri@famiglia.example',   'comunicazione',
     'Ottimo lavoro sulle equazioni',
     'Giulia ha migliorato sensibilmente la precisione nel secondo tentativo sulle equazioni di primo grado.',
     '2026-12-23T11:30:00+01:00', TRUE, '2026-12-23T18:45:00+01:00'),
    ('m.bellini@galilei.edu.it', 'ITA', 'l.rinaldi@galilei.edu.it', 'p.rinaldi@famiglia.example', 'suggerimento_ripasso',
     'Ripasso analisi grammaticale',
     'Consiglio di rivedere gli esempi sulle congiunzioni prima della prossima esercitazione.',
     '2026-12-24T09:15:00+01:00', FALSE, NULL),
    (NULL,                       'MAT', 'g.ferri@galilei.edu.it',   'a.ferri@famiglia.example',   'nuovo_badge',
     'Nuovo badge sbloccato!',
     'Giulia ha ottenuto il badge cooperativo "Squadra Equazioni" con il gruppo 2A - Matematica.',
     '2026-12-26T17:30:00+01:00', FALSE, NULL),
    ('e.conti@galilei.edu.it',   'MAT', 'l.rinaldi@galilei.edu.it', NULL,                         'allerta_errori',
     'Allerta errori consecutivi (RF-26)',
     'Luca ha registrato 3 errori consecutivi nella domanda numerica del quiz "Equazioni di primo grado".',
     '2026-12-25T16:20:00+01:00', FALSE, NULL),
    ('e.conti@galilei.edu.it',   'MAT', 'm.deluca@volta.edu.it',    'p.rinaldi@famiglia.example', 'percorso_quiz',
     'Nuova esercitazione consigliata',
     'È stata assegnata una dispensa visiva e un quiz di recupero sulle equazioni lineari.',
     '2026-12-27T10:00:00+01:00', FALSE, NULL)
) AS v(email_doc, codice_mat, email_stu, email_fam, tipo, titolo, testo, orario, letta, presa_visione)
LEFT JOIN utenti d ON d.email = v.email_doc
LEFT JOIN materie m ON m.codice = v.codice_mat
JOIN utenti s ON s.email = v.email_stu
LEFT JOIN famiglia f ON f.email = v.email_fam;

-- =============================================================================
-- 6. GRUPPI DIDATTICI, OBIETTIVI COOPERATIVI, CONVERSAZIONI E MESSAGGI
--    I gruppi classe ('2A - Matematica', '2A - Italiano', '2B - Inglese', ...)
--    e i gruppi privati mono-studente (is_privato = TRUE) con le relative
--    conversazioni sono già stati creati automaticamente dai trigger su
--    `docente_classe` e `studente_classe`. Qui aggiungiamo il gruppo di recupero,
--    la partecipazione di tutoraggio e i messaggi iniziali.
-- =============================================================================

INSERT INTO gruppo (id_istituto, id_docente, id_materia, nome, descrizione, is_privato)
SELECT i.id, d.id, m.id, v.nome, v.descrizione, FALSE
FROM (VALUES
    ('volta.edu.it', 'e.conti@galilei.edu.it', 'MAT', 'Recupero Matematica 2B', 'Percorso di consolidamento sulle equazioni di base.')
) AS v(dominio, email_doc, codice_mat, nome, descrizione)
JOIN istituto i ON i.dominio_email = v.dominio
JOIN utenti d ON d.email = v.email_doc
JOIN materie m ON m.codice = v.codice_mat
ON CONFLICT DO NOTHING;

INSERT INTO obbiettivo (id_gruppo, nome, soglia_punti, raggiunto, raggiunto_at)
SELECT g.id, v.nome, v.soglia_punti, v.raggiunto, v.raggiunto_at::timestamptz
FROM (VALUES
    ('2A - Matematica', 'Traguardo Equazioni',           150, TRUE,  '2026-12-26T17:20:00+01:00'),
    ('2A - Italiano',   'Sfida Comprensione del Testo',  200, FALSE, NULL),
    ('2B - Inglese',    'Vocabulary Sprint',             100, FALSE, NULL)
) AS v(nome_gruppo, nome, soglia_punti, raggiunto, raggiunto_at)
JOIN gruppo g ON g.nome = v.nome_gruppo AND g.is_privato = FALSE;

-- Iscrizioni aggiuntive (tutoraggio di Sofia in 2A - Matematica e recupero 2B)
INSERT INTO gruppo_studente (id_gruppo, id_studente)
SELECT g.id, s.id
FROM (VALUES
    ('2A - Matematica',        's.marino@galilei.edu.it'),
    ('Recupero Matematica 2B', 'm.deluca@volta.edu.it')
) AS v(nome_gruppo, email_stu)
JOIN gruppo g ON g.nome = v.nome_gruppo AND g.is_privato = FALSE
JOIN utenti s ON s.email = v.email_stu
ON CONFLICT DO NOTHING;

-- Conversazione per il gruppo di recupero (quelli di classe e privati esistono già)
INSERT INTO conversazione (id_gruppo, tipo, testo, id_docente, id_studente)
SELECT g.id, 'gruppo', 'Percorso guidato di recupero sulle equazioni.', NULL, NULL
FROM gruppo g
WHERE g.nome = 'Recupero Matematica 2B' AND g.is_privato = FALSE
ON CONFLICT DO NOTHING;

-- Messaggi nelle conversazioni di gruppo (create automaticamente dai trigger)
INSERT INTO messaggio (testo, id_utente, id_conversazione, orario)
SELECT v.testo, u.id, c.id, v.orario::timestamptz
FROM (VALUES
    ('2A - Matematica', 'e.conti@galilei.edu.it',   'Ciao a tutti! Prima di fare il quiz vi consiglio di guardare la guida visiva.', '2026-12-20T09:00:00+01:00'),
    ('2A - Matematica', 'g.ferri@galilei.edu.it',   'Grazie professoressa, la versione semplificata è chiarissima!',                 '2026-12-20T10:15:00+01:00'),
    ('2A - Matematica', 's.marino@galilei.edu.it',  'Abbiamo quasi raggiunto il traguardo cooperativo di gruppo!',                   '2026-12-22T14:20:00+01:00'),
    ('2A - Italiano',   'm.bellini@galilei.edu.it', 'Ricordate di controllare la concordanza dei verbi nella domanda aperta.',       '2026-12-21T11:00:00+01:00'),
    ('2A - Italiano',   'l.rinaldi@galilei.edu.it', 'Va bene prof, posso usare la dettatura vocale?',                                '2026-12-21T15:40:00+01:00')
) AS v(nome_gruppo, email_utente, testo, orario)
JOIN gruppo g ON g.nome = v.nome_gruppo AND g.is_privato = FALSE
JOIN conversazione c ON c.id_gruppo = g.id AND c.tipo = 'gruppo'
JOIN utenti u ON u.email = v.email_utente;

-- Messaggi nelle conversazioni private (appoggiate ai gruppi mono-studente creati dai trigger)
INSERT INTO messaggio (testo, id_utente, id_conversazione, orario)
SELECT v.testo, u.id, c.id, v.orario::timestamptz
FROM (VALUES
    ('e.conti@galilei.edu.it',   'MAT', 'g.ferri@galilei.edu.it',   'g.ferri@galilei.edu.it',   'Prof, posso ripetere il quiz sulle equazioni per migliorare?',        '2026-12-22T15:00:00+01:00'),
    ('e.conti@galilei.edu.it',   'MAT', 'g.ferri@galilei.edu.it',   'e.conti@galilei.edu.it',   'Certo Giulia, è attivo l''accumulo punti sulle ripetizioni.',         '2026-12-22T15:25:00+01:00'),
    ('m.bellini@galilei.edu.it', 'ITA', 'l.rinaldi@galilei.edu.it', 'm.bellini@galilei.edu.it', 'Ho attivato la tolleranza ortografica per il tuo prossimo tentativo.', '2026-12-23T12:10:00+01:00')
) AS v(email_doc, codice_mat, email_stu, email_mittente, testo, orario)
JOIN utenti d ON d.email = v.email_doc
JOIN materie m ON m.codice = v.codice_mat
JOIN utenti s ON s.email = v.email_stu
JOIN gruppo g ON g.is_privato = TRUE AND g.id_docente = d.id AND g.id_materia = m.id
JOIN gruppo_studente gs ON gs.id_gruppo = g.id AND gs.id_studente = s.id
JOIN conversazione c ON c.id_gruppo = g.id AND c.tipo = 'privata' AND c.id_docente = d.id AND c.id_studente = s.id
JOIN utenti u ON u.email = v.email_mittente;

-- =============================================================================
-- 7. QUIZ, DOMANDE, DISPENSE, LIKE E ARCHIVIO PRIVATO
-- =============================================================================

INSERT INTO quiz (
    id_docente, id_materia, titolo, argomento, is_compito_in_classe,
    is_pubblico, is_bozza, accumulo_punti_ripetizione, soglia_errori_allerta, num_like
)
SELECT d.id, m.id, v.titolo, v.argomento, v.is_compito, v.is_pubblico, v.is_bozza, v.accumulo, v.soglia_err, v.num_like
FROM (VALUES
    ('e.conti@galilei.edu.it',    'MAT', 'Equazioni di primo grado',               'Algebra lineare di base',  FALSE, TRUE,  FALSE, TRUE,  3, 2),
    ('e.conti@galilei.edu.it',    'MAT', 'Verifica frazioni e proporzioni',        'Rapporti e proporzioni',   TRUE,  FALSE, FALSE, FALSE, 3, 0),
    ('m.bellini@galilei.edu.it',  'ITA', 'Analisi grammaticale e comprensione',    'Parti del discorso',       FALSE, TRUE,  FALSE, TRUE,  3, 1),
    ('s.pellegrini@volta.edu.it', 'ING', 'Past Simple vs Present Perfect (bozza)', 'Tempi verbali al passato', FALSE, FALSE, TRUE,  FALSE, 3, 0)
) AS v(email_doc, codice_mat, titolo, argomento, is_compito, is_pubblico, is_bozza, accumulo, soglia_err, num_like)
JOIN utenti d ON d.email = v.email_doc
JOIN materie m ON m.codice = v.codice_mat;

INSERT INTO domande (tipo, id_quiz, ordine, domanda, soluzione, opzioni, punti_max, spiegazione, tolleranza_ortografica)
SELECT v.tipo, q.id, v.ordine, v.domanda, v.soluzione, v.opzioni::jsonb, v.punti_max, v.spiegazione, v.tolleranza
FROM (VALUES
    ('Equazioni di primo grado', 'risposta_multipla', 1,
     'Qual è la soluzione di 2x + 4 = 10?', 'x = 3',
     '["x = 2", "x = 3", "x = 4", "x = 7"]', 10.00,
     'Sottrai 4 da entrambi i lati (2x = 6) e dividi per 2.', FALSE),
    ('Equazioni di primo grado', 'numerica', 2,
     'Risolvi: 5x - 10 = 15. Inserisci il valore di x.', '5',
     NULL, 10.00,
     'Aggiungi 10 a entrambi i lati (5x = 25), poi dividi per 5.', FALSE),
    ('Equazioni di primo grado', 'risposta_aperta', 3,
     'Spiega a parole il primo principio di equivalenza delle equazioni.',
     'Aggiungendo o sottraendo la stessa quantità a entrambi i membri si ottiene un''equazione equivalente.',
     NULL, 10.00,
     'Il principio vale per numeri reali o espressioni definite nello stesso dominio.', TRUE),
    ('Verifica frazioni e proporzioni', 'numerica', 1,
     'Calcola il valore di x nella proporzione 2 : 5 = 4 : x.', '10',
     NULL, 10.00,
     'Prodotto dei medi diviso l''estremo noto: (5 * 4) / 2 = 10.', FALSE),
    ('Verifica frazioni e proporzioni', 'correzione_docente', 2,
     'Mostra i passaggi per sommare 1/3 + 1/6 e semplifica il risultato.', '1/2',
     NULL, 10.00,
     'Denom. comune 6: 2/6 + 1/6 = 3/6 = 1/2.', FALSE),
    ('Analisi grammaticale e comprensione', 'risposta_multipla', 1,
     'In "La penna blu è sul tavolo", che cos''è la parola "blu"?', 'Aggettivo qualificativo',
     '["Nome comune", "Avverbio", "Aggettivo qualificativo", "Preposizione"]', 10.00,
     'Descrive una qualità del nome "penna".', FALSE),
    ('Analisi grammaticale e comprensione', 'risposta_aperta', 2,
     'Scrivi una breve frase che contenga una congiunzione avversativa (es. ma, però).',
     'Esempio: Vorrei uscire, ma piove forte.',
     NULL, 10.00,
     'Le congiunzioni avversative collegano due elementi in contrasto.', TRUE),
    ('Past Simple vs Present Perfect (bozza)', 'risposta_multipla', 1,
     'Choose the correct form: "I ___ to London last summer."', 'went',
     '["go", "went", "have gone", "am going"]', 10.00,
     '"Last summer" indica un tempo concluso nel passato: serve il Past Simple.', FALSE)
) AS v(titolo_quiz, tipo, ordine, domanda, soluzione, opzioni, punti_max, spiegazione, tolleranza)
JOIN quiz q ON q.titolo = v.titolo_quiz;

INSERT INTO dispense (
    id_docente, id_materia, titolo, contenuto, contenuto_semplificato,
    parole_chiave, is_pubblico, is_bozza, num_like
)
SELECT d.id, m.id, v.titolo, v.contenuto, v.semplificato, v.parole::jsonb, v.is_pubblico, v.is_bozza, v.num_like
FROM (VALUES
    ('e.conti@galilei.edu.it', 'MAT', 'Guida visiva alle equazioni lineari',
     'Un''equazione di primo grado mette in uguaglianza due espressioni algebriche. Applicando i principi di equivalenza possiamo isolare l''incognita x mantenendo invariato l''insieme delle soluzioni.',
     'Pensa a una bilancia in equilibrio: ciò che togli o aggiungi a sinistra devi farlo anche a destra per trovare il valore di x.',
     '["equazione", "bilancia", "principio di equivalenza", "incognita"]', TRUE, FALSE, 2),
    ('s.pellegrini@volta.edu.it', 'ING', 'Schema tempi verbali inglesi',
     'Il Past Simple si usa per azioni concluse in un tempo definito (yesterday, last year). Il Present Perfect collega il passato al presente senza specificare quando l''azione è avvenuta.',
     'Past Simple = tempo finito (ieri). Present Perfect = effetto che dura ancora oggi.',
     '["Past Simple", "Present Perfect", "verbi irregolari"]', TRUE, FALSE, 1),
    ('m.bellini@galilei.edu.it', 'ITA', 'Appunti sul testo narrativo (bozza)',
     'Elementi chiave del testo narrativo: fabula, intreccio, personaggi, tempo e luogo.',
     NULL,
     '["fabula", "intreccio", "narratore"]', FALSE, TRUE, 0)
) AS v(email_doc, codice_mat, titolo, contenuto, semplificato, parole, is_pubblico, is_bozza, num_like)
JOIN utenti d ON d.email = v.email_doc
JOIN materie m ON m.codice = v.codice_mat;

-- Like coerenti con num_like su quiz e dispense
INSERT INTO quiz_like (id_quiz, id_utente)
SELECT q.id, u.id
FROM (VALUES
    ('Equazioni di primo grado',            'g.ferri@galilei.edu.it'),
    ('Equazioni di primo grado',            'm.bellini@galilei.edu.it'),
    ('Analisi grammaticale e comprensione', 'l.rinaldi@galilei.edu.it')
) AS v(titolo, email)
JOIN quiz q ON q.titolo = v.titolo
JOIN utenti u ON u.email = v.email;

INSERT INTO dispensa_like (id_dispensa, id_utente)
SELECT d.id, u.id
FROM (VALUES
    ('Guida visiva alle equazioni lineari', 'g.ferri@galilei.edu.it'),
    ('Guida visiva alle equazioni lineari', 's.pellegrini@volta.edu.it'),
    ('Schema tempi verbali inglesi',        'm.deluca@volta.edu.it')
) AS v(titolo, email)
JOIN dispense d ON d.titolo = v.titolo
JOIN utenti u ON u.email = v.email;

INSERT INTO archivio_privato_salvati (id_docente, tipo, id_quiz, id_dispensa)
SELECT doc.id, 'quiz', q.id, NULL
FROM utenti doc
JOIN quiz q ON q.titolo = 'Equazioni di primo grado'
WHERE doc.email = 'm.bellini@galilei.edu.it';

INSERT INTO archivio_privato_salvati (id_docente, tipo, id_quiz, id_dispensa)
SELECT doc.id, 'dispensa', NULL, disp.id
FROM utenti doc
JOIN dispense disp ON disp.titolo = 'Schema tempi verbali inglesi'
WHERE doc.email = 'e.conti@galilei.edu.it';

-- =============================================================================
-- 8. INVIO QUIZ, MATERIALI, TENTATIVI, OVERRIDE DSA E ERRORI CONSECUTIVI
-- =============================================================================

-- L'inserimento in `invio_quiz` attiva `trg_espandi_invio_quiz`, che crea automaticamente
-- le righe individuali in `quiz_gruppo_studente` per tutti gli studenti di ogni gruppo.
INSERT INTO invio_quiz (id_quiz, id_gruppo, orario_invio)
SELECT q.id, g.id, v.orario::timestamptz
FROM (VALUES
    ('Equazioni di primo grado',            '2A - Matematica', '2026-12-20T08:30:00+01:00'),
    ('Verifica frazioni e proporzioni',     '2A - Matematica', '2026-12-24T08:30:00+01:00'),
    ('Analisi grammaticale e comprensione', '2A - Italiano',   '2026-12-21T08:30:00+01:00')
) AS v(titolo_quiz, nome_gruppo, orario)
JOIN quiz q ON q.titolo = v.titolo_quiz
JOIN gruppo g ON g.nome = v.nome_gruppo;

-- Invio diretto a un singolo studente (id_gruppo = NULL)
INSERT INTO quiz_gruppo_studente (id_studente, id_gruppo, id_quiz, orario_invio, stato, is_consigliato, punteggio_massimo)
SELECT u.id, NULL, q.id, '2026-12-27T09:50:00+01:00'::timestamptz, 'assegnato', TRUE, 30.00
FROM utenti u
JOIN quiz q ON q.titolo = 'Equazioni di primo grado'
WHERE u.email = 'm.deluca@volta.edu.it';

-- Aggiornamento dei risultati sulle righe create dal trigger `trg_espandi_invio_quiz`
UPDATE quiz_gruppo_studente qgs
SET risposte              = v.risposte::jsonb,
    punteggio             = v.punteggio,
    punteggio_provvisorio = v.punteggio_provvisorio,
    punteggio_massimo     = v.punteggio_massimo,
    punti_xp_assegnati    = v.punti_xp,
    num_tentativi         = v.num_tentativi,
    stato                 = v.stato,
    is_consigliato        = v.is_consigliato,
    ultimo_tentativo_at   = v.ultimo_tentativo_at::timestamptz
FROM (VALUES
    ('g.ferri@galilei.edu.it',   '2A - Matematica', 'Equazioni di primo grado',
     '{"d1": "x = 3", "d2": "5", "d3": "Aggiungendo lo stesso numero a entrambi i membri il risultato non cambia."}',
     28.00, 20.00, 30.00, 85.00, 2, 'valutato', TRUE, '2026-12-23T10:30:00+01:00'),
    ('l.rinaldi@galilei.edu.it', '2A - Matematica', 'Equazioni di primo grado',
     '{"d1": "x = 3", "d2": "4", "d3": "Si somma la stessa quantità ai due lati."}',
     18.00, 10.00, 30.00, 70.00, 1, 'valutato', FALSE, '2026-12-25T16:15:00+01:00'),
    ('s.marino@galilei.edu.it',  '2A - Matematica', 'Equazioni di primo grado',
     '{"d1": "x = 3", "d2": "5", "d3": "Aggiungendo o sottraendo la stessa quantità a entrambi i membri si ottiene un''equazione equivalente."}',
     30.00, 20.00, 30.00, 90.00, 1, 'valutato', FALSE, '2026-12-22T14:00:00+01:00'),
    ('g.ferri@galilei.edu.it',   '2A - Matematica', 'Verifica frazioni e proporzioni',
     '{"d1": "10", "d2": "Ho portato tutto a sesti: 2/6 + 1/6 = 3/6"}',
     NULL, 10.00, 20.00, 0.00, 1, 'in_attesa_docente', FALSE, '2026-12-26T17:15:00+01:00'),
    ('s.marino@galilei.edu.it',  '2A - Matematica', 'Verifica frazioni e proporzioni',
     '{"d1": "10", "d2": "2/6 + 1/6 = 3/6 = 1/2"}',
     18.00, 10.00, 20.00, 50.00, 1, 'valutato', FALSE, '2026-12-25T11:00:00+01:00'),
    ('g.ferri@galilei.edu.it',   '2A - Italiano',   'Analisi grammaticale e comprensione',
     '{"d1": "Aggettivo qualificativo", "d2": "Vorrei legere, ma sono stanca."}',
     18.00, 10.00, 20.00, 60.00, 1, 'valutato', FALSE, '2026-12-22T16:40:00+01:00'),
    ('l.rinaldi@galilei.edu.it', '2A - Italiano',   'Analisi grammaticale e comprensione',
     '{"d1": "Aggettivo qualificativo", "d2": "Vado a scuola però ho sonno."}',
     NULL, 10.00, 20.00, 0.00, 1, 'in_attesa_docente', FALSE, '2026-12-23T18:10:00+01:00')
) AS v(
    email_stu, nome_gruppo, titolo_quiz, risposte, punteggio, punteggio_provvisorio,
    punteggio_massimo, punti_xp, num_tentativi, stato, is_consigliato, ultimo_tentativo_at
)
JOIN utenti u ON u.email = v.email_stu
JOIN gruppo g ON g.nome = v.nome_gruppo
JOIN quiz q ON q.titolo = v.titolo_quiz
WHERE qgs.id_studente = u.id
  AND qgs.id_gruppo   = g.id
  AND qgs.id_quiz     = q.id;

INSERT INTO tentativi_quiz_studente (
    id_quiz_gruppo_studente, id_studente, id_quiz, numero_tentativo,
    risposte, avvisi_ortografici, punteggio_auto, punteggio_finale,
    punteggio_massimo, punti_xp, conteggia_nel_percorso, stato,
    data_invio, data_revisione_docente, id_docente_revisore
)
SELECT
    qgs.id, u.id, q.id, v.num_t,
    v.risposte::jsonb, v.avvisi::jsonb, v.p_auto, v.p_fin,
    v.p_max, v.xp, TRUE, v.stato,
    v.data_invio::timestamptz, v.data_rev::timestamptz, doc.id
FROM (VALUES
    ('g.ferri@galilei.edu.it',   '2A - Matematica', 'Equazioni di primo grado', 1,
     '{"d1": "x = 2", "d2": "5", "d3": "Si sposta un termine cambiando segno."}', '[]',
     10.00, 20.00, 30.00, 40.00, 'revisionato_docente', '2026-12-20T15:50:00+01:00', '2026-12-21T09:00:00+01:00', 'e.conti@galilei.edu.it'),
    ('g.ferri@galilei.edu.it',   '2A - Matematica', 'Equazioni di primo grado', 2,
     '{"d1": "x = 3", "d2": "5", "d3": "Aggiungendo lo stesso numero a entrambi i membri il risultato non cambia."}', '[]',
     20.00, 28.00, 30.00, 45.00, 'revisionato_docente', '2026-12-23T10:30:00+01:00', '2026-12-23T11:15:00+01:00', 'e.conti@galilei.edu.it'),
    ('l.rinaldi@galilei.edu.it', '2A - Matematica', 'Equazioni di primo grado', 1,
     '{"d1": "x = 3", "d2": "4", "d3": "Si somma la stessa quantità ai due lati."}', '[]',
     10.00, 18.00, 30.00, 70.00, 'revisionato_docente', '2026-12-25T16:15:00+01:00', '2026-12-25T17:00:00+01:00', 'e.conti@galilei.edu.it'),
    ('s.marino@galilei.edu.it',  '2A - Matematica', 'Equazioni di primo grado', 1,
     '{"d1": "x = 3", "d2": "5", "d3": "Aggiungendo o sottraendo la stessa quantità a entrambi i membri si ottiene un''equazione equivalente."}', '[]',
     20.00, 30.00, 30.00, 90.00, 'revisionato_docente', '2026-12-22T14:00:00+01:00', '2026-12-22T14:30:00+01:00', 'e.conti@galilei.edu.it'),
    ('g.ferri@galilei.edu.it',   '2A - Matematica', 'Verifica frazioni e proporzioni', 1,
     '{"d1": "10", "d2": "Ho portato tutto a sesti: 2/6 + 1/6 = 3/6"}', '[]',
     10.00, NULL,  20.00, 0.00,  'in_attesa_docente',   '2026-12-26T17:15:00+01:00', NULL, NULL),
    ('s.marino@galilei.edu.it',  '2A - Matematica', 'Verifica frazioni e proporzioni', 1,
     '{"d1": "10", "d2": "2/6 + 1/6 = 3/6 = 1/2"}', '[]',
     10.00, 18.00, 20.00, 50.00, 'revisionato_docente', '2026-12-25T11:00:00+01:00', '2026-12-25T12:00:00+01:00', 'e.conti@galilei.edu.it'),
    ('g.ferri@galilei.edu.it',   '2A - Italiano',   'Analisi grammaticale e comprensione', 1,
     '{"d1": "Aggettivo qualificativo", "d2": "Vorrei legere, ma sono stanca."}',
     '[{"campo": "d2", "parola": "legere", "suggerimento": "leggere"}]',
     10.00, 18.00, 20.00, 60.00, 'revisionato_docente', '2026-12-22T16:40:00+01:00', '2026-12-22T17:20:00+01:00', 'm.bellini@galilei.edu.it'),
    ('l.rinaldi@galilei.edu.it', '2A - Italiano',   'Analisi grammaticale e comprensione', 1,
     '{"d1": "Aggettivo qualificativo", "d2": "Vado a scuola però ho sonno."}', '[]',
     10.00, NULL,  20.00, 0.00,  'in_attesa_docente',   '2026-12-23T18:10:00+01:00', NULL, NULL)
) AS v(email_stu, nome_gruppo, titolo_quiz, num_t, risposte, avvisi, p_auto, p_fin, p_max, xp, stato, data_invio, data_rev, email_doc)
JOIN utenti u ON u.email = v.email_stu
JOIN gruppo g ON g.nome = v.nome_gruppo
JOIN quiz q ON q.titolo = v.titolo_quiz
JOIN quiz_gruppo_studente qgs ON qgs.id_studente = u.id AND qgs.id_gruppo = g.id AND qgs.id_quiz = q.id
LEFT JOIN utenti doc ON doc.email = v.email_doc;

INSERT INTO override_strumenti_quiz (id_studente, id_quiz, override_json)
SELECT u.id, q.id, v.override_json::jsonb
FROM (VALUES
    ('g.ferri@galilei.edu.it',   'Verifica frazioni e proporzioni',     '{"calcolatrice_supporto": true, "sintesi_vocale_attiva": true}'),
    ('l.rinaldi@galilei.edu.it', 'Analisi grammaticale e comprensione', '{"tolleranza_ortografica_attiva": true, "spaziatura_aumentata": true}')
) AS v(email_stu, titolo_quiz, override_json)
JOIN utenti u ON u.email = v.email_stu
JOIN quiz q ON q.titolo = v.titolo_quiz;

INSERT INTO materiale_gruppo (id_gruppo, id_materiale, is_consigliato)
SELECT g.id, d.id, v.is_consigliato
FROM (VALUES
    ('2A - Matematica', 'Guida visiva alle equazioni lineari', TRUE),
    ('2B - Inglese',    'Schema tempi verbali inglesi',        FALSE)
) AS v(nome_gruppo, titolo_disp, is_consigliato)
JOIN gruppo g ON g.nome = v.nome_gruppo
JOIN dispense d ON d.titolo = v.titolo_disp;

INSERT INTO materiale_studente (id_studente, id_materiale, id_docente, is_consigliato)
SELECT s.id, d.id, doc.id, TRUE
FROM utenti s
JOIN dispense d ON d.titolo = 'Guida visiva alle equazioni lineari'
JOIN utenti doc ON doc.email = 'e.conti@galilei.edu.it'
WHERE s.email = 'm.deluca@volta.edu.it';

INSERT INTO tracciamento_errori_domanda (id_studente, id_quiz, id_domanda, errori_consecutivi, notifica_inviata, ultimo_errore_at)
SELECT u.id, q.id, dom.id, v.errori, v.notifica, v.ultimo::timestamptz
FROM (VALUES
    ('l.rinaldi@galilei.edu.it', 'Equazioni di primo grado', 2, 3, TRUE,  '2026-12-25T16:15:00+01:00'),
    ('m.deluca@volta.edu.it',    'Equazioni di primo grado', 1, 1, FALSE, '2026-12-27T11:20:00+01:00')
) AS v(email_stu, titolo_quiz, ordine_dom, errori, notifica, ultimo)
JOIN utenti u ON u.email = v.email_stu
JOIN quiz q ON q.titolo = v.titolo_quiz
JOIN domande dom ON dom.id_quiz = q.id AND dom.ordine = v.ordine_dom;

-- =============================================================================
-- 9. PUNTEGGI PER MATERIA E BADGE (RF-22, RF-23, RF-24)
--    La vista `v_punteggio_generale_studente` somma automaticamente questi valori.
-- =============================================================================

INSERT INTO punteggio_studente_materia (
    id_studente, id_materia, punteggio_totale, quiz_completati,
    punteggio_periodo_corrente, punteggio_periodo_precedente
)
SELECT u.id, m.id, v.tot, v.num_q, v.corr, v.prec
FROM (VALUES
    ('g.ferri@galilei.edu.it',   'MAT',  85.00, 1, 45.00, 40.00),
    ('g.ferri@galilei.edu.it',   'ITA',  60.00, 1, 60.00,  0.00),
    ('l.rinaldi@galilei.edu.it', 'MAT',  70.00, 1, 70.00,  0.00),
    ('s.marino@galilei.edu.it',  'MAT', 140.00, 2, 90.00, 50.00),
    ('m.deluca@volta.edu.it',    'ING',   0.00, 0,  0.00,  0.00)
) AS v(email_stu, codice_mat, tot, num_q, corr, prec)
JOIN utenti u ON u.email = v.email_stu
JOIN materie m ON m.codice = v.codice_mat;

INSERT INTO badge (codice, titolo, descrizione, icona, ambito, regola_tipo, soglia_punti, id_materia)
SELECT v.codice, v.titolo, v.descrizione, v.icona, v.ambito, v.regola_tipo, v.soglia, m.id
FROM (VALUES
    ('primo_quiz',        'Primo Passo',        'Completa la tua prima esercitazione su LumEdu.',            'star',   'individuale', 'quiz_completati',   1,   NULL),
    ('esploratore_100',   'Esploratore 100',    'Raggiungi 100 punti XP complessivi tra tutte le materie.',  'rocket', 'individuale', 'punti_totali',      100, NULL),
    ('asso_matematica',   'Asso di Matematica', 'Supera 100 punti XP nella materia Matematica.',             'trophy', 'individuale', 'punti_materia',     100, 'MAT'),
    ('squadra_equazioni', 'Squadra Equazioni',  'Raggiungi insieme al gruppo l''obiettivo sulle equazioni.', 'users',  'cooperativo', 'obbiettivo_gruppo', 150, 'MAT')
) AS v(codice, titolo, descrizione, icona, ambito, regola_tipo, soglia, codice_mat)
LEFT JOIN materie m ON m.codice = v.codice_mat;

INSERT INTO badge_studente (id_badge, id_studente, id_gruppo, id_obbiettivo, sbloccato_at)
SELECT b.id, u.id, g.id, o.id, v.sbloccato_at::timestamptz
FROM (VALUES
    ('primo_quiz',        'g.ferri@galilei.edu.it',   NULL,              NULL,                  '2026-12-21T09:00:00+01:00'),
    ('esploratore_100',   'g.ferri@galilei.edu.it',   NULL,              NULL,                  '2026-12-23T11:15:00+01:00'),
    ('squadra_equazioni', 'g.ferri@galilei.edu.it',   '2A - Matematica', 'Traguardo Equazioni', '2026-12-26T17:20:00+01:00'),
    ('primo_quiz',        'l.rinaldi@galilei.edu.it', NULL,              NULL,                  '2026-12-25T17:00:00+01:00'),
    ('squadra_equazioni', 'l.rinaldi@galilei.edu.it', '2A - Matematica', 'Traguardo Equazioni', '2026-12-26T17:20:00+01:00'),
    ('primo_quiz',        's.marino@galilei.edu.it',  NULL,              NULL,                  '2026-12-22T14:30:00+01:00'),
    ('esploratore_100',   's.marino@galilei.edu.it',  NULL,              NULL,                  '2026-12-25T12:00:00+01:00'),
    ('asso_matematica',   's.marino@galilei.edu.it',  NULL,              NULL,                  '2026-12-25T12:00:00+01:00'),
    ('squadra_equazioni', 's.marino@galilei.edu.it',  '2A - Matematica', 'Traguardo Equazioni', '2026-12-26T17:20:00+01:00')
) AS v(codice_badge, email_stu, nome_gruppo, nome_obb, sbloccato_at)
JOIN badge b ON b.codice = v.codice_badge
JOIN utenti u ON u.email = v.email_stu
LEFT JOIN gruppo g ON g.nome = v.nome_gruppo
LEFT JOIN obbiettivo o ON o.nome = v.nome_obb;

-- =============================================================================
-- 10. ACCOUNT AGGIUNTIVI (SEED_ESTESO_2026) — password: PasswordDemo123!
-- =============================================================================
-- Docenti aggiuntivi:
--   Prof. Andrea Esposito  (a.esposito@galilei.edu.it)
--   Prof.ssa Chiara Romano (c.romano@galilei.edu.it, multi-istituto Galilei + Volta)
--   Prof. Davide Lombardi  (d.lombardi@volta.edu.it)
-- Studenti aggiuntivi e stato token:
--   Alessandro Greco (a.greco@galilei.edu.it, 2A) — token esaurito LUM-AG-2026A (2/2), collegato a 2 genitori
--   Beatrice Costa   (b.costa@galilei.edu.it, 2A) — token utilizzabile LUM-BC-2026A (0/2), non collegata
--   Lorenzo Galli    (l.galli@galilei.edu.it, 3A) — token utilizzabile LUM-LG-2026A (1/3), collegato a 1 genitore
--   Chiara Ricci     (c.ricci@galilei.edu.it, 3A) — token SCADUTO LUM-CR-2025E (non utilizzabile)
--   Tommaso Fontana  (t.fontana@volta.edu.it, 2B) — token esaurito LUM-TF-2026X (2/2, non utilizzabile)
--   Martina Villa    (m.villa@volta.edu.it,   2B) — token utilizzabile LUM-MV-2026A (0/2), non collegata
-- Famiglie senza studente ancora collegato (pronte per "Aggiungi studente"):
--   Federica Moretti (f.moretti@famiglia.example)
--   Stefano Bruno    (s.bruno@famiglia.example)
--   Elena Rizzo      (e.rizzo@famiglia.example)

INSERT INTO utenti (nome, email, password_hash, ruolo, id_istituto)
SELECT v.nome, v.email, v.password_hash, v.ruolo, i.id
FROM (VALUES
    ('Prof. Andrea Esposito',  'a.esposito@galilei.edu.it', '9c1f9954d457fada022216286ba76267$c07eaa922a1eb0db8613a0c973573e20aeef21839ad6c8660f0b6740fb1ce6c1', 'docente',  'galilei.edu.it'),
    ('Prof.ssa Chiara Romano', 'c.romano@galilei.edu.it',   '1dacecd7ecfcbdd493406f0039202329$71b638eaabfdabe9f80d087373d22bf58fb1da8a204d9c9cbe16198b60ae0f16',   'docente',  'galilei.edu.it'),
    ('Prof. Davide Lombardi',  'd.lombardi@volta.edu.it',   '5ce0097581b3fe1ca947436335116a00$f52e7508d9fc7055dffc3f17a618eeff5c670c3988a2dfec5b82fcc7d1d9a707',   'docente',  'volta.edu.it'),
    ('Alessandro Greco',       'a.greco@galilei.edu.it',    '501760f775e0453607809d2cec69c7c7$20ed8d3a1f25537c3e1123faeb7263c24010c8ffbd1a4a2c7034fd5f145a0cf6',    'studente', 'galilei.edu.it'),
    ('Beatrice Costa',         'b.costa@galilei.edu.it',    '7eb4ebdc84d68e0a3f9916c853d03564$69dcd3cab273db3b7be7f4c8d97f3a3c8460f1912a0f81bb02cc0cf100789f0c',    'studente', 'galilei.edu.it'),
    ('Lorenzo Galli',          'l.galli@galilei.edu.it',    '76a8522ba418136924fc3df134d59202$88a1fac53ff697f5b396a6750b0ba9028f89a9eefc7a2cc9b5bcdf9013bd4056',    'studente', 'galilei.edu.it'),
    ('Chiara Ricci',           'c.ricci@galilei.edu.it',    'bade14111380fb38cc7d673258029f87$6f9d1abe564d4ee371136dd29c8d9d951ef2fc4ad2ba0fbda87c09023209f78e',    'studente', 'galilei.edu.it'),
    ('Tommaso Fontana',        't.fontana@volta.edu.it',    '6bec992d94cca2c995604f08495b41ad$56439b0b1aaed9f22cc6048860256fa169261c6daae5993b622b5f6888fc0e5f',    'studente', 'volta.edu.it'),
    ('Martina Villa',          'm.villa@volta.edu.it',      '23ecae9fad67e8c53d746909f741e8c1$89f182026dfe5ec964c371d995e5c288bc1ad4752aa723153c7ef0d3a43f581b',      'studente', 'volta.edu.it')
) AS v(nome, email, password_hash, ruolo, dominio)
JOIN istituto i ON i.dominio_email = v.dominio
ON CONFLICT (email) DO NOTHING;

INSERT INTO docenti (id, id_istituto)
SELECT u.id, u.id_istituto FROM utenti u
WHERE u.email IN ('a.esposito@galilei.edu.it','c.romano@galilei.edu.it','d.lombardi@volta.edu.it')
ON CONFLICT DO NOTHING;

INSERT INTO studenti (id, id_istituto, profilo_dsa, onboarding_completato, cadenza_riepilogo, configurazione_dsa, configurazione_strumenti)
SELECT u.id, u.id_istituto, TRUE, (u.id_istituto = (SELECT id FROM istituto WHERE dominio_email='galilei.edu.it')), 'settimanale', '{"dislessia": true}'::jsonb, '{"tema": "crema"}'::jsonb
FROM utenti u
WHERE u.email IN ('a.greco@galilei.edu.it','b.costa@galilei.edu.it','l.galli@galilei.edu.it','c.ricci@galilei.edu.it','t.fontana@volta.edu.it','m.villa@volta.edu.it')
ON CONFLICT DO NOTHING;

INSERT INTO token (codice, id_studente, numero_utilizzi, utilizzi_effettuati, scadenza, attivo)
SELECT v.codice, u.id, v.max_u, v.used, v.scad::timestamptz, TRUE
FROM (VALUES
    ('LUM-AG-2026A', 'a.greco@galilei.edu.it', 2, 2, '2027-06-30T23:59:59+02:00'),
    ('LUM-BC-2026A', 'b.costa@galilei.edu.it', 2, 0, '2027-06-30T23:59:59+02:00'),
    ('LUM-LG-2026A', 'l.galli@galilei.edu.it', 3, 1, '2027-06-30T23:59:59+02:00'),
    ('LUM-CR-2025E', 'c.ricci@galilei.edu.it', 2, 0, '2025-12-31T23:59:59+01:00'),
    ('LUM-TF-2026X', 't.fontana@volta.edu.it', 2, 2, '2027-06-30T23:59:59+02:00'),
    ('LUM-MV-2026A', 'm.villa@volta.edu.it',   2, 0, '2027-06-30T23:59:59+02:00')
) AS v(codice, email, max_u, used, scad)
JOIN utenti u ON u.email = v.email
ON CONFLICT (codice) DO NOTHING;

INSERT INTO famiglia (nome, email, password_hash, id_token)
SELECT v.nome, v.email, v.password_hash, t.id
FROM (VALUES
    ('Laura Greco',      'l.greco@famiglia.example',   'eda80f1409bc963ea32093588951990b$4e6fe96cdf0a011604a3fe69748f7f5ee28c7a3786818e46f0d30a32a5fb45b5',   'LUM-AG-2026A'),
    ('Roberto Greco',    'r.greco@famiglia.example',   'c0d7c7e691cec9e0e2190c6b8f7233b3$240655c94f3c690d5ee373325cc7c5c3c875b113b60b44392b92a6d969dcb4e4',   'LUM-AG-2026A'),
    ('Marco Galli',      'm.galli@famiglia.example',   'ab057229b513d841697f91e8c8a613c3$f1f8e388552e6fd495bb568cedbe5151346071736d7522598c9a2e84463cd0a9',   'LUM-LG-2026A'),
    ('Silvia Fontana',   's.fontana@famiglia.example', '804ed35aaba034ac83128c68fca39754$0f47acfe53cba2ffd2e26004b0d0c69bf543874aa0c5fc32a33dd5c6c79a789c', 'LUM-TF-2026X'),
    ('Federica Moretti', 'f.moretti@famiglia.example', '179d78ca9b8304ad83679aeb56ec6143$1d22f24152dec18bd69c253539fa9b4119a43a7950b322d0325b856b9de7d682', 'LUM-BC-2026A'),
    ('Stefano Bruno',    's.bruno@famiglia.example',   '9f4e8400682ed9faa4de8315c23374eb$b53b341c2378cb36e2fc0a5287b236fee3e10dc405ae633624b5c7d457ee5ac7',   'LUM-MV-2026A'),
    ('Elena Rizzo',      'e.rizzo@famiglia.example',   'c6ac255defa392b02a925d9238398ca8$2160323df6c4a426f2eb1f163d9667e1799450c10ce1059c2e31e1e7905ad8f0',   'LUM-SM-2026A')
) AS v(nome, email, password_hash, cod)
JOIN token t ON t.codice = v.cod
ON CONFLICT (email) DO NOTHING;

INSERT INTO studente_famiglia (id_studente, id_famiglia, id_token)
SELECT u.id, f.id, t.id
FROM (VALUES
    ('a.greco@galilei.edu.it', 'l.greco@famiglia.example',   'LUM-AG-2026A'),
    ('a.greco@galilei.edu.it', 'r.greco@famiglia.example',   'LUM-AG-2026A'),
    ('l.galli@galilei.edu.it', 'm.galli@famiglia.example',   'LUM-LG-2026A'),
    ('t.fontana@volta.edu.it', 's.fontana@famiglia.example', 'LUM-TF-2026X')
) AS v(email_stu, email_fam, cod)
JOIN utenti u ON u.email = v.email_stu
JOIN famiglia f ON f.email = v.email_fam
JOIN token t ON t.codice = v.cod
ON CONFLICT DO NOTHING;

-- =============================================================================
-- 11. TOKEN FRESCHI E FAMIGLIE DA ATTIVARE / COLLEGARE (password: PasswordDemo123!)
-- =============================================================================
INSERT INTO utenti (nome, email, password_hash, ruolo, id_istituto)
SELECT v.nome, v.email, v.password_hash, 'studente', i.id
FROM (VALUES
    ('Davide Conti',     'd.conti@galilei.edu.it',   'f27b47f2fb55b8e781fa438b01e19901$75b23c296f0669a24a78c1f1df15aff790f5d122f0a4c20d4e216b546837944f',   'galilei.edu.it'),
    ('Emma Santoro',     'e.santoro@galilei.edu.it', 'd69f3de796da53786ca306e2fb212294$a28110f504f3f5c8163c3b1d953a4f40b21c94db994637db59b2fd15d7006aaa', 'galilei.edu.it'),
    ('Filippo Barbieri', 'f.barbieri@volta.edu.it',  '5254cf76c09fd137dae310d8d71379b0$39e329b8ff4542efdd0861bb0df41863961555f250efed923b95c656c2563dde',  'volta.edu.it')
) AS v(nome, email, password_hash, dominio)
JOIN istituto i ON i.dominio_email = v.dominio
ON CONFLICT (email) DO NOTHING;

INSERT INTO studenti (id, id_istituto, profilo_dsa, onboarding_completato, cadenza_riepilogo, configurazione_dsa, configurazione_strumenti)
SELECT u.id, u.id_istituto, TRUE, TRUE, 'settimanale', '{"dislessia": true}'::jsonb, '{"tema": "crema"}'::jsonb
FROM utenti u
WHERE u.email IN ('d.conti@galilei.edu.it','e.santoro@galilei.edu.it','f.barbieri@volta.edu.it')
ON CONFLICT DO NOTHING;

INSERT INTO token (codice, id_studente, numero_utilizzi, utilizzi_effettuati, scadenza, attivo)
SELECT v.codice, u.id, 2, 0, '2027-06-30T23:59:59+02:00'::timestamptz, TRUE
FROM (VALUES
    ('LUM-DC-2026F', 'd.conti@galilei.edu.it'),
    ('LUM-ES-2026F', 'e.santoro@galilei.edu.it'),
    ('LUM-FB-2026F', 'f.barbieri@volta.edu.it')
) AS v(codice, email)
JOIN utenti u ON u.email = v.email
ON CONFLICT (codice) DO NOTHING;

INSERT INTO famiglia (nome, email, password_hash, id_token)
SELECT v.nome, v.email, v.password_hash, t.id
FROM (VALUES
    ('Giorgio Neri',    'g.neri@famiglia.example',  'c2e8b1a4c8ab38df85762df0f7e2506b$6035353b60e6e785df33daff0d2d76a447506c7a20ae8a8c401ad075bab8a437',  'LUM-DC-2026F'),
    ('Valentina Testa', 'v.testa@famiglia.example', '03d002d718aaa71baf0a6811377b31f6$5acdcccfda41e07c0c680eed1229f4604c959c0e04d2c49e19927ee1b4ccd1eb', 'LUM-ES-2026F')
) AS v(nome, email, password_hash, cod)
JOIN token t ON t.codice = v.cod
ON CONFLICT (email) DO NOTHING;

COMMIT;
