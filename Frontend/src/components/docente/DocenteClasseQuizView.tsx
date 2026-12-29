import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { generaMateriaId, useDidattica } from '../../context/DidatticaContext';
import type {
  ConsegnaQuiz,
  ValutazioneRispostaDocenteInput,
} from '../../context/DidatticaContext';
import { ottieniNomeIstituto } from '../../services/istitutiService';
import type { DomandaQuiz, QuizDidattico } from '../../types/models';
import { etichettaTipoDomanda } from '../../utils/quizHelpers';

interface DocenteClasseQuizViewProps {
  materia: string;
  classeId: string;
  onApriCreaQuiz?: () => void;
  onModificaQuiz?: (quizId: string) => void;
  onApriChatPrivataStudente?: (studenteNome: string) => void;
}

function formattaDataBreve(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleDateString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function etichettaDestinatariQuiz(
  quiz: QuizDidattico,
  classeId: string,
  docenteId: string,
  istitutoId: string
): string {
  const adozione = quiz.adottatoPerClassi?.find(
    (a) =>
      !a.isBozza &&
      a.docenteId === docenteId &&
      a.istitutoId === istitutoId &&
      a.classeId.toUpperCase() === classeId.toUpperCase()
  );
  if (adozione) {
    return adozione.destinatariStudenti?.length
      ? `Archivio Pubblico · Alunni: ${adozione.destinatariStudenti.join(', ')}`
      : `Archivio Pubblico · Adottato per ${classeId}`;
  }
  if (quiz.origine === 'archivio_pubblico') {
    return 'Preso dall’Archivio Pubblico';
  }
  if (quiz.visibilita === 'tutte_classi_materia') {
    return `Tutte le tue classi (${quiz.materia})`;
  }
  if (quiz.visibilita === 'piu_classi') {
    return `Classi: ${quiz.classiDestinatarie?.join(', ') || classeId}`;
  }
  if (
    quiz.visibilita === 'alunni_specifici' ||
    quiz.visibilita === 'singolo_studente'
  ) {
    const nomi = quiz.destinatariStudenti?.length
      ? quiz.destinatariStudenti.join(', ')
      : quiz.destinatarioSpecifica || 'Alunni specifici';
    return `Solo alunni specifici: ${nomi}`;
  }
  return `Classe ${quiz.classeId || classeId}`;
}

function formattaSoluzione(domanda: DomandaQuiz): string {
  if (domanda.tipo === 'chiusa') {
    if (domanda.opzioni && domanda.opzioni.length > 0) {
      const idx = domanda.indiceCorretto ?? 0;
      return domanda.opzioni[idx] ?? `Opzione ${idx + 1}`;
    }
    return domanda.rispostaAttesa ?? '—';
  }
  if (domanda.tipo === 'numerica') {
    return typeof domanda.valoreNumerico === 'number'
      ? String(domanda.valoreNumerico)
      : (domanda.rispostaAttesa ?? '—');
  }
  return domanda.rispostaAttesa ?? 'Valutazione aperta a cura del docente';
}

export function DocenteClasseQuizView({
  materia,
  classeId,
  onApriCreaQuiz,
  onModificaQuiz,
  onApriChatPrivataStudente,
}: DocenteClasseQuizViewProps) {
  const { utente, nomeUtente, istitutoAttivo } = useAuth();
  const {
    gruppiClasse,
    consegneQuiz,
    ottieniQuizClasseDocente,
    ottieniQuizArchivioPubblico,
    adottaQuizArchivioPerClasse,
    salvaQuizArchivioInBozza,
    modificaQuiz,
    eliminaQuiz,
    valutaConsegnaDocente,
  } = useDidattica();

  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';
  const docenteId = utente?.id ?? 'doc-1';
  const classeUpper = classeId.trim().toUpperCase();
  const matIdTarget = generaMateriaId(materia);

  const [quizSelezionatoId, setQuizSelezionatoId] = useState<string | null>(null);
  const [consegnaApertaId, setConsegnaApertaId] = useState<string | null>(null);
  const [bozzaValutazioni, setBozzaValutazioni] = useState<
    Record<
      string,
      { punteggio: string; feedback: string; azione?: 'conferma' | 'revisiona' }
    >
  >({});
  const [mostraArchivioPubblico, setMostraArchivioPubblico] = useState(false);
  const [studentiTargetArchivio, setStudentiTargetArchivio] = useState<
    Record<string, string[]>
  >({});
  const [areaAttiva, setAreaAttiva] = useState<'quiz' | 'compiti'>('quiz');
  const [confermaEliminaQuizId, setConfermaEliminaQuizId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    testo: string;
    studenteChat?: string;
  } | null>(null);

  const gruppo = gruppiClasse.find(
    (g) =>
      g.istitutoId === istitutoId &&
      g.nome.toUpperCase() === classeUpper &&
      (g.materiaId ?? generaMateriaId(g.materia)) === matIdTarget
  );
  const studentiClasse = gruppo?.studentiAbilitati ?? [];

  const quizClasse = ottieniQuizClasseDocente({
    istitutoId,
    classeId: classeUpper,
    materia,
    docenteId,
  });

  const quizPubbliciPiattaforma = ottieniQuizArchivioPubblico({ materia });

  const quizSelezionato =
    quizClasse.find((q) => q.id === quizSelezionatoId) ?? null;

  const apriDettaglioQuiz = (quiz: QuizDidattico) => {
    setQuizSelezionatoId(quiz.id);
    setConsegnaApertaId(null);
    setFeedback(null);
  };

  const apriRevisioneConsegna = (
    quiz: QuizDidattico,
    consegna: ConsegnaQuiz
  ) => {
    setConsegnaApertaId(consegna.id);
    setFeedback(null);
    const mappa: Record<
      string,
      { punteggio: string; feedback: string; azione?: 'conferma' | 'revisiona' }
    > = {};
    for (const r of consegna.risposte) {
      const valoreDefault = quiz.isCompitoInClasse
        ? (r.punteggioFinale ?? 0)
        : (r.punteggioFinale ?? r.punteggioAutomatico ?? 0);
      mappa[r.domandaId] = {
        punteggio: String(valoreDefault),
        feedback: r.feedbackDocente ?? '',
        azione:
          !quiz.isCompitoInClasse && r.tipo !== 'aperta' ? 'conferma' : undefined,
      };
    }
    setBozzaValutazioni(mappa);
  };

  const inviaValutazioneConsegna = (
    quiz: QuizDidattico,
    consegna: ConsegnaQuiz,
    inviaInChat: boolean
  ) => {
    const valutazioni: ValutazioneRispostaDocenteInput[] = consegna.risposte.map(
      (r) => {
        const bozza = bozzaValutazioni[r.domandaId];
        const parsed = Number((bozza?.punteggio ?? '0').replace(',', '.'));
        const punteggio = Number.isFinite(parsed)
          ? Math.max(0, Math.min(r.punteggioMax, parsed))
          : 0;
        const azione =
          !quiz.isCompitoInClasse && r.tipo !== 'aperta'
            ? punteggio === (r.punteggioAutomatico ?? 0)
              ? 'conferma'
              : 'revisiona'
            : 'revisiona';

        return {
          domandaId: r.domandaId,
          punteggioFinale: punteggio,
          feedbackDocente: bozza?.feedback,
          azione,
        };
      }
    );

    valutaConsegnaDocente(consegna.id, valutazioni, {
      docenteId,
      docenteNome: nomeUtente,
      inviaInChat,
    });

    setConsegnaApertaId(null);
    setFeedback({
      testo: inviaInChat
        ? `Valutazione salvata per ${consegna.studenteNome}. Risultato inviato nella chat individuale e avviso notificato allo studente.`
        : `Valutazione salvata per ${consegna.studenteNome}.`,
      studenteChat: inviaInChat ? consegna.studenteNome : undefined,
    });
  };

  const toggleStudenteArchivio = (quizId: string, nomeStudente: string) => {
    setStudentiTargetArchivio((prev) => {
      const attuali = prev[quizId] ?? [];
      const esiste = attuali.includes(nomeStudente);
      return {
        ...prev,
        [quizId]: esiste
          ? attuali.filter((s) => s !== nomeStudente)
          : [...attuali, nomeStudente],
      };
    });
  };

  // ==================== VISTA DETTAGLIO QUIZ + CONSEGNE ====================
  if (quizSelezionato) {
    const consegneDelQuiz = consegneQuiz.filter((c) => {
      if (c.quizId !== quizSelezionato.id) return false;
      if (c.classeId && c.classeId.toUpperCase() !== classeUpper) return false;
      return true;
    });

    const studentiConConsegna = new Set(
      consegneDelQuiz.map((c) => c.studenteNome.trim().toLowerCase())
    );
    const studentiSenzaConsegna = studentiClasse.filter(
      (nome) => !studentiConConsegna.has(nome.trim().toLowerCase())
    );

    return (
      <div className="page-section">
        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
            <div style={{ display: 'grid', gap: '6px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => {
                    setQuizSelezionatoId(null);
                    setConsegnaApertaId(null);
                    setFeedback(null);
                  }}
                >
                  ← Torna ai quiz della classe {classeUpper}
                </button>
                <span className="subject-tag">{quizSelezionato.materia}</span>
                <span className="value-pill">Classe {classeUpper}</span>
                {quizSelezionato.isCompitoInClasse && (
                  <span className="inline-pill-warn">
                    Compito in classe · Valutazione esclusiva docente
                  </span>
                )}
              </div>
              <h1 className="page-title" style={{ marginTop: '4px' }}>
                {quizSelezionato.titolo}
              </h1>
              <p className="card-meta" style={{ margin: 0 }}>
                {quizSelezionato.isCompitoInClasse
                  ? 'Le risposte di questo compito in classe sono valutate esclusivamente da te (chiuse, numeriche e aperte) e non influiscono su XP o badge.'
                  : 'Conferma o modifica i punteggi automatici delle risposte chiuse e assegna il punteggio alle risposte aperte, poi invia il risultato nella chat individuale dello studente.'}
              </p>
            </div>

            {onModificaQuiz &&
              quizSelezionato.docenteId === docenteId &&
              quizSelezionato.istitutoId === istitutoId && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => onModificaQuiz(quizSelezionato.id)}
                >
                  Modifica quiz
                </button>
              )}
          </div>

          {feedback && (
            <div
              role="status"
              className="quiz-feedback correct"
              style={{
                marginTop: 0,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <span>{feedback.testo}</span>
              {feedback.studenteChat && onApriChatPrivataStudente && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() =>
                    onApriChatPrivataStudente(feedback.studenteChat as string)
                  }
                >
                  Vai alla chat con {feedback.studenteChat} →
                </button>
              )}
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
              Risposte degli alunni ({consegneDelQuiz.length})
            </h2>
          </div>

          {consegneDelQuiz.length === 0 ? (
            <div className="empty-bento">
              Nessun alunno della classe {classeUpper} ha ancora inviato risposte per questo quiz.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              {consegneDelQuiz.map((consegna) => {
                const aperta = consegnaApertaId === consegna.id;
                const scoreMostrato =
                  consegna.stato === 'revisionato_docente'
                    ? (consegna.punteggioDocenteTotale ?? 0)
                    : quizSelezionato.isCompitoInClasse
                      ? null
                      : consegna.punteggioAutoChiuse;

                return (
                  <article
                    key={consegna.id}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-lg)',
                      border: aperta
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-primary)',
                      display: 'grid',
                      gap: '12px',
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
                        <strong>{consegna.studenteNome}</strong>
                        <span className="card-meta">
                          Tentativo n° {consegna.numeroTentativo} ·{' '}
                          {formattaDataBreve(consegna.dataInvio)}
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                        <span className="value-pill mono-num">
                          {scoreMostrato === null
                            ? `Max ${consegna.punteggioMassimoTotale} pt (solo docente)`
                            : `${scoreMostrato}/${consegna.punteggioMassimoTotale} pt`}
                        </span>
                        <span
                          className={
                            consegna.stato === 'inviato_in_attesa'
                              ? 'inline-pill-warn'
                              : 'inline-pill-ok'
                          }
                        >
                          {consegna.stato === 'inviato_in_attesa'
                            ? 'Da valutare'
                            : 'Valutato'}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() =>
                            aperta
                              ? setConsegnaApertaId(null)
                              : apriRevisioneConsegna(quizSelezionato, consegna)
                          }
                        >
                          {aperta ? 'Chiudi' : 'Vedi risposte e valuta'}
                        </button>
                      </div>
                    </div>

                    {aperta && (
                      <div
                        style={{
                          display: 'grid',
                          gap: '12px',
                          paddingTop: '10px',
                          borderTop: '1px solid var(--border-color)',
                        }}
                      >
                        {quizSelezionato.domande.map((domanda, idx) => {
                          const risp = consegna.risposte.find(
                            (r) => r.domandaId === domanda.id
                          );
                          if (!risp) return null;

                          const bozza = bozzaValutazioni[domanda.id] ?? {
                            punteggio: String(
                              risp.punteggioFinale ??
                                (quizSelezionato.isCompitoInClasse
                                  ? 0
                                  : (risp.punteggioAutomatico ?? 0))
                            ),
                            feedback: risp.feedbackDocente ?? '',
                          };

                          const testoRisposta =
                            domanda.tipo === 'chiusa' &&
                            domanda.opzioni &&
                            domanda.opzioni.length > 0
                              ? typeof risp.indiceSelezionato === 'number'
                                ? (domanda.opzioni[risp.indiceSelezionato] ?? '—')
                                : 'Nessuna risposta'
                              : risp.testoRisposta || 'Nessuna risposta';

                          const soluzioneRif = formattaSoluzione(domanda);

                          return (
                            <div
                              key={domanda.id}
                              style={{
                                padding: '12px 14px',
                                borderRadius: 'var(--radius-md)',
                                backgroundColor: 'var(--bg-card)',
                                border: '1px solid var(--border-color)',
                                display: 'grid',
                                gap: '8px',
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
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                                  <span className="value-pill">Domanda {idx + 1}</span>
                                  <span className="card-meta">
                                    {etichettaTipoDomanda(domanda.tipo)}
                                  </span>
                                </div>

                                {!quizSelezionato.isCompitoInClasse &&
                                  domanda.tipo !== 'aperta' && (
                                    <span className="inline-pill-muted">
                                      Valutazione automatica:{' '}
                                      {risp.punteggioAutomatico ?? 0}/{risp.punteggioMax} pt
                                    </span>
                                  )}
                                {quizSelezionato.isCompitoInClasse && (
                                  <span className="inline-pill-warn">
                                    Valutazione esclusiva docente
                                  </span>
                                )}
                              </div>

                              <strong>{domanda.testo}</strong>

                              <div className="form-row-2">
                                <div
                                  style={{
                                    padding: '8px 10px',
                                    borderRadius: 'var(--radius-sm)',
                                    backgroundColor: 'var(--bg-primary)',
                                    border: '1px solid var(--border-color)',
                                  }}
                                >
                                  <span className="card-meta">Risposta alunno</span>
                                  <div style={{ fontWeight: 700 }}>{testoRisposta}</div>
                                </div>
                                <div
                                  style={{
                                    padding: '8px 10px',
                                    borderRadius: 'var(--radius-sm)',
                                    backgroundColor: 'var(--bg-primary)',
                                    border: '1px solid var(--border-color)',
                                  }}
                                >
                                  <span className="card-meta">Soluzione di riferimento</span>
                                  <div style={{ fontWeight: 700 }}>{soluzioneRif}</div>
                                </div>
                              </div>

                              {risp.avvisoOrtografico && (
                                <div
                                  style={{
                                    padding: '8px 10px',
                                    borderRadius: 'var(--radius-sm)',
                                    backgroundColor: 'var(--accent-primary-soft)',
                                    fontSize: '0.84rem',
                                  }}
                                >
                                  Tolleranza ortografica: {risp.avvisoOrtografico}
                                </div>
                              )}

                              <div
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  gap: '10px',
                                  alignItems: 'flex-end',
                                }}
                              >
                                <label style={{ display: 'grid', gap: '4px', width: '160px' }}>
                                  <span className="card-meta">
                                    Punteggio (0–{risp.punteggioMax})
                                  </span>
                                  <input
                                    type="number"
                                    min={0}
                                    max={risp.punteggioMax}
                                    step="0.5"
                                    className="form-input mono-num"
                                    value={bozza.punteggio}
                                    onChange={(e) =>
                                      setBozzaValutazioni((prev) => ({
                                        ...prev,
                                        [domanda.id]: {
                                          ...bozza,
                                          punteggio: e.target.value,
                                          azione: 'revisiona',
                                        },
                                      }))
                                    }
                                  />
                                </label>

                                {!quizSelezionato.isCompitoInClasse &&
                                  domanda.tipo !== 'aperta' && (
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline"
                                      onClick={() =>
                                        setBozzaValutazioni((prev) => ({
                                          ...prev,
                                          [domanda.id]: {
                                            ...bozza,
                                            punteggio: String(
                                              risp.punteggioAutomatico ?? 0
                                            ),
                                            azione: 'conferma',
                                          },
                                        }))
                                      }
                                    >
                                      Conferma automatico ({risp.punteggioAutomatico ?? 0} pt)
                                    </button>
                                  )}

                                <label style={{ display: 'grid', gap: '4px', flex: '1 1 260px' }}>
                                  <span className="card-meta">
                                    Nota / eventuali errori per lo studente
                                  </span>
                                  <input
                                    type="text"
                                    className="form-input"
                                    placeholder="Es. Ottimo concetto, attenzione al segno..."
                                    value={bozza.feedback}
                                    onChange={(e) =>
                                      setBozzaValutazioni((prev) => ({
                                        ...prev,
                                        [domanda.id]: {
                                          ...bozza,
                                          feedback: e.target.value,
                                        },
                                      }))
                                    }
                                  />
                                </label>
                              </div>
                            </div>
                          );
                        })}

                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '8px',
                            justifyContent: 'flex-end',
                          }}
                        >
                          <button
                            type="button"
                            className="btn btn-outline"
                            onClick={() => setConsegnaApertaId(null)}
                          >
                            Annulla
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline"
                            onClick={() =>
                              inviaValutazioneConsegna(quizSelezionato, consegna, false)
                            }
                          >
                            Salva solo valutazione
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() =>
                              inviaValutazioneConsegna(quizSelezionato, consegna, true)
                            }
                          >
                            Invia risultato in chat individuale + avvisa studente
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {studentiSenzaConsegna.length > 0 && (
            <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
              <span className="card-meta">
                Non hanno ancora consegnato ({studentiSenzaConsegna.length}):{' '}
                <strong>{studentiSenzaConsegna.join(', ')}</strong>
              </span>
            </div>
          )}
        </section>
      </div>
    );
  }

  // ==================== VISTA LISTA QUIZ DELLA CLASSE ====================
  return (
    <div className="page-section">
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '14px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
        }}
      >
        <div className="page-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'grid', gap: '6px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="subject-tag">{materia}</span>
              <span className="value-pill">Classe {classeUpper}</span>
            </div>
            <h1 className="page-title">
              Quiz — Classe {classeUpper} ({materia})
            </h1>
            <p className="card-meta" style={{ margin: 0 }}>
              Quiz pubblicati per la classe {classeUpper}, assegnati privatamente a singoli
              alunni o presi dall&apos;Archivio Pubblico. Clicca su un quiz per vedere le
              risposte degli alunni e valutarle.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className={`btn btn-sm ${
                mostraArchivioPubblico ? 'btn-primary' : 'btn-outline'
              }`}
              onClick={() => setMostraArchivioPubblico((prev) => !prev)}
            >
              {mostraArchivioPubblico
                ? 'Chiudi Archivio Pubblico'
                : `Prendi dall’Archivio Pubblico (${quizPubbliciPiattaforma.length})`}
            </button>
            {onApriCreaQuiz && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={onApriCreaQuiz}
              >
                + Crea nuovo quiz
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div role="status" className="quiz-feedback correct" style={{ marginTop: 0 }}>
            {feedback.testo}
          </div>
        )}
      </section>

      {mostraArchivioPubblico && (
        <section
          className="card"
          style={{
            display: 'grid',
            gap: '12px',
            borderColor: 'var(--accent-primary)',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
              Archivio Pubblico — Quiz di {materia}
            </h2>
            <p className="card-meta" style={{ margin: '4px 0 0' }}>
              Assegna un quiz condiviso sulla piattaforma alla classe {classeUpper} (o ad
              alunni specifici) oppure salvalo nelle bozze.
            </p>
          </div>

          {quizPubbliciPiattaforma.length === 0 ? (
            <div className="empty-bento">
              Nessun quiz pubblico disponibile per {materia} al momento.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {quizPubbliciPiattaforma.map((quiz) => {
                const targetStudenti = studentiTargetArchivio[quiz.id] ?? [];
                return (
                  <article
                    key={quiz.id}
                    style={{
                      padding: '14px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      <span className="subject-tag">{quiz.materia}</span>
                      <span className="value-pill mono-num">
                        {quiz.domande.length} domande
                      </span>
                      <span className="card-meta">
                        {quiz.docenteNome ?? 'Docente'} ·{' '}
                        {ottieniNomeIstituto(quiz.istitutoId)}
                      </span>
                    </div>
                    <strong>{quiz.titolo}</strong>

                    {studentiClasse.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                        <span className="card-meta" style={{ fontWeight: 700 }}>
                          Alunni opzionali in {classeUpper}:
                        </span>
                        {studentiClasse.map((stu) => {
                          const sel = targetStudenti.includes(stu);
                          return (
                            <label
                              key={stu}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '4px 10px',
                                borderRadius: '999px',
                                border: sel
                                  ? '2px solid var(--accent-primary)'
                                  : '1px solid var(--border-color)',
                                backgroundColor: sel
                                  ? 'var(--accent-primary-soft)'
                                  : 'var(--bg-card)',
                                fontSize: '0.8rem',
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={sel}
                                onChange={() => toggleStudenteArchivio(quiz.id, stu)}
                              />
                              <span>{stu}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          adottaQuizArchivioPerClasse({
                            quizId: quiz.id,
                            docenteId,
                            docenteNome: nomeUtente,
                            istitutoId,
                            classeId: classeUpper,
                            destinatariStudenti: targetStudenti,
                          });
                          setFeedback({
                            testo:
                              targetStudenti.length > 0
                                ? `Quiz "${quiz.titolo}" assegnato privatamente a ${targetStudenti.join(', ')}.`
                                : `Quiz "${quiz.titolo}" assegnato alla classe ${classeUpper}.`,
                          });
                        }}
                      >
                        {targetStudenti.length > 0
                          ? `Assegna a ${targetStudenti.length} alunni`
                          : `Assegna alla classe ${classeUpper}`}
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => {
                          salvaQuizArchivioInBozza({
                            quizId: quiz.id,
                            docenteId,
                            docenteNome: nomeUtente,
                            istitutoId,
                          });
                          setFeedback({
                            testo: `Quiz "${quiz.titolo}" salvato in Pubblica → Bozze quiz.`,
                          });
                        }}
                      >
                        Salva in Bozze
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="card" style={{ display: 'grid', gap: '16px' }}>
        {(() => {
          const soloQuiz = quizClasse.filter((q) => !q.isCompitoInClasse);
          const soloCompiti = quizClasse.filter((q) => q.isCompitoInClasse);
          const listaCorrente = areaAttiva === 'quiz' ? soloQuiz : soloCompiti;

          return (
            <>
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
                  role="tablist"
                  aria-label="Aree quiz e compiti in classe"
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={areaAttiva === 'quiz'}
                    className={`btn btn-sm ${
                      areaAttiva === 'quiz' ? 'btn-primary' : 'btn-outline'
                    }`}
                    style={{ borderRadius: '999px', padding: '8px 16px' }}
                    onClick={() => setAreaAttiva('quiz')}
                  >
                    Quiz ed esercitazioni ({soloQuiz.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={areaAttiva === 'compiti'}
                    className={`btn btn-sm ${
                      areaAttiva === 'compiti' ? 'btn-primary' : 'btn-outline'
                    }`}
                    style={{ borderRadius: '999px', padding: '8px 16px' }}
                    onClick={() => setAreaAttiva('compiti')}
                  >
                    Compiti in classe ({soloCompiti.length})
                  </button>
                </div>

                <span className="card-meta">
                  {areaAttiva === 'quiz'
                    ? 'Esercitazioni con correzione automatica provvisoria e XP'
                    : 'Verifiche valutate esclusivamente dal docente (senza XP)'}
                </span>
              </div>

              <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
                {areaAttiva === 'quiz'
                  ? `Quiz ed esercitazioni attivi in ${classeUpper} (${soloQuiz.length})`
                  : `Compiti in classe attivi in ${classeUpper} (${soloCompiti.length})`}
              </h2>

              {listaCorrente.length === 0 ? (
                <div className="empty-bento">
                  {areaAttiva === 'quiz'
                    ? `Nessun quiz pubblicato o adottato per ${classeUpper} (${materia}).`
                    : `Nessun compito in classe assegnato per ${classeUpper} (${materia}).`}
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '12px' }}>
                  {listaCorrente.map((quiz) => {
                    const consegne = consegneQuiz.filter(
                      (c) =>
                        c.quizId === quiz.id &&
                        (!c.classeId || c.classeId.toUpperCase() === classeUpper)
                    );
                    const daValutare = consegne.filter(
                      (c) => c.stato === 'inviato_in_attesa'
                    ).length;
                    const badgeDest = etichettaDestinatariQuiz(
                      quiz,
                      classeUpper,
                      docenteId,
                      istitutoId
                    );
                    const isProprio = !quiz.docenteId || quiz.docenteId === docenteId;

                    return (
                      <article
                        key={quiz.id}
                        style={{
                          padding: '16px',
                          borderRadius: 'var(--radius-lg)',
                          border: '1px solid var(--border-color)',
                          borderLeft: quiz.isCompitoInClasse
                            ? '4px solid var(--accent-warning-border)'
                            : '4px solid var(--accent-primary)',
                          backgroundColor: 'var(--bg-primary)',
                          display: 'grid',
                          gap: '10px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '10px',
                          }}
                        >
                          <div style={{ display: 'grid', gap: '6px' }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                              <span className="subject-tag">{quiz.materia}</span>
                              <span className="score-badge">{badgeDest}</span>
                              {quiz.isCompitoInClasse ? (
                                <span className="inline-pill-warn">Compito in classe</span>
                              ) : quiz.pubblico ? (
                                <span className="inline-pill-ok">Pubblico</span>
                              ) : (
                                <span className="inline-pill-muted">Privato</span>
                              )}
                              <span className="value-pill mono-num">
                                {quiz.domande.length} domande
                              </span>
                            </div>

                            <h3 style={{ margin: 0, fontSize: '1.12rem' }}>{quiz.titolo}</h3>
                            <span className="card-meta">
                              Consegne ricevute: <strong>{consegne.length}</strong>
                              {daValutare > 0 ? ` · ${daValutare} da valutare` : ''}
                            </span>
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                            {daValutare > 0 && (
                              <span className="inline-pill-warn mono-num">
                                {daValutare} in attesa
                              </span>
                            )}
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => apriDettaglioQuiz(quiz)}
                            >
                              Apri risposte alunni ({consegne.length})
                            </button>
                          </div>
                        </div>

                        {isProprio && (
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '8px',
                              paddingTop: '8px',
                              borderTop: '1px solid var(--border-color)',
                            }}
                          >
                            {onModificaQuiz && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                onClick={() => onModificaQuiz(quiz.id)}
                              >
                                Revisiona / Modifica
                              </button>
                            )}
                            {!quiz.isCompitoInClasse && (
                              <button
                                type="button"
                                className={`btn btn-sm ${quiz.pubblico ? 'btn-soft' : 'btn-outline'}`}
                                onClick={() => {
                                  const prossimo = !quiz.pubblico;
                                  modificaQuiz(quiz.id, { pubblico: prossimo });
                                  setFeedback({
                                    testo: prossimo
                                      ? `Quiz "${quiz.titolo}" reso pubblico nell'Archivio Pubblico.`
                                      : `Quiz "${quiz.titolo}" rimosso dall'Archivio Pubblico.`,
                                  });
                                }}
                              >
                                {quiz.pubblico ? 'Rendi privato' : 'Rendi pubblico'}
                              </button>
                            )}
                            {confermaEliminaQuizId === quiz.id ? (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger"
                                  onClick={() => {
                                    eliminaQuiz(quiz.id);
                                    setConfermaEliminaQuizId(null);
                                    setFeedback({
                                      testo: `${quiz.isCompitoInClasse ? 'Compito' : 'Quiz'} "${quiz.titolo}" eliminato.`,
                                    });
                                  }}
                                >
                                  Conferma eliminazione
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline"
                                  onClick={() => setConfermaEliminaQuizId(null)}
                                >
                                  Annulla
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                onClick={() => setConfermaEliminaQuizId(quiz.id)}
                              >
                                Elimina
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          );
        })()}
      </section>
    </div>
  );
}
