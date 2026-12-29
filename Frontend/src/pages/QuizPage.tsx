import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { didatticaApi } from '../services/didatticaApi';
import { generaMateriaId, useDidattica } from '../context/DidatticaContext';
import type {
  ConsegnaQuiz,
  InputRispostaQuiz,
  ValutazioneRispostaDocenteInput,
} from '../context/DidatticaContext';
import { useDsa } from '../context/DsaContext';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import { VoiceDictationButton } from '../components/dsa-tools/VoiceDictationButton';
import { VisualMathSupport } from '../components/dsa-tools/VisualMathSupport';
import { SupportCalculator } from '../components/dsa-tools/SupportCalculator';
import type { ConfigurazioneStrumentiDsa } from '../data/quizOnboarding';
import type { DomandaQuiz, QuizDidattico, TipoDomanda } from '../types/models';
import {
  OPZIONI_TEMA_QUIZ,
  calcolaScalaNumerica,
  estraiNumeroDaVoce,
  etichettaTipoDomanda,
  stileToggleOverride,
} from '../utils/quizHelpers';

export interface QuizPageProps {
  materiaAttiva?: string;
  gruppoStudenteAttivo?: string;
  tabDocenteIniziale?: 'consegne' | 'quiz' | 'domande';
  onConsumaTabDocente?: () => void;
  onApriBadge?: () => void;
  onApriChatDocente?: () => void;
}

type FaseQuizStudente = 'lista' | 'svolgimento' | 'riepilogo' | 'confronto';
type TabDocenteQuiz = 'consegne' | 'quiz' | 'domande';

function normalizzaNome(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:!?()«»"’']/g, '')
    .replace(/\s+/g, ' ');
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

export function QuizPage({
  materiaAttiva,
  gruppoStudenteAttivo,
  tabDocenteIniziale,
  onConsumaTabDocente,
  onApriBadge,
  onApriChatDocente,
}: QuizPageProps = {}) {
  const { utente, ruolo, nomeUtente, istitutoAttivo, classeAttiva, materieAttive, figlioAttivo } =
    useAuth();

  const {
    gruppiClasse,
    domandeQuiz,
    quizDidattici,
    consegneQuiz,
    isMateriaLinguistica,
    ottieniQuizMateriaStudente,
    ottieniRiepilogoPreInvio,
    ottieniConfrontoConsegna,
    inviaConsegnaQuiz,
    sbloccaSpiegazioneRisposta,
    valutaConsegnaDocente,
    pubblicaQuiz,
    aggiornaConfigurazioneQuiz,
    aggiungiDomandaQuiz,
    modificaDomandaQuiz,
    eliminaDomandaQuiz,
    ottieniProgressoIndividuale,
    ottieniBadgeProfilo,
    ottieniStrumentiGlobaliStudente,
    ottieniOverrideStrumentiQuiz,
    aggiornaOverrideStrumentiQuiz,
    resetOverrideStrumentiQuiz,
    ottieniStrumentiEffettiviQuiz,
    aggiornaStrumentiGlobaliStudente,
    ottieniAllerteDocente,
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
    overrideLocale,
    haOverrideLocale,
    aggiornaOverrideLocale,
    azzeraOverrideLocale,
    salvaOverrideComeGlobale,
    fermaLettura,
    utilizziStrumenti,
    registraSessioneStudioConStrumenti,
  } = useDsa();

  const studenteId = utente?.id ?? 'stu-marco';
  const istitutoCorrenteId = istitutoAttivo?.id ?? 'ist-salvemini';
  const classeStudente = (
    gruppoStudenteAttivo ??
    classeAttiva ??
    utente?.classe ??
    figlioAttivo?.classe ??
    '2A'
  )
    .trim()
    .toUpperCase();

  const materiaCorrenteStudente = materiaAttiva ?? materieAttive[0] ?? 'Scienze';

  // ==================== STATI STUDENTE ====================
  const [faseStudente, setFaseStudente] = useState<FaseQuizStudente>('lista');
  const [quizApertoId, setQuizApertoId] = useState<string | null>(null);
  const [consegnaApertaId, setConsegnaApertaId] = useState<string | null>(null);
  const [risposteBozza, setRisposteBozza] = useState<Record<string, InputRispostaQuiz>>({});
  const [allerteUltime, setAllerteUltime] = useState<string[]>([]);
  const [pannelloOverrideAperto, setPannelloOverrideAperto] = useState<boolean>(false);
  const [feedbackOverride, setFeedbackOverride] = useState<string>('');
  const [spiegazioniAi, setSpiegazioniAi] = useState<
    Record<string, { testo: string; modalita: string; caricamento: boolean }>
  >({});

  // Reset alla lista quando lo studente cambia materia dalla sidebar
  const [materiaPrecedente, setMateriaPrecedente] = useState(materiaCorrenteStudente);
  if (ruolo === 'studente' && materiaPrecedente !== materiaCorrenteStudente) {
    setMateriaPrecedente(materiaCorrenteStudente);
    setFaseStudente('lista');
    setQuizApertoId(null);
    setConsegnaApertaId(null);
    setRisposteBozza({});
    setAllerteUltime([]);
    setPannelloOverrideAperto(false);
    setFeedbackOverride('');
    setSpiegazioniAi({});
  }

  // ==================== STATI DOCENTE ====================
  const [tabDocente, setTabDocente] = useState<TabDocenteQuiz>(
    tabDocenteIniziale ?? 'consegne'
  );
  const [consegnaInRevisioneId, setConsegnaInRevisioneId] = useState<string | null>(null);
  const [bozzaValutazioni, setBozzaValutazioni] = useState<
    Record<string, { punteggio: string; feedback: string; azione?: 'conferma' | 'revisiona' }>
  >({});
  const [feedbackRevisione, setFeedbackRevisione] = useState<string>('');

  // Nuovo Quiz Docente
  const [titoloNuovoQuiz, setTitoloNuovoQuiz] = useState('');
  const [argomentoNuovoQuiz, setArgomentoNuovoQuiz] = useState('');
  const [materiaNuovoQuiz, setMateriaNuovoQuiz] = useState(materieAttive[0] ?? 'Scienze');
  const [classeNuovoQuiz, setClasseNuovoQuiz] = useState('2A');
  const [accumuloRipetizioneNuovo, setAccumuloRipetizioneNuovo] = useState(false);
  const [condividiInArchivioNuovo, setCondividiInArchivioNuovo] = useState(true);
  const [sogliaAllertaNuova, setSogliaAllertaNuova] = useState(3);
  const [domandeSelezionateIds, setDomandeSelezionateIds] = useState<string[]>([]);
  const [feedbackNuovoQuiz, setFeedbackNuovoQuiz] = useState('');

  // CRUD Banca Quesiti Docente
  const formDomandaRef = useRef<HTMLElement | null>(null);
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

  const [tabDocentePrecedente, setTabDocentePrecedente] = useState(tabDocenteIniziale);
  if (tabDocenteIniziale && tabDocenteIniziale !== tabDocentePrecedente && ruolo === 'docente') {
    setTabDocentePrecedente(tabDocenteIniziale);
    setTabDocente(tabDocenteIniziale);
  }

  useEffect(() => {
    if (tabDocenteIniziale && ruolo === 'docente') {
      onConsumaTabDocente?.();
    }
  }, [tabDocenteIniziale, ruolo, onConsumaTabDocente]);

  // =========================================================================
  // VISTA FAMIGLIA: RIEPILOGO CONSEGNE DEL FIGLIO
  // =========================================================================
  if (ruolo === 'famiglia') {
    if (!figlioAttivo) {
      return (
        <div className="page-section">
          <section className="card">
            <span className="subject-tag">Area Famiglia · Riepilogo Quiz</span>
            <h1 className="page-title" style={{ marginTop: '6px' }}>
              Nessuno studente collegato
            </h1>
            <p className="card-meta">
              Collega il token scolastico dalla sezione Progressi per visualizzare quiz ed esiti.
            </p>
          </section>
        </div>
      );
    }

    const consegneFiglio = consegneQuiz.filter(
      (c) =>
        c.studenteId === figlioAttivo.id ||
        normalizzaNome(c.studenteNome) === normalizzaNome(figlioAttivo.nome)
    );

    const totalePunti = consegneFiglio.reduce((s, c) => s + c.puntiAssegnati, 0);

    return (
      <div className="page-section">
        <section className="card" style={{ display: 'grid', gap: '8px' }}>
          <span className="subject-tag">Area Famiglia · Riepilogo Quiz</span>
          <h1 className="page-title">Quiz svolti da {figlioAttivo.nome}</h1>
          <p className="card-meta" style={{ margin: 0 }}>
            Consegne registrate: <strong>{consegneFiglio.length}</strong> · Punti accumulati:{' '}
            <strong className="mono-num">{totalePunti}</strong>
          </p>
        </section>

        <section className="card" style={{ display: 'grid', gap: '10px' }}>
          {consegneFiglio.length === 0 ? (
            <p className="card-meta" style={{ margin: 0 }}>
              Nessuna consegna registrata finora.
            </p>
          ) : (
            consegneFiglio.map((c) => {
              const q = quizDidattici.find((item) => item.id === c.quizId);
              const score = c.punteggioDocenteTotale ?? c.punteggioAutoChiuse;
              return (
                <article
                  key={c.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div>
                    <strong>{q?.titolo ?? c.materia}</strong> · {c.materia} · Tentativo n°{' '}
                    {c.numeroTentativo}
                    <div className="card-meta">{formattaDataBreve(c.dataInvio)}</div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <span className="value-pill mono-num">
                      {score}/{c.punteggioMassimoTotale} pt
                    </span>
                    <span className="subject-tag">
                      {c.stato === 'revisionato_docente'
                        ? 'Revisionato dal docente'
                        : 'In attesa revisione'}
                    </span>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // VISTA DOCENTE: CONSEGNE DA REVISIONARE, PUBBLICAZIONE QUIZ, BANCA QUESITI
  // =========================================================================
  if (ruolo === 'docente') {
    const docId = utente?.id ?? 'doc-1';
    const materieDocente =
      materieAttive.length > 0
        ? materieAttive
        : ['Scienze', 'Matematica', 'Italiano', 'Inglese'];

    const quizDocente = quizDidattici.filter(
      (q) =>
        (!q.istitutoId || q.istitutoId === istitutoCorrenteId) &&
        (!q.docenteId || q.docenteId === docId)
    );

    const idsQuizDocente = new Set(quizDocente.map((q) => q.id));
    const consegneDocente = consegneQuiz.filter((c) => idsQuizDocente.has(c.quizId));
    const consegneInAttesa = consegneDocente.filter(
      (c) => c.stato === 'inviato_in_attesa'
    ).length;
    const allerteDocente = ottieniAllerteDocente(docId, istitutoCorrenteId);

    const classiDisponibili = Array.from(
      new Set([
        '2A',
        ...gruppiClasse
          .filter((g) => g.istitutoId === istitutoCorrenteId)
          .map((g) => g.nome),
      ])
    );

    const apriRevisioneConsegna = (consegna: ConsegnaQuiz) => {
      setConsegnaInRevisioneId(consegna.id);
      setFeedbackRevisione('');
      const mappa: Record<
        string,
        { punteggio: string; feedback: string; azione?: 'conferma' | 'revisiona' }
      > = {};
      for (const r of consegna.risposte) {
        const valoreDefault =
          r.punteggioFinale ?? r.punteggioAutomatico ?? (r.tipo === 'aperta' ? 0 : 0);
        mappa[r.domandaId] = {
          punteggio: String(valoreDefault),
          feedback: r.feedbackDocente ?? '',
          azione: r.tipo !== 'aperta' ? 'conferma' : undefined,
        };
      }
      setBozzaValutazioni(mappa);
    };

    const salvaRevisioneConsegna = (consegna: ConsegnaQuiz) => {
      const valutazioni: ValutazioneRispostaDocenteInput[] = consegna.risposte.map((r) => {
        const bozza = bozzaValutazioni[r.domandaId];
        const parsed = Number((bozza?.punteggio ?? '0').replace(',', '.'));
        const punteggio = Number.isFinite(parsed)
          ? Math.max(0, Math.min(r.punteggioMax, parsed))
          : 0;
        const azione =
          r.tipo !== 'aperta'
            ? punteggio === (r.punteggioAutomatico ?? 0)
              ? 'conferma'
              : 'revisiona'
            : undefined;
        return {
          domandaId: r.domandaId,
          punteggioFinale: punteggio,
          feedbackDocente: bozza?.feedback,
          azione,
        };
      });

      valutaConsegnaDocente(consegna.id, valutazioni);
      setFeedbackRevisione(
        `Valutazione salvata per ${consegna.studenteNome} (tentativo n° ${consegna.numeroTentativo}).`
      );
      setConsegnaInRevisioneId(null);
    };

    const gestisciPubblicaNuovoQuiz = (e: FormEvent) => {
      e.preventDefault();
      const titolo = titoloNuovoQuiz.trim();
      const argomento = argomentoNuovoQuiz.trim() || titolo;
      if (!titolo) return;

      const domandeScelte = domandeQuiz.filter((d) =>
        domandeSelezionateIds.includes(d.id)
      );
      if (domandeScelte.length === 0) {
        setFeedbackNuovoQuiz('Seleziona almeno una domanda per pubblicare il quiz.');
        return;
      }

      const creato = pubblicaQuiz({
        istitutoId: istitutoCorrenteId,
        classeId: classeNuovoQuiz,
        materia: materiaNuovoQuiz,
        docenteId: docId,
        docenteNome: nomeUtente,
        titolo,
        argomento,
        domande: domandeScelte,
        pubblico: condividiInArchivioNuovo,
        pubblicato: true,
        isCompitoInClasse: false,
        accumuloPuntiRipetizione: accumuloRipetizioneNuovo,
        sogliaErroriAllerta: Math.max(1, sogliaAllertaNuova),
      });

      if (creato) {
        setTitoloNuovoQuiz('');
        setArgomentoNuovoQuiz('');
        setDomandeSelezionateIds([]);
        setAccumuloRipetizioneNuovo(false);
        setCondividiInArchivioNuovo(true);
        setSogliaAllertaNuova(3);
        setFeedbackNuovoQuiz(
          `Quiz "${creato.titolo}" pubblicato per ${creato.classeId} (${creato.materia}). ${
            creato.accumuloPuntiRipetizione
              ? 'Accumulo punti abilitato anche nei tentativi Ripassa.'
              : 'Punti assegnati solo al 1° completamento.'
          }`
        );
      }
    };

    const resetFormDomanda = () => {
      setIdDomandaInModifica(null);
      setDomandaInConfermaElimina(null);
      setNuovaMateria(materieDocente[0]);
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
        setIndiceCorretto(dom.indiceCorretto ?? 0);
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
          setErroreDocente('Inserisci almeno due opzioni.');
          return;
        }
        const opzioniPulite = mappate.map((i) => i.testo);
        const idxRimappato = mappate.findIndex((i) => i.idxOriginale === indiceCorretto);
        const payload = {
          materia: nuovaMateria,
          tipo: 'chiusa' as const,
          testo: testoPulito,
          opzioni: opzioniPulite,
          indiceCorretto: idxRimappato >= 0 ? idxRimappato : 0,
          rispostaAttesa: undefined,
          valoreNumerico: undefined,
          spiegazione: spiegazionePulita,
          tolleranzaOrtografica: false,
        };
        if (idDomandaInModifica) {
          modificaDomandaQuiz(idDomandaInModifica, payload);
        } else {
          aggiungiDomandaQuiz(payload);
        }
      } else if (nuovoTipo === 'numerica') {
        const parsed = Number(valoreNumerico.trim().replace(',', '.'));
        if (!Number.isFinite(parsed)) {
          setErroreDocente('Inserisci un numero valido.');
          return;
        }
        const payload = {
          materia: nuovaMateria,
          tipo: 'numerica' as const,
          testo: testoPulito,
          opzioni: undefined,
          indiceCorretto: undefined,
          rispostaAttesa: undefined,
          valoreNumerico: parsed,
          spiegazione: spiegazionePulita,
          tolleranzaOrtografica: false,
        };
        if (idDomandaInModifica) {
          modificaDomandaQuiz(idDomandaInModifica, payload);
        } else {
          aggiungiDomandaQuiz(payload);
        }
      } else {
        const rispostaPulita = rispostaAttesa.trim();
        if (!rispostaPulita) {
          setErroreDocente('Inserisci la risposta modello di riferimento.');
          return;
        }
        const payload = {
          materia: nuovaMateria,
          tipo: 'aperta' as const,
          testo: testoPulito,
          opzioni: undefined,
          indiceCorretto: undefined,
          valoreNumerico: undefined,
          rispostaAttesa: rispostaPulita,
          spiegazione: spiegazionePulita,
          tolleranzaOrtografica,
        };
        if (idDomandaInModifica) {
          modificaDomandaQuiz(idDomandaInModifica, payload);
        } else {
          aggiungiDomandaQuiz(payload);
        }
      }

      const eraMod = Boolean(idDomandaInModifica);
      resetFormDomanda();
      setFeedbackDocente(eraMod ? 'Domanda aggiornata.' : 'Nuova domanda salvata.');
    };

    const domandePerNuovoQuiz = domandeQuiz.filter(
      (d) => generaMateriaId(d.materia) === generaMateriaId(materiaNuovoQuiz)
    );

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
              <span className="subject-tag">Area Docente · Quiz &amp; Valutazione</span>
              <h1 className="page-title">Gestione Quiz, Consegne e Revisioni</h1>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                Conferma o revisiona i punteggi delle domande chiuse, valuta esclusivamente le
                domande aperte e configura l&apos;accumulo punti sui ripassi e la soglia N di
                allerta errori.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <span className="score-badge mono-num">
                {consegneInAttesa} da revisionare
              </span>
              {allerteDocente.length > 0 && (
                <span
                  className="value-pill mono-num"
                  style={{
                    backgroundColor: 'var(--accent-warning-soft)',
                    borderColor: 'var(--accent-warning-border)',
                    color: 'var(--accent-warning-text)',
                  }}
                >
                  {allerteDocente.length} allerte
                </span>
              )}
            </div>
          </div>

          <div
            className="role-segmented"
            role="tablist"
            aria-label="Sezioni gestione quiz docente"
            style={{ gridTemplateColumns: 'repeat(3, 1fr)', width: 'min(100%, 560px)' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={tabDocente === 'consegne'}
              className={`role-pill ${tabDocente === 'consegne' ? 'active' : ''}`}
              onClick={() => setTabDocente('consegne')}
            >
              Consegne ({consegneDocente.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tabDocente === 'quiz'}
              className={`role-pill ${tabDocente === 'quiz' ? 'active' : ''}`}
              onClick={() => setTabDocente('quiz')}
            >
              Quiz ({quizDocente.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tabDocente === 'domande'}
              className={`role-pill ${tabDocente === 'domande' ? 'active' : ''}`}
              onClick={() => setTabDocente('domande')}
            >
              Banca Quesiti ({domandeQuiz.length})
            </button>
          </div>
        </section>

        {/* TAB 1: CONSEGNE DA REVISIONARE */}
        {tabDocente === 'consegne' && (
          <section className="card" style={{ display: 'grid', gap: '14px' }}>
            <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
              Consegne degli studenti
            </h2>

            {feedbackRevisione && (
              <div role="status" className="quiz-feedback correct" style={{ marginTop: 0 }}>
                {feedbackRevisione}
              </div>
            )}

            {consegneDocente.length === 0 ? (
              <p className="card-meta" style={{ margin: 0 }}>
                Nessuna consegna ricevuta per i tuoi quiz.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '12px' }}>
                {consegneDocente.map((consegna) => {
                  const quiz = quizDidattici.find((q) => q.id === consegna.quizId);
                  const inRevisione = consegnaInRevisioneId === consegna.id;
                  const scoreFinale =
                    consegna.punteggioDocenteTotale ?? consegna.punteggioAutoChiuse;

                  return (
                    <article
                      key={consegna.id}
                      style={{
                        padding: '16px',
                        borderRadius: 'var(--radius-lg)',
                        border: inRevisione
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
                        <div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                            <span className="subject-tag">{consegna.materia}</span>
                            <strong>{consegna.studenteNome}</strong>
                            <span className="card-meta">
                              {quiz?.titolo ?? 'Quiz'} · Tentativo n° {consegna.numeroTentativo}
                              {consegna.isRipasso ? ' (Ripasso)' : ''}
                            </span>
                          </div>
                          <span className="card-meta">{formattaDataBreve(consegna.dataInvio)}</span>
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                          <span className="value-pill mono-num">
                            {scoreFinale}/{consegna.punteggioMassimoTotale} pt
                          </span>
                          <span
                            className="subject-tag"
                            style={
                              consegna.stato === 'inviato_in_attesa'
                                ? {
                                    backgroundColor: 'var(--accent-warning-soft)',
                                    borderColor: 'var(--accent-warning-border)',
                                    color: 'var(--accent-warning-text)',
                                  }
                                : {
                                    backgroundColor: 'var(--accent-audio-soft)',
                                    borderColor: 'var(--accent-audio)',
                                    color: 'var(--accent-audio-text)',
                                  }
                            }
                          >
                            {consegna.stato === 'inviato_in_attesa'
                              ? 'In attesa revisione'
                              : 'Revisionato'}
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() =>
                              inRevisione
                                ? setConsegnaInRevisioneId(null)
                                : apriRevisioneConsegna(consegna)
                            }
                          >
                            {inRevisione ? 'Chiudi' : 'Valuta / Revisiona'}
                          </button>
                        </div>
                      </div>

                      {inRevisione && quiz && (
                        <div style={{ display: 'grid', gap: '12px', paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
                          {quiz.domande.map((domanda, idx) => {
                            const risp = consegna.risposte.find(
                              (r) => r.domandaId === domanda.id
                            );
                            if (!risp) return null;
                            const bozza = bozzaValutazioni[domanda.id] ?? {
                              punteggio: String(
                                risp.punteggioFinale ?? risp.punteggioAutomatico ?? 0
                              ),
                              feedback: risp.feedbackDocente ?? '',
                            };
                            const testoRispostaStudente =
                              domanda.tipo === 'chiusa'
                                ? typeof risp.indiceSelezionato === 'number'
                                  ? (domanda.opzioni?.[risp.indiceSelezionato] ?? '—')
                                  : 'Nessuna risposta'
                                : (risp.testoRisposta || 'Nessuna risposta');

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
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                                  <span className="value-pill">Domanda {idx + 1}</span>
                                  <span className="card-meta">{etichettaTipoDomanda(domanda.tipo)}</span>
                                  {domanda.tipo !== 'aperta' && (
                                    <span className="card-meta">
                                      Punteggio automatico provvisorio:{' '}
                                      <strong>
                                        {risp.punteggioAutomatico ?? 0}/{risp.punteggioMax}
                                      </strong>
                                    </span>
                                  )}
                                </div>

                                <strong>{domanda.testo}</strong>
                                <div style={{ fontSize: '0.9rem' }}>
                                  Risposta studente: <strong>{testoRispostaStudente}</strong>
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
                                    Nota tolleranza ortografica: {risp.avvisoOrtografico}
                                  </div>
                                )}

                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-end' }}>
                                  <label style={{ display: 'grid', gap: '4px', width: '140px' }}>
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
                                          },
                                        }))
                                      }
                                    />
                                  </label>

                                  <label style={{ display: 'grid', gap: '4px', flex: '1 1 260px' }}>
                                    <span className="card-meta">Feedback per lo studente</span>
                                    <input
                                      type="text"
                                      className="form-input"
                                      placeholder={
                                        domanda.tipo === 'aperta'
                                          ? 'Inserisci commento sulla risposta aperta...'
                                          : 'Commento opzionale sulla conferma/revisione...'
                                      }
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

                          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn btn-outline"
                              onClick={() => setConsegnaInRevisioneId(null)}
                            >
                              Annulla
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => salvaRevisioneConsegna(consegna)}
                            >
                              Conferma e salva valutazione
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: PUBBLICA & CONFIGURA QUIZ */}
        {tabDocente === 'quiz' && (
          <>
            <section className="card" style={{ display: 'grid', gap: '14px' }}>
              <h2 style={{ margin: 0, fontSize: '1.16rem' }}>Pubblica nuovo quiz</h2>
              <form onSubmit={gestisciPubblicaNuovoQuiz} style={{ display: 'grid', gap: '12px' }}>
                <div className="form-row-2">
                  <label style={{ display: 'grid', gap: '6px' }}>
                    <span className="dsa-label">Titolo del quiz *</span>
                    <input
                      type="text"
                      required
                      className="form-input"
                      placeholder="Es. L'apparato respiratorio"
                      value={titoloNuovoQuiz}
                      onChange={(e) => setTitoloNuovoQuiz(e.target.value)}
                    />
                  </label>
                  <label style={{ display: 'grid', gap: '6px' }}>
                    <span className="dsa-label">Argomento (usato negli avvisi)</span>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Es. Respirazione"
                      value={argomentoNuovoQuiz}
                      onChange={(e) => setArgomentoNuovoQuiz(e.target.value)}
                    />
                  </label>
                </div>

                <div className="form-row-3">
                  <label style={{ display: 'grid', gap: '6px' }}>
                    <span className="dsa-label">Materia</span>
                    <select
                      className="form-select"
                      value={materiaNuovoQuiz}
                      onChange={(e) => {
                        setMateriaNuovoQuiz(e.target.value);
                        setDomandeSelezionateIds([]);
                      }}
                    >
                      {materieDocente.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: 'grid', gap: '6px' }}>
                    <span className="dsa-label">Classe</span>
                    <select
                      className="form-select"
                      value={classeNuovoQuiz}
                      onChange={(e) => setClasseNuovoQuiz(e.target.value)}
                    >
                      {classiDisponibili.map((cl) => (
                        <option key={cl} value={cl}>
                          {cl}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: 'grid', gap: '6px' }}>
                    <span className="dsa-label">Soglia errori allerta (N)</span>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      className="form-input mono-num"
                      value={sogliaAllertaNuova}
                      onChange={(e) =>
                        setSogliaAllertaNuova(Math.max(1, Number(e.target.value) || 3))
                      }
                    />
                  </label>
                </div>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    cursor: 'pointer',
                    fontSize: '0.92rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={accumuloRipetizioneNuovo}
                    onChange={(e) => setAccumuloRipetizioneNuovo(e.target.checked)}
                    style={{ width: '18px', height: '18px', accentColor: 'var(--accent-primary)' }}
                  />
                  <span>
                    Consenti l&apos;accumulo punti anche nei tentativi successivi / Ripassa
                    (se disattivato, i punti vengono assegnati solo al 1° completamento)
                  </span>
                </label>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    cursor: 'pointer',
                    fontSize: '0.92rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={condividiInArchivioNuovo}
                    onChange={(e) => setCondividiInArchivioNuovo(e.target.checked)}
                    style={{ width: '18px', height: '18px', accentColor: 'var(--accent-primary)' }}
                  />
                  <span>
                    Condividi anche nell&apos;Archivio Pubblico (visibile come solo ripasso
                    a tutti gli studenti della piattaforma)
                  </span>
                </label>

                <div style={{ display: 'grid', gap: '8px' }}>
                  <span className="dsa-label">
                    Seleziona le domande di {materiaNuovoQuiz} ({domandeSelezionateIds.length}{' '}
                    selezionate)
                  </span>
                  {domandePerNuovoQuiz.length === 0 ? (
                    <span className="card-meta">
                      Nessuna domanda presente per {materiaNuovoQuiz}. Aggiungila dal tab Banca
                      Quesiti.
                    </span>
                  ) : (
                    <div style={{ display: 'grid', gap: '6px' }}>
                      {domandePerNuovoQuiz.map((d) => {
                        const checked = domandeSelezionateIds.includes(d.id);
                        return (
                          <label
                            key={d.id}
                            style={{
                              display: 'flex',
                              gap: '10px',
                              alignItems: 'center',
                              padding: '8px 12px',
                              borderRadius: 'var(--radius-sm)',
                              border: '1px solid var(--border-color)',
                              backgroundColor: checked
                                ? 'var(--accent-primary-soft)'
                                : 'var(--bg-primary)',
                              cursor: 'pointer',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setDomandeSelezionateIds((prev) =>
                                  e.target.checked
                                    ? [...prev, d.id]
                                    : prev.filter((id) => id !== d.id)
                                )
                              }
                            />
                            <span style={{ fontSize: '0.9rem' }}>
                              <strong>{d.testo}</strong>{' '}
                              <span className="card-meta">({etichettaTipoDomanda(d.tipo)})</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: 'fit-content' }}>
                  Pubblica Quiz
                </button>

                {feedbackNuovoQuiz && (
                  <div role="status" className="quiz-feedback correct" style={{ marginTop: 0 }}>
                    {feedbackNuovoQuiz}
                  </div>
                )}
              </form>
            </section>

            <section className="card" style={{ display: 'grid', gap: '12px' }}>
              <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
                Quiz pubblicati ({quizDocente.length})
              </h2>
              <div style={{ display: 'grid', gap: '10px' }}>
                {quizDocente.map((quiz) => (
                  <article
                    key={quiz.id}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
                      <div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                          <span className="subject-tag">{quiz.materia}</span>
                          <strong>{quiz.titolo}</strong>
                          <span className="card-meta">
                            Classe {quiz.classeId ?? '2A'} · {quiz.domande.length} domande
                          </span>
                        </div>
                        <span className="card-meta">
                          Argomento: {quiz.argomento ?? quiz.titolo}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
                        <input
                          type="checkbox"
                          checked={quiz.pubblico}
                          onChange={(e) =>
                            aggiornaConfigurazioneQuiz(quiz.id, {
                              pubblico: e.target.checked,
                            })
                          }
                        />
                        <span>Condiviso in Archivio Pubblico</span>
                      </label>

                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
                        <input
                          type="checkbox"
                          checked={quiz.accumuloPuntiRipetizione}
                          onChange={(e) =>
                            aggiornaConfigurazioneQuiz(quiz.id, {
                              accumuloPuntiRipetizione: e.target.checked,
                            })
                          }
                        />
                        <span>Accumulo punti anche sui Ripassa</span>
                      </label>

                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
                        <span>Soglia allerta errori (N):</span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          className="form-input mono-num"
                          style={{ width: '74px', minHeight: '36px', padding: '4px 8px' }}
                          value={quiz.sogliaErroriAllerta ?? 3}
                          onChange={(e) =>
                            aggiornaConfigurazioneQuiz(quiz.id, {
                              sogliaErroriAllerta: Math.max(1, Number(e.target.value) || 3),
                            })
                          }
                        />
                      </label>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}

        {/* TAB 3: BANCA QUESITI */}
        {tabDocente === 'domande' && (
          <>
            <section ref={formDomandaRef} className="card" style={{ display: 'grid', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
                  {idDomandaInModifica ? 'Modifica quesito' : 'Aggiungi nuovo quesito'}
                </h2>
                {idDomandaInModifica && (
                  <button type="button" className="btn btn-sm btn-outline" onClick={resetFormDomanda}>
                    Annulla modifica
                  </button>
                )}
              </div>

              <form onSubmit={gestisciSalvaDomanda} style={{ display: 'grid', gap: '12px' }}>
                <div className="form-row-2">
                  <label style={{ display: 'grid', gap: '6px' }}>
                    <span className="dsa-label">Materia *</span>
                    <select
                      className="form-select"
                      value={nuovaMateria}
                      onChange={(e) => setNuovaMateria(e.target.value)}
                    >
                      {materieDocente.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: 'grid', gap: '6px' }}>
                    <span className="dsa-label">Tipologia *</span>
                    <select
                      className="form-select"
                      value={nuovoTipo}
                      onChange={(e) => setNuovoTipo(e.target.value as TipoDomanda)}
                    >
                      <option value="chiusa">Scelta multipla</option>
                      <option value="aperta">Risposta aperta (valutata dal docente)</option>
                      <option value="numerica">Calcolo numerico</option>
                    </select>
                  </label>
                </div>

                <label style={{ display: 'grid', gap: '6px' }}>
                  <span className="dsa-label">Testo della domanda *</span>
                  <textarea
                    rows={2}
                    required
                    className="form-textarea"
                    value={nuovoTesto}
                    onChange={(e) => setNuovoTesto(e.target.value)}
                    style={{ minHeight: '76px' }}
                  />
                </label>

                {nuovoTipo === 'chiusa' && (
                  <div style={{ display: 'grid', gap: '8px' }}>
                    {opzioniDomanda.map((opz, idx) => (
                      <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input
                          type="radio"
                          name="indice-corretto-docente"
                          checked={indiceCorretto === idx}
                          onChange={() => setIndiceCorretto(idx)}
                          aria-label={`Segna opzione ${idx + 1} come corretta`}
                        />
                        <input
                          type="text"
                          required={idx < 2}
                          className="form-input"
                          placeholder={`Opzione ${idx + 1}`}
                          value={opz}
                          onChange={(e) =>
                            setOpzioniDomanda((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}

                {nuovoTipo === 'aperta' && (
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <input
                      type="text"
                      required
                      className="form-input"
                      placeholder="Risposta di riferimento (mostrata nel confronto e usata per tolleranza ortografica)..."
                      value={rispostaAttesa}
                      onChange={(e) => setRispostaAttesa(e.target.value)}
                    />
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
                      <input
                        type="checkbox"
                        checked={tolleranzaOrtografica}
                        onChange={(e) => setTolleranzaOrtografica(e.target.checked)}
                      />
                      <span>
                        Tolleranza ortografica non punitiva (attiva solo nelle materie non
                        linguistiche)
                      </span>
                    </label>
                  </div>
                )}

                {nuovoTipo === 'numerica' && (
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    className="form-input mono-num"
                    placeholder="Valore numerico atteso"
                    value={valoreNumerico}
                    onChange={(e) => setValoreNumerico(e.target.value)}
                    style={{ maxWidth: '220px' }}
                  />
                )}

                <label style={{ display: 'grid', gap: '6px' }}>
                  <span className="dsa-label">
                    Spiegazione testuale (mostrata su richiesta dello studente dopo l&apos;invio)
                  </span>
                  <input
                    type="text"
                    className="form-input"
                    value={spiegazione}
                    onChange={(e) => setSpiegazione(e.target.value)}
                  />
                </label>

                {erroreDocente && (
                  <div role="alert" className="quiz-feedback wrong" style={{ marginTop: 0 }}>
                    {erroreDocente}
                  </div>
                )}

                <button type="submit" className="btn btn-primary" style={{ width: 'fit-content' }}>
                  {idDomandaInModifica ? 'Salva modifiche' : 'Salva quesito'}
                </button>

                {feedbackDocente && (
                  <div role="status" className="quiz-feedback correct" style={{ marginTop: 0 }}>
                    {feedbackDocente}
                  </div>
                )}
              </form>
            </section>

            <section className="card" style={{ display: 'grid', gap: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
                Quesiti disponibili ({domandeQuiz.length})
              </h2>
              {domandeQuiz.map((dom) => (
                <article
                  key={dom.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <span className="subject-tag">{dom.materia}</span>
                    <span className="card-meta">{etichettaTipoDomanda(dom.tipo)}</span>
                  </div>
                  <strong>{dom.testo}</strong>
                  <div style={{ display: 'flex', gap: '8px' }}>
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
                          onClick={() => {
                            eliminaDomandaQuiz(dom.id);
                            setDomandaInConfermaElimina(null);
                          }}
                        >
                          Conferma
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
              ))}
            </section>
          </>
        )}
      </div>
    );
  }

  // =========================================================================
  // VISTA STUDENTE: LISTA QUIZ MATERIA → SVOLGIMENTO → RIEPILOGO → CONFRONTO
  // =========================================================================
  const riepiloghiQuizMateria = ottieniQuizMateriaStudente({
    istitutoId: istitutoCorrenteId,
    classe: classeStudente,
    materia: materiaCorrenteStudente,
    studenteId,
    studenteNome: nomeUtente,
    studenteEmail: utente?.email,
    soloGruppo: Boolean(gruppoStudenteAttivo),
  });

  const progressoMateria = ottieniProgressoIndividuale({
    studenteId,
    materia: materiaCorrenteStudente,
  });

  const badgeMateria = ottieniBadgeProfilo({
    studenteId,
    istitutoId: istitutoCorrenteId,
    classe: classeStudente,
    materia: materiaCorrenteStudente,
    soloMateria: true,
  });

  const quizAperto: QuizDidattico | null = quizApertoId
    ? (quizDidattici.find((q) => q.id === quizApertoId) ?? null)
    : null;

  const isMateriaQuizLinguistica = quizAperto
    ? typeof quizAperto.isMateriaLinguistica === 'boolean'
      ? quizAperto.isMateriaLinguistica
      : isMateriaLinguistica(quizAperto.materia)
    : isMateriaLinguistica(materiaCorrenteStudente);

  const apriQuiz = (quiz: QuizDidattico) => {
    fermaLettura();
    setQuizApertoId(quiz.id);
    setConsegnaApertaId(null);
    setRisposteBozza({});
    setAllerteUltime([]);
    setFeedbackOverride('');
    setPannelloOverrideAperto(false);
    setFaseStudente('svolgimento');
    window.scrollTo({ top: 0 });
  };

  const apriConfrontoConsegna = (quiz: QuizDidattico, consegnaId: string) => {
    fermaLettura();
    setQuizApertoId(quiz.id);
    setConsegnaApertaId(consegnaId);
    setAllerteUltime([]);
    setFaseStudente('confronto');
    window.scrollTo({ top: 0 });
  };

  const tornaAllaLista = () => {
    fermaLettura();
    azzeraOverrideLocale();
    setFaseStudente('lista');
    setQuizApertoId(null);
    setConsegnaApertaId(null);
    setRisposteBozza({});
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

  const confermaInvioAlDocente = () => {
    if (!quizAperto) return;
    const risposteArray: InputRispostaQuiz[] = quizAperto.domande.map(
      (d) => risposteBozza[d.id] ?? { domandaId: d.id }
    );

    const strumentiEffettivi = ottieniStrumentiEffettiviQuiz(studenteId, quizAperto.id);
    const risultato = inviaConsegnaQuiz({
      quizId: quizAperto.id,
      studenteId,
      studenteNome: nomeUtente,
      classeId: classeStudente,
      istitutoId: istitutoCorrenteId,
      risposte: risposteArray,
      tolleranzaOrtograficaAttiva: strumentiEffettivi.tolleranzaOrtograficaAttiva,
      overrideDsaUsati: overrideLocale ?? undefined,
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
        studenteNome: nomeUtente,
        studenteEmail: utente?.email,
        istitutoId: istitutoCorrenteId,
        sessioniConsecutive: nuovoConteggioSessioni,
        sogliaK: 3,
      });
    }
    setConsegnaApertaId(risultato.consegna.id);
    setAllerteUltime(risultato.allerteAttivate);
    setFaseStudente('confronto');
    window.scrollTo({ top: 0 });
  };

  // ---------- FASE 1: LISTA QUIZ DELLA MATERIA ----------
  if (faseStudente === 'lista' || !quizAperto) {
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
            <div style={{ display: 'grid', gap: '6px', maxWidth: '640px' }}>
              <span className="subject-tag">
                {materiaCorrenteStudente} · Classe {classeStudente}
              </span>
              <h1 className="page-title">Quiz di {materiaCorrenteStudente}</h1>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                Svolgi i quiz caricati dal docente di{' '}
                <strong>{materiaCorrenteStudente}</strong>. Dopo ogni consegna vedrai il
                confronto con le soluzioni corrette e potrai richiedere la spiegazione di ogni
                quesito.
              </p>
            </div>
            {onApriBadge && (
              <button type="button" className="btn btn-sm btn-outline" onClick={onApriBadge}>
                Tutti i badge
              </button>
            )}
          </div>

          {/* RESOCONTO SCORE & BADGE DELLA MATERIA */}
          <div
            style={{
              display: 'grid',
              gap: '12px',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              padding: '14px',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'grid', gap: '4px' }}>
              <span className="card-meta">Score in {materiaCorrenteStudente}</span>
              <strong
                className="mono-num"
                style={{ fontSize: '1.38rem', color: 'var(--accent-primary-text)' }}
              >
                {progressoMateria.puntiAttuali} punti
              </strong>
              <span className="card-meta">
                {progressoMateria.quizCompletati} quiz completati su{' '}
                {riepiloghiQuizMateria.length}
              </span>
            </div>

            <div style={{ display: 'grid', gap: '6px', alignContent: 'start' }}>
              <span className="card-meta">
                Badge di {materiaCorrenteStudente}
              </span>
              {badgeMateria.length === 0 ? (
                <span className="card-meta">Nessun badge specifico ancora definito.</span>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {badgeMateria.map((b) => (
                    <span
                      key={b.id}
                      className="keyword-pill"
                      style={
                        b.sbloccato
                          ? {
                              backgroundColor: 'var(--accent-primary-soft)',
                              borderColor: 'var(--accent-primary)',
                              color: 'var(--accent-primary-text)',
                            }
                          : { opacity: 0.6 }
                      }
                      title={b.descrizione}
                    >
                      {b.icona} {b.titolo} {b.sbloccato ? '✓' : `(${b.sogliaPunti} pt)`}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {riepiloghiQuizMateria.length === 0 ? (
          <section className="card">
            <div
              style={{
                padding: '24px 16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px dashed var(--border-strong)',
                backgroundColor: 'var(--bg-primary)',
                textAlign: 'center',
                color: 'var(--text-secondary)',
              }}
            >
              Nessun quiz caricato dal docente per {materiaCorrenteStudente} al momento.
            </div>
          </section>
        ) : (
          (() => {
            const quizConsigliati = riepiloghiQuizMateria.filter(
              (item) => Boolean(item.quiz.isConsigliato || item.quiz.consigliatoDalDocente)
            );
            const quizAssegnati = riepiloghiQuizMateria.filter(
              (item) => !item.quiz.isConsigliato && !item.quiz.consigliatoDalDocente
            );

            const renderCardQuizStudente = (
              item: (typeof riepiloghiQuizMateria)[number],
              etichettaSezione: 'assegnato' | 'consigliato'
            ) => {
              const { quiz } = item;
              return (
                <article
                  key={quiz.id}
                  className="card"
                  style={{
                    display: 'grid',
                    gap: '12px',
                    boxShadow: 'var(--shadow-xs)',
                    borderLeft:
                      etichettaSezione === 'consigliato'
                        ? '4px solid var(--accent-audio)'
                        : '4px solid var(--accent-primary)',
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
                    <div style={{ display: 'grid', gap: '6px', flex: '1 1 300px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                        <span className="subject-tag">{quiz.materia}</span>
                        <span
                          className={
                            etichettaSezione === 'consigliato'
                              ? 'inline-pill-ok'
                              : 'value-pill'
                          }
                        >
                          {etichettaSezione === 'consigliato'
                            ? 'Consigliato'
                            : 'Assegnato in classe'}
                        </span>
                        <span className="value-pill mono-num">
                          {quiz.domande.length}{' '}
                          {quiz.domande.length === 1 ? 'domanda' : 'domande'}
                        </span>
                        {quiz.isCompitoInClasse ? (
                          <span className="inline-pill-warn">
                            Compito in classe · Solo valutazione docente
                          </span>
                        ) : (
                          <span className="card-meta">
                            {quiz.accumuloPuntiRipetizione
                              ? 'Punti accumulabili anche sui ripassi'
                              : 'Punti solo al 1° completamento'}
                          </span>
                        )}
                        {item.inAttesaRevisioneDocente && (
                          <span
                            className="value-pill"
                            style={{
                              backgroundColor: 'var(--accent-warning-soft)',
                              borderColor: 'var(--accent-warning-border)',
                              color: 'var(--accent-warning-text)',
                            }}
                          >
                            In attesa valutazione docente
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                        {quiz.isCompitoInClasse && item.svoltoAlmenoUnaVolta ? (
                          <strong
                            style={{
                              fontFamily: 'Lexend, sans-serif',
                              fontSize: '1.2rem',
                              fontWeight: 700,
                              color: 'var(--text-primary)',
                            }}
                          >
                            {quiz.titolo}
                          </strong>
                        ) : (
                          <button
                            type="button"
                            onClick={() => apriQuiz(quiz)}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              margin: 0,
                              fontFamily: 'Lexend, sans-serif',
                              fontSize: '1.2rem',
                              fontWeight: 700,
                              color: 'var(--text-primary)',
                              cursor: 'pointer',
                              textAlign: 'left',
                              textDecoration: 'underline',
                              textUnderlineOffset: '3px',
                            }}
                          >
                            {quiz.titolo}
                          </button>
                        )}

                        {item.mostraPulsanteRipassa && !quiz.isCompitoInClasse && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => apriQuiz(quiz)}
                            style={{ borderRadius: '999px' }}
                          >
                            Ripassa
                          </button>
                        )}
                      </div>

                      <span className="card-meta">
                        Argomento: {quiz.argomento ?? quiz.titolo}
                        {quiz.docenteNome ? ` · ${quiz.docenteNome}` : ''}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      {quiz.isCompitoInClasse ? (
                        item.svoltoAlmenoUnaVolta ? (
                          item.ultimaConsegna?.stato === 'revisionato_docente' ? (
                            <>
                              <span className="inline-pill-ok">
                                Valutato · Risultato in chat
                              </span>
                              {onApriChatDocente && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  onClick={onApriChatDocente}
                                >
                                  Vai alla chat con il docente
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="inline-pill-warn">
                              Consegnato (nessun responso immediato)
                            </span>
                          )
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => apriQuiz(quiz)}
                          >
                            Svolgi compito
                          </button>
                        )
                      ) : item.svoltoAlmenoUnaVolta ? (
                        <>
                          <span className="score-badge mono-num">
                            Score: {item.migliorPunteggio}/{item.punteggioMassimo}
                          </span>
                          {item.ultimaConsegna && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              onClick={() =>
                                apriConfrontoConsegna(quiz, item.ultimaConsegna!.id)
                              }
                            >
                              Vedi confronto
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => apriQuiz(quiz)}
                        >
                          Inizia Quiz
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            };

            return (
              <div style={{ display: 'grid', gap: '22px' }}>
                <section style={{ display: 'grid', gap: '12px' }}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                      Quiz assegnati in classe ({quizAssegnati.length})
                    </h2>
                    <span className="value-pill">Percorso classe {classeStudente}</span>
                  </div>
                  {quizAssegnati.length === 0 ? (
                    <div className="card empty-bento">
                      Nessun quiz obbligatorio assegnato in questa classe per{' '}
                      {materiaCorrenteStudente}.
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gap: '12px' }}>
                      {quizAssegnati.map((item) =>
                        renderCardQuizStudente(item, 'assegnato')
                      )}
                    </div>
                  )}
                </section>

                <section style={{ display: 'grid', gap: '12px' }}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                      Quiz consigliati ({quizConsigliati.length})
                    </h2>
                    <span className="inline-pill-ok">Facoltativi · Per allenarti</span>
                  </div>
                  {quizConsigliati.length === 0 ? (
                    <div className="card empty-bento">
                      Nessun quiz consigliato al momento per {materiaCorrenteStudente}.
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gap: '12px' }}>
                      {quizConsigliati.map((item) =>
                        renderCardQuizStudente(item, 'consigliato')
                      )}
                    </div>
                  )}
                </section>
              </div>
            );
          })()
        )}
      </div>
    );
  }

  // ---------- FASE 2: SVOLGIMENTO QUIZ ----------
  if (faseStudente === 'svolgimento') {
    const strumentiGlobali = ottieniStrumentiGlobaliStudente(studenteId);
    const overrideStrumenti = ottieniOverrideStrumentiQuiz(studenteId, quizAperto.id);
    const strumentiEffettivi = ottieniStrumentiEffettiviQuiz(studenteId, quizAperto.id);
    const haOverrideStrumenti = Object.keys(overrideStrumenti).length > 0;

    const risposteCompilate = quizAperto.domande.filter((d) => {
      const r = risposteBozza[d.id];
      if (!r) return false;
      const hasMultipla =
        d.tipo === 'chiusa' &&
        Boolean(d.opzioni && d.opzioni.length > 0) &&
        d.sottotipoChiusa !== 'risposta_breve';
      if (hasMultipla) return typeof r.indiceSelezionato === 'number';
      return Boolean((r.testoRisposta ?? '').trim());
    }).length;

    const toggleStrumentoLocale = (chiave: keyof ConfigurazioneStrumentiDsa) => {
      const nuovoValore = !strumentiEffettivi[chiave];
      aggiornaOverrideStrumentiQuiz(studenteId, quizAperto.id, {
        [chiave]: nuovoValore === strumentiGlobali[chiave] ? undefined : nuovoValore,
      });

      if (chiave === 'evidenziazioneRigaAttiva') {
        aggiornaOverrideLocale({
          righelloAttivo: nuovoValore === configGlobale.righelloAttivo ? undefined : nuovoValore,
        });
      } else if (chiave === 'lineaDeiNumeriAttiva') {
        aggiornaOverrideLocale({
          supportoNumericoAttivo:
            nuovoValore === configGlobale.supportoNumericoAttivo ? undefined : nuovoValore,
        });
      } else if (chiave === 'calcolatriceSupporto') {
        aggiornaOverrideLocale({
          calcolatriceAttiva:
            nuovoValore === configGlobale.calcolatriceAttiva ? undefined : nuovoValore,
        });
      } else if (chiave === 'sintesiVocaleAttiva') {
        aggiornaOverrideLocale({
          sintesiVocaleAutomatica:
            nuovoValore === configGlobale.sintesiVocaleAutomatica ? undefined : nuovoValore,
        });
      } else if (chiave === 'dettaturaVocaleAttiva') {
        aggiornaOverrideLocale({
          dettaturaAttiva:
            nuovoValore === configGlobale.dettaturaAttiva ? undefined : nuovoValore,
        });
      } else if (chiave === 'tolleranzaOrtograficaAttiva') {
        aggiornaOverrideLocale({
          tolleranzaOrtografica:
            nuovoValore === configGlobale.tolleranzaOrtografica ? undefined : nuovoValore,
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
      setFeedbackOverride('Strumenti salvati anche nelle impostazioni globali del profilo.');
    };

    return (
      <div className="page-section">
        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={tornaAllaLista}>
                  ← Lista quiz
                </button>
                <span className="subject-tag">{quizAperto.materia}</span>
                {quizAperto.isCompitoInClasse && (
                  <span className="inline-pill-warn">
                    Compito in classe · Valutazione esclusiva docente
                  </span>
                )}
                {isMateriaQuizLinguistica ? (
                  <span className="value-pill">Materia linguistica (ortografia valutata)</span>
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
                Risposte compilate: <strong>{risposteCompilate}</strong> su{' '}
                <strong>{quizAperto.domande.length}</strong>. Prima di inviare al docente potrai
                rivedere il riepilogo completo.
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
                Personalizzazione locale per questo quiz (non modifica il profilo globale)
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
                  style={stileToggleOverride(strumentiEffettivi.tolleranzaOrtograficaAttiva)}
                  onClick={() => toggleStrumentoLocale('tolleranzaOrtograficaAttiva')}
                >
                  <span>Tolleranza ortografica</span>
                  <span>{strumentiEffettivi.tolleranzaOrtograficaAttiva ? 'ON' : 'OFF'}</span>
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
                      aggiornaOverrideLocale({ spaziaturaLettere: Number(e.target.value) })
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
                      aggiornaOverrideLocale({ spaziaturaParole: Number(e.target.value) })
                    }
                  />
                </label>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="card-meta">
                  {feedbackOverride ||
                    'Le modifiche restano attive solo in questo quiz finché non salvi nel profilo globale.'}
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

            return (
              <article key={domanda.id} className="card" style={{ display: 'grid', gap: '14px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <span className="value-pill">Domanda {idx + 1}</span>
                  <span className="card-meta">{etichettaTipoDomanda(domanda.tipo)}</span>
                  <span className="card-meta">Max {domanda.puntiMax ?? 10} pt</span>
                </div>

                <TtsTextReader
                  idSorgente={`quiz-dom-${domanda.id}`}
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

                {domanda.tipo === 'chiusa' &&
                  domanda.opzioni &&
                  domanda.opzioni.length > 0 &&
                  domanda.sottotipoChiusa !== 'risposta_breve' && (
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

                {domanda.tipo === 'chiusa' &&
                  (!domanda.opzioni ||
                    domanda.opzioni.length === 0 ||
                    domanda.sottotipoChiusa === 'risposta_breve') && (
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
                        className="form-input"
                        placeholder="Scrivi o detta la risposta breve..."
                        value={risposta?.testoRisposta ?? ''}
                        onChange={(e) =>
                          aggiornaRispostaTesto(domanda.id, e.target.value)
                        }
                        style={{ flex: '1 1 260px' }}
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
                      Questa domanda aperta sarà valutata esclusivamente dal docente.
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                      <textarea
                        rows={2}
                        className="form-textarea"
                        placeholder="Scrivi oppure detta la tua risposta..."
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
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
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

        <section className="card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <span className="card-meta">
            Quando hai finito, controlla il riepilogo delle tue risposte prima di inoltrarle al
            docente.
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setFaseStudente('riepilogo');
              window.scrollTo({ top: 0 });
            }}
          >
            Vai al riepilogo risposte →
          </button>
        </section>
      </div>
    );
  }

  // ---------- FASE 3: RIEPILOGO PRE-INVIO ----------
  if (faseStudente === 'riepilogo') {
    const vociRiepilogo = ottieniRiepilogoPreInvio({
      quizId: quizAperto.id,
      risposte: quizAperto.domande.map((d) => risposteBozza[d.id] ?? { domandaId: d.id }),
    });

    return (
      <div className="page-section">
        <section className="card" style={{ display: 'grid', gap: '8px' }}>
          <span className="subject-tag">Riepilogo prima dell&apos;invio</span>
          <h1 className="page-title">Controlla le risposte: {quizAperto.titolo}</h1>
          <p className="card-meta" style={{ margin: 0 }}>
            Verifica le tue risposte qui sotto. Dopo l&apos;inoltro al docente potrai confrontarle
            con le soluzioni corrette e richiedere la spiegazione di ogni domanda.
          </p>
        </section>

        <div style={{ display: 'grid', gap: '12px' }}>
          {vociRiepilogo.map((voce) => (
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
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <span className="value-pill">Domanda {voce.numero}</span>
                <span className="card-meta">
                  {quizAperto.isCompitoInClasse || voce.valutataDaDocente
                    ? 'Valutata esclusivamente dal docente'
                    : 'Punteggio provvisorio poi confermato/revisionato dal docente'}
                </span>
              </div>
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
            onClick={() => setFaseStudente('svolgimento')}
          >
            ← Torna alle domande
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={confermaInvioAlDocente}
          >
            Inoltra al docente
          </button>
        </section>
      </div>
    );
  }

  // ---------- FASE 4: CONFRONTO POST-INVIO + SPIEGAZIONE SU RICHIESTA ----------
  const confronto = consegnaApertaId ? ottieniConfrontoConsegna(consegnaApertaId) : [];
  const consegnaCorrente = consegnaApertaId
    ? consegneQuiz.find((c) => c.id === consegnaApertaId)
    : undefined;

  // Compito in classe: nessun responso immediato allo studente
  if (quizAperto.isCompitoInClasse) {
    const giaValutato = consegnaCorrente?.stato === 'revisionato_docente';
    return (
      <div className="page-section">
        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <span className="subject-tag">Compito in classe · {quizAperto.materia}</span>
            <span className={giaValutato ? 'inline-pill-ok' : 'inline-pill-warn'}>
              {giaValutato
                ? 'Valutato dal docente'
                : 'Consegnato · In attesa di valutazione'}
            </span>
          </div>

          <h1 className="page-title" style={{ margin: 0 }}>
            {quizAperto.titolo}
          </h1>

          <div
            role="status"
            className={`quiz-feedback ${giaValutato ? 'correct' : 'warning'}`}
            style={{ marginTop: 0, display: 'grid', gap: '6px' }}
          >
            {giaValutato ? (
              <>
                <strong>Compito in classe valutato dal docente!</strong>
                <span>
                  Il docente ha inviato il risultato dettagliato ed eventuali correzioni
                  nella tua chat individuale (controlla anche i tuoi avvisi). Questo
                  compito in classe non incide sul punteggio XP né sull&apos;acquisizione di
                  badge.
                </span>
              </>
            ) : (
              <>
                <strong>Compito in classe inviato con successo!</strong>
                <span>
                  Non è previsto un responso immediato: il docente valuterà personalmente
                  tutte le tue risposte e ti comunicherà risultati ed eventuali errori
                  nella chat individuale tramite un avviso. Questo compito non influisce
                  sul punteggio della piattaforma né sull&apos;acquisizione di badge.
                </span>
              </>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {giaValutato && onApriChatDocente && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={onApriChatDocente}
              >
                Apri chat individuale con il docente
              </button>
            )}
            <button type="button" className="btn btn-outline" onClick={tornaAllaLista}>
              Torna ai quiz di {quizAperto.materia}
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page-section">
      <section className="card" style={{ display: 'grid', gap: '10px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <div>
            <span className="subject-tag">Confronto Risposte · {quizAperto.materia}</span>
            <h1 className="page-title" style={{ marginTop: '6px' }}>
              {quizAperto.titolo}
            </h1>
            {consegnaCorrente && (
              <p className="card-meta" style={{ margin: '4px 0 0' }}>
                Tentativo n° <strong>{consegnaCorrente.numeroTentativo}</strong> ·{' '}
                {consegnaCorrente.stato === 'revisionato_docente'
                  ? `Revisionato dal docente (${consegnaCorrente.punteggioDocenteTotale ?? consegnaCorrente.punteggioAutoChiuse}/${consegnaCorrente.punteggioMassimoTotale} pt)`
                  : `Inviato al docente (punteggio provvisorio chiuse: ${consegnaCorrente.punteggioAutoChiuse}/${consegnaCorrente.punteggioMassimoTotale} pt)`}
                {' · '}Punti assegnati al percorso:{' '}
                <strong>+{consegnaCorrente.puntiAssegnati} pt</strong>
                {consegnaCorrente.isRipasso && !quizAperto.accumuloPuntiRipetizione
                  ? ' (ripasso senza accumulo punti extra)'
                  : ''}
              </p>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button type="button" className="btn btn-outline" onClick={() => apriQuiz(quizAperto)}>
              Ripassa questo quiz
            </button>
            <button type="button" className="btn btn-primary" onClick={tornaAllaLista}>
              Torna ai quiz
            </button>
          </div>
        </div>

        {allerteUltime.length > 0 && (
          <div
            role="status"
            className="quiz-feedback warning"
            style={{ marginTop: 0, display: 'grid', gap: '4px' }}
          >
            <strong>Supporto del docente attivato:</strong>
            <span>
              Abbiamo inviato un promemoria al docente di {quizAperto.materia} così potrà
              aiutarti sui punti più impegnativi.
            </span>
          </div>
        )}
      </section>

      <div style={{ display: 'grid', gap: '14px' }}>
        {confronto.map((voce) => {
          const isEsatta =
            voce.esitoAutomatico === 'esatta' ||
            voce.esitoAutomatico === 'esatta_con_avviso';
          const isAperta = voce.tipo === 'aperta';

          return (
            <article
              key={voce.domandaId}
              className="card"
              style={{
                display: 'grid',
                gap: '10px',
                borderLeft: isAperta
                  ? '5px solid var(--accent-primary)'
                  : isEsatta
                    ? '5px solid var(--accent-audio)'
                    : '5px solid var(--accent-warning-border)',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <span className="value-pill">Domanda {voce.numero}</span>
                  <span className="card-meta">{etichettaTipoDomanda(voce.tipo)}</span>
                </div>

                <span className="score-badge mono-num">
                  {voce.statoValutazione === 'confermata_docente' ||
                  voce.statoValutazione === 'revisionata_docente'
                    ? `${voce.punteggioFinale ?? 0}/${voce.punteggioMax} pt (${
                        voce.statoValutazione === 'confermata_docente'
                          ? 'Confermato dal docente'
                          : 'Valutato/Revisionato dal docente'
                      })`
                    : isAperta
                      ? 'In attesa valutazione docente'
                      : `${voce.punteggioProvvisorio ?? 0}/${voce.punteggioMax} pt (Provvisorio)`}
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

              {/* Avviso ortografico non punitivo nelle materie non linguistiche */}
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

              {voce.feedbackDocente && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--accent-audio-soft)',
                    border: '1px solid var(--accent-audio)',
                    fontSize: '0.9rem',
                  }}
                >
                  <strong>Feedback del docente:</strong> {voce.feedbackDocente}
                </div>
              )}

              {/* Spiegazione testuale AI SOLO su richiesta esplicita dello studente (RF-19) */}
              {(() => {
                const chiaveSpieg = `${consegnaApertaId ?? 'csg'}::${voce.domandaId}`;
                const aiState = spiegazioniAi[chiaveSpieg];
                const richiediSpiegazioneAi = () => {
                  if (consegnaApertaId) {
                    sbloccaSpiegazioneRisposta(consegnaApertaId, voce.domandaId);
                  }
                  setSpiegazioniAi((prev) => ({
                    ...prev,
                    [chiaveSpieg]: { testo: '', modalita: '', caricamento: true },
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
                      esito: voce.esitoAutomatico ?? 'errata',
                      spiegazione_base: voce.spiegazione || undefined,
                      materia: quizAperto.materia,
                      is_materia_linguistica: isMateriaQuizLinguistica,
                    })
                    .then((res) => {
                      setSpiegazioniAi((prev) => ({
                        ...prev,
                        [chiaveSpieg]: {
                          testo: res.spiegazione_ai,
                          modalita: res.modalita_ai,
                          caricamento: false,
                        },
                      }));
                    })
                    .catch(() => {
                      setSpiegazioniAi((prev) => ({
                        ...prev,
                        [chiaveSpieg]: {
                          testo:
                            voce.spiegazione ||
                            `La soluzione corretta è «${voce.soluzioneCorretta}».`,
                          modalita: 'locale_docente',
                          caricamento: false,
                        },
                      }));
                    });
                };

                if (voce.spiegazioneSbloccata || aiState) {
                  const testoFinale = aiState?.testo || voce.spiegazione || '';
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
                          idSorgente={`spieg-${voce.domandaId}`}
                          testo={testoFinale}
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
