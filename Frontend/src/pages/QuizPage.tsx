import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useDidattica } from '../context/DidatticaContext';
import type { EsitoValutazioneQuiz, ModalitaQuiz } from '../context/DidatticaContext';
import { useDsa } from '../context/DsaContext';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import { VoiceDictationButton } from '../components/dsa-tools/VoiceDictationButton';
import { VisualMathSupport } from '../components/dsa-tools/VisualMathSupport';
import type { DomandaQuiz, TipoDomanda } from '../types/models';

export function QuizPage() {
  const { ruolo, nomeUtente, materieAttive, figlioAttivo } = useAuth();

  const {
    domandeQuiz,
    storicoTentativi,
    erroriConsecutiviPerMateria,
    puntiXp,
    badgeSbloccati,
    obiettivoClasse,
    aggiungiDomandaQuiz,
    valutaRispostaQuiz,
    registraTentativoQuiz,
    verificaAllertaErrori,
    assegnaXp,
  } = useDidattica();

  const {
    supportoNumericoAttivo,
    setSupportoNumericoAttivo,
    sessioniConsecutiveDsa,
  } = useDsa();

  // Stati Studente
  const [modalitaQuiz, setModalitaQuiz] = useState<ModalitaQuiz>('verifica');
  const [materiaFiltro, setMateriaFiltro] = useState<string>('Tutte');
  const [risposteInserite, setRisposteInserite] = useState<Record<string, string>>({});
  const [esitiDomande, setEsitiDomande] = useState<Record<string, EsitoValutazioneQuiz>>({});
  const [avvisoSupportoMateria, setAvvisoSupportoMateria] = useState<string | null>(null);

  // Stati Docente: creazione nuovo quesito
  const [nuovaMateria, setNuovaMateria] = useState<string>(materieAttive[0] ?? 'Scienze');
  const [nuovoTipo, setNuovoTipo] = useState<TipoDomanda>('chiusa');
  const [nuovoTesto, setNuovoTesto] = useState<string>('');
  const [opzioneA, setOpzioneA] = useState<string>('');
  const [opzioneB, setOpzioneB] = useState<string>('');
  const [opzioneC, setOpzioneC] = useState<string>('');
  const [indiceCorretto, setIndiceCorretto] = useState<number>(0);
  const [rispostaAttesa, setRispostaAttesa] = useState<string>('');
  const [valoreNumerico, setValoreNumerico] = useState<string>('');
  const [spiegazione, setSpiegazione] = useState<string>('');
  const [tolleranzaOrtografica, setTolleranzaOrtografica] = useState<boolean>(true);
  const [feedbackDocente, setFeedbackDocente] = useState<string>('');

  const etichettaTipoDomanda = (tipo: TipoDomanda): string => {
    if (tipo === 'chiusa') return 'Scelta multipla';
    if (tipo === 'numerica') return 'Calcolo numerico';
    return 'Risposta aperta';
  };

  // =========================================================================
  // VISTA FAMIGLIA: MONITORAGGIO ESITI E MODALITÀ DI SVOLGIMENTO
  // =========================================================================
  if (ruolo === 'famiglia') {
    const studenteMonitorato = figlioAttivo;
    const tentativiFiglio = storicoTentativi.filter(
      (t) => !studenteMonitorato || t.studenteNome === studenteMonitorato.nome
    );

    const risposteCorrette = tentativiFiglio.filter((t) => t.corretta).length;

    return (
      <div style={{ display: 'grid', gap: '20px' }}>
        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          <span className="subject-tag">Area Famiglia · Riepilogo Quiz</span>
          <h1 className="page-title" style={{ margin: 0 }}>
            Esercitazioni e Verifiche di {studenteMonitorato?.nome ?? 'Marco Rossi'}
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Risposte corrette registrate: <strong>{risposteCorrette}</strong> su{' '}
            <strong>{tentativiFiglio.length}</strong> tentativi · Punteggio attuale:{' '}
            <strong className="mono-code">{puntiXp} XP</strong>
          </p>
        </section>

        <section className="card" style={{ display: 'grid', gap: '10px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Storico Svolgimenti</h2>

          {tentativiFiglio.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Nessun tentativo quiz disponibile al momento.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {tentativiFiglio.map((tent) => {
                const domandaRef = domandeQuiz.find((d) => d.id === tent.domandaId);
                return (
                  <div
                    key={tent.id}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, #cbd5e1)',
                      display: 'grid',
                      gap: '4px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: '8px',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <span className="subject-tag">{tent.materia}</span>{' '}
                        <strong>
                          {tent.modalita === 'verifica' ? 'Verifica' : 'Ripasso libero'}
                        </strong>{' '}
                        ·{' '}
                        <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                          {tent.dataOra}
                        </span>
                      </div>

                      <span className="score-badge">
                        {tent.corretta
                          ? tent.correttaConTolleranza
                            ? 'Corretta (tolleranza ortografica)'
                            : 'Corretta'
                          : 'Da consolidare'}
                      </span>
                    </div>

                    {domandaRef && (
                      <p style={{ margin: '4px 0 0', fontSize: '0.95rem' }}>{domandaRef.testo}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // VISTA DOCENTE: CREAZIONE QUESITI E MONITORAGGIO ERRORI CONSECUTIVI
  // =========================================================================
  if (ruolo === 'docente') {
    const materieConAllerta = Object.entries(erroriConsecutiviPerMateria)
      .filter(([, count]) => count >= 2)
      .map(([materia, count]) => ({ materia, count }));

    const gestisciCreaDomanda = (evento: FormEvent) => {
      evento.preventDefault();
      if (!nuovoTesto.trim()) return;

      if (nuovoTipo === 'chiusa') {
        const opzioniPulite = [opzioneA.trim(), opzioneB.trim(), opzioneC.trim()].filter(Boolean);
        if (opzioniPulite.length < 2) {
          setFeedbackDocente('Inserisci almeno due opzioni di risposta per la domanda chiusa.');
          return;
        }
        aggiungiDomandaQuiz({
          materia: nuovaMateria,
          tipo: 'chiusa',
          testo: nuovoTesto,
          opzioni: opzioniPulite,
          indiceCorretto: Math.min(indiceCorretto, opzioniPulite.length - 1),
          spiegazione,
          tolleranzaOrtografica: false,
        });
      } else if (nuovoTipo === 'numerica') {
        const numeroParsed = Number(valoreNumerico.trim().replace(',', '.'));
        if (!valoreNumerico.trim() || Number.isNaN(numeroParsed)) {
          setFeedbackDocente('Inserisci un valore numerico valido per la risposta corretta.');
          return;
        }
        aggiungiDomandaQuiz({
          materia: nuovaMateria,
          tipo: 'numerica',
          testo: nuovoTesto,
          valoreNumerico: numeroParsed,
          spiegazione,
          tolleranzaOrtografica: false,
        });
      } else {
        if (!rispostaAttesa.trim()) {
          setFeedbackDocente('Inserisci la risposta attesa per la domanda aperta.');
          return;
        }
        aggiungiDomandaQuiz({
          materia: nuovaMateria,
          tipo: 'aperta',
          testo: nuovoTesto,
          rispostaAttesa,
          spiegazione,
          tolleranzaOrtografica,
        });
      }

      setNuovoTesto('');
      setOpzioneA('');
      setOpzioneB('');
      setOpzioneC('');
      setIndiceCorretto(0);
      setRispostaAttesa('');
      setValoreNumerico('');
      setSpiegazione('');
      setFeedbackDocente('Nuova domanda aggiunta alla banca quiz.');
    };

    return (
      <div style={{ display: 'grid', gap: '20px' }}>
        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          <span className="subject-tag">Area Docente · Valutazione Inclusiva</span>
          <h1 className="page-title" style={{ margin: 0 }}>
            Gestione Quiz e Supporto Difficoltà
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Crea quesiti a scelta multipla, risposta aperta con tolleranza ortografica per la
            disortografia oppure esercizi numerici con aiuti visivi.
          </p>

          {materieConAllerta.length > 0 && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: 'var(--accent-audio-soft)',
                border: '1px solid var(--accent-audio)',
                display: 'grid',
                gap: '4px',
              }}
            >
              <strong>Segnalazione supporto didattico:</strong>
              {materieConAllerta.map((item) => (
                <span key={item.materia}>
                  Rilevati {item.count} errori consecutivi in <strong>{item.materia}</strong>{' '}
                  durante le verifiche. Consigliato assegnare una scheda semplificata o un ripasso
                  guidato.
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Aggiungi Nuovo Quesito</h2>

          <form onSubmit={gestisciCreaDomanda} style={{ display: 'grid', gap: '12px' }}>
            <div className="form-row-2">
              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="quiz-doc-materia" className="dsa-label">
                  Materia *
                </label>
                <select
                  id="quiz-doc-materia"
                  value={nuovaMateria}
                  onChange={(e) => setNuovaMateria(e.target.value)}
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

              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="quiz-doc-tipo" className="dsa-label">
                  Tipologia domanda *
                </label>
                <select
                  id="quiz-doc-tipo"
                  value={nuovoTipo}
                  onChange={(e) => setNuovoTipo(e.target.value as TipoDomanda)}
                  style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
                >
                  <option value="chiusa">Scelta multipla</option>
                  <option value="aperta">Risposta aperta (con tolleranza DSA)</option>
                  <option value="numerica">Calcolo numerico</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '6px' }}>
              <label htmlFor="quiz-doc-testo" className="dsa-label">
                Testo della domanda *
              </label>
              <textarea
                id="quiz-doc-testo"
                required
                rows={2}
                value={nuovoTesto}
                onChange={(e) => setNuovoTesto(e.target.value)}
                placeholder="Scrivi una domanda chiara e diretta..."
                style={{ padding: '8px 12px', borderRadius: '8px', fontFamily: 'inherit' }}
              />
            </div>

            {nuovoTipo === 'chiusa' && (
              <div style={{ display: 'grid', gap: '10px' }}>
                <div className="role-selector-grid">
                  <div style={{ display: 'grid', gap: '4px' }}>
                    <label htmlFor="quiz-opz-1" className="dsa-label">
                      Opzione 1 *
                    </label>
                    <input
                      id="quiz-opz-1"
                      type="text"
                      required
                      value={opzioneA}
                      onChange={(e) => setOpzioneA(e.target.value)}
                      style={{ minHeight: '44px', padding: '8px 10px', borderRadius: '8px' }}
                    />
                  </div>
                  <div style={{ display: 'grid', gap: '4px' }}>
                    <label htmlFor="quiz-opz-2" className="dsa-label">
                      Opzione 2 *
                    </label>
                    <input
                      id="quiz-opz-2"
                      type="text"
                      required
                      value={opzioneB}
                      onChange={(e) => setOpzioneB(e.target.value)}
                      style={{ minHeight: '44px', padding: '8px 10px', borderRadius: '8px' }}
                    />
                  </div>
                  <div style={{ display: 'grid', gap: '4px' }}>
                    <label htmlFor="quiz-opz-3" className="dsa-label">
                      Opzione 3 (opzionale)
                    </label>
                    <input
                      id="quiz-opz-3"
                      type="text"
                      value={opzioneC}
                      onChange={(e) => setOpzioneC(e.target.value)}
                      style={{ minHeight: '44px', padding: '8px 10px', borderRadius: '8px' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gap: '4px', maxWidth: '280px' }}>
                  <label htmlFor="quiz-indice-corretto" className="dsa-label">
                    Risposta corretta
                  </label>
                  <select
                    id="quiz-indice-corretto"
                    value={indiceCorretto}
                    onChange={(e) => setIndiceCorretto(Number(e.target.value))}
                    style={{ minHeight: '44px', padding: '8px 10px', borderRadius: '8px' }}
                  >
                    <option value={0}>Opzione 1</option>
                    <option value={1}>Opzione 2</option>
                    <option value={2}>Opzione 3</option>
                  </select>
                </div>
              </div>
            )}

            {nuovoTipo === 'aperta' && (
              <div style={{ display: 'grid', gap: '10px' }}>
                <div style={{ display: 'grid', gap: '4px' }}>
                  <label htmlFor="quiz-risposta-attesa" className="dsa-label">
                    Parola o risposta attesa *
                  </label>
                  <input
                    id="quiz-risposta-attesa"
                    type="text"
                    required
                    value={rispostaAttesa}
                    onChange={(e) => setRispostaAttesa(e.target.value)}
                    placeholder="Es. Fotosintesi"
                    style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
                  />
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
                    checked={tolleranzaOrtografica}
                    onChange={(e) => setTolleranzaOrtografica(e.target.checked)}
                  />
                  <span>
                    Attiva tolleranza ortografica (riconosce il concetto anche con piccoli errori
                    di scrittura)
                  </span>
                </label>
              </div>
            )}

            {nuovoTipo === 'numerica' && (
              <div style={{ display: 'grid', gap: '4px', maxWidth: '280px' }}>
                <label htmlFor="quiz-valore-numerico" className="dsa-label">
                  Valore numerico esatto *
                </label>
                <input
                  id="quiz-valore-numerico"
                  type="text"
                  required
                  value={valoreNumerico}
                  onChange={(e) => setValoreNumerico(e.target.value)}
                  placeholder="Es. 25 oppure 1,5"
                  className="mono-code"
                  style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
                />
              </div>
            )}

            <div style={{ display: 'grid', gap: '6px' }}>
              <label htmlFor="quiz-spiegazione" className="dsa-label">
                Spiegazione didattica (mostrata dopo la risposta)
              </label>
              <input
                id="quiz-spiegazione"
                type="text"
                value={spiegazione}
                onChange={(e) => setSpiegazione(e.target.value)}
                placeholder="Breve spiegazione per aiutare lo studente a comprendere il risultato..."
                style={{ minHeight: '44px', padding: '8px 12px', borderRadius: '8px' }}
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary">
                Salva Domanda nel Quiz
              </button>
            </div>
          </form>

          {feedbackDocente && (
            <p role="status" aria-live="polite" style={{ margin: 0, fontWeight: 600 }}>
              {feedbackDocente}
            </p>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            Banca Quesiti Attiva ({domandeQuiz.length})
          </h2>

          <div style={{ display: 'grid', gap: '10px' }}>
            {domandeQuiz.map((dom) => (
              <article
                key={dom.id}
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  display: 'grid',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <span className="subject-tag">{dom.materia}</span>
                  <span className="user-badge">{etichettaTipoDomanda(dom.tipo)}</span>
                  {dom.tolleranzaOrtografica && (
                    <span className="score-badge">Tolleranza ortografica attiva</span>
                  )}
                </div>
                <strong>{dom.testo}</strong>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  Spiegazione: {dom.spiegazione}
                </span>
              </article>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // VISTA STUDENTE: QUIZ INCLUSIVI, DETTATURA VOCALE E LINEA DEI NUMERI
  // =========================================================================
  const materieDisponibili = Array.from(
    new Set(['Tutte', ...materieAttive, ...domandeQuiz.map((d) => d.materia)])
  );

  const domandeFiltrate = domandeQuiz.filter(
    (d) => materiaFiltro === 'Tutte' || d.materia === materiaFiltro
  );

  const percentualeObiettivoClasse = Math.min(
    100,
    Math.round((obiettivoClasse.puntiAttuali / obiettivoClasse.puntiObiettivo) * 100)
  );

  const aggiornaRisposta = (domandaId: string, valore: string) => {
    setRisposteInserite((prev) => ({
      ...prev,
      [domandaId]: valore,
    }));
  };

  const gestisciVerificaRisposta = (domanda: DomandaQuiz) => {
    const rispostaAttuale = risposteInserite[domanda.id] ?? '';
    const esito = valutaRispostaQuiz(domanda.id, rispostaAttuale);

    setEsitiDomande((prev) => ({
      ...prev,
      [domanda.id]: esito,
    }));

    const { allertaAttivata } = registraTentativoQuiz({
      studenteNome: nomeUtente,
      materia: domanda.materia,
      domandaId: domanda.id,
      modalita: modalitaQuiz,
      corretta: esito.corretta,
      correttaConTolleranza: esito.correttaConTolleranza,
    });

    if (esito.corretta) {
      const puntiGuadagnati = modalitaQuiz === 'verifica' ? 20 : 10;
      const badgeNuovo =
        sessioniConsecutiveDsa >= 3 && !badgeSbloccati.includes('Esploratore Compensativo')
          ? 'Esploratore Compensativo'
          : undefined;
      assegnaXp(puntiGuadagnati, badgeNuovo);
      setAvvisoSupportoMateria(null);
    } else if (allertaAttivata) {
      setAvvisoSupportoMateria(domanda.materia);
    }
  };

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
            <span className="subject-tag">Allenamento e Verifiche Inclusive</span>
            <h1 className="page-title" style={{ marginTop: '8px', marginBottom: 0 }}>
              Quiz di Verifica e Ripasso
            </h1>
          </div>

          <div className="form-row-2" role="tablist" aria-label="Modalità di svolgimento quiz">
            <button
              type="button"
              role="tab"
              aria-selected={modalitaQuiz === 'verifica'}
              className={`role-card ${modalitaQuiz === 'verifica' ? 'active' : ''}`}
              onClick={() => setModalitaQuiz('verifica')}
            >
              Verifica (+20 XP)
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={modalitaQuiz === 'ripasso'}
              className={`role-card ${modalitaQuiz === 'ripasso' ? 'active' : ''}`}
              onClick={() => {
                setModalitaQuiz('ripasso');
                setAvvisoSupportoMateria(null);
              }}
            >
              Ripasso Libero (+10 XP)
            </button>
          </div>
        </div>

        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
          {modalitaQuiz === 'verifica'
            ? 'In modalità Verifica i risultati vengono registrati per il docente e alimentano la sfida di classe.'
            : 'In modalità Ripasso Libero puoi esercitarti senza pressione e senza segnalazioni di errore.'}
        </p>

        <div
          style={{
            padding: '10px 12px',
            borderRadius: '8px',
            border: '1px solid var(--border-color, #cbd5e1)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <div>
            <strong>{obiettivoClasse.titolo}:</strong>{' '}
            <span className="mono-code">
              {obiettivoClasse.puntiAttuali} / {obiettivoClasse.puntiObiettivo} XP (
              {percentualeObiettivoClasse}%)
            </span>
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
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <div
            className="dsa-group"
            style={{ flexWrap: 'wrap' }}
            role="group"
            aria-label="Filtra quiz per materia"
          >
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

          <button
            type="button"
            className={`btn btn-sm ${supportoNumericoAttivo ? 'btn-audio' : 'btn-outline'}`}
            aria-pressed={supportoNumericoAttivo}
            onClick={() => setSupportoNumericoAttivo(!supportoNumericoAttivo)}
          >
            {supportoNumericoAttivo
              ? 'Nascondi linea dei numeri'
              : 'Mostra linea dei numeri'}
          </button>
        </div>
      </section>

      {(avvisoSupportoMateria ||
        (materiaFiltro !== 'Tutte' && verificaAllertaErrori(materiaFiltro))) && (
        <section
          role="status"
          aria-live="polite"
          className="card"
          style={{
            backgroundColor: 'var(--accent-audio-soft)',
            border: '2px solid var(--accent-audio)',
            display: 'grid',
            gap: '10px',
          }}
        >
          <strong>Piccola pausa di supporto:</strong>
          <p style={{ margin: 0 }}>
            Hai incontrato qualche difficoltà consecutiva in{' '}
            <strong>{avvisoSupportoMateria ?? materiaFiltro}</strong>. Puoi passare al{' '}
            <strong>Ripasso Libero</strong> per provare senza pressione oppure ascoltare la
            spiegazione con la sintesi vocale.
          </p>
          <div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setModalitaQuiz('ripasso');
                setAvvisoSupportoMateria(null);
              }}
            >
              Passa a Ripasso Libero
            </button>
          </div>
        </section>
      )}

      {domandeFiltrate.length === 0 ? (
        <section className="card">
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Nessun quesito disponibile per la materia selezionata.
          </p>
        </section>
      ) : (
        <div style={{ display: 'grid', gap: '16px' }}>
          {domandeFiltrate.map((domanda, indice) => {
            const rispostaCorrente = risposteInserite[domanda.id] ?? '';
            const esito = esitiDomande[domanda.id];
            const mostraAiutoMatematico =
              domanda.tipo === 'numerica' || domanda.materia.toLowerCase() === 'matematica';

            return (
              <article
                key={domanda.id}
                className="card"
                style={{ display: 'grid', gap: '14px' }}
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
                    <span className="subject-tag">{domanda.materia}</span>
                    <span className="user-badge">
                      Domanda {indice + 1} · {etichettaTipoDomanda(domanda.tipo)}
                    </span>
                    {domanda.tolleranzaOrtografica && (
                      <span className="score-badge">Tolleranza ortografica attiva</span>
                    )}
                  </div>
                </div>

                <TtsTextReader
                  idSorgente={`quiz-domanda-${domanda.id}`}
                  testo={domanda.testo}
                  mostraControllo={true}
                  etichettaAscolta="Ascolta domanda"
                />

                {mostraAiutoMatematico && (
                  <VisualMathSupport
                    valoreIniziale={3}
                    massimo={12}
                    descrizione="Supporto visivo calcolo (linea dei numeri e blocchi):"
                  />
                )}

                {domanda.tipo === 'chiusa' && domanda.opzioni && (
                  <div
                    role="radiogroup"
                    aria-label={`Opzioni per domanda ${indice + 1}`}
                    style={{ display: 'grid', gap: '8px' }}
                  >
                    {domanda.opzioni.map((opzione, idxOpzione) => {
                      const selezionata = rispostaCorrente === String(idxOpzione);
                      return (
                        <button
                          key={`${domanda.id}-opz-${idxOpzione}`}
                          type="button"
                          role="radio"
                          aria-checked={selezionata}
                          className={`role-card ${selezionata ? 'active' : ''}`}
                          style={{ textAlign: 'left' }}
                          onClick={() => aggiornaRisposta(domanda.id, String(idxOpzione))}
                        >
                          {opzione}
                        </button>
                      );
                    })}
                  </div>
                )}

                {domanda.tipo === 'aperta' && (
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <label htmlFor={`risposta-aperta-${domanda.id}`} className="dsa-label">
                      Scrivi oppure detta a voce la tua risposta:
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      <input
                        id={`risposta-aperta-${domanda.id}`}
                        type="text"
                        value={rispostaCorrente}
                        onChange={(e) => aggiornaRisposta(domanda.id, e.target.value)}
                        placeholder="Digita o usa il microfono..."
                        style={{
                          flex: '1 1 260px',
                          minHeight: '44px',
                          padding: '8px 12px',
                          borderRadius: '8px',
                        }}
                      />
                      <VoiceDictationButton
                        etichetta="Detta risposta"
                        onTrascrizione={(testoVocale) =>
                          aggiornaRisposta(domanda.id, testoVocale)
                        }
                      />
                    </div>
                  </div>
                )}

                {domanda.tipo === 'numerica' && (
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <label htmlFor={`risposta-num-${domanda.id}`} className="dsa-label">
                      Inserisci il numero (anche con virgola o punto) oppure dettalo:
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      <input
                        id={`risposta-num-${domanda.id}`}
                        type="text"
                        inputMode="decimal"
                        value={rispostaCorrente}
                        onChange={(e) => aggiornaRisposta(domanda.id, e.target.value)}
                        placeholder="Es. 300"
                        className="mono-code"
                        style={{
                          width: '180px',
                          minHeight: '44px',
                          padding: '8px 12px',
                          borderRadius: '8px',
                        }}
                      />
                      <VoiceDictationButton
                        etichetta="Detta numero"
                        onTrascrizione={(testoVocale) => {
                          const soloNumero = testoVocale.replace(/[^\d.,-]/g, '');
                          aggiornaRisposta(domanda.id, soloNumero || testoVocale);
                        }}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={rispostaCorrente.trim().length === 0}
                    onClick={() => gestisciVerificaRisposta(domanda)}
                  >
                    Verifica risposta
                  </button>
                </div>

                {esito && (
                  <div
                    role="status"
                    aria-live="polite"
                    style={{
                      padding: '12px 14px',
                      borderRadius: '8px',
                      border: `2px solid ${esito.corretta ? '#16a34a' : '#d97706'}`,
                      backgroundColor: esito.corretta ? '#f0fdf4' : '#fffbeb',
                      display: 'grid',
                      gap: '8px',
                    }}
                  >
                    <strong>
                      {esito.corretta
                        ? esito.correttaConTolleranza
                          ? 'Risposta corretta! (Concetto riconosciuto con tolleranza ortografica)'
                          : 'Risposta corretta! Ottimo lavoro.'
                        : 'Non ancora corretta — leggi la spiegazione qui sotto e riprova quando vuoi.'}
                    </strong>

                    <TtsTextReader
                      idSorgente={`quiz-spiegazione-${domanda.id}`}
                      testo={esito.spiegazione}
                      mostraControllo={true}
                      etichettaAscolta="Ascolta spiegazione"
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}