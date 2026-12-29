import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { generaMateriaId, useDidattica } from '../../context/DidatticaContext';
import { didatticaApi } from '../../services/didatticaApi';
import type { DomandaQuiz, TipoDomanda } from '../../types/models';
import { generaQuizDaPromptAI } from '../../utils/aiDidatticaGenerator';
import { etichettaTipoDomanda } from '../../utils/quizHelpers';
import { SelettoreDestinatariPubblicazione } from './SelettoreDestinatariPubblicazione';
import {
  creaDestinatariIniziali,
  risolviClasseSingola,
  risolviIdsStudentiSelezionati,
  validaDestinatariPubblicazione,
} from '../../utils/destinatariPubblicazione';
import type { ValoreDestinatariPubblicazione } from '../../utils/destinatariPubblicazione';

interface DocenteCreaQuizViewProps {
  materia: string;
  quizIdIniziale?: string;
  onApriBozze?: () => void;
  onFineModifica?: () => void;
}

export function DocenteCreaQuizView({
  materia,
  quizIdIniziale,
  onApriBozze,
}: DocenteCreaQuizViewProps) {
  const { utente, nomeUtente, istitutoAttivo } = useAuth();
  const {
    gruppiClasse,
    domandeQuiz,
    quizDidattici,
    isMateriaLinguistica,
    pubblicaQuiz,
    modificaQuiz,
  } = useDidattica();

  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';
  const docenteId = utente?.id ?? 'doc-1';
  const matIdTarget = generaMateriaId(materia);
  const linguistica = isMateriaLinguistica(materia);

  const gruppiMateria = gruppiClasse.filter(
    (g) =>
      g.istitutoId === istitutoId &&
      (g.materiaId ?? generaMateriaId(g.materia)) === matIdTarget &&
      (!g.docenteId || g.docenteId === docenteId)
  );

  const quizIniziale = quizIdIniziale
    ? quizDidattici.find((q) => q.id === quizIdIniziale)
    : undefined;

  const [promptAI, setPromptAI] = useState('');
  const [numeroDomandeAI, setNumeroDomandeAI] = useState(3);
  const [varianteSeedAI, setVarianteSeedAI] = useState(1);
  const [caricamentoAI, setCaricamentoAI] = useState(false);
  const [titolo, setTitolo] = useState(quizIniziale?.titolo ?? '');
  const [argomento, setArgomento] = useState(quizIniziale?.argomento ?? '');
  const [domande, setDomande] = useState<DomandaQuiz[]>(
    quizIniziale?.domande ?? []
  );
  const [isCompitoInClasse, setIsCompitoInClasse] = useState(
    quizIniziale?.isCompitoInClasse ?? false
  );
  const [accumuloRipetizione, setAccumuloRipetizione] = useState(
    quizIniziale?.accumuloPuntiRipetizione ?? false
  );
  const [sogliaAllerta, setSogliaAllerta] = useState(
    quizIniziale?.sogliaErroriAllerta ?? 3
  );

  const [destinatari, setDestinatari] = useState<ValoreDestinatariPubblicazione>(() => {
    if (quizIniziale) {
      return {
        visibilita: quizIniziale.visibilita ?? 'singola_classe',
        classeSingola:
          quizIniziale.classeId ||
          quizIniziale.destinatarioSpecifica ||
          gruppiMateria[0]?.nome ||
          '2A',
        classiMultiple: quizIniziale.classiDestinatarie ?? [],
        studentiSelezionati: quizIniziale.destinatariStudenti ?? [],
        condividiArchivioPubblico: quizIniziale.pubblico,
      };
    }
    return creaDestinatariIniziali(gruppiMateria);
  });

  // Aggiunta domanda manuale inline (opzioni sempre visibili, fino a 6 opzioni per scelta multipla)
  const MAX_OPZIONI_MULTIPLA = 6;
  const MIN_OPZIONI_MULTIPLA = 2;
  const [nuovoTipo, setNuovoTipo] = useState<TipoDomanda>('chiusa');
  const [nuovoTesto, setNuovoTesto] = useState('');
  const [opzioni, setOpzioni] = useState<string[]>(['', '', '', '']);
  const [indiceCorretto, setIndiceCorretto] = useState(0);
  const [rispostaAttesa, setRispostaAttesa] = useState('');
  const [valoreNumerico, setValoreNumerico] = useState('');
  const [spiegazione, setSpiegazione] = useState('');
  const [tolleranzaOrt, setTolleranzaOrt] = useState(!linguistica);

  const [errore, setErrore] = useState('');
  const [feedback, setFeedback] = useState<{
    testo: string;
    isBozza: boolean;
  } | null>(null);

  const bancaMateria = domandeQuiz.filter(
    (d) => generaMateriaId(d.materia) === matIdTarget
  );

  const gestisciGeneraConAI = async () => {
    const promptPulito = promptAI.trim();
    if (!promptPulito) {
      setErrore('Scrivi un prompt per generare automaticamente il quiz con AI.');
      return;
    }
    setErrore('');
    setCaricamentoAI(true);
    const seedCorrente = varianteSeedAI;
    setVarianteSeedAI((prev) => prev + 1);

    try {
      const rispostaApi = await didatticaApi.generaQuizAI({
        materia_id: materia,
        titolo: promptPulito.slice(0, 80),
        prompt: promptPulito,
        num_domande: numeroDomandeAI,
        variante_seed: seedCorrente,
      });

      const bozze = Array.isArray(rispostaApi.bozze_domande)
        ? rispostaApi.bozze_domande
        : [];

      if (bozze.length > 0) {
        const domandeMappate: DomandaQuiz[] = bozze.map((b, idx) => {
          const idGen = `q-ai-${Date.now()}-${idx}`;
          if (b.tipo === 'numerica') {
            const valNum =
              typeof b.valore_numerico === 'number' && Number.isFinite(b.valore_numerico)
                ? b.valore_numerico
                : Number(String(b.risposta_attesa ?? '').replace(',', '.'));
            return {
              id: idGen,
              materia,
              tipo: 'numerica',
              testo: b.testo,
              valoreNumerico: Number.isFinite(valNum) ? valNum : 0,
              puntiMax: b.punti_max || 10,
              spiegazione:
                b.spiegazione ||
                'Controlla i passaggi di calcolo con la linea dei numeri o la calcolatrice.',
              tolleranzaOrtografica: false,
            };
          }
          if (
            b.tipo === 'chiusa' &&
            Array.isArray(b.opzioni) &&
            b.opzioni.length >= 2 &&
            b.sottotipo_chiusa !== 'risposta_breve'
          ) {
            const opzioniPulite = b.opzioni.slice(0, 6).map((o) => String(o));
            const idxCorrettoRaw =
              typeof b.indice_corretto === 'number' &&
              b.indice_corretto >= 0 &&
              b.indice_corretto < opzioniPulite.length
                ? b.indice_corretto
                : 0;
            return {
              id: idGen,
              materia,
              tipo: 'chiusa',
              sottotipoChiusa: 'scelta_multipla',
              testo: b.testo,
              opzioni: opzioniPulite,
              indiceCorretto: idxCorrettoRaw,
              puntiMax: b.punti_max || 10,
              spiegazione:
                b.spiegazione ||
                `Rivedi il concetto legato a "${promptPulito.slice(0, 50)}".`,
              tolleranzaOrtografica: false,
            };
          }
          return {
            id: idGen,
            materia,
            tipo: 'aperta',
            testo: b.testo,
            rispostaAttesa: b.risposta_attesa ? String(b.risposta_attesa) : undefined,
            puntiMax: b.punti_max || 15,
            spiegazione:
              b.spiegazione ||
              'Confronta i concetti chiave con il docente.',
            tolleranzaOrtografica: !linguistica && Boolean(b.tolleranza_ortografica ?? true),
          };
        });

        const titoloSuggerito =
          titolo.trim() ||
          (promptPulito.length > 56
            ? `Quiz: ${promptPulito.slice(0, 56).trim()}...`
            : `Quiz: ${promptPulito}`);
        setTitolo(titoloSuggerito);
        setArgomento(promptPulito.slice(0, 120));
        setDomande(domandeMappate);
        const modalita =
          rispostaApi.modalita_ai === 'llm'
            ? 'AI LLM'
            : 'AI didattica';
        setFeedback({
          testo: `Quiz generato con ${modalita} (${domandeMappate.length} domande su misura)! Puoi modificarle, aggiungerne altre o salvare.`,
          isBozza: false,
        });
        return;
      }
    } catch {
      // Fallback locale se il backend non è raggiungibile
    } finally {
      setCaricamentoAI(false);
    }

    const generato = generaQuizDaPromptAI({
      prompt: promptPulito,
      materia,
      numeroDomande: numeroDomandeAI,
      isMateriaLinguistica: linguistica,
    });
    setTitolo(generato.titolo);
    setArgomento(generato.argomento);
    setDomande(generato.domande);
    setFeedback({
      testo: `Quiz generato in modalità locale (${generato.domande.length} domande). Puoi modificarle o rigenerare.`,
      isBozza: false,
    });
  };

  const aggiungiDomandaManuale = () => {
    setErrore('');
    const testoPulito = nuovoTesto.trim();
    if (!testoPulito) {
      setErrore('Inserisci il testo della domanda da aggiungere.');
      return;
    }

    let nuova: DomandaQuiz;
    if (nuovoTipo === 'chiusa') {
      const mappate = opzioni
        .map((t, idxOrig) => ({ t: t.trim(), idxOrig }))
        .filter((i) => i.t.length > 0);
      if (mappate.length < 2) {
        setErrore('Inserisci almeno 2 opzioni per la domanda a scelta multipla.');
        return;
      }
      const idxRimappato = mappate.findIndex((i) => i.idxOrig === indiceCorretto);
      nuova = {
        id: `q-man-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        materia,
        tipo: 'chiusa',
        sottotipoChiusa: 'scelta_multipla',
        testo: testoPulito,
        opzioni: mappate.map((i) => i.t),
        indiceCorretto: idxRimappato >= 0 ? idxRimappato : 0,
        puntiMax: 10,
        spiegazione: spiegazione.trim() || 'Verifica il concetto nella lezione di riferimento.',
        tolleranzaOrtografica: false,
      };
    } else if (nuovoTipo === 'numerica') {
      const parsed = Number(valoreNumerico.trim().replace(',', '.'));
      if (!Number.isFinite(parsed)) {
        setErrore('Inserisci un valore numerico valido per la risposta attesa.');
        return;
      }
      nuova = {
        id: `q-man-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        materia,
        tipo: 'numerica',
        testo: testoPulito,
        valoreNumerico: parsed,
        puntiMax: 10,
        spiegazione: spiegazione.trim() || 'Controlla i passaggi di calcolo sulla linea dei numeri.',
        tolleranzaOrtografica: false,
      };
    } else {
      nuova = {
        id: `q-man-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        materia,
        tipo: 'aperta',
        testo: testoPulito,
        rispostaAttesa: rispostaAttesa.trim() || undefined,
        puntiMax: 15,
        spiegazione: spiegazione.trim() || 'Confronta i concetti chiave con il docente.',
        tolleranzaOrtografica: !linguistica && tolleranzaOrt,
      };
    }

    setDomande((prev) => [...prev, nuova]);
    setNuovoTesto('');
    setOpzioni(['', '', '', '']);
    setIndiceCorretto(0);
    setRispostaAttesa('');
    setValoreNumerico('');
    setSpiegazione('');
  };

  const salvaQuiz = (comeBozza: boolean) => {
    setErrore('');
    setFeedback(null);

    const titoloPulito = titolo.trim();
    if (!titoloPulito) {
      setErrore('Inserisci il titolo del quiz.');
      return;
    }
    if (domande.length === 0) {
      setErrore('Aggiungi o genera almeno una domanda prima di salvare.');
      return;
    }

    if (!comeBozza) {
      const errDest = validaDestinatariPubblicazione(destinatari, gruppiMateria);
      if (errDest) {
        setErrore(errDest);
        return;
      }
    }

    const classeSingolaEff = risolviClasseSingola(
      destinatari.classeSingola,
      gruppiMateria
    );

    const studentiIds =
      destinatari.visibilita === 'alunni_specifici' ||
      destinatari.visibilita === 'singolo_studente'
        ? risolviIdsStudentiSelezionati(
            destinatari.studentiSelezionati,
            gruppiMateria
          )
        : undefined;

    const classePrincipale =
      destinatari.visibilita === 'singola_classe'
        ? classeSingolaEff
        : destinatari.visibilita === 'piu_classi' &&
            destinatari.classiMultiple.length > 0
          ? destinatari.classiMultiple[0]
          : (gruppiMateria[0]?.nome ?? '');

    const pubblicoEff =
      comeBozza || isCompitoInClasse
        ? false
        : destinatari.visibilita === 'solo_archivio_pubblico'
          ? true
          : destinatari.condividiArchivioPubblico;

    if (quizIniziale) {
      modificaQuiz(quizIniziale.id, {
        titolo: titoloPulito,
        argomento: argomento.trim() || titoloPulito,
        materia,
        classeId: classePrincipale,
        domande,
        visibilita: destinatari.visibilita,
        destinatarioSpecifica:
          destinatari.visibilita === 'singola_classe'
            ? classeSingolaEff
            : undefined,
        classiDestinatarie:
          destinatari.visibilita === 'piu_classi'
            ? destinatari.classiMultiple
            : undefined,
        destinatariStudenti:
          destinatari.visibilita === 'alunni_specifici' ||
          destinatari.visibilita === 'singolo_studente'
            ? destinatari.studentiSelezionati
            : undefined,
        destinatariStudentiIds: studentiIds,
        isCompitoInClasse,
        accumuloPuntiRipetizione: isCompitoInClasse ? false : accumuloRipetizione,
        sogliaErroriAllerta: Math.max(1, sogliaAllerta),
        pubblico: pubblicoEff,
        pubblicato: !comeBozza,
        isBozza: comeBozza,
      });

      setFeedback({
        testo: comeBozza
          ? `Bozza quiz "${titoloPulito}" aggiornata nell'Archivio privato.`
          : `Quiz "${titoloPulito}" aggiornato e pubblicato.`,
        isBozza: comeBozza,
      });
      return;
    }

    pubblicaQuiz({
      istitutoId,
      classeId: classePrincipale,
      materia,
      docenteId,
      docenteNome: nomeUtente,
      titolo: titoloPulito,
      argomento: argomento.trim() || titoloPulito,
      domande,
      isBozza: comeBozza,
      visibilita: destinatari.visibilita,
      destinatarioSpecifica:
        destinatari.visibilita === 'singola_classe'
          ? classeSingolaEff
          : undefined,
      classiDestinatarie:
        destinatari.visibilita === 'piu_classi'
          ? destinatari.classiMultiple
          : undefined,
      destinatariStudenti:
        destinatari.visibilita === 'alunni_specifici' ||
        destinatari.visibilita === 'singolo_studente'
          ? destinatari.studentiSelezionati
          : undefined,
      destinatariStudentiIds: studentiIds,
      pubblico: pubblicoEff,
      pubblicato: !comeBozza,
      isCompitoInClasse,
      accumuloPuntiRipetizione: isCompitoInClasse ? false : accumuloRipetizione,
      sogliaErroriAllerta: Math.max(1, sogliaAllerta),
    });

    setPromptAI('');
    setTitolo('');
    setArgomento('');
    setDomande([]);
    setIsCompitoInClasse(false);
    setAccumuloRipetizione(false);
    setDestinatari(creaDestinatariIniziali(gruppiMateria));
    setFeedback({
      testo: comeBozza
        ? `Quiz "${titoloPulito}" salvato nell'Archivio privato.`
        : `Quiz "${titoloPulito}" pubblicato agli studenti e conservato nel tuo Archivio privato!`,
      isBozza: comeBozza,
    });
  };

  return (
    <div className="page-section">
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '8px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <span className="subject-tag">{materia}</span>
          <span className="value-pill">Crea</span>
          {quizIniziale && <span className="score-badge">Modalità modifica</span>}
        </div>
        <h1 className="page-title">
          {quizIniziale ? `Modifica Quiz — ${materia}` : `Crea Quiz — ${materia}`}
        </h1>
        <p className="card-meta" style={{ margin: 0 }}>
          Genera automaticamente le domande con l&apos;AI partendo da un prompt oppure
          componi il quiz manualmente. Puoi salvarlo come bozza, pubblicarlo a classi o
          alunni specifici, oppure flaggarlo come <strong>Compito in classe</strong>.
        </p>
      </section>

      {/* GENERATORE AI DA PROMPT */}
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '12px',
          backgroundColor: 'var(--accent-audio-soft)',
          borderColor: 'var(--accent-audio)',
        }}
      >
        <div style={{ display: 'grid', gap: '4px' }}>
          <strong style={{ fontSize: '1.04rem', color: 'var(--accent-audio-text)' }}>
            Genera automaticamente quiz con AI
          </strong>
          <span className="card-meta">
            Indica l&apos;argomento e il tipo di verifica nel prompt.
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-end' }}>
          <label style={{ display: 'grid', gap: '4px', flex: '1 1 300px' }}>
            <span className="card-meta" style={{ fontWeight: 700 }}>
              Prompt per l&apos;AI
            </span>
            <textarea
              rows={2}
              className="form-textarea"
              style={{ minHeight: '70px', backgroundColor: 'var(--bg-card)' }}
              placeholder={`Es. Genera un quiz su ${materia}: i vulcani e le placche tettoniche con domande chiuse e una aperta`}
              value={promptAI}
              onChange={(e) => setPromptAI(e.target.value)}
            />
          </label>

          <label style={{ display: 'grid', gap: '4px', width: '130px' }}>
            <span className="card-meta" style={{ fontWeight: 700 }}>
              N° domande
            </span>
            <select
              className="form-select"
              style={{ backgroundColor: 'var(--bg-card)' }}
              value={numeroDomandeAI}
              onChange={(e) => setNumeroDomandeAI(Number(e.target.value))}
            >
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} domande
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="btn btn-audio"
            disabled={caricamentoAI}
            onClick={() => void gestisciGeneraConAI()}
          >
            {caricamentoAI ? 'Generazione in corso...' : 'Genera quiz con AI'}
          </button>
        </div>
      </section>

      {/* CONFIGURAZIONE QUIZ + COMPITO IN CLASSE */}
      <section className="card" style={{ display: 'grid', gap: '16px' }}>
        <div className="form-row-2">
          <label style={{ display: 'grid', gap: '6px' }}>
            <span className="dsa-label">Titolo del quiz *</span>
            <input
              type="text"
              className="form-input"
              placeholder="Es. Verifica sui Vulcani"
              value={titolo}
              onChange={(e) => setTitolo(e.target.value)}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px' }}>
            <span className="dsa-label">Argomento</span>
            <input
              type="text"
              className="form-input"
              placeholder="Es. Tettonica delle placche"
              value={argomento}
              onChange={(e) => setArgomento(e.target.value)}
            />
          </label>
        </div>

        {/* FLAG COMPITO IN CLASSE */}
        <label
          style={{
            display: 'grid',
            gap: '4px',
            padding: '14px',
            borderRadius: 'var(--radius-lg)',
            backgroundColor: isCompitoInClasse
              ? 'var(--accent-warning-soft)'
              : 'var(--bg-primary)',
            border: isCompitoInClasse
              ? '2px solid var(--accent-warning-border)'
              : '1px solid var(--border-color)',
            cursor: 'pointer',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', fontWeight: 700 }}>
            <input
              type="checkbox"
              checked={isCompitoInClasse}
              onChange={(e) => {
                const attivo = e.target.checked;
                setIsCompitoInClasse(attivo);
                if (attivo) {
                  setAccumuloRipetizione(false);
                  setDestinatari((prev) => ({
                    ...prev,
                    condividiArchivioPubblico: false,
                    visibilita:
                      prev.visibilita === 'solo_archivio_pubblico'
                        ? 'singola_classe'
                        : prev.visibilita,
                  }));
                }
              }}
              style={{
                width: '18px',
                height: '18px',
                accentColor: 'var(--accent-warning-border)',
              }}
            />
            <span>Compito in classe (valutazione esclusiva del docente)</span>
          </span>
          <span className="card-meta" style={{ paddingLeft: '28px' }}>
            Lo studente non vedrà un responso immediato alla consegna: tutte le risposte
            saranno valutate esclusivamente da te e comunicate personalmente nella chat
            individuale con un avviso. Non influisce sul punteggio XP né sull&apos;acquisizione
            di badge.
          </span>
        </label>

        <div className="form-row-2" style={{ alignItems: 'center' }}>
          {!isCompitoInClasse && (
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
                fontSize: '0.9rem',
              }}
            >
              <input
                type="checkbox"
                checked={accumuloRipetizione}
                onChange={(e) => setAccumuloRipetizione(e.target.checked)}
              />
              <span>Consenti accumulo punti anche nei tentativi di ripasso</span>
            </label>
          )}

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
            <span>Soglia allerta errori consecutivi al docente (N):</span>
            <input
              type="number"
              min={1}
              max={10}
              className="form-input mono-num"
              style={{ width: '80px' }}
              value={sogliaAllerta}
              onChange={(e) =>
                setSogliaAllerta(Math.max(1, Number(e.target.value) || 3))
              }
            />
          </label>
        </div>

        {/* ELENCO DOMANDE DEL QUIZ */}
        <div style={{ display: 'grid', gap: '10px' }}>
          <span className="dsa-label">
            Domande incluse nel quiz ({domande.length})
          </span>

          {domande.length === 0 ? (
            <div className="empty-bento" style={{ padding: '14px' }}>
              Nessuna domanda ancora inserita. Generane alcune con l&apos;AI sopra oppure
              aggiungile manualmente qui sotto.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {domande.map((dom, idx) => (
                <article
                  key={dom.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'grid', gap: '4px', flex: '1 1 280px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                      <span className="value-pill">D{idx + 1}</span>
                      <span className="card-meta">{etichettaTipoDomanda(dom.tipo)}</span>
                      <span className="card-meta">({dom.puntiMax ?? 10} pt)</span>
                    </div>
                    <strong>{dom.testo}</strong>
                    {dom.tipo === 'chiusa' && dom.opzioni && dom.opzioni.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                        {dom.opzioni.map((opz, oi) => {
                          const isCorr = oi === (dom.indiceCorretto ?? 0);
                          return (
                            <span
                              key={oi}
                              className={isCorr ? 'inline-pill-ok' : 'value-pill'}
                              style={{ fontSize: '0.82rem' }}
                            >
                              {isCorr ? '✓ ' : ''}
                              {String.fromCharCode(65 + oi)}. {opz}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {dom.tipo === 'numerica' && dom.valoreNumerico !== undefined && (
                      <span className="card-meta">Soluzione numerica: <strong>{dom.valoreNumerico}</strong></span>
                    )}
                    {dom.tipo === 'aperta' && dom.rispostaAttesa && (
                      <span className="card-meta">Traccia: {dom.rispostaAttesa}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() =>
                      setDomande((prev) => prev.filter((item) => item.id !== dom.id))
                    }
                  >
                    Rimuovi
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* AGGIUNTA DOMANDA MANUALE + BANCA QUESITI (sempre visibile con opzioni fino a 6) */}
        <section
          style={{
            padding: '16px',
            borderRadius: 'var(--radius-lg)',
            backgroundColor: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            display: 'grid',
            gap: '14px',
          }}
        >
          <strong style={{ fontSize: '1.02rem' }}>
            + Aggiungi domanda manuale o dalla Banca Quesiti ({bancaMateria.length})
          </strong>

          <div style={{ display: 'grid', gap: '12px' }}>
            {bancaMateria.length > 0 && (
              <div style={{ display: 'grid', gap: '6px' }}>
                <span className="card-meta" style={{ fontWeight: 700 }}>
                  Quesiti già disponibili per {materia}:
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {bancaMateria.map((d) => {
                    const giaNelQuiz = domande.some((item) => item.id === d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        disabled={giaNelQuiz}
                        className={`btn btn-sm ${giaNelQuiz ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() => setDomande((prev) => [...prev, d])}
                      >
                        {giaNelQuiz ? '✓ ' : '+ '}
                        {d.testo.slice(0, 48)}
                        {d.testo.length > 48 ? '...' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div
              style={{
                display: 'grid',
                gap: '10px',
                paddingTop: bancaMateria.length > 0 ? '10px' : 0,
                borderTop: bancaMateria.length > 0 ? '1px solid var(--border-color)' : 'none',
              }}
            >
              <span className="card-meta" style={{ fontWeight: 700 }}>
                Crea una nuova domanda:
              </span>
              <div className="form-row-2">
                <label style={{ display: 'grid', gap: '4px' }}>
                  <span className="card-meta">Tipologia</span>
                  <select
                    className="form-select"
                    style={{ backgroundColor: 'var(--bg-card)' }}
                    value={nuovoTipo}
                    onChange={(e) => setNuovoTipo(e.target.value as TipoDomanda)}
                  >
                    <option value="chiusa">Scelta multipla (fino a 6 opzioni)</option>
                    <option value="aperta">Risposta aperta</option>
                    <option value="numerica">Calcolo numerico</option>
                  </select>
                </label>
                <label style={{ display: 'grid', gap: '4px' }}>
                  <span className="card-meta">Testo domanda</span>
                  <input
                    type="text"
                    className="form-input"
                    style={{ backgroundColor: 'var(--bg-card)' }}
                    placeholder="Scrivi qui la domanda..."
                    value={nuovoTesto}
                    onChange={(e) => setNuovoTesto(e.target.value)}
                  />
                </label>
              </div>

              {nuovoTipo === 'chiusa' && (
                <div style={{ display: 'grid', gap: '8px' }}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span className="card-meta" style={{ fontWeight: 700 }}>
                      Opzioni di risposta ({opzioni.length}/{MAX_OPZIONI_MULTIPLA}) — seleziona la risposta corretta:
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      disabled={opzioni.length >= MAX_OPZIONI_MULTIPLA}
                      onClick={() => {
                        if (opzioni.length >= MAX_OPZIONI_MULTIPLA) return;
                        setOpzioni((prev) => [...prev, '']);
                      }}
                    >
                      + Aggiungi opzione
                    </button>
                  </div>

                  {opzioni.map((opz, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <input
                        type="radio"
                        name="crea-quiz-opz-corretta"
                        checked={indiceCorretto === idx}
                        onChange={() => setIndiceCorretto(idx)}
                        aria-label={`Segna opzione ${idx + 1} come corretta`}
                      />
                      <span className="value-pill" style={{ minWidth: '34px', justifyContent: 'center' }}>
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <input
                        type="text"
                        className="form-input"
                        style={{ backgroundColor: 'var(--bg-card)', flex: 1 }}
                        placeholder={`Opzione ${idx + 1}`}
                        value={opz}
                        onChange={(e) =>
                          setOpzioni((prev) =>
                            prev.map((v, i) => (i === idx ? e.target.value : v))
                          )
                        }
                      />
                      {opzioni.length > MIN_OPZIONI_MULTIPLA && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          aria-label={`Rimuovi opzione ${idx + 1}`}
                          onClick={() => {
                            setOpzioni((prev) => prev.filter((_, i) => i !== idx));
                            setIndiceCorretto((prev) =>
                              prev === idx ? 0 : prev > idx ? prev - 1 : prev
                            );
                          }}
                        >
                          Rimuovi
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {nuovoTipo === 'aperta' && (
                <div style={{ display: 'grid', gap: '6px' }}>
                  <input
                    type="text"
                    className="form-input"
                    style={{ backgroundColor: 'var(--bg-card)' }}
                    placeholder="Risposta di riferimento (opzionale)"
                    value={rispostaAttesa}
                    onChange={(e) => setRispostaAttesa(e.target.value)}
                  />
                  {!linguistica && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem' }}>
                      <input
                        type="checkbox"
                        checked={tolleranzaOrt}
                        onChange={(e) => setTolleranzaOrt(e.target.checked)}
                      />
                      <span>Tolleranza ortografica non punitiva</span>
                    </label>
                  )}
                </div>
              )}

              {nuovoTipo === 'numerica' && (
                <input
                  type="text"
                  inputMode="decimal"
                  className="form-input mono-num"
                  style={{ maxWidth: '200px', backgroundColor: 'var(--bg-card)' }}
                  placeholder="Valore atteso"
                  value={valoreNumerico}
                  onChange={(e) => setValoreNumerico(e.target.value)}
                />
              )}

              <input
                type="text"
                className="form-input"
                style={{ backgroundColor: 'var(--bg-card)' }}
                placeholder="Spiegazione (mostrata dopo il controllo o ripasso)"
                value={spiegazione}
                onChange={(e) => setSpiegazione(e.target.value)}
              />

              <div>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={aggiungiDomandaManuale}
                >
                  + Aggiungi domanda al quiz
                </button>
              </div>
            </div>
          </div>
        </section>

        <SelettoreDestinatariPubblicazione
          idPrefisso="crea-quiz"
          materia={materia}
          gruppiMateria={gruppiMateria}
          valore={destinatari}
          nascondiArchivioPubblicoSeCompito={isCompitoInClasse}
          onChange={setDestinatari}
        />

        {errore && (
          <div role="alert" className="quiz-feedback wrong" style={{ marginTop: 0 }}>
            {errore}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => salvaQuiz(true)}
          >
            Salva nell&apos;Archivio privato
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => salvaQuiz(false)}
          >
            Salva e pubblica subito
          </button>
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
            {feedback.isBozza && onApriBozze && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={onApriBozze}
              >
                Apri Archivio privato →
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
