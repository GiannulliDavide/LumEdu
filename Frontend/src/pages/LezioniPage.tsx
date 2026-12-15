import { useState } from 'react';
import type { FormEvent } from 'react';
import { ISTITUTI_REGISTRATI, useAuth } from '../context/AuthContext';
import { useDidattica } from '../context/DidatticaContext';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import type { LivelloVisibilitaMateriale, MaterialeDidattico } from '../types/models';

export function LezioniPage() {
  const {
    utente,
    ruolo,
    nomeUtente,
    istitutoAttivo,
    materieAttive,
    figlioAttivo,
    collegaNuovoIstituto,
    collegaFiglioConToken,
  } = useAuth();

  const {
    gruppiClasse,
    materiali,
    storicoTentativi,
    puntiXp,
    badgeSbloccati,
    obiettivoClasse,
    creaGruppoClasse,
    aggiungiStudenteAClasse,
    pubblicaMateriale,
    attivaLikeMateriale,
    attivaConsigliatoDocente,
    semplificaTestoConIA,
    estraiParoleChiaveIA,
    applicaSemplificazioneAMateriale,
    generaDomandeDaMaterialeIA,
    inviaNotifica,
  } = useDidattica();

  // Stati condivisi filtri e lettura
  const [materiaFiltro, setMateriaFiltro] = useState<string>('Tutte');
  const [schedaArchivioPubblico, setSchedaArchivioPubblico] = useState<boolean>(false);
  const [soloConsigliatiDocente, setSoloConsigliatiDocente] = useState<boolean>(false);
  const [versioneOriginalePerId, setVersioneOriginalePerId] = useState<Record<string, boolean>>({});

  // Stati Docente: gruppi classe e secondo istituto
  const [emailNuovoIstituto, setEmailNuovoIstituto] = useState('');
  const [messaggioIstituto, setMessaggioIstituto] = useState('');
  const [nuovaClasseNome, setNuovaClasseNome] = useState('');
  const [nuovaClasseMateria, setNuovaClasseMateria] = useState(materieAttive[0] ?? 'Scienze');
  const [studentePerGruppo, setStudentePerGruppo] = useState<Record<string, string>>({});

  // Stati Docente: pubblicazione nuovo materiale + IA
  const [titoloMateriale, setTitoloMateriale] = useState('');
  const [materiaMateriale, setMateriaMateriale] = useState(materieAttive[0] ?? 'Scienze');
  const [contenutoMateriale, setContenutoMateriale] = useState('');
  const [anteprimaSemplificata, setAnteprimaSemplificata] = useState('');
  const [anteprimaParoleChiave, setAnteprimaParoleChiave] = useState<string[]>([]);
  const [visibilitaMateriale, setVisibilitaMateriale] =
    useState<LivelloVisibilitaMateriale>('tutte_classi_materia');
  const [destinatarioMateriale, setDestinatarioMateriale] = useState('');
  const [condividiInArchivio, setCondividiInArchivio] = useState<boolean>(true);
  const [feedbackDocente, setFeedbackDocente] = useState('');

  // Stati Famiglia: associazione token figlio
  const [nuovoTokenFiglio, setNuovoTokenFiglio] = useState('');
  const [feedbackFamiglia, setFeedbackFamiglia] = useState('');

  const istitutoCorrenteId = istitutoAttivo?.id ?? 'ist-salvemini';

  const etichettaVisibilita = (mat: MaterialeDidattico): string => {
    if (mat.visibilita === 'tutte_classi_materia') {
      return `Tutte le classi (${mat.materia})`;
    }
    if (mat.visibilita === 'singola_classe') {
      return `Classe ${mat.destinatarioSpecifica ?? '2A'}`;
    }
    return `Piano personale: ${mat.destinatarioSpecifica ?? 'Studente'}`;
  };

  // =========================================================================
  // VISTA FAMIGLIA: MONITORAGGIO PROGRESSI E PIANI PERSONALIZZATI
  // =========================================================================
  if (ruolo === 'famiglia') {
    const studenteMonitorato = figlioAttivo;
    const istitutoStudente = ISTITUTI_REGISTRATI.find(
      (i) => i.id === studenteMonitorato?.istitutoId
    );

    const tentativiFiglio = storicoTentativi.filter(
      (t) => !studenteMonitorato || t.studenteNome === studenteMonitorato.nome
    );

    const materialiFiglio = materiali.filter((mat) => {
      if (!studenteMonitorato) return mat.pubblico;
      if (mat.istitutoId !== studenteMonitorato.istitutoId) return false;
      if (mat.visibilita === 'tutte_classi_materia') return true;
      if (mat.visibilita === 'singola_classe') {
        return mat.destinatarioSpecifica?.toUpperCase() === studenteMonitorato.classe.toUpperCase();
      }
      return (
        mat.destinatarioSpecifica?.toLowerCase() === studenteMonitorato.nome.toLowerCase()
      );
    });

    const percentualeClasse = Math.min(
      100,
      Math.round((obiettivoClasse.puntiAttuali / obiettivoClasse.puntiObiettivo) * 100)
    );

    const gestisciAggiuntaFiglio = (evento: FormEvent) => {
      evento.preventDefault();
      setFeedbackFamiglia('');
      const esito = collegaFiglioConToken(nuovoTokenFiglio);
      if (!esito.ok && esito.errore) {
        setFeedbackFamiglia(esito.errore);
        return;
      }
      setNuovoTokenFiglio('');
      setFeedbackFamiglia('Profilo studente collegato correttamente al tuo account famiglia.');
    };

    return (
      <div style={{ display: 'grid', gap: '20px' }}>
        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          <span className="subject-tag">Area Famiglia · Monitoraggio Condiviso</span>
          <h1 className="page-title" style={{ margin: 0 }}>
            Progressi di {studenteMonitorato?.nome ?? 'Marco Rossi'}
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Istituto: <strong>{istitutoStudente?.nome ?? 'Liceo Scientifico G. Salvemini'}</strong> ·
            Classe: <strong>{studenteMonitorato?.classe ?? '2A'}</strong>
          </p>

          <div className="form-row-2" style={{ marginTop: '8px' }}>
            <div
              style={{
                padding: '14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color, #cbd5e1)',
                display: 'grid',
                gap: '6px',
              }}
            >
              <span className="dsa-label">Punteggio Individuale e Badge</span>
              <div style={{ fontSize: '1.35rem', fontWeight: 700 }} className="mono-code">
                {puntiXp} XP accumulati
              </div>
              <div className="dsa-group" style={{ flexWrap: 'wrap' }}>
                {badgeSbloccati.map((badge) => (
                  <span key={badge} className="subject-tag">
                    {badge}
                  </span>
                ))}
              </div>
            </div>

            <div
              style={{
                padding: '14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color, #cbd5e1)',
                display: 'grid',
                gap: '6px',
              }}
            >
              <span className="dsa-label">{obiettivoClasse.titolo}</span>
              <div style={{ fontWeight: 700 }} className="mono-code">
                {obiettivoClasse.puntiAttuali} / {obiettivoClasse.puntiObiettivo} XP ({percentualeClasse}%)
              </div>
              <div
                aria-label={`Avanzamento sfida di classe: ${percentualeClasse}%`}
                style={{
                  height: '12px',
                  borderRadius: '999px',
                  backgroundColor: '#e2e8f0',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${percentualeClasse}%`,
                    height: '100%',
                    backgroundColor: 'var(--accent-primary, #2563eb)',
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            Attività e Quiz Svolti ({tentativiFiglio.length})
          </h2>

          {tentativiFiglio.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Nessun quiz registrato al momento.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {tentativiFiglio.map((tent) => (
                <div
                  key={tent.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div>
                    <strong>{tent.materia}</strong> ·{' '}
                    <span>{tent.modalita === 'verifica' ? 'Verifica' : 'Ripasso libero'}</span> ·{' '}
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                      {tent.dataOra}
                    </span>
                  </div>
                  <span className="subject-tag">
                    {tent.corretta
                      ? tent.correttaConTolleranza
                        ? 'Corretta (con tolleranza ortografica)'
                        : 'Corretta'
                      : 'Da ripassare'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            Schede Didattiche e Piani Personalizzati ({materialiFiglio.length})
          </h2>

          <div style={{ display: 'grid', gap: '10px' }}>
            {materialiFiglio.map((mat) => (
              <article
                key={mat.id}
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  display: 'grid',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <span className="subject-tag">{mat.materia}</span>
                  <span className="user-badge">{etichettaVisibilita(mat)}</span>
                </div>
                <strong>{mat.titolo}</strong>
                <p style={{ margin: 0 }}>{mat.contenutoSemplificato ?? mat.contenuto}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="card" style={{ display: 'grid', gap: '10px' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
            Collega un altro figlio tramite Token (RF-05/06)
          </h2>
          <form
            onSubmit={gestisciAggiuntaFiglio}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}
          >
            <input
              type="text"
              value={nuovoTokenFiglio}
              onChange={(e) => setNuovoTokenFiglio(e.target.value.toUpperCase())}
              placeholder="Es. LUM2026B"
              className="mono-code"
              aria-label="Codice token secondo figlio"
              style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
            />
            <button type="submit" className="btn btn-primary">
              Associa Studente
            </button>
          </form>
          {feedbackFamiglia && (
            <p aria-live="polite" style={{ margin: 0, fontWeight: 600 }}>
              {feedbackFamiglia}
            </p>
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // VISTA DOCENTE: CLASSI, PUBBLICAZIONE A 3 LIVELLI E STRUMENTI IA
  // =========================================================================
  if (ruolo === 'docente') {
    const gruppiIstituto = gruppiClasse.filter((g) => g.istitutoId === istitutoCorrenteId);
    const materialiIstituto = materiali.filter((m) => m.istitutoId === istitutoCorrenteId);

    const gestisciCollegaIstituto = (evento: FormEvent) => {
      evento.preventDefault();
      setMessaggioIstituto('');
      const esito = collegaNuovoIstituto(emailNuovoIstituto);
      if (!esito.ok && esito.errore) {
        setMessaggioIstituto(esito.errore);
        return;
      }
      setEmailNuovoIstituto('');
      setMessaggioIstituto('Nuovo istituto collegato al profilo docente.');
    };

    const gestisciCreaClasse = (evento: FormEvent) => {
      evento.preventDefault();
      creaGruppoClasse(istitutoCorrenteId, nuovaClasseNome, nuovaClasseMateria);
      setNuovaClasseNome('');
    };

    const gestisciAnteprimaIA = () => {
      if (!contenutoMateriale.trim()) return;
      setAnteprimaSemplificata(semplificaTestoConIA(contenutoMateriale));
      setAnteprimaParoleChiave(estraiParoleChiaveIA(contenutoMateriale));
    };

    const gestisciPubblicaMateriale = (evento: FormEvent) => {
      evento.preventDefault();
      if (!titoloMateriale.trim() || !contenutoMateriale.trim()) return;

      pubblicaMateriale({
        istitutoId: istitutoCorrenteId,
        autoreId: utente?.id ?? 'doc-1',
        autoreNome: nomeUtente,
        materia: materiaMateriale,
        titolo: titoloMateriale,
        contenuto: contenutoMateriale,
        contenutoSemplificato: anteprimaSemplificata || undefined,
        paroleChiave: anteprimaParoleChiave.length > 0 ? anteprimaParoleChiave : undefined,
        visibilita: visibilitaMateriale,
        destinatarioSpecifica:
          visibilitaMateriale === 'tutte_classi_materia' ? undefined : destinatarioMateriale,
        pubblico: condividiInArchivio,
      });

      if (visibilitaMateriale === 'singolo_studente' && destinatarioMateriale.trim()) {
        inviaNotifica({
          destinatarioRuolo: 'famiglia',
          studenteRiferimento: destinatarioMateriale.trim(),
          materia: materiaMateriale,
          tipo: 'nuovo_materiale',
          titolo: 'Nuovo piano didattico personalizzato',
          messaggio: `${nomeUtente} ha pubblicato "${titoloMateriale.trim()}" per ${destinatarioMateriale.trim()}.`,
        });
      }

      setTitoloMateriale('');
      setContenutoMateriale('');
      setAnteprimaSemplificata('');
      setAnteprimaParoleChiave([]);
      setDestinatarioMateriale('');
      setFeedbackDocente('Scheda didattica pubblicata con successo.');
    };

    const gestisciGeneraQuizDaScheda = (materialeId: string, titoloScheda: string) => {
      const creati = generaDomandeDaMaterialeIA(materialeId);
      if (creati.length > 0) {
        setFeedbackDocente(
          `Generate ${creati.length} nuove domande quiz IA dalla scheda "${titoloScheda}".`
        );
      }
    };

    return (
      <div style={{ display: 'grid', gap: '20px' }}>
        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px' }}>
            <div>
              <span className="subject-tag">Area Docente · {istitutoAttivo?.nome}</span>
              <h1 className="page-title" style={{ marginTop: '8px', marginBottom: 0 }}>
                Gestione Didattica e Adattamento DSA
              </h1>
            </div>
          </div>

          <form
            onSubmit={gestisciCollegaIstituto}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
              alignItems: 'center',
              paddingTop: '8px',
              borderTop: '1px solid var(--border-color, #cbd5e1)',
            }}
          >
            <label htmlFor="email-secondo-istituto" className="dsa-label">
              Collega un altro istituto (RF-01/02):
            </label>
            <input
              id="email-secondo-istituto"
              type="email"
              value={emailNuovoIstituto}
              onChange={(e) => setEmailNuovoIstituto(e.target.value)}
              placeholder="nome@panettipitagora.edu.it"
              style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
            />
            <button type="submit" className="btn btn-sm btn-outline">
              Collega Istituto
            </button>
            {messaggioIstituto && (
              <span aria-live="polite" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                {messaggioIstituto}
              </span>
            )}
          </form>
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            Pubblica Nuovo Materiale Didattico (Visibilità a 3 Livelli)
          </h2>

          <form onSubmit={gestisciPubblicaMateriale} style={{ display: 'grid', gap: '12px' }}>
            <div className="form-row-2">
              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="doc-titolo-mat" className="dsa-label">
                  Titolo scheda didattica *
                </label>
                <input
                  id="doc-titolo-mat"
                  type="text"
                  required
                  value={titoloMateriale}
                  onChange={(e) => setTitoloMateriale(e.target.value)}
                  placeholder="Es. Le Equazioni di Primo Grado"
                  style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
                />
              </div>

              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="doc-materia-mat" className="dsa-label">
                  Materia *
                </label>
                <select
                  id="doc-materia-mat"
                  value={materiaMateriale}
                  onChange={(e) => setMateriaMateriale(e.target.value)}
                  style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
                >
                  {(materieAttive.length > 0
                    ? materieAttive
                    : ['Scienze', 'Matematica', 'Informatica', 'Italiano']
                  ).map((mat) => (
                    <option key={mat} value={mat}>
                      {mat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '6px' }}>
              <label htmlFor="doc-contenuto-mat" className="dsa-label">
                Testo della lezione *
              </label>
              <textarea
                id="doc-contenuto-mat"
                required
                rows={4}
                value={contenutoMateriale}
                onChange={(e) => setContenutoMateriale(e.target.value)}
                placeholder="Inserisci il contenuto della lezione da condividere o semplificare con l'IA..."
                style={{ padding: '10px 12px', borderRadius: '8px', fontFamily: 'inherit' }}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-sm btn-audio"
                onClick={gestisciAnteprimaIA}
                disabled={!contenutoMateriale.trim()}
              >
                Genera testo semplificato e parole chiave con IA
              </button>
            </div>

            {anteprimaSemplificata && (
              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--accent-audio-soft)',
                  display: 'grid',
                  gap: '8px',
                }}
              >
                <label htmlFor="doc-anteprima-semp" className="dsa-label">
                  Versione ad alta leggibilità (modificabile):
                </label>
                <textarea
                  id="doc-anteprima-semp"
                  rows={3}
                  value={anteprimaSemplificata}
                  onChange={(e) => setAnteprimaSemplificata(e.target.value)}
                  style={{ padding: '8px 10px', borderRadius: '8px', fontFamily: 'inherit' }}
                />
                <div className="dsa-group" style={{ flexWrap: 'wrap' }}>
                  {anteprimaParoleChiave.map((kw) => (
                    <span key={kw} className="subject-tag">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="form-row-2">
              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="doc-visibilita-mat" className="dsa-label">
                  Destinatari (Livello di visibilità)
                </label>
                <select
                  id="doc-visibilita-mat"
                  value={visibilitaMateriale}
                  onChange={(e) =>
                    setVisibilitaMateriale(e.target.value as LivelloVisibilitaMateriale)
                  }
                  style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
                >
                  <option value="tutte_classi_materia">
                    Livello 1: Tutte le mie classi della materia
                  </option>
                  <option value="singola_classe">Livello 2: Singola classe</option>
                  <option value="singolo_studente">
                    Livello 3: Singolo studente (Piano personalizzato)
                  </option>
                </select>
              </div>

              {visibilitaMateriale !== 'tutte_classi_materia' && (
                <div style={{ display: 'grid', gap: '6px' }}>
                  <label htmlFor="doc-destinatario-spec" className="dsa-label">
                    {visibilitaMateriale === 'singola_classe'
                      ? 'Nome Classe (es. 2A)'
                      : 'Nome e Cognome Studente (es. Marco Rossi)'}
                  </label>
                  <input
                    id="doc-destinatario-spec"
                    type="text"
                    required
                    value={destinatarioMateriale}
                    onChange={(e) => setDestinatarioMateriale(e.target.value)}
                    placeholder={
                      visibilitaMateriale === 'singola_classe' ? '2A' : 'Marco Rossi'
                    }
                    style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
                  />
                </div>
              )}
            </div>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                minHeight: '44px',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={condividiInArchivio}
                onChange={(e) => setCondividiInArchivio(e.target.checked)}
              />
              <span>Condividi anche nell&apos;Archivio Pubblico della scuola</span>
            </label>

            <div>
              <button type="submit" className="btn btn-primary">
                Pubblica Scheda Didattica
              </button>
            </div>
          </form>

          {feedbackDocente && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                backgroundColor: 'var(--accent-audio-soft)',
                fontWeight: 600,
              }}
            >
              {feedbackDocente}
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            Schede Pubblicate nell&apos;Istituto ({materialiIstituto.length})
          </h2>

          <div style={{ display: 'grid', gap: '12px' }}>
            {materialiIstituto.map((mat) => (
              <article
                key={mat.id}
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  display: 'grid',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <span className="subject-tag">{mat.materia}</span>
                    <span className="user-badge">{etichettaVisibilita(mat)}</span>
                    {mat.consigliatoDalDocente && (
                      <span className="score-badge">Consigliato dal docente</span>
                    )}
                  </div>
                  <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    {mat.likes} Like
                  </span>
                </div>

                <h3 style={{ margin: 0, fontSize: '1.08rem' }}>{mat.titolo}</h3>
                <p style={{ margin: 0 }}>{mat.contenutoSemplificato ?? mat.contenuto}</p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {!mat.contenutoSemplificato && (
                    <button
                      type="button"
                      className="btn btn-sm btn-audio"
                      onClick={() => applicaSemplificazioneAMateriale(mat.id)}
                    >
                      Semplifica con IA
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => gestisciGeneraQuizDaScheda(mat.id, mat.titolo)}
                  >
                    Genera Quiz IA dalla scheda
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => attivaConsigliatoDocente(mat.id)}
                  >
                    {mat.consigliatoDalDocente
                      ? 'Rimuovi Consigliato'
                      : 'Segna come Consigliato'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            Gruppi Classe e Studenti Abilitati ({gruppiIstituto.length})
          </h2>

          <form
            onSubmit={gestisciCreaClasse}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}
          >
            <input
              type="text"
              required
              value={nuovaClasseNome}
              onChange={(e) => setNuovaClasseNome(e.target.value)}
              placeholder="Classe (es. 3B)"
              aria-label="Nome nuova classe"
              style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
            />
            <input
              type="text"
              required
              value={nuovaClasseMateria}
              onChange={(e) => setNuovaClasseMateria(e.target.value)}
              placeholder="Materia (es. Scienze)"
              aria-label="Materia nuova classe"
              style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
            />
            <button type="submit" className="btn btn-sm btn-primary">
              Crea Gruppo Classe
            </button>
          </form>

          <div style={{ display: 'grid', gap: '10px' }}>
            {gruppiIstituto.map((gruppo) => (
              <div
                key={gruppo.id}
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  display: 'grid',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <strong>Classe {gruppo.nome}</strong>
                  <span className="subject-tag">{gruppo.materia}</span>
                </div>

                <div style={{ fontSize: '0.92rem' }}>
                  Studenti abilitati:{' '}
                  {gruppo.studentiAbilitati.length > 0
                    ? gruppo.studentiAbilitati.join(', ')
                    : 'Nessuno studente inserito'}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <input
                    type="text"
                    value={studentePerGruppo[gruppo.id] ?? ''}
                    onChange={(e) =>
                      setStudentePerGruppo((prev) => ({
                        ...prev,
                        [gruppo.id]: e.target.value,
                      }))
                    }
                    placeholder="Nome studente da abilitare..."
                    aria-label={`Aggiungi studente alla classe ${gruppo.nome}`}
                    style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      const nomeDaAggiungere = studentePerGruppo[gruppo.id] ?? '';
                      aggiungiStudenteAClasse(gruppo.id, nomeDaAggiungere);
                      setStudentePerGruppo((prev) => ({ ...prev, [gruppo.id]: '' }));
                    }}
                  >
                    Abilita Studente
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // VISTA STUDENTE: SCHEDE COMPENSATIVE, TTS SINCRONIZZATO E ARCHIVIO PUBBLICO
  // =========================================================================
  const classeStudente = figlioAttivo?.classe ?? '2A';

  const materialiDisponibili = materiali.filter((mat) => {
    if (schedaArchivioPubblico) {
      if (!mat.pubblico) return false;
      if (soloConsigliatiDocente && !mat.consigliatoDalDocente) return false;
    } else {
      if (mat.istitutoId !== istitutoCorrenteId) return false;
      const visibilePerClasse =
        mat.visibilita === 'tutte_classi_materia' ||
        (mat.visibilita === 'singola_classe' &&
          mat.destinatarioSpecifica?.toUpperCase() === classeStudente.toUpperCase()) ||
        (mat.visibilita === 'singolo_studente' &&
          mat.destinatarioSpecifica?.toLowerCase() === nomeUtente.toLowerCase());
      if (!visibilePerClasse) return false;
    }

    if (materiaFiltro !== 'Tutte' && mat.materia !== materiaFiltro) {
      return false;
    }

    return true;
  });

  const materieDisponibili = Array.from(
    new Set(['Tutte', ...materieAttive, ...materiali.map((m) => m.materia)])
  );

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <section className="card" style={{ display: 'grid', gap: '14px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <div>
            <span className="subject-tag">
              Classe {classeStudente} · {istitutoAttivo?.nome}
            </span>
            <h1 className="page-title" style={{ marginTop: '8px', marginBottom: 0 }}>
              {schedaArchivioPubblico ? 'Archivio Pubblico Condiviso' : 'Le Mie Lezioni'}
            </h1>
          </div>

          <div className="form-row-2" role="tablist" aria-label="Sorgente materiali didattici">
            <button
              type="button"
              role="tab"
              aria-selected={!schedaArchivioPubblico}
              className={`role-card ${!schedaArchivioPubblico ? 'active' : ''}`}
              onClick={() => setSchedaArchivioPubblico(false)}
            >
              I miei materiali
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={schedaArchivioPubblico}
              className={`role-card ${schedaArchivioPubblico ? 'active' : ''}`}
              onClick={() => setSchedaArchivioPubblico(true)}
            >
              Archivio Pubblico
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div className="dsa-group" style={{ flexWrap: 'wrap' }} role="group" aria-label="Filtra per materia">
            {materieDisponibili.map((mat) => (
              <button
                key={mat}
                type="button"
                className={`btn btn-sm ${materiaFiltro === mat ? 'btn-primary' : 'btn-outline'}`}
                aria-pressed={materiaFiltro === mat}
                onClick={() => setMateriaFiltro(mat)}
              >
                {mat}
              </button>
            ))}
          </div>

          {schedaArchivioPubblico && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                minHeight: '44px',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={soloConsigliatiDocente}
                onChange={(e) => setSoloConsigliatiDocente(e.target.checked)}
              />
              <span>Solo consigliati dal docente</span>
            </label>
          )}
        </div>
      </section>

      {materialiDisponibili.length === 0 ? (
        <section className="card">
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Nessuna scheda didattica trovata con i filtri selezionati.
          </p>
        </section>
      ) : (
        <div style={{ display: 'grid', gap: '16px' }}>
          {materialiDisponibili.map((mat) => {
            const haVersioneSemplificata = Boolean(mat.contenutoSemplificato);
            const mostraOriginale = Boolean(versioneOriginalePerId[mat.id]);
            const testoAttivo =
              haVersioneSemplificata && !mostraOriginale
                ? (mat.contenutoSemplificato as string)
                : mat.contenuto;

            return (
              <article key={mat.id} className="card" style={{ display: 'grid', gap: '14px' }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <span className="subject-tag">{mat.materia}</span>
                    {mat.consigliatoDalDocente && (
                      <span className="score-badge">Consigliato dal docente</span>
                    )}
                    <span className="user-badge">{etichettaVisibilita(mat)}</span>
                  </div>

                  <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    {mat.autoreNome}
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{mat.titolo}</h2>

                  {haVersioneSemplificata && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() =>
                        setVersioneOriginalePerId((prev) => ({
                          ...prev,
                          [mat.id]: !prev[mat.id],
                        }))
                      }
                    >
                      {mostraOriginale ? 'Torna al testo semplificato' : 'Mostra testo originale'}
                    </button>
                  )}
                </div>

                <TtsTextReader
                  idSorgente={`lezione-${mat.id}`}
                  testo={testoAttivo}
                  mostraControllo={true}
                  etichettaAscolta="Ascolta lezione"
                />

                {mat.paroleChiave.length > 0 && (
                  <div style={{ display: 'grid', gap: '6px' }}>
                    <span className="dsa-label">Concetti chiave da ricordare:</span>
                    <div className="dsa-group" style={{ flexWrap: 'wrap' }}>
                      {mat.paroleChiave.map((parola) => (
                        <span key={parola} className="subject-tag">
                          {parola}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    paddingTop: '8px',
                    borderTop: '1px solid var(--border-color, #cbd5e1)',
                  }}
                >
                  <button
                    type="button"
                    className={`btn btn-sm ${mat.piaciutoDaMe ? 'btn-primary' : 'btn-outline'}`}
                    aria-pressed={mat.piaciutoDaMe}
                    onClick={() => attivaLikeMateriale(mat.id)}
                  >
                    {mat.piaciutoDaMe ? 'Ti piace' : 'Mi piace'} ({mat.likes})
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}