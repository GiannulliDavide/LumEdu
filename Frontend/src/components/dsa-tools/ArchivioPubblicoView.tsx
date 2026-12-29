import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { didatticaApi } from '../../services/didatticaApi';
import { generaMateriaId, useDidattica } from '../../context/DidatticaContext';
import type {
  EsitoRipassoArchivioPubblico,
  InputRispostaQuiz,
} from '../../context/DidatticaContext';
import { useDsa } from '../../context/DsaContext';
import { ottieniNomeIstituto } from '../../services/istitutiService';
import type { ConfigurazioneStrumentiDsa } from '../../data/quizOnboarding';
import type { QuizDidattico } from '../../types/models';
import {
  OPZIONI_TEMA_QUIZ,
  calcolaScalaNumerica,
  estraiNumeroDaVoce,
  etichettaTipoDomanda,
  stileToggleOverride,
} from '../../utils/quizHelpers';
import { TtsTextReader } from './TtsTextReader';
import { VisualMathSupport } from './VisualMathSupport';
import { SupportCalculator } from './SupportCalculator';
import { VoiceDictationButton } from './VoiceDictationButton';

type FaseArchivioPubblico = 'lista' | 'svolgimento' | 'riepilogo' | 'confronto';
type FiltroProvenienza = 'tutti' | 'altri_istituti' | 'mio_istituto';

function normalizzaRicerca(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Vista Archivio Pubblico dello studente:
 * mostra tutti i quiz condivisi da docenti registrati sulla piattaforma (anche di altre scuole),
 * filtrabili per materia e svolgibili esclusivamente in modalità ripasso (senza XP né invio al docente).
 */
export function ArchivioPubblicoView() {
  const { utente, istitutoAttivo } = useAuth();
  const {
    quizDidattici,
    ottieniQuizArchivioPubblico,
    ottieniMaterieArchivioPubblico,
    ottieniRipassoArchivioPubblico,
    valutaRipassoArchivioPubblico,
    attivaLikeQuiz,
    isMateriaLinguistica,
    ottieniStrumentiGlobaliStudente,
    ottieniOverrideStrumentiQuiz,
    aggiornaOverrideStrumentiQuiz,
    resetOverrideStrumentiQuiz,
    ottieniStrumentiEffettiviQuiz,
    aggiornaStrumentiGlobaliStudente,
    registraSessioneStrumentiCompensativi,
  } = useDidattica();

  const {
    tema,
    dimensioneTesto,
    spaziaturaLettere,
    spaziaturaParole,
    interlinea,
    righelloAttivo,
    bordiAltoContrasto,
    supportoNumericoAttivo,
    calcolatriceAttiva,
    configGlobale,
    haOverrideLocale,
    aggiornaOverrideLocale,
    azzeraOverrideLocale,
    salvaOverrideComeGlobale,
    fermaLettura,
    utilizziStrumenti,
    registraSessioneStudioConStrumenti,
  } = useDsa();

  const studenteId = utente?.id ?? 'stu-marco';
  const istitutoStudenteId = istitutoAttivo?.id ?? 'ist-salvemini';

  const [fase, setFase] = useState<FaseArchivioPubblico>('lista');
  const [filtroMateria, setFiltroMateria] = useState<string>('tutte');
  const [filtroProvenienza, setFiltroProvenienza] =
    useState<FiltroProvenienza>('tutti');
  const [ricercaTesto, setRicercaTesto] = useState<string>('');
  const [quizApertoId, setQuizApertoId] = useState<string | null>(null);
  const [risposteBozza, setRisposteBozza] = useState<
    Record<string, InputRispostaQuiz>
  >({});
  const [esitoRipasso, setEsitoRipasso] =
    useState<EsitoRipassoArchivioPubblico | null>(null);
  const [spiegazioniAperte, setSpiegazioniAperte] = useState<
    Record<string, boolean>
  >({});
  const [spiegazioniAi, setSpiegazioniAi] = useState<
    Record<string, { testo: string; modalita: string; caricamento: boolean }>
  >({});
  const [pannelloOverrideAperto, setPannelloOverrideAperto] = useState(false);
  const [feedbackOverride, setFeedbackOverride] = useState('');

  const fermaLetturaRef = useRef(fermaLettura);
  const azzeraOverrideRef = useRef(azzeraOverrideLocale);

  useEffect(() => {
    fermaLetturaRef.current = fermaLettura;
    azzeraOverrideRef.current = azzeraOverrideLocale;
  }, [fermaLettura, azzeraOverrideLocale]);

  useEffect(() => {
    return () => {
      fermaLetturaRef.current();
      azzeraOverrideRef.current();
    };
  }, []);

  const tuttiQuizPubblici = ottieniQuizArchivioPubblico();
  const materieDisponibili = ottieniMaterieArchivioPubblico();

  const conteggiPerMateria = new Map<string, number>();
  for (const quiz of tuttiQuizPubblici) {
    const idMat = quiz.materiaId ?? generaMateriaId(quiz.materia);
    conteggiPerMateria.set(idMat, (conteggiPerMateria.get(idMat) ?? 0) + 1);
  }

  const quizFiltrati = tuttiQuizPubblici.filter((quiz) => {
    if (filtroMateria !== 'tutte') {
      const matQuizId = quiz.materiaId ?? generaMateriaId(quiz.materia);
      if (matQuizId !== generaMateriaId(filtroMateria)) return false;
    }

    const stessoIstituto =
      Boolean(quiz.istitutoId) && quiz.istitutoId === istitutoStudenteId;
    if (filtroProvenienza === 'altri_istituti' && stessoIstituto) return false;
    if (filtroProvenienza === 'mio_istituto' && !stessoIstituto) return false;

    const queryNorm = normalizzaRicerca(ricercaTesto);
    if (!queryNorm) return true;

    const testoRicercabile = normalizzaRicerca(
      [
        quiz.titolo,
        quiz.argomento ?? '',
        quiz.materia,
        quiz.docenteNome ?? '',
        ottieniNomeIstituto(quiz.istitutoId),
      ].join(' ')
    );
    return testoRicercabile.includes(queryNorm);
  });

  // Raggruppa i quiz filtrati per materia così risultano sempre ordinati per disciplina
  const gruppiPerMateria = (() => {
    const mappa = new Map<string, { materia: string; quizzes: QuizDidattico[] }>();
    for (const quiz of quizFiltrati) {
      const idMat = quiz.materiaId ?? generaMateriaId(quiz.materia);
      const esistente = mappa.get(idMat);
      if (esistente) {
        esistente.quizzes.push(quiz);
      } else {
        mappa.set(idMat, { materia: quiz.materia, quizzes: [quiz] });
      }
    }
    return Array.from(mappa.values()).sort((a, b) =>
      a.materia.localeCompare(b.materia, 'it')
    );
  })();

  const quizAperto: QuizDidattico | null = quizApertoId
    ? (quizDidattici.find((q) => q.id === quizApertoId) ?? null)
    : null;

  const apriQuizRipasso = (quiz: QuizDidattico) => {
    fermaLettura();
    setQuizApertoId(quiz.id);
    setRisposteBozza({});
    setEsitoRipasso(null);
    setSpiegazioniAperte({});
    setPannelloOverrideAperto(false);
    setFeedbackOverride('');
    setFase('svolgimento');
    window.scrollTo({ top: 0 });
  };

  const tornaAllArchivio = () => {
    fermaLettura();
    azzeraOverrideLocale();
    setFase('lista');
    setQuizApertoId(null);
    setRisposteBozza({});
    setEsitoRipasso(null);
    setSpiegazioniAperte({});
    setPannelloOverrideAperto(false);
    setFeedbackOverride('');
  };

  const aggiornaRispostaChiusa = (domandaId: string, indiceSelezionato: number) => {
    setRisposteBozza((prev) => ({
      ...prev,
      [domandaId]: { domandaId, indiceSelezionato },
    }));
  };

  const aggiornaRispostaTesto = (
    domandaId: string,
    testoRisposta: string,
    usataDettatura?: boolean
  ) => {
    setRisposteBozza((prev) => ({
      ...prev,
      [domandaId]: {
        domandaId,
        testoRisposta,
        usataDettatura: usataDettatura ?? prev[domandaId]?.usataDettatura,
      },
    }));
  };

  const completaRipasso = () => {
    if (!quizAperto) return;
    fermaLettura();
    const risposteArray: InputRispostaQuiz[] = quizAperto.domande.map(
      (d) => risposteBozza[d.id] ?? { domandaId: d.id }
    );
    const strumentiEffettivi = ottieniStrumentiEffettiviQuiz(
      studenteId,
      quizAperto.id
    );
    const risultato = valutaRipassoArchivioPubblico({
      quizId: quizAperto.id,
      studenteId,
      risposte: risposteArray,
      tolleranzaOrtograficaAttiva:
        strumentiEffettivi.tolleranzaOrtograficaAttiva,
    });
    if (!risultato) return;
    const usatoCompensativo =
      righelloAttivo ||
      supportoNumericoAttivo ||
      Boolean(configGlobale.dettaturaAttiva) ||
      Boolean(configGlobale.sintesiVocaleAutomatica) ||
      strumentiEffettivi.sintesiVocaleAttiva ||
      strumentiEffettivi.lineaDeiNumeriAttiva ||
      strumentiEffettivi.evidenziazioneRigaAttiva ||
      strumentiEffettivi.mappaConcettualeRapida ||
      strumentiEffettivi.calcolatriceSupporto ||
      strumentiEffettivi.modalitaTestoSemplificato ||
      risposteArray.some((r) => Boolean(r.usataDettatura)) ||
      utilizziStrumenti.tts > 0;
    const nuovoConteggioSessioni = registraSessioneStudioConStrumenti(
      usatoCompensativo
    );
    if (nuovoConteggioSessioni >= 3) {
      registraSessioneStrumentiCompensativi({
        studenteId,
        studenteNome: utente?.nome ?? 'Marco Rossi',
        studenteEmail: utente?.email,
        istitutoId: istitutoStudenteId,
        sessioniConsecutive: nuovoConteggioSessioni,
        sogliaK: 3,
      });
    }
    setEsitoRipasso(risultato);
    setSpiegazioniAperte({});
    setFase('confronto');
    window.scrollTo({ top: 0 });
  };

  // ==================== FASE 1: CATALOGO ARCHIVIO PUBBLICO ====================
  if (fase === 'lista' || !quizAperto) {
    return (
      <div className="page-section">
        <section
          className="card"
          style={{
            display: 'grid',
            gap: '16px',
            backgroundImage:
              'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
          }}
        >
          <div className="page-header" style={{ alignItems: 'flex-start' }}>
            <div style={{ display: 'grid', gap: '6px', maxWidth: '680px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <span className="subject-tag">Archivio Pubblico</span>
                <span className="inline-pill-muted">Valido solo come ripasso</span>
              </div>
              <h1 className="page-title">Archivio Pubblico dei Quiz</h1>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                Qui trovi tutti i quiz condivisi dai docenti registrati sulla piattaforma,
                anche appartenenti ad altri istituti scolastici. Puoi svolgerli liberamente
                per allenarti, ma sono validi <strong>solo come ripasso</strong> (nessun voto,
                nessun punteggio XP e nessun invio al docente).
              </p>
            </div>

            <span className="score-badge mono-num">
              {quizFiltrati.length}{' '}
              {quizFiltrati.length === 1 ? 'quiz trovato' : 'quiz trovati'}
            </span>
          </div>

          {/* FILTRO PER MATERIA */}
          <div style={{ display: 'grid', gap: '8px' }}>
            <span className="dsa-label" style={{ fontSize: '0.86rem' }}>
              Filtra per materia
            </span>
            <div
              role="group"
              aria-label="Filtra quiz dell'archivio pubblico per materia"
              style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
            >
              <button
                type="button"
                className={`btn btn-sm ${
                  filtroMateria === 'tutte' ? 'btn-primary' : 'btn-outline'
                }`}
                aria-pressed={filtroMateria === 'tutte'}
                onClick={() => setFiltroMateria('tutte')}
                style={{ borderRadius: '999px', padding: '6px 14px' }}
              >
                Tutte le materie ({tuttiQuizPubblici.length})
              </button>

              {materieDisponibili.map((materia) => {
                const attiva =
                  filtroMateria !== 'tutte' &&
                  generaMateriaId(filtroMateria) === generaMateriaId(materia);
                const conteggio =
                  conteggiPerMateria.get(generaMateriaId(materia)) ?? 0;

                return (
                  <button
                    key={materia}
                    type="button"
                    className={`btn btn-sm ${attiva ? 'btn-primary' : 'btn-outline'}`}
                    aria-pressed={attiva}
                    onClick={() => setFiltroMateria(materia)}
                    style={{ borderRadius: '999px', padding: '6px 14px' }}
                  >
                    {materia} ({conteggio})
                  </button>
                );
              })}
            </div>
          </div>

          {/* RICERCA TESTUALE & PROVENIENZA */}
          <div className="form-row-2" style={{ alignItems: 'end' }}>
            <label style={{ display: 'grid', gap: '6px' }}>
              <span className="card-meta" style={{ fontWeight: 700 }}>
                Cerca per titolo, argomento, docente o scuola
              </span>
              <input
                type="search"
                className="form-input"
                placeholder="Es. equazioni, Fermi, Prof. Nardi..."
                value={ricercaTesto}
                onChange={(e) => setRicercaTesto(e.target.value)}
              />
            </label>

            <label style={{ display: 'grid', gap: '6px' }}>
              <span className="card-meta" style={{ fontWeight: 700 }}>
                Provenienza istituto
              </span>
              <select
                className="form-select"
                value={filtroProvenienza}
                onChange={(e) =>
                  setFiltroProvenienza(e.target.value as FiltroProvenienza)
                }
              >
                <option value="tutti">Tutti gli istituti della piattaforma</option>
                <option value="altri_istituti">Solo altri istituti</option>
                <option value="mio_istituto">
                  Solo il mio istituto ({istitutoAttivo?.nome ?? 'Scuola'})
                </option>
              </select>
            </label>
          </div>
        </section>

        {gruppiPerMateria.length === 0 ? (
          <section className="card">
            <div className="empty-bento">
              Nessun quiz pubblico trovato con i filtri selezionati. Prova a cambiare
              materia o ricerca.
            </div>
          </section>
        ) : (
          <div style={{ display: 'grid', gap: '20px' }}>
            {gruppiPerMateria.map((gruppo) => (
              <section
                key={gruppo.materia}
                aria-label={`Quiz pubblici di ${gruppo.materia}`}
                style={{ display: 'grid', gap: '12px' }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '0 4px',
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
                    {gruppo.materia}
                  </h2>
                  <span className="value-pill mono-num">
                    {gruppo.quizzes.length}{' '}
                    {gruppo.quizzes.length === 1 ? 'quiz' : 'quiz'}
                  </span>
                </div>

                <div style={{ display: 'grid', gap: '12px' }}>
                  {gruppo.quizzes.map((quiz) => {
                    const nomeIstituto = ottieniNomeIstituto(quiz.istitutoId);
                    const stessoIstituto =
                      Boolean(quiz.istitutoId) &&
                      quiz.istitutoId === istitutoStudenteId;
                    const ripassoPrecedente = ottieniRipassoArchivioPubblico(
                      quiz.id,
                      studenteId
                    );

                    return (
                      <article
                        key={quiz.id}
                        className="card"
                        style={{
                          display: 'grid',
                          gap: '12px',
                          boxShadow: 'var(--shadow-xs)',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '12px',
                          }}
                        >
                          <div style={{ display: 'grid', gap: '6px', flex: '1 1 320px' }}>
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: '8px',
                                alignItems: 'center',
                              }}
                            >
                              <span className="subject-tag">{quiz.materia}</span>
                              <span className="inline-pill-warn">Solo ripasso</span>
                              <span
                                className={
                                  stessoIstituto ? 'inline-pill-ok' : 'inline-pill-muted'
                                }
                              >
                                {stessoIstituto ? 'Tuo istituto' : 'Altro istituto'}
                              </span>
                              <span className="value-pill mono-num">
                                {quiz.domande.length}{' '}
                                {quiz.domande.length === 1 ? 'domanda' : 'domande'}
                              </span>
                            </div>

                            <h3
                              style={{
                                margin: '2px 0 0',
                                fontSize: '1.16rem',
                                color: 'var(--text-primary)',
                              }}
                            >
                              {quiz.titolo}
                            </h3>

                            <span className="card-meta">
                              Argomento: <strong>{quiz.argomento ?? quiz.titolo}</strong> ·
                              Condiviso da{' '}
                              <strong>{quiz.docenteNome ?? 'Docente registrato'}</strong> ·{' '}
                              {nomeIstituto}
                            </span>

                            {ripassoPrecedente && (
                              <span
                                className="card-meta"
                                style={{ color: 'var(--accent-primary-text)', fontWeight: 600 }}
                              >
                                Ripassato {ripassoPrecedente.numeroRipassi}{' '}
                                {ripassoPrecedente.numeroRipassi === 1 ? 'volta' : 'volte'}
                                {ripassoPrecedente.punteggioAutoMax > 0
                                  ? ` · Ultima verifica automatica: ${ripassoPrecedente.ultimoPunteggioAuto}/${ripassoPrecedente.punteggioAutoMax} pt (solo ripasso)`
                                  : ''}
                              </span>
                            )}
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '8px',
                              alignItems: 'center',
                            }}
                          >
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                quiz.piaciutoDaMe ? 'btn-primary' : 'btn-outline'
                              }`}
                              aria-pressed={Boolean(quiz.piaciutoDaMe)}
                              onClick={() => attivaLikeQuiz(quiz.id, studenteId)}
                            >
                              {quiz.piaciutoDaMe ? '♥ Ti piace' : '♡ Mi piace'} (
                              {quiz.likes ?? 0})
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => apriQuizRipasso(quiz)}
                            >
                              {ripassoPrecedente ? 'Ripassa ancora' : 'Svolgi per ripasso'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ==================== FASE 2: SVOLGIMENTO QUIZ SOLO RIPASSO ====================
  if (fase === 'svolgimento') {
    const isLinguistica =
      typeof quizAperto.isMateriaLinguistica === 'boolean'
        ? quizAperto.isMateriaLinguistica
        : isMateriaLinguistica(quizAperto.materia);

    const strumentiGlobali = ottieniStrumentiGlobaliStudente(studenteId);
    const overrideStrumenti = ottieniOverrideStrumentiQuiz(studenteId, quizAperto.id);
    const strumentiEffettivi = ottieniStrumentiEffettiviQuiz(
      studenteId,
      quizAperto.id
    );
    const haOverrideStrumenti = Object.keys(overrideStrumenti).length > 0;

    const risposteCompilate = quizAperto.domande.filter((d) => {
      const r = risposteBozza[d.id];
      if (!r) return false;
      if (d.tipo === 'chiusa' && d.opzioni && d.opzioni.length > 0) {
        return typeof r.indiceSelezionato === 'number';
      }
      return Boolean((r.testoRisposta ?? '').trim());
    }).length;

    const toggleStrumentoLocale = (chiave: keyof ConfigurazioneStrumentiDsa) => {
      const nuovoValore = !strumentiEffettivi[chiave];
      aggiornaOverrideStrumentiQuiz(studenteId, quizAperto.id, {
        [chiave]: nuovoValore === strumentiGlobali[chiave] ? undefined : nuovoValore,
      });

      if (chiave === 'evidenziazioneRigaAttiva') {
        aggiornaOverrideLocale({
          righelloAttivo:
            nuovoValore === configGlobale.righelloAttivo ? undefined : nuovoValore,
        });
      } else if (chiave === 'lineaDeiNumeriAttiva') {
        aggiornaOverrideLocale({
          supportoNumericoAttivo:
            nuovoValore === configGlobale.supportoNumericoAttivo
              ? undefined
              : nuovoValore,
        });
      } else if (chiave === 'calcolatriceSupporto') {
        aggiornaOverrideLocale({
          calcolatriceAttiva:
            nuovoValore === configGlobale.calcolatriceAttiva
              ? undefined
              : nuovoValore,
        });
      } else if (chiave === 'sintesiVocaleAttiva') {
        aggiornaOverrideLocale({
          sintesiVocaleAutomatica:
            nuovoValore === configGlobale.sintesiVocaleAutomatica
              ? undefined
              : nuovoValore,
        });
      } else if (chiave === 'dettaturaVocaleAttiva') {
        aggiornaOverrideLocale({
          dettaturaAttiva:
            nuovoValore === configGlobale.dettaturaAttiva ? undefined : nuovoValore,
        });
      } else if (chiave === 'tolleranzaOrtograficaAttiva') {
        aggiornaOverrideLocale({
          tolleranzaOrtografica:
            nuovoValore === configGlobale.tolleranzaOrtografica
              ? undefined
              : nuovoValore,
        });
      } else if (chiave === 'spaziaturaAumentata') {
        aggiornaOverrideLocale({
          dimensioneTesto: nuovoValore ? 18 : configGlobale.dimensioneTesto,
          spaziaturaLettere: nuovoValore ? 0.08 : configGlobale.spaziaturaLettere,
          spaziaturaParole: nuovoValore ? 0.16 : configGlobale.spaziaturaParole,
          interlinea: nuovoValore ? 1.8 : configGlobale.interlinea,
        });
      }
      setFeedbackOverride('');
    };

    const ripristinaStrumentiGlobali = () => {
      resetOverrideStrumentiQuiz(studenteId, quizAperto.id);
      azzeraOverrideLocale();
      setFeedbackOverride('Ripristinate le impostazioni globali del profilo.');
    };

    const salvaStrumentiComeGlobali = () => {
      aggiornaStrumentiGlobaliStudente(studenteId, strumentiEffettivi);
      resetOverrideStrumentiQuiz(studenteId, quizAperto.id);
      salvaOverrideComeGlobale();
      setFeedbackOverride(
        'Strumenti salvati anche nelle impostazioni globali del profilo.'
      );
    };

    return (
      <div className="page-section">
        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '10px',
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  alignItems: 'center',
                }}
              >
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={tornaAllArchivio}
                >
                  ← Archivio Pubblico
                </button>
                <span className="subject-tag">{quizAperto.materia}</span>
                <span className="inline-pill-warn">Modalità Solo Ripasso</span>
                {isLinguistica ? (
                  <span className="value-pill">
                    Materia linguistica (ortografia verificata)
                  </span>
                ) : (
                  <span className="score-badge">
                    Tolleranza ortografica non punitiva disponibile
                  </span>
                )}
              </div>

              <h1 className="page-title" style={{ marginTop: '8px' }}>
                {quizAperto.titolo}
              </h1>
              <p className="card-meta" style={{ margin: '4px 0 0' }}>
                Condiviso da{' '}
                <strong>{quizAperto.docenteNome ?? 'Docente registrato'}</strong> (
                {ottieniNomeIstituto(quizAperto.istitutoId)}) · Risposte compilate:{' '}
                <strong>{risposteCompilate}</strong> su{' '}
                <strong>{quizAperto.domande.length}</strong>.
              </p>
            </div>

            <button
              type="button"
              className={`btn btn-sm ${
                pannelloOverrideAperto || haOverrideLocale || haOverrideStrumenti
                  ? 'btn-primary'
                  : 'btn-outline'
              }`}
              aria-expanded={pannelloOverrideAperto}
              onClick={() => setPannelloOverrideAperto((p) => !p)}
              style={{ borderRadius: '999px' }}
            >
              Strumenti solo per questo quiz
            </button>
          </div>

          <div
            role="note"
            className="quiz-feedback warning"
            style={{ marginTop: 0, fontSize: '0.9rem' }}
          >
            <strong>Valido solo come ripasso:</strong> questo quiz proviene
            dall&apos;Archivio Pubblico e serve esclusivamente per esercitarti. Non assegna
            punti XP, non incide su badge o statistiche del percorso e non viene inoltrato al
            docente.
          </div>

          {pannelloOverrideAperto && (
            <div
              style={{
                padding: '14px',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-strong)',
                display: 'grid',
                gap: '12px',
              }}
            >
              <strong style={{ fontSize: '0.96rem' }}>
                Personalizzazione locale per questo ripasso (non modifica il profilo globale)
              </strong>

              <div className="form-row-3">
                {OPZIONI_TEMA_QUIZ.map((opz) => (
                  <button
                    key={opz.id}
                    type="button"
                    aria-pressed={tema === opz.id}
                    style={stileToggleOverride(tema === opz.id)}
                    onClick={() =>
                      aggiornaOverrideLocale({
                        tema: opz.id === configGlobale.tema ? undefined : opz.id,
                      })
                    }
                  >
                    <span>{opz.etichetta}</span>
                    <span
                      style={{
                        width: '14px',
                        height: '14px',
                        borderRadius: '50%',
                        backgroundColor: opz.sfondo,
                        border: '1px solid rgba(0,0,0,0.2)',
                      }}
                    />
                  </button>
                ))}
              </div>

              <div
                style={{
                  display: 'grid',
                  gap: '8px',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                }}
              >
                <button
                  type="button"
                  style={stileToggleOverride(strumentiEffettivi.spaziaturaAumentata)}
                  onClick={() => toggleStrumentoLocale('spaziaturaAumentata')}
                >
                  <span>Spaziatura aumentata</span>
                  <span>{strumentiEffettivi.spaziaturaAumentata ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  style={stileToggleOverride(righelloAttivo)}
                  onClick={() => toggleStrumentoLocale('evidenziazioneRigaAttiva')}
                >
                  <span>Righello guida riga</span>
                  <span>{righelloAttivo ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  style={stileToggleOverride(strumentiEffettivi.sintesiVocaleAttiva)}
                  onClick={() => toggleStrumentoLocale('sintesiVocaleAttiva')}
                >
                  <span>Sintesi vocale</span>
                  <span>{strumentiEffettivi.sintesiVocaleAttiva ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  style={stileToggleOverride(strumentiEffettivi.dettaturaVocaleAttiva)}
                  onClick={() => toggleStrumentoLocale('dettaturaVocaleAttiva')}
                >
                  <span>Dettatura vocale</span>
                  <span>{strumentiEffettivi.dettaturaVocaleAttiva ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  style={stileToggleOverride(supportoNumericoAttivo)}
                  onClick={() => toggleStrumentoLocale('lineaDeiNumeriAttiva')}
                >
                  <span>Linea dei numeri</span>
                  <span>{supportoNumericoAttivo ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  style={stileToggleOverride(
                    calcolatriceAttiva || strumentiEffettivi.calcolatriceSupporto
                  )}
                  onClick={() => toggleStrumentoLocale('calcolatriceSupporto')}
                >
                  <span>Calcolatrice di supporto</span>
                  <span>
                    {calcolatriceAttiva || strumentiEffettivi.calcolatriceSupporto
                      ? 'ON'
                      : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  style={stileToggleOverride(
                    strumentiEffettivi.tolleranzaOrtograficaAttiva
                  )}
                  onClick={() => toggleStrumentoLocale('tolleranzaOrtograficaAttiva')}
                >
                  <span>Tolleranza ortografica</span>
                  <span>
                    {strumentiEffettivi.tolleranzaOrtograficaAttiva ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  style={stileToggleOverride(bordiAltoContrasto)}
                  onClick={() =>
                    aggiornaOverrideLocale({
                      bordiAltoContrasto:
                        !bordiAltoContrasto === configGlobale.bordiAltoContrasto
                          ? undefined
                          : !bordiAltoContrasto,
                    })
                  }
                >
                  <span>Alto contrasto</span>
                  <span>{bordiAltoContrasto ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              <div className="form-row-2">
                <label style={{ display: 'grid', gap: '4px', fontSize: '0.84rem' }}>
                  <span>Dimensione testo ({dimensioneTesto.toFixed(1)}px)</span>
                  <input
                    type="range"
                    min={15}
                    max={24}
                    step={0.5}
                    value={dimensioneTesto}
                    onChange={(e) =>
                      aggiornaOverrideLocale({
                        dimensioneTesto: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label style={{ display: 'grid', gap: '4px', fontSize: '0.84rem' }}>
                  <span>Interlinea ({interlinea.toFixed(2)})</span>
                  <input
                    type="range"
                    min={1.1}
                    max={2.6}
                    step={0.05}
                    value={interlinea}
                    onChange={(e) =>
                      aggiornaOverrideLocale({ interlinea: Number(e.target.value) })
                    }
                  />
                </label>
                <label style={{ display: 'grid', gap: '4px', fontSize: '0.84rem' }}>
                  <span>Spaziatura lettere ({spaziaturaLettere.toFixed(2)}em)</span>
                  <input
                    type="range"
                    min={0}
                    max={0.35}
                    step={0.01}
                    value={spaziaturaLettere}
                    onChange={(e) =>
                      aggiornaOverrideLocale({
                        spaziaturaLettere: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label style={{ display: 'grid', gap: '4px', fontSize: '0.84rem' }}>
                  <span>Spaziatura parole ({spaziaturaParole.toFixed(2)}em)</span>
                  <input
                    type="range"
                    min={0}
                    max={0.6}
                    step={0.02}
                    value={spaziaturaParole}
                    onChange={(e) =>
                      aggiornaOverrideLocale({
                        spaziaturaParole: Number(e.target.value),
                      })
                    }
                  />
                </label>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span className="card-meta">
                  {feedbackOverride ||
                    'Le modifiche restano attive solo per questo quiz finché non salvi nel profilo globale.'}
                </span>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={ripristinaStrumentiGlobali}
                  >
                    Ripristina globale
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={salvaStrumentiComeGlobali}
                  >
                    Salva come globale
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        <div style={{ display: 'grid', gap: '16px' }}>
          {quizAperto.domande.map((domanda, idx) => {
            const risposta = risposteBozza[domanda.id];
            const mostraAiutoMate =
              domanda.tipo === 'numerica' ||
              generaMateriaId(domanda.materia) === 'matematica';
            const scala = calcolaScalaNumerica(domanda.valoreNumerico);
            const hasOpzioniMultipla =
              domanda.tipo === 'chiusa' &&
              Array.isArray(domanda.opzioni) &&
              domanda.opzioni.length > 0;
            const isRispostaBreve =
              domanda.tipo === 'chiusa' && !hasOpzioniMultipla;

            return (
              <article key={domanda.id} className="card" style={{ display: 'grid', gap: '14px' }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '8px',
                    alignItems: 'center',
                  }}
                >
                  <span className="value-pill">Domanda {idx + 1}</span>
                  <span className="card-meta">
                    {isRispostaBreve
                      ? 'Risposta breve'
                      : etichettaTipoDomanda(domanda.tipo, true)}
                  </span>
                </div>

                <TtsTextReader
                  idSorgente={`archivio-quiz-dom-${domanda.id}`}
                  testo={domanda.testo}
                  mostraControllo={true}
                  etichettaAscolta="Ascolta domanda"
                />

                {mostraAiutoMate && (
                  <VisualMathSupport
                    valoreIniziale={scala.valoreIniziale}
                    minimo={scala.minimo}
                    massimo={scala.massimo}
                    passo={scala.passo}
                    descrizione="Supporto visivo calcolo (linea dei numeri):"
                  />
                )}

                {mostraAiutoMate &&
                  (calcolatriceAttiva || strumentiEffettivi.calcolatriceSupporto) && (
                    <SupportCalculator
                      mode="inline"
                      inizialmenteAperta={false}
                      onInserisciRisultato={
                        domanda.tipo === 'numerica'
                          ? (val) => aggiornaRispostaTesto(domanda.id, val)
                          : undefined
                      }
                    />
                  )}

                {hasOpzioniMultipla && domanda.opzioni && (
                  <div className="quiz-options" role="radiogroup">
                    {domanda.opzioni.map((opz, idxOpz) => {
                      const sel = risposta?.indiceSelezionato === idxOpz;
                      return (
                        <button
                          key={idxOpz}
                          type="button"
                          role="radio"
                          aria-checked={sel}
                          className={`quiz-option ${sel ? 'selected' : ''}`}
                          onClick={() => aggiornaRispostaChiusa(domanda.id, idxOpz)}
                        >
                          {opz}
                        </button>
                      );
                    })}
                  </div>
                )}

                {isRispostaBreve && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Scrivi o detta la risposta breve..."
                      value={risposta?.testoRisposta ?? ''}
                      onChange={(e) => aggiornaRispostaTesto(domanda.id, e.target.value)}
                      style={{ flex: '1 1 240px' }}
                    />
                    <VoiceDictationButton
                      etichetta="Detta risposta"
                      onTrascrizione={(testoVocale) =>
                        aggiornaRispostaTesto(domanda.id, testoVocale, true)
                      }
                    />
                  </div>
                )}

                {domanda.tipo === 'aperta' && (
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <span className="card-meta">
                      Domanda aperta di autovalutazione: dopo la verifica potrai confrontare
                      la tua risposta con la traccia suggerita.
                    </span>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '10px',
                        alignItems: 'center',
                      }}
                    >
                      <textarea
                        rows={2}
                        className="form-textarea"
                        placeholder="Scrivi oppure detta la tua risposta per il ripasso..."
                        value={risposta?.testoRisposta ?? ''}
                        onChange={(e) => aggiornaRispostaTesto(domanda.id, e.target.value)}
                        style={{ flex: '1 1 260px', minHeight: '72px' }}
                      />
                      <VoiceDictationButton
                        etichetta="Detta risposta"
                        onTrascrizione={(testoVocale) =>
                          aggiornaRispostaTesto(domanda.id, testoVocale, true)
                        }
                      />
                    </div>
                  </div>
                )}

                {domanda.tipo === 'numerica' && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '10px',
                      alignItems: 'center',
                    }}
                  >
                    <input
                      type="text"
                      inputMode="decimal"
                      className="form-input mono-num"
                      style={{ width: '180px' }}
                      placeholder="Inserisci numero"
                      value={risposta?.testoRisposta ?? ''}
                      onChange={(e) => aggiornaRispostaTesto(domanda.id, e.target.value)}
                    />
                    <VoiceDictationButton
                      etichetta="Detta numero"
                      onTrascrizione={(testoVocale) =>
                        aggiornaRispostaTesto(
                          domanda.id,
                          estraiNumeroDaVoce(testoVocale),
                          true
                        )
                      }
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <section
          className="card"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <span className="card-meta">
            Prima di confermare potrai rivedere il riepilogo completo di tutte le domande
            con le risposte inserite.
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setFase('riepilogo');
              window.scrollTo({ top: 0 });
            }}
          >
            Vai al riepilogo risposte →
          </button>
        </section>
      </div>
    );
  }

  // ==================== FASE 2B: RIEPILOGO PRE-VERIFICA (RF-18) ====================
  if (fase === 'riepilogo') {
    const vociPre = quizAperto.domande.map((domanda, idx) => {
      const input = risposteBozza[domanda.id];
      const hasMultipla =
        domanda.tipo === 'chiusa' &&
        Array.isArray(domanda.opzioni) &&
        domanda.opzioni.length > 0;
      let rispostaStudente = 'Nessuna risposta inserita';
      let compilata = false;
      if (hasMultipla && domanda.opzioni) {
        if (typeof input?.indiceSelezionato === 'number') {
          rispostaStudente =
            domanda.opzioni[input.indiceSelezionato] ??
            `Opzione ${input.indiceSelezionato + 1}`;
          compilata = true;
        }
      } else {
        const pulito = (input?.testoRisposta ?? '').trim();
        if (pulito) {
          rispostaStudente = pulito;
          compilata = true;
        }
      }
      return {
        domandaId: domanda.id,
        numero: idx + 1,
        testo: domanda.testo,
        rispostaStudente,
        compilata,
      };
    });

    return (
      <div className="page-section">
        <section className="card" style={{ display: 'grid', gap: '8px' }}>
          <span className="subject-tag">Riepilogo prima della verifica</span>
          <h1 className="page-title">Controlla le risposte: {quizAperto.titolo}</h1>
          <p className="card-meta" style={{ margin: 0 }}>
            Hai risposto a <strong>{vociPre.filter((v) => v.compilata).length}</strong> su{' '}
            <strong>{vociPre.length}</strong> domande. Controlla qui sotto prima di
            confermare (solo ripasso, nessun invio al docente).
          </p>
        </section>

        <div style={{ display: 'grid', gap: '12px' }}>
          {vociPre.map((voce) => (
            <article
              key={voce.domandaId}
              className="card"
              style={{
                display: 'grid',
                gap: '6px',
                borderLeft: voce.compilata
                  ? '4px solid var(--accent-primary)'
                  : '4px solid var(--accent-warning-border)',
              }}
            >
              <span className="value-pill" style={{ width: 'fit-content' }}>
                Domanda {voce.numero}
              </span>
              <strong>{voce.testo}</strong>
              <span style={{ fontSize: '0.95rem' }}>
                La tua risposta:{' '}
                <strong
                  style={{
                    color: voce.compilata
                      ? 'var(--accent-primary-text)'
                      : 'var(--accent-warning-text)',
                  }}
                >
                  {voce.rispostaStudente}
                </strong>
              </span>
            </article>
          ))}
        </div>

        <section
          className="card"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setFase('svolgimento')}
          >
            ← Torna alle domande
          </button>
          <button type="button" className="btn btn-primary" onClick={completaRipasso}>
            Conferma e verifica risposte (Solo Ripasso)
          </button>
        </section>
      </div>
    );
  }

  // ==================== FASE 3: CONFRONTO & AUTOVALUTAZIONE RIPASSO ====================
  return (
    <div className="page-section">
      <section className="card" style={{ display: 'grid', gap: '12px' }}>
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
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="subject-tag">Ripasso Completato · {quizAperto.materia}</span>
              <span className="inline-pill-muted">+0 XP (solo ripasso)</span>
            </div>
            <h1 className="page-title" style={{ marginTop: '6px' }}>
              {quizAperto.titolo}
            </h1>
            {esitoRipasso && (
              <p className="card-meta" style={{ margin: '4px 0 0' }}>
                {esitoRipasso.punteggioAutoMax > 0
                  ? `Verifica automatica sul ripasso: ${esitoRipasso.punteggioAuto}/${esitoRipasso.punteggioAutoMax} pt`
                  : 'Quiz composto da domande aperte di autovalutazione'}
                {esitoRipasso.numeroDomandeAperte > 0
                  ? ` · ${esitoRipasso.numeroDomandeAperte} ${
                      esitoRipasso.numeroDomandeAperte === 1
                        ? 'domanda aperta da confrontare autonomamente'
                        : 'domande aperte da confrontare autonomamente'
                    }`
                  : ''}
                {` · Ripasso n° ${esitoRipasso.numeroRipassiTotali} registrato solo per te.`}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => apriQuizRipasso(quizAperto)}
            >
              Ripassa di nuovo
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={tornaAllArchivio}
            >
              Torna all&apos;Archivio Pubblico
            </button>
          </div>
        </div>
      </section>

      <div style={{ display: 'grid', gap: '14px' }}>
        {esitoRipasso?.voci.map((voce) => {
          const isEsatta =
            voce.esito === 'esatta' || voce.esito === 'esatta_con_avviso';
          const isAutovalutazione = voce.esito === 'autovalutazione';
          const spiegazioneVisibile = Boolean(spiegazioniAperte[voce.domandaId]);

          return (
            <article
              key={voce.domandaId}
              className="card"
              style={{
                display: 'grid',
                gap: '10px',
                borderLeft: isAutovalutazione
                  ? '5px solid var(--accent-primary)'
                  : isEsatta
                    ? '5px solid var(--accent-audio)'
                    : '5px solid var(--accent-warning-border)',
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
                  <span className="value-pill">Domanda {voce.numero}</span>
                  <span className="card-meta">
                    {etichettaTipoDomanda(voce.tipo, true)}
                  </span>
                </div>

                <span className="score-badge mono-num">
                  {isAutovalutazione
                    ? 'Confronto autonomo'
                    : isEsatta
                      ? `Esatta (${voce.puntiOttenutiAuto}/${voce.puntiMaxAuto} pt ripasso)`
                      : `Da rivedere (0/${voce.puntiMaxAuto} pt ripasso)`}
                </span>
              </div>

              <strong>{voce.testo}</strong>

              <div className="form-row-2">
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <span className="card-meta">La tua risposta</span>
                  <div style={{ fontWeight: 700, marginTop: '2px' }}>
                    {voce.rispostaStudente}
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <span className="card-meta">Soluzione di riferimento</span>
                  <div style={{ fontWeight: 700, marginTop: '2px' }}>
                    {voce.soluzioneCorretta}
                  </div>
                </div>
              </div>

              {voce.avvisoOrtografico && (
                <div
                  role="note"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--accent-primary-soft)',
                    border: '1px solid var(--accent-primary)',
                    fontSize: '0.9rem',
                  }}
                >
                  <strong>Avviso non punitivo:</strong> {voce.avvisoOrtografico}
                  {voce.grafiaCorrettaSuggerita && (
                    <>
                      {' '}
                      Grafia corretta: <strong>{voce.grafiaCorrettaSuggerita}</strong>.
                    </>
                  )}
                </div>
              )}

              {(() => {
                const aiState = spiegazioniAi[voce.domandaId];
                const richiediSpiegazioneAi = () => {
                  setSpiegazioniAperte((prev) => ({
                    ...prev,
                    [voce.domandaId]: true,
                  }));
                  setSpiegazioniAi((prev) => ({
                    ...prev,
                    [voce.domandaId]: { testo: '', modalita: '', caricamento: true },
                  }));
                  const domIdNum = Number(voce.domandaId);
                  void didatticaApi
                    .spiegaRispostaAI({
                      domanda_id:
                        Number.isFinite(domIdNum) && domIdNum > 0
                          ? domIdNum
                          : undefined,
                      domanda: voce.testo,
                      risposta_studente: voce.rispostaStudente,
                      soluzione_corretta: voce.soluzioneCorretta,
                      esito: voce.esito,
                      spiegazione_base: voce.spiegazione || undefined,
                      materia: quizAperto.materia,
                      is_materia_linguistica: Boolean(quizAperto.isMateriaLinguistica),
                    })
                    .then((res) => {
                      setSpiegazioniAi((prev) => ({
                        ...prev,
                        [voce.domandaId]: {
                          testo: res.spiegazione_ai,
                          modalita: res.modalita_ai,
                          caricamento: false,
                        },
                      }));
                    })
                    .catch(() => {
                      setSpiegazioniAi((prev) => ({
                        ...prev,
                        [voce.domandaId]: {
                          testo:
                            voce.spiegazione ||
                            `La soluzione corretta è «${voce.soluzioneCorretta}».`,
                          modalita: 'locale_docente',
                          caricamento: false,
                        },
                      }));
                    });
                };

                if (spiegazioneVisibile || aiState) {
                  return (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px dashed var(--accent-primary)',
                        display: 'grid',
                        gap: '6px',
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
                        <strong
                          style={{
                            fontSize: '0.88rem',
                            color: 'var(--accent-primary-text)',
                          }}
                        >
                          Spiegazione AI del quesito
                        </strong>
                        {aiState && !aiState.caricamento && (
                          <span className="value-pill" style={{ fontSize: '0.72rem' }}>
                            {aiState.modalita === 'api_esterna'
                              ? 'AI Esterna'
                              : 'Assistente AI Inclusivo'}
                          </span>
                        )}
                      </div>
                      {aiState?.caricamento ? (
                        <span className="card-meta" role="status">
                          Generazione spiegazione AI in corso...
                        </span>
                      ) : (
                        <TtsTextReader
                          idSorgente={`archivio-spieg-${voce.domandaId}`}
                          testo={aiState?.testo || voce.spiegazione}
                          mostraControllo={true}
                          etichettaAscolta="Ascolta spiegazione"
                        />
                      )}
                    </div>
                  );
                }

                return (
                  <div>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={richiediSpiegazioneAi}
                    >
                      Mostra spiegazione AI
                    </button>
                  </div>
                );
              })()}
            </article>
          );
        })}
      </div>
    </div>
  );
}
