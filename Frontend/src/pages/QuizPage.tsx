import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent, KeyboardEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useDidattica } from '../context/DidatticaContext';
import type { EsitoValutazioneQuiz, ModalitaQuiz } from '../context/DidatticaContext';
import { useDsa } from '../context/DsaContext';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import { VoiceDictationButton } from '../components/dsa-tools/VoiceDictationButton';
import { VisualMathSupport } from '../components/dsa-tools/VisualMathSupport';
import type { DomandaQuiz, TemaDsa, TipoDomanda } from '../types/models';

const OPZIONI_TEMA_QUIZ: {
  id: TemaDsa;
  etichetta: string;
  sfondo: string;
  accento: string;
}[] = [
  { id: 'crema', etichetta: 'Crema Caldo', sfondo: '#f6f1e6', accento: '#2563eb' },
  { id: 'azzurro', etichetta: 'Azzurro Tenue', sfondo: '#e7f1fb', accento: '#1d4ed8' },
  { id: 'grigio', etichetta: 'Grigio Neutro', sfondo: '#eaedf2', accento: '#2f4f8f' },
];

const NUMERI_PARLATI_IT: Record<string, number> = {
  zero: 0,
  uno: 1,
  una: 1,
  due: 2,
  tre: 3,
  quattro: 4,
  cinque: 5,
  sei: 6,
  sette: 7,
  otto: 8,
  nove: 9,
  dieci: 10,
  undici: 11,
  dodici: 12,
  tredici: 13,
  quattordici: 14,
  quindici: 15,
  sedici: 16,
  diciassette: 17,
  diciotto: 18,
  diciannove: 19,
  venti: 20,
};

function normalizzaNome(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:!?()«»"’']/g, '')
    .replace(/\s+/g, ' ');
}

function estraiNumeroDaVoce(testoVocale: string): string {
  const pulito = testoVocale
    .trim()
    .toLowerCase()
    .replace(/[.,;:!?]+$/, '')
    .trim();
  const isNegativo = pulito.startsWith('meno ');
  const senzaSegno = isNegativo ? pulito.slice(5).trim() : pulito;

  if (senzaSegno in NUMERI_PARLATI_IT) {
    const valore = NUMERI_PARLATI_IT[senzaSegno];
    return String(isNegativo ? -valore : valore);
  }

  const soloNumero = pulito
    .replace(/\s+/g, '')
    .replace(/\./g, ',')
    .replace(/[^\d,-]/g, '');
  return soloNumero || testoVocale.trim();
}

function calcolaScalaNumerica(valoreAtteso?: number): {
  minimo: number;
  massimo: number;
  passo: number;
  valoreIniziale: number;
} {
  if (typeof valoreAtteso !== 'number' || !Number.isFinite(valoreAtteso)) {
    return { minimo: 0, massimo: 12, passo: 1, valoreIniziale: 3 };
  }

  const absVal = Math.abs(valoreAtteso);

  if (valoreAtteso < 0) {
    if (absVal <= 10) return { minimo: -10, massimo: 10, passo: 1, valoreIniziale: 0 };
    if (absVal <= 20) return { minimo: -20, massimo: 20, passo: 2, valoreIniziale: 0 };
    if (absVal <= 100) return { minimo: -100, massimo: 100, passo: 10, valoreIniziale: 0 };
    return { minimo: -500, massimo: 500, passo: 50, valoreIniziale: 0 };
  }

  if (absVal <= 12) return { minimo: 0, massimo: 12, passo: 1, valoreIniziale: 3 };
  if (absVal <= 20) return { minimo: 0, massimo: 20, passo: 2, valoreIniziale: 4 };
  if (absVal <= 100) return { minimo: 0, massimo: 100, passo: 10, valoreIniziale: 10 };
  if (absVal <= 500) return { minimo: 0, massimo: 500, passo: 50, valoreIniziale: 50 };
  return { minimo: 0, massimo: 1000, passo: 100, valoreIniziale: 100 };
}

function stileToggleOverride(attivo: boolean): CSSProperties {
  return {
    width: '100%',
    minHeight: '48px',
    padding: '10px 12px',
    borderRadius: 'var(--radius-md)',
    border: attivo ? '2px solid var(--accent-primary)' : '1px solid var(--border-strong)',
    backgroundColor: attivo ? 'var(--accent-primary-soft)' : 'var(--bg-card)',
    color: attivo ? 'var(--accent-primary-text)' : 'var(--text-primary)',
    fontFamily: 'inherit',
    fontSize: '0.88rem',
    fontWeight: attivo ? 700 : 600,
    textAlign: 'left',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    cursor: 'pointer',
    boxShadow: attivo ? 'var(--shadow-xs)' : 'none',
    transition: 'border-color 0.15s ease, background-color 0.15s ease',
  };
}

export function QuizPage() {
  const { utente, ruolo, nomeUtente, istitutoAttivo, materieAttive, figlioAttivo } = useAuth();

  const {
    domandeQuiz,
    storicoTentativi,
    aggiungiDomandaQuiz,
    modificaDomandaQuiz,
    eliminaDomandaQuiz,
    valutaRispostaQuiz,
    registraTentativoQuiz,
    verificaAllertaErrori,
    haSuperatoDomanda,
    assegnaXp,
    ottieniXpStudente,
    ottieniBadgeStudente,
    ottieniObiettivoClasse,
    ottieniStudentiConAllerta,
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
    sintesiVocaleAutomatica,
    configGlobale,
    overrideLocale,
    haOverrideLocale,
    aggiornaOverrideLocale,
    azzeraOverrideLocale,
    salvaOverrideComeGlobale,
    leggiTesto,
    fermaLettura,
    sessioniConsecutiveDsa,
  } = useDsa();

  const formDomandaRef = useRef<HTMLElement | null>(null);
  const tabVerificaRef = useRef<HTMLButtonElement | null>(null);
  const tabRipassoRef = useRef<HTMLButtonElement | null>(null);

  const fermaLetturaRef = useRef(fermaLettura);
  const azzeraOverrideRef = useRef(azzeraOverrideLocale);

  useEffect(() => {
    fermaLetturaRef.current = fermaLettura;
    azzeraOverrideRef.current = azzeraOverrideLocale;
  }, [fermaLettura, azzeraOverrideLocale]);

  // Ripristina automaticamente il profilo globale DSA e ferma il TTS quando si lascia il quiz
  useEffect(() => {
    return () => {
      fermaLetturaRef.current();
      azzeraOverrideRef.current();
    };
  }, []);

  // Evita che eventuali override quiz restino attivi cambiando ruolo
  useEffect(() => {
    if (ruolo !== 'studente') {
      fermaLetturaRef.current();
      azzeraOverrideRef.current();
    }
  }, [ruolo]);

  // Stati Studente
  const [modalitaQuiz, setModalitaQuiz] = useState<ModalitaQuiz>('verifica');
  const [materiaFiltro, setMateriaFiltro] = useState<string>('Tutte');
  const [risposteInserite, setRisposteInserite] = useState<Record<string, string>>({});
  const [esitiDomande, setEsitiDomande] = useState<Record<string, EsitoValutazioneQuiz>>({});
  const [xpFeedbackPerDomanda, setXpFeedbackPerDomanda] = useState<Record<string, string>>({});
  const [avvisoSupportoMateria, setAvvisoSupportoMateria] = useState<string | null>(null);
  const [pannelloOverrideAperto, setPannelloOverrideAperto] = useState<boolean>(false);
  const [feedbackOverride, setFeedbackOverride] = useState<string>('');

  // Stati Docente: creazione / modifica / eliminazione quesiti
  const [idDomandaInModifica, setIdDomandaInModifica] = useState<string | null>(null);
  const [domandaInConfermaElimina, setDomandaInConfermaElimina] = useState<string | null>(null);
  const [nuovaMateria, setNuovaMateria] = useState<string>(materieAttive[0] ?? 'Scienze');
  const [nuovoTipo, setNuovoTipo] = useState<TipoDomanda>('chiusa');
  const [nuovoTesto, setNuovoTesto] = useState<string>('');
  const [opzioniDomanda, setOpzioniDomanda] = useState<string[]>(['', '', '']);
  const [indiceCorretto, setIndiceCorretto] = useState<number>(0);
  const [rispostaAttesa, setRispostaAttesa] = useState<string>('');
  const [valoreNumerico, setValoreNumerico] = useState<string>('');
  const [spiegazione, setSpiegazione] = useState<string>('');
  const [tolleranzaOrtografica, setTolleranzaOrtografica] = useState<boolean>(true);
  const [feedbackDocente, setFeedbackDocente] = useState<string>('');
  const [erroreDocente, setErroreDocente] = useState<string>('');

  const istitutoCorrenteId = istitutoAttivo?.id ?? 'ist-salvemini';

  // Sincronizza default e azzera stati pendenti al cambio istituto
  const [istitutoPrecedente, setIstitutoPrecedente] = useState(istitutoCorrenteId);
  if (istitutoPrecedente !== istitutoCorrenteId) {
    setIstitutoPrecedente(istitutoCorrenteId);
    const primaMateria = materieAttive[0] ?? 'Scienze';
    setNuovaMateria(primaMateria);
    setIdDomandaInModifica(null);
    setDomandaInConfermaElimina(null);
    setNuovoTipo('chiusa');
    setNuovoTesto('');
    setOpzioniDomanda(['', '', '']);
    setIndiceCorretto(0);
    setRispostaAttesa('');
    setValoreNumerico('');
    setSpiegazione('');
    setTolleranzaOrtografica(true);
    setFeedbackDocente('');
    setErroreDocente('');
    setMateriaFiltro('Tutte');
    setRisposteInserite({});
    setEsitiDomande({});
    setXpFeedbackPerDomanda({});
    setAvvisoSupportoMateria(null);
    setFeedbackOverride('');
  }

  const etichettaTipoDomanda = (tipo: TipoDomanda): string => {
    if (tipo === 'chiusa') return 'Scelta multipla';
    if (tipo === 'numerica') return 'Calcolo numerico';
    return 'Risposta aperta';
  };

  // =========================================================================
  // VISTA FAMIGLIA: MONITORAGGIO ESITI E MODALITÀ DI SVOLGIMENTO
  // =========================================================================
  if (ruolo === 'famiglia') {
    if (!figlioAttivo) {
      return (
        <div className="page-section">
          <section className="card" style={{ display: 'grid', gap: '8px' }}>
            <div>
              <span className="subject-tag">Area Famiglia · Riepilogo Quiz</span>
            </div>
            <h1 className="page-title">Nessuno studente collegato</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
              Associa il codice token fornito dalla scuola nella sezione Lezioni per consultare
              esercitazioni, verifiche e punteggi XP.
            </p>
          </section>
        </div>
      );
    }

    const nomeStudente = figlioAttivo.nome;
    const istitutoIdStudente = figlioAttivo.istitutoId;
    const xpFiglio = ottieniXpStudente(nomeStudente);

    const tentativiFiglio = storicoTentativi.filter(
      (t) =>
        normalizzaNome(t.studenteNome) === normalizzaNome(nomeStudente) &&
        (!t.istitutoId || t.istitutoId === istitutoIdStudente)
    );

    const risposteCorrette = tentativiFiglio.filter((t) => t.corretta).length;
    const percentualeCorrette =
      tentativiFiglio.length > 0
        ? Math.round((risposteCorrette / tentativiFiglio.length) * 100)
        : 0;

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
          <div style={{ display: 'grid', gap: '6px' }}>
            <div>
              <span className="subject-tag">Area Famiglia · Riepilogo Quiz</span>
            </div>
            <h1 className="page-title">Esercitazioni e Verifiche di {nomeStudente}</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
              Risposte corrette registrate: <strong>{risposteCorrette}</strong> su{' '}
              <strong>{tentativiFiglio.length}</strong> tentativi · Punteggio attuale:{' '}
              <strong className="mono-code">{xpFiglio} XP</strong>
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gap: '12px',
              gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            }}
          >
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                display: 'grid',
                gap: '4px',
              }}
            >
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--text-muted)',
                }}
              >
                Risposte corrette
              </span>
              <strong
                className="mono-code"
                style={{ fontSize: '1.4rem', color: 'var(--text-primary)' }}
              >
                {risposteCorrette} / {tentativiFiglio.length}
              </strong>
            </div>

            <div
              style={{
                padding: '14px 16px',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                display: 'grid',
                gap: '6px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--text-muted)',
                  }}
                >
                  Accuratezza
                </span>
                <strong
                  className="mono-code"
                  style={{ fontSize: '1.15rem', color: 'var(--accent-audio-text)' }}
                >
                  {percentualeCorrette}%
                </strong>
              </div>
              <div
                role="progressbar"
                aria-valuenow={percentualeCorrette}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Accuratezza risposte: ${percentualeCorrette}%`}
                style={{
                  height: '8px',
                  borderRadius: '999px',
                  backgroundColor: 'var(--bg-surface-2)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${percentualeCorrette}%`,
                    height: '100%',
                    backgroundColor: 'var(--accent-audio)',
                  }}
                />
              </div>
            </div>

            <div
              style={{
                padding: '14px 16px',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                display: 'grid',
                gap: '4px',
              }}
            >
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--text-muted)',
                }}
              >
                Punteggio attuale
              </span>
              <strong
                className="mono-code"
                style={{ fontSize: '1.4rem', color: 'var(--accent-primary-text)' }}
              >
                {xpFiglio} XP
              </strong>
            </div>
          </div>
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
              Storico Svolgimenti
            </h2>
            <span className="value-pill mono-code">{tentativiFiglio.length}</span>
          </div>

          {tentativiFiglio.length === 0 ? (
            <div
              style={{
                padding: '22px 16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px dashed var(--border-strong)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-secondary)',
                textAlign: 'center',
              }}
            >
              Nessun tentativo quiz disponibile al momento.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {tentativiFiglio.map((tent) => {
                const domandaRef = domandeQuiz.find((d) => d.id === tent.domandaId);
                return (
                  <article
                    key={tent.id}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 'var(--radius-lg)',
                      border: '1px solid var(--border-color)',
                      borderLeft: `4px solid ${
                        tent.corretta ? 'var(--accent-audio)' : 'var(--accent-warning-border)'
                      }`,
                      backgroundColor: 'var(--bg-primary)',
                      display: 'grid',
                      gap: '6px',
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
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '8px',
                          alignItems: 'center',
                        }}
                      >
                        <span className="subject-tag">{tent.materia}</span>
                        <span
                          className="user-badge"
                          style={{
                            fontWeight: 600,
                            fontSize: '0.82rem',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {tent.modalita === 'verifica' ? 'Verifica' : 'Ripasso libero'}
                        </span>
                        <span
                          className="mono-code"
                          style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}
                        >
                          {tent.dataOra}
                        </span>
                      </div>

                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '4px 12px',
                          borderRadius: '999px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          backgroundColor: tent.corretta
                            ? 'var(--accent-audio-soft)'
                            : 'var(--accent-warning-soft)',
                          border: `1px solid ${
                            tent.corretta
                              ? 'var(--accent-audio)'
                              : 'var(--accent-warning-border)'
                          }`,
                          color: tent.corretta
                            ? 'var(--accent-audio-text)'
                            : 'var(--accent-warning-text)',
                        }}
                      >
                        {tent.corretta
                          ? tent.correttaConTolleranza
                            ? 'Corretta (tolleranza ortografica)'
                            : 'Corretta'
                          : 'Da consolidare'}
                      </span>
                    </div>

                    {domandaRef && (
                      <p
                        style={{
                          margin: '2px 0 0',
                          fontSize: '0.95rem',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {domandaRef.testo}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // VISTA DOCENTE: CREAZIONE, MODIFICA, ELIMINAZIONE E ALLERTE PER STUDENTE
  // =========================================================================
  if (ruolo === 'docente') {
    const allerteAttive = ottieniStudentiConAllerta(istitutoCorrenteId);

    const materieDocenteDisponibili =
      materieAttive.length > 0
        ? materieAttive
        : ['Scienze', 'Matematica', 'Informatica', 'Italiano'];

    const opzioniMaterieForm = Array.from(
      new Set([...materieDocenteDisponibili, ...(nuovaMateria ? [nuovaMateria] : [])])
    );

    const materiaEffettiva = idDomandaInModifica
      ? nuovaMateria
      : materieDocenteDisponibili.includes(nuovaMateria)
        ? nuovaMateria
        : materieDocenteDisponibili[0];

    const resetFormDomanda = () => {
      setIdDomandaInModifica(null);
      setDomandaInConfermaElimina(null);
      setNuovaMateria(materieDocenteDisponibili[0]);
      setNuovoTipo('chiusa');
      setNuovoTesto('');
      setOpzioniDomanda(['', '', '']);
      setIndiceCorretto(0);
      setRispostaAttesa('');
      setValoreNumerico('');
      setSpiegazione('');
      setTolleranzaOrtografica(true);
      setErroreDocente('');
    };

    const avviaModificaDomanda = (dom: DomandaQuiz) => {
      setIdDomandaInModifica(dom.id);
      setDomandaInConfermaElimina(null);
      setNuovaMateria(dom.materia);
      setNuovoTipo(dom.tipo);
      setNuovoTesto(dom.testo);
      if (dom.opzioni && dom.opzioni.length > 0) {
        const clonate = [...dom.opzioni];
        while (clonate.length < 2) clonate.push('');
        setOpzioniDomanda(clonate);
        setIndiceCorretto(
          typeof dom.indiceCorretto === 'number'
            ? Math.min(Math.max(0, dom.indiceCorretto), clonate.length - 1)
            : 0
        );
      } else {
        setOpzioniDomanda(['', '', '']);
        setIndiceCorretto(0);
      }
      setRispostaAttesa(dom.rispostaAttesa ?? '');
      setValoreNumerico(
        typeof dom.valoreNumerico === 'number' ? String(dom.valoreNumerico) : ''
      );
      setSpiegazione(dom.spiegazione ?? '');
      setTolleranzaOrtografica(Boolean(dom.tolleranzaOrtografica));
      setFeedbackDocente('');
      setErroreDocente('');
      formDomandaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const aggiornaOpzione = (indice: number, valore: string) => {
      setOpzioniDomanda((prev) => prev.map((opz, idx) => (idx === indice ? valore : opz)));
    };

    const aggiungiCampoOpzione = () => {
      if (opzioniDomanda.length >= 6) return;
      setOpzioniDomanda((prev) => [...prev, '']);
    };

    const rimuoviCampoOpzione = (indice: number) => {
      if (opzioniDomanda.length <= 2) return;
      setOpzioniDomanda((prev) => prev.filter((_, idx) => idx !== indice));
      setIndiceCorretto((prev) => {
        if (prev === indice) return 0;
        if (prev > indice) return prev - 1;
        return prev;
      });
    };

    const gestisciSalvaDomanda = (evento: FormEvent) => {
      evento.preventDefault();
      setErroreDocente('');
      setFeedbackDocente('');

      const testoPulito = nuovoTesto.trim();
      const spiegazionePulita = spiegazione.trim();

      if (!testoPulito) {
        setErroreDocente('Inserisci il testo della domanda.');
        return;
      }

      if (nuovoTipo === 'chiusa') {
        const mappate = opzioniDomanda
          .map((testo, idxOriginale) => ({ testo: testo.trim(), idxOriginale }))
          .filter((item) => item.testo.length > 0);

        if (mappate.length < 2) {
          setErroreDocente('Inserisci almeno due opzioni di risposta per la domanda chiusa.');
          return;
        }

        const opzioniPulite = mappate.map((item) => item.testo);
        const indiceRimappato = mappate.findIndex((item) => item.idxOriginale === indiceCorretto);
        const indiceFinale = indiceRimappato >= 0 ? indiceRimappato : 0;

        if (idDomandaInModifica) {
          modificaDomandaQuiz(idDomandaInModifica, {
            materia: materiaEffettiva,
            tipo: 'chiusa',
            testo: testoPulito,
            opzioni: opzioniPulite,
            indiceCorretto: indiceFinale,
            rispostaAttesa: undefined,
            valoreNumerico: undefined,
            spiegazione: spiegazionePulita,
            tolleranzaOrtografica: false,
          });
        } else {
          aggiungiDomandaQuiz({
            materia: materiaEffettiva,
            tipo: 'chiusa',
            testo: testoPulito,
            opzioni: opzioniPulite,
            indiceCorretto: indiceFinale,
            spiegazione: spiegazionePulita,
            tolleranzaOrtografica: false,
          });
        }
      } else if (nuovoTipo === 'numerica') {
        const numeroParsed = Number(valoreNumerico.trim().replace(',', '.'));
        if (!valoreNumerico.trim() || !Number.isFinite(numeroParsed)) {
          setErroreDocente('Inserisci un valore numerico valido per la risposta corretta.');
          return;
        }

        if (idDomandaInModifica) {
          modificaDomandaQuiz(idDomandaInModifica, {
            materia: materiaEffettiva,
            tipo: 'numerica',
            testo: testoPulito,
            opzioni: undefined,
            indiceCorretto: undefined,
            rispostaAttesa: undefined,
            valoreNumerico: numeroParsed,
            spiegazione: spiegazionePulita,
            tolleranzaOrtografica: false,
          });
        } else {
          aggiungiDomandaQuiz({
            materia: materiaEffettiva,
            tipo: 'numerica',
            testo: testoPulito,
            valoreNumerico: numeroParsed,
            spiegazione: spiegazionePulita,
            tolleranzaOrtografica: false,
          });
        }
      } else {
        const rispostaPulita = rispostaAttesa.trim();
        if (!rispostaPulita) {
          setErroreDocente('Inserisci la risposta attesa per la domanda aperta.');
          return;
        }

        if (idDomandaInModifica) {
          modificaDomandaQuiz(idDomandaInModifica, {
            materia: materiaEffettiva,
            tipo: 'aperta',
            testo: testoPulito,
            opzioni: undefined,
            indiceCorretto: undefined,
            valoreNumerico: undefined,
            rispostaAttesa: rispostaPulita,
            spiegazione: spiegazionePulita,
            tolleranzaOrtografica,
          });
        } else {
          aggiungiDomandaQuiz({
            materia: materiaEffettiva,
            tipo: 'aperta',
            testo: testoPulito,
            rispostaAttesa: rispostaPulita,
            spiegazione: spiegazionePulita,
            tolleranzaOrtografica,
          });
        }
      }

      const eraModifica = Boolean(idDomandaInModifica);
      resetFormDomanda();
      setFeedbackDocente(
        eraModifica
          ? 'Domanda aggiornata nella banca quiz.'
          : 'Nuova domanda aggiunta alla banca quiz.'
      );
    };

    const gestisciEliminaDomanda = (dom: DomandaQuiz) => {
      eliminaDomandaQuiz(dom.id);
      setDomandaInConfermaElimina(null);
      if (idDomandaInModifica === dom.id) {
        resetFormDomanda();
      }
      setFeedbackDocente('Domanda eliminata dalla banca quiz.');
    };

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
            <div style={{ display: 'grid', gap: '6px', maxWidth: '640px' }}>
              <div>
                <span className="subject-tag">Area Docente · Valutazione Inclusiva</span>
              </div>
              <h1 className="page-title">Gestione Quiz e Supporto Difficoltà</h1>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
                Crea, modifica ed elimina quesiti a scelta multipla, risposta aperta con
                tolleranza ortografica oppure esercizi numerici con aiuti visivi.
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="score-badge mono-code">{domandeQuiz.length} quesiti</span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  minHeight: '38px',
                  padding: '5px 14px',
                  borderRadius: '999px',
                  fontFamily: 'Lexend, sans-serif',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  backgroundColor:
                    allerteAttive.length > 0
                      ? 'var(--accent-warning-soft)'
                      : 'var(--accent-audio-soft)',
                  border: `1px solid ${
                    allerteAttive.length > 0
                      ? 'var(--accent-warning-border)'
                      : 'var(--accent-audio)'
                  }`,
                  color:
                    allerteAttive.length > 0
                      ? 'var(--accent-warning-text)'
                      : 'var(--accent-audio-text)',
                }}
              >
                {allerteAttive.length > 0
                  ? `${allerteAttive.length} allerte attive`
                  : 'Nessuna allerta'}
              </span>
            </div>
          </div>

          {allerteAttive.length > 0 && (
            <div
              role="status"
              aria-live="polite"
              className="quiz-feedback warning"
              style={{
                marginTop: 0,
                display: 'grid',
                gap: '6px',
                borderLeft: '4px solid var(--accent-warning-border)',
              }}
            >
              <strong>Segnalazioni supporto didattico:</strong>
              {allerteAttive.map((allerta) => (
                <span key={`${allerta.studenteNome}-${allerta.materia}`}>
                  <strong>{allerta.studenteNome}</strong> · {allerta.erroriConsecutivi} errori
                  consecutivi in <strong>{allerta.materia}</strong> durante le verifiche. Puoi
                  inviare un suggerimento di ripasso alla famiglia dalla sezione Lezioni.
                </span>
              ))}
            </div>
          )}
        </section>

        <section
          ref={formDomandaRef}
          className="card"
          style={{
            display: 'grid',
            gap: '16px',
            boxShadow: idDomandaInModifica ? 'var(--shadow-md)' : 'var(--shadow-xs)',
            borderColor: idDomandaInModifica
              ? 'var(--accent-primary)'
              : 'var(--border-color)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              paddingBottom: '12px',
              borderBottom: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
                {idDomandaInModifica ? 'Modifica Quesito' : 'Aggiungi Nuovo Quesito'}
              </h2>
              {idDomandaInModifica && (
                <span className="subject-tag">Modalità modifica</span>
              )}
            </div>
            {idDomandaInModifica && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={resetFormDomanda}
              >
                Annulla modifica
              </button>
            )}
          </div>

          <form onSubmit={gestisciSalvaDomanda} style={{ display: 'grid', gap: '14px' }}>
            <div className="form-row-2">
              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="quiz-doc-materia" className="dsa-label">
                  Materia *
                </label>
                <select
                  id="quiz-doc-materia"
                  value={materiaEffettiva}
                  onChange={(e) => setNuovaMateria(e.target.value)}
                  className="form-select"
                >
                  {opzioniMaterieForm.map((mat) => (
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
                  className="form-select"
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
                className="form-textarea"
                style={{ minHeight: '80px' }}
              />
            </div>

            {nuovoTipo === 'chiusa' && (
              <div
                style={{
                  display: 'grid',
                  gap: '12px',
                  padding: '14px',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div
                  style={{
                    display: 'grid',
                    gap: '10px',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  }}
                >
                  {opzioniDomanda.map((opz, idx) => (
                    <div key={`campo-opz-${idx}`} style={{ display: 'grid', gap: '6px' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <label htmlFor={`quiz-opz-${idx}`} className="dsa-label">
                          Opzione {idx + 1} {idx < 2 ? '*' : '(opzionale)'}
                        </label>
                        {opzioniDomanda.length > 2 && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => rimuoviCampoOpzione(idx)}
                            aria-label={`Rimuovi opzione ${idx + 1}`}
                          >
                            Rimuovi
                          </button>
                        )}
                      </div>
                      <input
                        id={`quiz-opz-${idx}`}
                        type="text"
                        required={idx < 2}
                        value={opz}
                        onChange={(e) => aggiornaOpzione(idx, e.target.value)}
                        className="form-input"
                        style={{ backgroundColor: 'var(--bg-card)' }}
                      />
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '12px',
                    alignItems: 'flex-end',
                    paddingTop: '4px',
                    borderTop: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ display: 'grid', gap: '6px', minWidth: '220px', flex: '1 1 220px' }}>
                    <label htmlFor="quiz-indice-corretto" className="dsa-label">
                      Risposta corretta
                    </label>
                    <select
                      id="quiz-indice-corretto"
                      value={indiceCorretto}
                      onChange={(e) => setIndiceCorretto(Number(e.target.value))}
                      className="form-select"
                      style={{ backgroundColor: 'var(--bg-card)' }}
                    >
                      {opzioniDomanda.map((opz, idx) => (
                        <option key={`sel-opz-${idx}`} value={idx}>
                          Opzione {idx + 1}
                          {opz.trim() ? ` — ${opz.trim()}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {opzioniDomanda.length < 6 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={aggiungiCampoOpzione}
                    >
                      + Aggiungi opzione
                    </button>
                  )}
                </div>
              </div>
            )}

            {nuovoTipo === 'aperta' && (
              <div
                style={{
                  display: 'grid',
                  gap: '10px',
                  padding: '14px',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ display: 'grid', gap: '6px' }}>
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
                    className="form-input"
                    style={{ backgroundColor: 'var(--bg-card)' }}
                  />
                </div>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    minHeight: '44px',
                    cursor: 'pointer',
                    fontSize: '0.93rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={tolleranzaOrtografica}
                    onChange={(e) => setTolleranzaOrtografica(e.target.checked)}
                    style={{
                      width: '18px',
                      height: '18px',
                      accentColor: 'var(--accent-primary)',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  />
                  <span>
                    Attiva tolleranza ortografica (riconosce il concetto anche con piccoli errori
                    di scrittura)
                  </span>
                </label>
              </div>
            )}

            {nuovoTipo === 'numerica' && (
              <div
                style={{
                  display: 'grid',
                  gap: '6px',
                  padding: '14px',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ display: 'grid', gap: '6px', maxWidth: '280px' }}>
                  <label htmlFor="quiz-valore-numerico" className="dsa-label">
                    Valore numerico esatto *
                  </label>
                  <input
                    id="quiz-valore-numerico"
                    type="text"
                    inputMode="decimal"
                    required
                    value={valoreNumerico}
                    onChange={(e) => setValoreNumerico(e.target.value)}
                    placeholder="Es. 25 oppure 1,5"
                    className="form-input mono-code"
                    style={{ backgroundColor: 'var(--bg-card)' }}
                  />
                </div>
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
                className="form-input"
              />
            </div>

            {erroreDocente && (
              <div
                role="alert"
                className="quiz-feedback wrong"
                style={{ marginTop: 0, fontWeight: 600 }}
              >
                {erroreDocente}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <button type="submit" className="btn btn-primary">
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                  <polyline points="17 21 17 13 7 13 7 21" />
                  <polyline points="7 3 7 8 15 8" />
                </svg>
                <span>
                  {idDomandaInModifica ? 'Salva Modifiche' : 'Salva Domanda nel Quiz'}
                </span>
              </button>
            </div>
          </form>

          {feedbackDocente && (
            <div
              role="status"
              aria-live="polite"
              className="quiz-feedback correct"
              style={{ marginTop: 0, fontWeight: 600 }}
            >
              {feedbackDocente}
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
              Banca Quesiti Attiva ({domandeQuiz.length})
            </h2>
            <span className="value-pill mono-code">{domandeQuiz.length}</span>
          </div>

          {domandeQuiz.length === 0 ? (
            <div
              style={{
                padding: '22px 16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px dashed var(--border-strong)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-secondary)',
                textAlign: 'center',
              }}
            >
              Nessun quesito presente al momento.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              {domandeQuiz.map((dom) => {
                const isInModifica = idDomandaInModifica === dom.id;
                return (
                  <article
                    key={dom.id}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-lg)',
                      border: isInModifica
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-color)',
                      backgroundColor: isInModifica
                        ? 'var(--accent-primary-soft)'
                        : 'var(--bg-primary)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        alignItems: 'center',
                      }}
                    >
                      <span className="subject-tag">{dom.materia}</span>
                      <span
                        className="user-badge"
                        style={{
                          padding: '3px 10px',
                          borderRadius: '999px',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                        }}
                      >
                        {etichettaTipoDomanda(dom.tipo)}
                      </span>
                      {dom.tolleranzaOrtografica && (
                        <span className="score-badge">Tolleranza ortografica attiva</span>
                      )}
                      {isInModifica && (
                        <span className="keyword-pill">In modifica</span>
                      )}
                    </div>

                    <strong style={{ fontSize: '1.02rem', color: 'var(--text-primary)' }}>
                      {dom.testo}
                    </strong>

                    <div
                      style={{
                        fontSize: '0.9rem',
                        color: 'var(--text-secondary)',
                        padding: '8px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        display: 'grid',
                        gap: '4px',
                      }}
                    >
                      {dom.tipo === 'chiusa' && dom.opzioni && (
                        <span>
                          Risposta corretta:{' '}
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {dom.opzioni[dom.indiceCorretto ?? 0] ?? '—'}
                          </strong>{' '}
                          ({dom.opzioni.length} opzioni)
                        </span>
                      )}
                      {dom.tipo === 'aperta' && (
                        <span>
                          Risposta attesa:{' '}
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {dom.rispostaAttesa ?? '—'}
                          </strong>
                        </span>
                      )}
                      {dom.tipo === 'numerica' && (
                        <span>
                          Valore esatto:{' '}
                          <strong
                            className="mono-code"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {dom.valoreNumerico ?? '—'}
                          </strong>
                        </span>
                      )}
                      {dom.spiegazione && <span>Spiegazione: {dom.spiegazione}</span>}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        paddingTop: '4px',
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => avviaModificaDomanda(dom)}
                      >
                        Modifica
                      </button>

                      {domandaInConfermaElimina === dom.id ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => gestisciEliminaDomanda(dom)}
                          >
                            Conferma eliminazione
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => setDomandaInConfermaElimina(null)}
                          >
                            Annulla
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => setDomandaInConfermaElimina(dom.id)}
                        >
                          Elimina
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // VISTA STUDENTE: QUIZ INCLUSIVI, OVERRIDE DSA LOCALI E LINEA DEI NUMERI
  // =========================================================================
  const classeStudente =
    utente?.classe?.trim().toUpperCase() ||
    figlioAttivo?.classe?.trim().toUpperCase() ||
    '2A';
  const xpStudente = ottieniXpStudente(nomeUtente);
  const badgeStudente = ottieniBadgeStudente(nomeUtente);
  const obiettivoCooperativo = ottieniObiettivoClasse(istitutoCorrenteId, classeStudente);

  const materieDisponibili = Array.from(
    new Set(['Tutte', ...materieAttive, ...domandeQuiz.map((d) => d.materia)])
  );

  const materiaFiltroEffettiva = materieDisponibili.includes(materiaFiltro)
    ? materiaFiltro
    : 'Tutte';

  const domandeFiltrate = domandeQuiz.filter(
    (d) => materiaFiltroEffettiva === 'Tutte' || d.materia === materiaFiltroEffettiva
  );

  const domandeSuperateFiltrate = domandeFiltrate.filter((d) =>
    haSuperatoDomanda(d.id, nomeUtente)
  ).length;

  const numeroOverrideAttivi = overrideLocale ? Object.keys(overrideLocale).length : 0;

  const percentualeObiettivoClasse = obiettivoCooperativo
    ? Math.min(
        100,
        Math.round(
          (obiettivoCooperativo.puntiAttuali / obiettivoCooperativo.puntiObiettivo) * 100
        )
      )
    : 0;

  const impostaTemaLocale = (nuovoTema: TemaDsa) => {
    aggiornaOverrideLocale({
      tema: nuovoTema === configGlobale.tema ? undefined : nuovoTema,
    });
    setFeedbackOverride('');
  };

  const impostaBooleanoLocale = (
    chiave:
      | 'righelloAttivo'
      | 'supportoNumericoAttivo'
      | 'bordiAltoContrasto'
      | 'sintesiVocaleAutomatica',
    valore: boolean
  ) => {
    aggiornaOverrideLocale({
      [chiave]: valore === configGlobale[chiave] ? undefined : valore,
    });
    setFeedbackOverride('');
  };

  const impostaNumeroLocale = (
    chiave: 'dimensioneTesto' | 'spaziaturaLettere' | 'spaziaturaParole' | 'interlinea',
    valore: number
  ) => {
    const coincideConGlobale = Math.abs(valore - configGlobale[chiave]) < 0.001;
    aggiornaOverrideLocale({
      [chiave]: coincideConGlobale ? undefined : valore,
    });
    setFeedbackOverride('');
  };

  const gestisciSalvaOverrideGlobale = () => {
    salvaOverrideComeGlobale();
    setFeedbackOverride('Preferenze salvate nel profilo globale.');
  };

  const gestisciRipristinaProfiloGlobale = () => {
    azzeraOverrideLocale();
    setFeedbackOverride('Ripristinate le impostazioni globali.');
  };

  const cambiaModalitaQuiz = (nuovaModalita: ModalitaQuiz) => {
    setModalitaQuiz(nuovaModalita);
    if (nuovaModalita === 'ripasso') {
      setAvvisoSupportoMateria(null);
    }
  };

  const gestisciFrecceModalita = (
    evento: KeyboardEvent<HTMLButtonElement>,
    modalitaCorrente: ModalitaQuiz
  ) => {
    if (evento.key === 'ArrowLeft' || evento.key === 'ArrowRight') {
      evento.preventDefault();
      const prossima: ModalitaQuiz = modalitaCorrente === 'verifica' ? 'ripasso' : 'verifica';
      cambiaModalitaQuiz(prossima);
      if (prossima === 'verifica') {
        tabVerificaRef.current?.focus();
      } else {
        tabRipassoRef.current?.focus();
      }
    }
  };

  const aggiornaRisposta = (domandaId: string, valore: string) => {
    setRisposteInserite((prev) => ({
      ...prev,
      [domandaId]: valore,
    }));
    if (esitiDomande[domandaId]) {
      setEsitiDomande((prev) => {
        const copia = { ...prev };
        delete copia[domandaId];
        return copia;
      });
    }
    if (xpFeedbackPerDomanda[domandaId]) {
      setXpFeedbackPerDomanda((prev) => {
        const copia = { ...prev };
        delete copia[domandaId];
        return copia;
      });
    }
  };

  const gestisciVerificaRisposta = (domanda: DomandaQuiz) => {
    const rispostaAttuale = risposteInserite[domanda.id] ?? '';
    if (rispostaAttuale.trim().length === 0) return;

    const esito = valutaRispostaQuiz(domanda.id, rispostaAttuale);

    setEsitiDomande((prev) => ({
      ...prev,
      [domanda.id]: esito,
    }));

    const { allertaAttivata } = registraTentativoQuiz({
      istitutoId: istitutoCorrenteId,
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
        sessioniConsecutiveDsa >= 3 && !badgeStudente.includes('Esploratore Compensativo')
          ? 'Esploratore Compensativo'
          : undefined;

      const { xpAssegnati, badgeSbloccato } = assegnaXp(puntiGuadagnati, badgeNuovo, {
        studenteNome: nomeUtente,
        istitutoId: istitutoCorrenteId,
        classe: classeStudente,
        domandaId: domanda.id,
      });

      const messaggioXp =
        xpAssegnati > 0
          ? badgeSbloccato && badgeNuovo
            ? `+${xpAssegnati} XP guadagnati · Nuovo badge sbloccato: ${badgeNuovo}!`
            : `+${xpAssegnati} XP guadagnati!`
          : badgeSbloccato && badgeNuovo
            ? `Domanda già completata in precedenza (XP già assegnati) · Nuovo badge: ${badgeNuovo}!`
            : 'Domanda già completata in precedenza: gli XP per questo quesito sono già stati assegnati.';

      setXpFeedbackPerDomanda((prev) => ({
        ...prev,
        [domanda.id]: messaggioXp,
      }));
      if (avvisoSupportoMateria === domanda.materia) {
        setAvvisoSupportoMateria(null);
      }
    } else {
      setXpFeedbackPerDomanda((prev) => {
        const copia = { ...prev };
        delete copia[domanda.id];
        return copia;
      });
      if (modalitaQuiz === 'verifica' && allertaAttivata) {
        setAvvisoSupportoMateria(domanda.materia);
      }
    }

    if (sintesiVocaleAutomatica) {
      if (esito.spiegazione) {
        leggiTesto(esito.spiegazione, `quiz-spiegazione-${domanda.id}`);
      } else {
        const messaggioVocale = esito.corretta
          ? esito.correttaConTolleranza
            ? 'Risposta corretta! Concetto riconosciuto con tolleranza ortografica.'
            : 'Risposta corretta! Ottimo lavoro.'
          : 'Non ancora corretta. Riprova quando vuoi.';
        leggiTesto(messaggioVocale, `quiz-esito-${domanda.id}`);
      }
    }
  };

  const gestisciInvioDaTastiera = (
    evento: KeyboardEvent<HTMLInputElement>,
    domanda: DomandaQuiz,
    rispostaCorrente: string
  ) => {
    if (evento.key === 'Enter' && rispostaCorrente.trim().length > 0) {
      evento.preventDefault();
      gestisciVerificaRisposta(domanda);
    }
  };

  const avvisoPertinente =
    Boolean(avvisoSupportoMateria) &&
    (materiaFiltroEffettiva === 'Tutte' || avvisoSupportoMateria === materiaFiltroEffettiva);

  const mostraBannerSupporto =
    modalitaQuiz === 'verifica' &&
    (avvisoPertinente ||
      (materiaFiltroEffettiva !== 'Tutte' &&
        verificaAllertaErrori(materiaFiltroEffettiva, nomeUtente)));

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
          <div style={{ display: 'grid', gap: '6px' }}>
            <div>
              <span className="subject-tag">Allenamento e Verifiche Inclusive</span>
            </div>
            <h1 className="page-title">Quiz di Verifica e Ripasso</h1>
          </div>

          <div
            className="role-segmented"
            role="tablist"
            aria-label="Modalità di svolgimento quiz"
            style={{
              gridTemplateColumns: 'repeat(2, 1fr)',
              width: 'min(100%, 360px)',
            }}
          >
            <button
              ref={tabVerificaRef}
              type="button"
              role="tab"
              aria-selected={modalitaQuiz === 'verifica'}
              tabIndex={modalitaQuiz === 'verifica' ? 0 : -1}
              className={`role-pill ${modalitaQuiz === 'verifica' ? 'active' : ''}`}
              onClick={() => cambiaModalitaQuiz('verifica')}
              onKeyDown={(e) => gestisciFrecceModalita(e, 'verifica')}
              style={{ fontSize: '0.84rem', padding: '8px 10px' }}
            >
              Verifica (+20 XP)
            </button>

            <button
              ref={tabRipassoRef}
              type="button"
              role="tab"
              aria-selected={modalitaQuiz === 'ripasso'}
              tabIndex={modalitaQuiz === 'ripasso' ? 0 : -1}
              className={`role-pill ${modalitaQuiz === 'ripasso' ? 'active' : ''}`}
              onClick={() => cambiaModalitaQuiz('ripasso')}
              onKeyDown={(e) => gestisciFrecceModalita(e, 'ripasso')}
              style={{ fontSize: '0.84rem', padding: '8px 10px' }}
            >
              Ripasso Libero (+10 XP)
            </button>
          </div>
        </div>

        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
          {modalitaQuiz === 'verifica'
            ? 'In modalità Verifica i risultati vengono registrati per il docente. Ogni domanda assegna XP la prima volta che viene superata.'
            : 'In modalità Ripasso Libero puoi esercitarti senza pressione e senza segnalazioni di errore.'}
        </p>

        <div
          style={{
            padding: '14px 16px',
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--border-color)',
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
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <span className="score-badge mono-code">I tuoi XP: {xpStudente} XP</span>
              <span className="value-pill mono-code">
                Completate: {domandeSuperateFiltrate} / {domandeFiltrate.length}
              </span>
              {obiettivoCooperativo && (
                <span style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                  <strong>{obiettivoCooperativo.titolo}:</strong>{' '}
                  <span className="mono-code">
                    {obiettivoCooperativo.puntiAttuali} / {obiettivoCooperativo.puntiObiettivo} XP (
                    {percentualeObiettivoClasse}%)
                  </span>
                </span>
              )}
            </div>

            {badgeStudente.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {badgeStudente.map((badge) => (
                  <span key={badge} className="keyword-pill">
                    {badge}
                  </span>
                ))}
              </div>
            )}
          </div>

          {obiettivoCooperativo && (
            <div
              role="progressbar"
              aria-valuenow={percentualeObiettivoClasse}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Avanzamento sfida di classe: ${percentualeObiettivoClasse}%`}
              style={{
                height: '10px',
                borderRadius: '999px',
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${percentualeObiettivoClasse}%`,
                  height: '100%',
                  backgroundColor: 'var(--accent-primary)',
                  transition: 'width 0.25s ease',
                }}
              />
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            paddingTop: '4px',
          }}
        >
          <div
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
            role="group"
            aria-label="Filtra quiz per materia"
          >
            {materieDisponibili.map((mat) => (
              <button
                key={mat}
                type="button"
                className={`btn btn-sm ${materiaFiltroEffettiva === mat ? 'btn-primary' : 'btn-outline'}`}
                aria-pressed={materiaFiltroEffettiva === mat}
                onClick={() => setMateriaFiltro(mat)}
                style={{ borderRadius: '999px', padding: '6px 14px' }}
              >
                {mat}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              className={`btn btn-sm ${supportoNumericoAttivo ? 'btn-audio' : 'btn-outline'}`}
              aria-pressed={supportoNumericoAttivo}
              onClick={() =>
                impostaBooleanoLocale('supportoNumericoAttivo', !supportoNumericoAttivo)
              }
              style={{ borderRadius: '999px', padding: '6px 14px' }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="7" width="20" height="10" rx="2" />
                <line x1="6" y1="7" x2="6" y2="11" />
                <line x1="10" y1="7" x2="10" y2="13" />
                <line x1="14" y1="7" x2="14" y2="11" />
                <line x1="18" y1="7" x2="18" y2="13" />
              </svg>
              <span>
                {supportoNumericoAttivo
                  ? 'Nascondi linea dei numeri'
                  : 'Mostra linea dei numeri'}
              </span>
            </button>

            <button
              type="button"
              className={`btn btn-sm ${
                pannelloOverrideAperto || haOverrideLocale ? 'btn-primary' : 'btn-outline'
              }`}
              aria-expanded={pannelloOverrideAperto}
              aria-controls="pannello-override-dsa-quiz"
              onClick={() => setPannelloOverrideAperto((prev) => !prev)}
              style={{ borderRadius: '999px', padding: '6px 14px' }}
            >
              <span>
                {haOverrideLocale
                  ? `Adatta quiz (${numeroOverrideAttivi})`
                  : 'Adatta solo questo quiz'}
              </span>
            </button>
          </div>
        </div>

        {(haOverrideLocale || feedbackOverride) && !pannelloOverrideAperto && (
          <div
            role="status"
            aria-live="polite"
            style={{
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: haOverrideLocale
                ? 'var(--accent-primary-soft)'
                : 'var(--accent-audio-soft)',
              border: `1px solid ${
                haOverrideLocale ? 'var(--accent-primary)' : 'var(--accent-audio)'
              }`,
              color: haOverrideLocale
                ? 'var(--accent-primary-text)'
                : 'var(--accent-audio-text)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              fontSize: '0.88rem',
            }}
          >
            <span>
              {haOverrideLocale
                ? `Impostazioni temporanee attive solo per questo quiz (${numeroOverrideAttivi} modifiche rispetto al profilo globale).`
                : feedbackOverride}
            </span>
            {haOverrideLocale && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={gestisciRipristinaProfiloGlobale}
                >
                  Ripristina globale
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={gestisciSalvaOverrideGlobale}
                >
                  Salva come predefinito
                </button>
              </div>
            )}
          </div>
        )}

        {pannelloOverrideAperto && (
          <div
            id="pannello-override-dsa-quiz"
            style={{
              padding: '16px',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-strong)',
              display: 'grid',
              gap: '16px',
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
              <div style={{ display: 'grid', gap: '4px' }}>
                <strong style={{ fontSize: '0.98rem', color: 'var(--text-primary)' }}>
                  Personalizzazione temporanea DSA per questo quiz
                </strong>
                <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                  Le modifiche valgono solo finché resti in questa pagina e tornano al profilo
                  globale quando esci, a meno che tu non prema «Salva come predefinito».
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => setPannelloOverrideAperto(false)}
              >
                Chiudi pannello
              </button>
            </div>

            <div style={{ display: 'grid', gap: '8px' }}>
              <span className="dsa-label" style={{ fontSize: '0.88rem' }}>
                Sfondo a basso contrasto
              </span>
              <div className="form-row-3" role="group" aria-label="Tema temporaneo del quiz">
                {OPZIONI_TEMA_QUIZ.map((opzione) => {
                  const attivo = tema === opzione.id;
                  return (
                    <button
                      key={opzione.id}
                      type="button"
                      aria-pressed={attivo}
                      onClick={() => impostaTemaLocale(opzione.id)}
                      style={stileToggleOverride(attivo)}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: '20px',
                            height: '20px',
                            borderRadius: '6px',
                            backgroundColor: opzione.sfondo,
                            border: '1px solid rgba(15, 23, 42, 0.22)',
                            flexShrink: 0,
                          }}
                        />
                        <span>{opzione.etichetta}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '50%',
                          backgroundColor: opzione.accento,
                          flexShrink: 0,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gap: '10px',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              }}
            >
              <button
                type="button"
                aria-pressed={righelloAttivo}
                onClick={() => impostaBooleanoLocale('righelloAttivo', !righelloAttivo)}
                style={stileToggleOverride(righelloAttivo)}
              >
                <span>Righello digitale</span>
                <span className="mono-code">{righelloAttivo ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                aria-pressed={supportoNumericoAttivo}
                onClick={() =>
                  impostaBooleanoLocale('supportoNumericoAttivo', !supportoNumericoAttivo)
                }
                style={stileToggleOverride(supportoNumericoAttivo)}
              >
                <span>Linea dei numeri</span>
                <span className="mono-code">{supportoNumericoAttivo ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                aria-pressed={bordiAltoContrasto}
                onClick={() =>
                  impostaBooleanoLocale('bordiAltoContrasto', !bordiAltoContrasto)
                }
                style={stileToggleOverride(bordiAltoContrasto)}
              >
                <span>Bordi alto contrasto</span>
                <span className="mono-code">{bordiAltoContrasto ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                aria-pressed={sintesiVocaleAutomatica}
                onClick={() =>
                  impostaBooleanoLocale('sintesiVocaleAutomatica', !sintesiVocaleAutomatica)
                }
                style={stileToggleOverride(sintesiVocaleAutomatica)}
              >
                <span>Leggi esiti in automatico</span>
                <span className="mono-code">{sintesiVocaleAutomatica ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gap: '14px',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              }}
            >
              <label style={{ display: 'grid', gap: '6px' }}>
                <span
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.86rem',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>Dimensione testo</span>
                  <span className="mono-code">{dimensioneTesto.toFixed(1)}px</span>
                </span>
                <input
                  type="range"
                  min={15}
                  max={24}
                  step={0.5}
                  value={dimensioneTesto}
                  onChange={(e) => impostaNumeroLocale('dimensioneTesto', Number(e.target.value))}
                  style={{ accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                />
              </label>

              <label style={{ display: 'grid', gap: '6px' }}>
                <span
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.86rem',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>Spaziatura lettere</span>
                  <span className="mono-code">{spaziaturaLettere.toFixed(2)}em</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.4}
                  step={0.01}
                  value={spaziaturaLettere}
                  onChange={(e) =>
                    impostaNumeroLocale('spaziaturaLettere', Number(e.target.value))
                  }
                  style={{ accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                />
              </label>

              <label style={{ display: 'grid', gap: '6px' }}>
                <span
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.86rem',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>Spaziatura parole</span>
                  <span className="mono-code">{spaziaturaParole.toFixed(2)}em</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.02}
                  value={spaziaturaParole}
                  onChange={(e) =>
                    impostaNumeroLocale('spaziaturaParole', Number(e.target.value))
                  }
                  style={{ accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                />
              </label>

              <label style={{ display: 'grid', gap: '6px' }}>
                <span
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.86rem',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>Interlinea</span>
                  <span className="mono-code">{interlinea.toFixed(2)}</span>
                </span>
                <input
                  type="range"
                  min={1.0}
                  max={3.0}
                  step={0.05}
                  value={interlinea}
                  onChange={(e) => impostaNumeroLocale('interlinea', Number(e.target.value))}
                  style={{ accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                />
              </label>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                paddingTop: '12px',
                borderTop: '1px solid var(--border-color)',
              }}
            >
              <span
                role="status"
                aria-live="polite"
                style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}
              >
                {feedbackOverride ||
                  (haOverrideLocale
                    ? `${numeroOverrideAttivi} parametri temporanei diversi dal profilo globale.`
                    : 'Stai usando il tuo profilo globale.')}
              </span>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  disabled={!haOverrideLocale}
                  onClick={gestisciRipristinaProfiloGlobale}
                >
                  Ripristina profilo globale
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={!haOverrideLocale}
                  onClick={gestisciSalvaOverrideGlobale}
                >
                  Salva come predefinito
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {mostraBannerSupporto && (
        <section
          role="status"
          aria-live="polite"
          className="card quiz-feedback warning"
          style={{
            marginTop: 0,
            display: 'grid',
            gap: '10px',
            borderWidth: '2px',
            borderLeft: '6px solid var(--accent-warning-border)',
          }}
        >
          <strong>Piccola pausa di supporto:</strong>
          <p style={{ margin: 0 }}>
            Hai incontrato qualche difficoltà consecutiva in{' '}
            <strong>
              {avvisoPertinente ? avvisoSupportoMateria : materiaFiltroEffettiva}
            </strong>
            . Puoi passare al <strong>Ripasso Libero</strong> per provare senza pressione oppure
            ascoltare la spiegazione con la sintesi vocale.
          </p>
          <div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => cambiaModalitaQuiz('ripasso')}
            >
              Passa a Ripasso Libero
            </button>
          </div>
        </section>
      )}

      {domandeFiltrate.length === 0 ? (
        <section className="card">
          <div
            style={{
              padding: '24px 16px',
              borderRadius: 'var(--radius-lg)',
              border: '1px dashed var(--border-strong)',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-secondary)',
              textAlign: 'center',
            }}
          >
            Nessun quesito disponibile per la materia selezionata.
          </div>
        </section>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          {domandeFiltrate.map((domanda, indice) => {
            const rispostaCorrente = risposteInserite[domanda.id] ?? '';
            const esito = esitiDomande[domanda.id];
            const messaggioXp = xpFeedbackPerDomanda[domanda.id];
            const giaSuperata = haSuperatoDomanda(domanda.id, nomeUtente);
            const mostraAiutoMatematico =
              domanda.tipo === 'numerica' || domanda.materia.toLowerCase() === 'matematica';
            const scalaNumerica = calcolaScalaNumerica(domanda.valoreNumerico);

            return (
              <article
                key={domanda.id}
                className="card"
                style={{
                  display: 'grid',
                  gap: '16px',
                  boxShadow: 'var(--shadow-xs)',
                  borderColor: esito
                    ? esito.corretta
                      ? 'var(--accent-audio)'
                      : 'var(--accent-warning-border)'
                    : 'var(--border-color)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    paddingBottom: '10px',
                    borderBottom: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      alignItems: 'center',
                    }}
                  >
                    <span className="subject-tag">{domanda.materia}</span>
                    <span
                      className="user-badge"
                      style={{
                        padding: '3px 10px',
                        borderRadius: '999px',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                      }}
                    >
                      Domanda {indice + 1} · {etichettaTipoDomanda(domanda.tipo)}
                    </span>
                    {domanda.tolleranzaOrtografica && (
                      <span className="score-badge">Tolleranza ortografica attiva</span>
                    )}
                  </div>

                  {giaSuperata && (
                    <span
                      className="keyword-pill"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        backgroundColor: 'var(--accent-audio-soft)',
                        borderColor: 'var(--accent-audio)',
                        color: 'var(--accent-audio-text)',
                      }}
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>Superata</span>
                    </span>
                  )}
                </div>

                <TtsTextReader
                  idSorgente={`quiz-domanda-${domanda.id}`}
                  testo={domanda.testo}
                  mostraControllo={true}
                  etichettaAscolta="Ascolta domanda"
                />

                {mostraAiutoMatematico && (
                  <VisualMathSupport
                    key={`math-${domanda.id}`}
                    valoreIniziale={scalaNumerica.valoreIniziale}
                    minimo={scalaNumerica.minimo}
                    massimo={scalaNumerica.massimo}
                    passo={scalaNumerica.passo}
                    descrizione="Supporto visivo calcolo (linea dei numeri e blocchi):"
                  />
                )}

                {domanda.tipo === 'chiusa' && domanda.opzioni && (
                  <div
                    role="radiogroup"
                    aria-label={`Opzioni per domanda ${indice + 1}`}
                    className="quiz-options"
                  >
                    {domanda.opzioni.map((opzione, idxOpzione) => {
                      const selezionata = rispostaCorrente === String(idxOpzione);
                      const classeEsito =
                        esito && selezionata ? (esito.corretta ? 'correct' : 'wrong') : '';
                      return (
                        <button
                          key={`${domanda.id}-opz-${idxOpzione}`}
                          type="button"
                          role="radio"
                          aria-checked={selezionata}
                          className={`quiz-option ${selezionata ? 'selected' : ''} ${classeEsito}`.trim()}
                          onClick={() => aggiornaRisposta(domanda.id, String(idxOpzione))}
                        >
                          {opzione}
                        </button>
                      );
                    })}
                  </div>
                )}

                {domanda.tipo === 'aperta' && (
                  <div
                    style={{
                      display: 'grid',
                      gap: '10px',
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-lg)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <label htmlFor={`risposta-aperta-${domanda.id}`} className="dsa-label">
                      Scrivi oppure detta a voce la tua risposta:
                    </label>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '10px',
                        alignItems: 'center',
                      }}
                    >
                      <input
                        id={`risposta-aperta-${domanda.id}`}
                        type="text"
                        value={rispostaCorrente}
                        onChange={(e) => aggiornaRisposta(domanda.id, e.target.value)}
                        onKeyDown={(e) =>
                          gestisciInvioDaTastiera(e, domanda, rispostaCorrente)
                        }
                        placeholder="Digita o usa il microfono..."
                        className="form-input"
                        style={{
                          flex: '1 1 240px',
                          minWidth: 0,
                          backgroundColor: 'var(--bg-card)',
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
                  <div
                    style={{
                      display: 'grid',
                      gap: '10px',
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-lg)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <label htmlFor={`risposta-num-${domanda.id}`} className="dsa-label">
                      Inserisci il numero (anche con virgola o punto) oppure dettalo:
                    </label>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '10px',
                        alignItems: 'center',
                      }}
                    >
                      <input
                        id={`risposta-num-${domanda.id}`}
                        type="text"
                        inputMode="decimal"
                        value={rispostaCorrente}
                        onChange={(e) => aggiornaRisposta(domanda.id, e.target.value)}
                        onKeyDown={(e) =>
                          gestisciInvioDaTastiera(e, domanda, rispostaCorrente)
                        }
                        placeholder="Es. 25"
                        className="form-input mono-code"
                        style={{
                          width: '180px',
                          backgroundColor: 'var(--bg-card)',
                        }}
                      />
                      <VoiceDictationButton
                        etichetta="Detta numero"
                        onTrascrizione={(testoVocale) =>
                          aggiornaRisposta(domanda.id, estraiNumeroDaVoce(testoVocale))
                        }
                      />
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={rispostaCorrente.trim().length === 0}
                    onClick={() => gestisciVerificaRisposta(domanda)}
                  >
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Verifica risposta</span>
                  </button>
                </div>

                {esito && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`quiz-feedback ${esito.corretta ? 'correct' : 'warning'}`}
                    style={{
                      marginTop: 0,
                      display: 'grid',
                      gap: '10px',
                      borderWidth: '2px',
                    }}
                  >
                    <strong>
                      {esito.corretta
                        ? esito.correttaConTolleranza
                          ? 'Risposta corretta! (Concetto riconosciuto con tolleranza ortografica)'
                          : 'Risposta corretta! Ottimo lavoro.'
                        : 'Non ancora corretta — leggi la spiegazione qui sotto e riprova quando vuoi.'}
                    </strong>

                    {messaggioXp && (
                      <span style={{ fontSize: '0.92rem', fontWeight: 700 }}>{messaggioXp}</span>
                    )}

                    {esito.spiegazione && (
                      <TtsTextReader
                        idSorgente={`quiz-spiegazione-${domanda.id}`}
                        testo={esito.spiegazione}
                        mostraControllo={true}
                        etichettaAscolta="Ascolta spiegazione"
                      />
                    )}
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