import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { generaMateriaId, useDidattica } from '../../context/DidatticaContext';
import { didatticaApi } from '../../services/didatticaApi';
import { generaMaterialeDaPromptAI } from '../../utils/aiDidatticaGenerator';
import { QuickConceptMap } from '../dsa-tools/QuickConceptMap';
import type { NodoMappaConcettuale } from '../dsa-tools/QuickConceptMap';
import { SelettoreDestinatariPubblicazione } from './SelettoreDestinatariPubblicazione';
import {
  creaDestinatariIniziali,
  risolviClasseSingola,
  risolviIdsStudentiSelezionati,
  validaDestinatariPubblicazione,
} from '../../utils/destinatariPubblicazione';
import type { ValoreDestinatariPubblicazione } from '../../utils/destinatariPubblicazione';

interface DocenteCreaMaterialeViewProps {
  materia: string;
  materialeIdIniziale?: string;
  onApriBozze?: () => void;
  onFineModifica?: () => void;
}

export function DocenteCreaMaterialeView({
  materia,
  materialeIdIniziale,
  onApriBozze,
}: DocenteCreaMaterialeViewProps) {
  const { utente, nomeUtente, istitutoAttivo } = useAuth();
  const {
    gruppiClasse,
    materiali,
    pubblicaMateriale,
    modificaMateriale,
    semplificaTestoConIA,
    estraiParoleChiaveIA,
  } = useDidattica();

  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';
  const docenteId = utente?.id ?? 'doc-1';
  const matIdTarget = generaMateriaId(materia);

  const gruppiMateria = gruppiClasse.filter(
    (g) =>
      g.istitutoId === istitutoId &&
      (g.materiaId ?? generaMateriaId(g.materia)) === matIdTarget &&
      (!g.docenteId || g.docenteId === docenteId)
  );

  const materialeIniziale = materialeIdIniziale
    ? materiali.find((m) => m.id === materialeIdIniziale)
    : undefined;

  const [promptAI, setPromptAI] = useState('');
  const [titolo, setTitolo] = useState(materialeIniziale?.titolo ?? '');
  const [contenuto, setContenuto] = useState(materialeIniziale?.contenuto ?? '');
  const [contenutoSemplificato, setContenutoSemplificato] = useState(
    materialeIniziale?.contenutoSemplificato ?? ''
  );
  const [paroleChiave, setParoleChiave] = useState<string[]>(
    materialeIniziale?.paroleChiave ?? []
  );
  const [mostraSemplificato, setMostraSemplificato] = useState(
    Boolean(materialeIniziale?.contenutoSemplificato)
  );
  const [nodiMappa, setNodiMappa] = useState<NodoMappaConcettuale[]>([]);
  const [caricamentoAI, setCaricamentoAI] = useState(false);
  const [caricamentoSemplifica, setCaricamentoSemplifica] = useState(false);
  const [caricamentoMappa, setCaricamentoMappa] = useState(false);
  const [destinatari, setDestinatari] = useState<ValoreDestinatariPubblicazione>(() => {
    if (materialeIniziale) {
      return {
        visibilita: materialeIniziale.visibilita,
        classeSingola:
          materialeIniziale.classeId ??
          materialeIniziale.destinatarioSpecifica ??
          gruppiMateria[0]?.nome ??
          '2A',
        classiMultiple: materialeIniziale.classiDestinatarie ?? [],
        studentiSelezionati: materialeIniziale.destinatariStudenti ?? [],
        condividiArchivioPubblico: materialeIniziale.pubblico,
      };
    }
    return creaDestinatariIniziali(gruppiMateria);
  });

  const [errore, setErrore] = useState('');
  const [feedback, setFeedback] = useState<{
    testo: string;
    isBozza: boolean;
  } | null>(null);

  const gestisciGeneraConAI = async () => {
    const promptPulito = promptAI.trim();
    if (!promptPulito) {
      setErrore('Scrivi un prompt per generare automaticamente il materiale con AI.');
      return;
    }
    setErrore('');
    setCaricamentoAI(true);
    try {
      const res = await didatticaApi.generaMaterialeAI({
        prompt: promptPulito,
        materia,
      });
      setTitolo(res.titolo);
      setContenuto(res.contenuto);
      setContenutoSemplificato(res.contenuto_semplificato);
      setParoleChiave(res.parole_chiave);
      setNodiMappa(res.nodi_mappa ?? []);
      setMostraSemplificato(true);
      setFeedback({
        testo:
          res.modalita_ai === 'api_esterna'
            ? 'Materiale, testo semplificato e mappa concettuale generati con Gemini AI!'
            : 'Materiale generato in modalità locale! Puoi modificarlo prima di salvare o pubblicare.',
        isBozza: false,
      });
      return;
    } catch {
      const generato = generaMaterialeDaPromptAI({
        prompt: promptPulito,
        materia,
      });
      setTitolo(generato.titolo);
      setContenuto(generato.contenuto);
      setContenutoSemplificato(generato.contenutoSemplificato);
      setParoleChiave(generato.paroleChiave);
      setNodiMappa(
        generato.paroleChiave.slice(0, 5).map((k) => ({ etichetta: k }))
      );
      setMostraSemplificato(true);
      setFeedback({
        testo: 'Materiale generato automaticamente (modalità locale)! Puoi modificarlo prima di salvare.',
        isBozza: false,
      });
    } finally {
      setCaricamentoAI(false);
    }
  };

  const gestisciSemplificaManuale = async () => {
    if (!contenuto.trim()) return;
    setCaricamentoSemplifica(true);
    try {
      const res = await didatticaApi.semplificaTestoAI(contenuto);
      setContenutoSemplificato(res.contenuto_semplificato);
      if (res.parole_chiave.length > 0) setParoleChiave(res.parole_chiave);
      setMostraSemplificato(true);
      setFeedback({
        testo:
          res.modalita_ai === 'api_esterna'
            ? 'Testo semplificato generato con Gemini AI!'
            : 'Testo semplificato generato in modalità locale.',
        isBozza: false,
      });
    } catch {
      setContenutoSemplificato(semplificaTestoConIA(contenuto));
      setParoleChiave(estraiParoleChiaveIA(contenuto));
      setMostraSemplificato(true);
    } finally {
      setCaricamentoSemplifica(false);
    }
  };

  const gestisciGeneraMappaAI = async () => {
    if (!contenuto.trim()) return;
    setCaricamentoMappa(true);
    try {
      const res = await didatticaApi.generaMappaConcettualeAI({
        titolo: titolo.trim() || materia,
        contenuto,
        max_nodi: 5,
      });
      setNodiMappa(res.nodi);
      setFeedback({
        testo:
          res.modalita_ai === 'api_esterna'
            ? 'Mappa concettuale generata con Gemini AI!'
            : 'Mappa concettuale generata in modalità locale.',
        isBozza: false,
      });
    } catch {
      const pk = paroleChiave.length > 0 ? paroleChiave : estraiParoleChiaveIA(contenuto);
      setNodiMappa(pk.slice(0, 5).map((k) => ({ etichetta: k })));
    } finally {
      setCaricamentoMappa(false);
    }
  };

  const resetCampi = () => {
    setPromptAI('');
    setTitolo('');
    setContenuto('');
    setContenutoSemplificato('');
    setParoleChiave([]);
    setNodiMappa([]);
    setMostraSemplificato(false);
    setDestinatari(creaDestinatariIniziali(gruppiMateria));
  };

  const salvaMateriale = (comeBozza: boolean) => {
    setErrore('');
    setFeedback(null);

    const titoloPulito = titolo.trim();
    const contenutoPulito = contenuto.trim();
    if (!titoloPulito || !contenutoPulito) {
      setErrore('Inserisci sia il titolo sia il testo del materiale.');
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

    const destinatarioSpecifica =
      destinatari.visibilita === 'singola_classe'
        ? classeSingolaEff
        : destinatari.visibilita === 'piu_classi'
          ? destinatari.classiMultiple.join(', ')
          : destinatari.visibilita === 'alunni_specifici' ||
              destinatari.visibilita === 'singolo_studente'
            ? destinatari.studentiSelezionati.join(', ')
            : undefined;

    const pubblicoEff =
      comeBozza
        ? false
        : destinatari.visibilita === 'solo_archivio_pubblico'
          ? true
          : destinatari.condividiArchivioPubblico;

    if (materialeIniziale) {
      modificaMateriale(materialeIniziale.id, {
        materia,
        titolo: titoloPulito,
        contenuto: contenutoPulito,
        contenutoSemplificato: contenutoSemplificato.trim() || undefined,
        paroleChiave:
          paroleChiave.length > 0 ? paroleChiave : estraiParoleChiaveIA(contenutoPulito),
        visibilita: destinatari.visibilita,
        destinatarioSpecifica,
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
        isBozza: comeBozza,
      });

      setFeedback({
        testo: comeBozza
          ? `Bozza "${titoloPulito}" aggiornata nell'Archivio privato.`
          : `Materiale "${titoloPulito}" aggiornato e pubblicato.`,
        isBozza: comeBozza,
      });
      return;
    }

    pubblicaMateriale({
      istitutoId,
      autoreId: docenteId,
      autoreNome: nomeUtente,
      materia,
      classeId:
        destinatari.visibilita === 'singola_classe'
          ? classeSingolaEff
          : undefined,
      titolo: titoloPulito,
      contenuto: contenutoPulito,
      contenutoSemplificato: contenutoSemplificato.trim() || undefined,
      paroleChiave:
        paroleChiave.length > 0 ? paroleChiave : estraiParoleChiaveIA(contenutoPulito),
      visibilita: destinatari.visibilita,
      destinatarioSpecifica,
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
      isBozza: comeBozza,
    });

    resetCampi();
    setFeedback({
      testo: comeBozza
        ? `Materiale "${titoloPulito}" salvato nell'Archivio privato.`
        : `Materiale "${titoloPulito}" pubblicato con successo!`,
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
          {materialeIniziale && (
            <span className="score-badge">Modalità modifica</span>
          )}
        </div>
        <h1 className="page-title">
          {materialeIniziale
            ? `Modifica Materiale — ${materia}`
            : `Crea Materiale — ${materia}`}
        </h1>
        <p className="card-meta" style={{ margin: 0 }}>
          Genera automaticamente una scheda didattica con l&apos;AI partendo da un prompt
          oppure compilala manualmente. Puoi salvarla come bozza o pubblicarla subito a
          una classe, più classi, alunni specifici o nell&apos;Archivio Pubblico.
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
            Genera automaticamente materiale con AI
          </strong>
          <span className="card-meta">
            Descrivi l&apos;argomento, il livello o gli obiettivi della lezione nel prompt
            qui sotto.
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-start' }}>
          <textarea
            rows={2}
            aria-label="Prompt AI per generare il materiale"
            className="form-textarea"
            style={{
              flex: '1 1 320px',
              minHeight: '72px',
              backgroundColor: 'var(--bg-card)',
            }}
            placeholder={`Es. Crea una scheda semplice DSA su ${materia}: struttura della cellula vegetale con parole chiave e passaggi chiari`}
            value={promptAI}
            onChange={(e) => setPromptAI(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-audio"
            disabled={caricamentoAI}
            onClick={() => void gestisciGeneraConAI()}
            style={{ alignSelf: 'center' }}
          >
            {caricamentoAI ? 'Generazione AI...' : 'Genera materiale con AI'}
          </button>
        </div>
      </section>

      {/* FORM PRINCIPALE */}
      <section className="card" style={{ display: 'grid', gap: '16px' }}>
        <div style={{ display: 'grid', gap: '6px' }}>
          <label htmlFor="crea-mat-titolo" className="dsa-label">
            Titolo materiale *
          </label>
          <input
            id="crea-mat-titolo"
            type="text"
            className="form-input"
            placeholder="Es. La Respirazione Cellulare"
            value={titolo}
            onChange={(e) => setTitolo(e.target.value)}
          />
        </div>

        <div style={{ display: 'grid', gap: '6px' }}>
          <label htmlFor="crea-mat-contenuto" className="dsa-label">
            Contenuto della lezione *
          </label>
          <textarea
            id="crea-mat-contenuto"
            rows={5}
            className="form-textarea"
            placeholder="Scrivi il contenuto oppure usa il generatore AI qui sopra..."
            value={contenuto}
            onChange={(e) => setContenuto(e.target.value)}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-sm btn-audio"
              disabled={caricamentoSemplifica || !contenuto.trim()}
              onClick={() => void gestisciSemplificaManuale()}
            >
              {caricamentoSemplifica ? 'Semplificazione...' : 'Semplifica con AI'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              disabled={caricamentoMappa || !contenuto.trim()}
              onClick={() => void gestisciGeneraMappaAI()}
            >
              {caricamentoMappa ? 'Generazione mappa...' : 'Genera mappa concettuale AI'}
            </button>
          </div>
          {nodiMappa.length > 0 && (
            <QuickConceptMap
              titolo={titolo.trim() || materia}
              descrizione="Anteprima della mappa concettuale generata dall'AI:"
              nodi={nodiMappa}
            />
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-sm btn-audio"
            disabled={!contenuto.trim()}
            onClick={gestisciSemplificaManuale}
          >
            Genera testo semplificato DSA e parole chiave con IA
          </button>
        </div>

        {mostraSemplificato && (
          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--accent-audio)',
              display: 'grid',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <label htmlFor="crea-mat-semp" className="dsa-label">
                Versione semplificata ad alta leggibilità
              </label>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => {
                  setContenutoSemplificato('');
                  setParoleChiave([]);
                  setMostraSemplificato(false);
                }}
              >
                Rimuovi
              </button>
            </div>
            <textarea
              id="crea-mat-semp"
              rows={3}
              className="form-textarea"
              value={contenutoSemplificato}
              onChange={(e) => setContenutoSemplificato(e.target.value)}
            />
            {paroleChiave.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {paroleChiave.map((kw) => (
                  <span key={kw} className="keyword-pill">
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <SelettoreDestinatariPubblicazione
          idPrefisso="crea-mat"
          materia={materia}
          gruppiMateria={gruppiMateria}
          valore={destinatari}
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
            onClick={() => salvaMateriale(false)}
          >
            Pubblica materiale
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => salvaMateriale(true)}
          >
            Salva come bozza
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
                Vai a Bozze materiali →
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
