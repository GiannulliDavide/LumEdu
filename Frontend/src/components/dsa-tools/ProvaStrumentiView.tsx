import { useState } from 'react';
import { useDsa } from '../../context/DsaContext';
import { useAuth } from '../../context/AuthContext';
import { valutaRispostaTestuale } from '../../utils/ortografia';
import { TtsTextReader } from './TtsTextReader';
import { VisualMathSupport } from './VisualMathSupport';
import { SupportCalculator } from './SupportCalculator';
import { VoiceDictationButton } from './VoiceDictationButton';
import type { TemaDsa } from '../../types/models';

const OPZIONI_TEMA: Array<{ id: TemaDsa; etichetta: string; bg: string; accent: string }> = [
  { id: 'crema', etichetta: 'Crema caldo', bg: '#f6f1e6', accent: '#2563eb' },
  { id: 'azzurro', etichetta: 'Azzurro riposante', bg: '#e7f1fb', accent: '#1d4ed8' },
  { id: 'grigio', etichetta: 'Grigio morbido', bg: '#eaedf2', accent: '#2f4f8f' },
];

const TESTO_ESEMPIO =
  'La fotosintesi clorofilliana è il processo naturale con cui le piante trasformano acqua, anidride carbonica e luce solare in ossigeno e zuccheri. Questo processo è fondamentale per la vita sulla Terra.';

export function ProvaStrumentiView() {
  const { ruolo } = useAuth();
  const {
    tema,
    setTema,
    tipoFont,
    setTipoFont,
    dimensioneTesto,
    setDimensioneTesto,
    spaziaturaLettere,
    setSpaziaturaLettere,
    spaziaturaParole,
    setSpaziaturaParole,
    interlinea,
    setInterlinea,
    righelloAttivo,
    setRighelloAttivo,
    bordiAltoContrasto,
    setBordiAltoContrasto,
    supportoNumericoAttivo,
    setSupportoNumericoAttivo,
    calcolatriceAttiva,
    setCalcolatriceAttiva,
    tolleranzaOrtografica,
    setTolleranzaOrtografica,
    ripristinaPredefinitiDsa,
    fermaLettura,
    testoInLetturaId,
  } = useDsa();

  const [testoPersonalizzato, setTestoPersonalizzato] = useState(TESTO_ESEMPIO);
  const [testoDettato, setTestoDettato] = useState('');
  const [provaOrtografiaInput, setProvaOrtografiaInput] = useState('clorofiliana');
  const [provaOrtografiaAttesa] = useState('clorofilliana');
  const [provaLinguistica, setProvaLinguistica] = useState(false);

  const esitoOrtografia = valutaRispostaTestuale({
    rispostaStudente: provaOrtografiaInput,
    soluzioneAttesa: provaOrtografiaAttesa,
    isMateriaLinguistica: provaLinguistica,
    tolleranzaAttiva: tolleranzaOrtografica,
  });

  const percentualeSpaziaturaLettere = Math.round((spaziaturaLettere / 0.15) * 15);

  return (
    <div className="page-section">
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '10px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <span className="subject-tag">
            {ruolo === 'docente' ? 'Area Docente' : 'Area Famiglia'} · Strumenti DSA
          </span>
          <span className="inline-pill-ok">Modalità prova interattiva</span>
        </div>
        <h1 className="page-title">Prova gli strumenti compensativi</h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
          Sperimenta dal vivo tutti gli strumenti compensativi integrati in LumEdu utilizzati
          dagli studenti durante lo studio e i quiz: personalizzazione visiva e tipografica,
          sintesi vocale con evidenziazione sincronizzata, righello di lettura digitale, linea
          dei numeri con blocchi logici, dettatura vocale e valutazione ortografica tollerante.
        </p>
      </section>

      {/* 1. ERGONOMIA VISIVA E TIPOGRAFICA (RNF-01, RNF-02) */}
      <section className="card" style={{ display: 'grid', gap: '16px' }}>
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
            <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
              1. Ergonomia visiva, temi e tipografia (RNF-01, RNF-02)
            </h2>
            <p className="card-meta" style={{ margin: '4px 0 0' }}>
              Solo font sans-serif e monospaced ad alta leggibilità, senza stile corsivo.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={ripristinaPredefinitiDsa}
          >
            Ripristina predefiniti
          </button>
        </div>

        <div className="form-row-3">
          {OPZIONI_TEMA.map((opz) => (
            <button
              key={opz.id}
              type="button"
              className={`theme-card ${tema === opz.id ? 'active' : ''}`}
              aria-pressed={tema === opz.id}
              onClick={() => setTema(opz.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '12px',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: '26px',
                  height: '26px',
                  borderRadius: '8px',
                  backgroundColor: opz.bg,
                  border: `2px solid ${opz.accent}`,
                  flexShrink: 0,
                }}
              />
              <strong>{opz.etichetta}</strong>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <span className="dsa-label">Tipo di carattere:</span>
          <button
            type="button"
            className={`btn btn-sm ${tipoFont === 'sans' ? 'btn-primary' : 'btn-outline'}`}
            aria-pressed={tipoFont === 'sans'}
            onClick={() => setTipoFont('sans')}
          >
            Sans-serif alta leggibilità
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tipoFont === 'mono' ? 'btn-primary' : 'btn-outline'}`}
            aria-pressed={tipoFont === 'mono'}
            onClick={() => setTipoFont('mono')}
          >
            Monospaced (spaziatura fissa)
          </button>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              marginLeft: 'auto',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={bordiAltoContrasto}
              onChange={(e) => setBordiAltoContrasto(e.target.checked)}
            />
            <span>Bordi alto contrasto</span>
          </label>
        </div>

        <div className="form-row-2">
          <label style={{ display: 'grid', gap: '6px' }}>
            <span className="card-meta">
              Dimensione testo: <strong>{dimensioneTesto.toFixed(1)} px</strong>
            </span>
            <input
              type="range"
              min={15}
              max={24}
              step={0.5}
              className="dsa-slider"
              value={dimensioneTesto}
              onChange={(e) => setDimensioneTesto(Number(e.target.value))}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px' }}>
            <span className="card-meta">
              Spaziatura inter-lettera: <strong>{spaziaturaLettere.toFixed(2)} em</strong> (~+{Math.max(0, percentualeSpaziaturaLettere)}%)
            </span>
            <input
              type="range"
              min={0}
              max={0.2}
              step={0.01}
              className="dsa-slider"
              value={spaziaturaLettere}
              onChange={(e) => setSpaziaturaLettere(Number(e.target.value))}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px' }}>
            <span className="card-meta">
              Spaziatura inter-parola: <strong>{spaziaturaParole.toFixed(2)} em</strong>
            </span>
            <input
              type="range"
              min={0}
              max={0.5}
              step={0.02}
              className="dsa-slider"
              value={spaziaturaParole}
              onChange={(e) => setSpaziaturaParole(Number(e.target.value))}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px' }}>
            <span className="card-meta">
              Interlinea: <strong>{interlinea.toFixed(2)}</strong>
            </span>
            <input
              type="range"
              min={1.0}
              max={2.4}
              step={0.05}
              className="dsa-slider"
              value={interlinea}
              onChange={(e) => setInterlinea(Number(e.target.value))}
            />
          </label>
        </div>
      </section>

      {/* 2. SINTESI VOCALE (TTS) + EVIDENZIAZIONE SINCRONIZZATA + RIGHELLO */}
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
          <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
            2. Sintesi vocale (TTS) &amp; Righello di lettura digitale (RF-15.1, RF-15.2)
          </h2>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className={`btn btn-sm ${righelloAttivo ? 'btn-primary' : 'btn-outline'}`}
              aria-pressed={righelloAttivo}
              onClick={() => setRighelloAttivo(!righelloAttivo)}
            >
              {righelloAttivo ? 'Disattiva righello di lettura' : 'Attiva righello di lettura'}
            </button>
            {testoInLetturaId && (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={fermaLettura}
              >
                Ferma lettura
              </button>
            )}
          </div>
        </div>

        <label style={{ display: 'grid', gap: '6px' }}>
          <span className="card-meta">
            Modifica il testo qui sotto e premi &laquo;Ascolta testo&raquo; per provare la
            lettura vocale con evidenziazione sincronizzata parola per parola:
          </span>
          <textarea
            rows={2}
            className="form-textarea"
            value={testoPersonalizzato}
            onChange={(e) => setTestoPersonalizzato(e.target.value)}
          />
        </label>

        <div
          style={{
            padding: '16px',
            borderRadius: 'var(--radius-lg)',
            backgroundColor: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
          }}
        >
          <TtsTextReader
            idSorgente="playground-tts"
            testo={testoPersonalizzato || TESTO_ESEMPIO}
            mostraControllo={true}
            etichettaAscolta="Ascolta testo con evidenziazione"
          />
        </div>
      </section>

      {/* 3. RAPPRESENTAZIONE VISIVA DELLE QUANTITÀ (RF-15.3) */}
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
          <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
            3. Linea dei numeri e blocchi logici (RF-15.3)
          </h2>
          <button
            type="button"
            className={`btn btn-sm ${supportoNumericoAttivo ? 'btn-primary' : 'btn-outline'}`}
            aria-pressed={supportoNumericoAttivo}
            onClick={() => setSupportoNumericoAttivo(!supportoNumericoAttivo)}
          >
            {supportoNumericoAttivo ? 'Supporto numerico attivo' : 'Attiva supporto numerico'}
          </button>
        </div>

        {supportoNumericoAttivo ? (
          <VisualMathSupport
            valoreIniziale={14}
            minimo={0}
            massimo={20}
            passo={1}
            descrizione="Seleziona un numero o usa i pulsanti per osservare decine e unità:"
          />
        ) : (
          <div className="empty-bento">
            Premi &laquo;Attiva supporto numerico&raquo; per provare la linea dei numeri e i
            blocchi logici.
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gap: '10px',
            paddingTop: '12px',
            borderTop: '1px solid var(--border-color)',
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
            <strong>Calcolatrice di supporto accessibile</strong>
            <button
              type="button"
              className={`btn btn-sm ${calcolatriceAttiva ? 'btn-primary' : 'btn-outline'}`}
              aria-pressed={calcolatriceAttiva}
              onClick={() => setCalcolatriceAttiva(!calcolatriceAttiva)}
            >
              {calcolatriceAttiva
                ? 'Calcolatrice attiva per lo studente'
                : 'Attiva calcolatrice'}
            </button>
          </div>
          <SupportCalculator mode="inline" inizialmenteAperta={true} />
        </div>
      </section>

      {/* 4. DETTATURA VOCALE (RF-15.4) */}
      <section className="card" style={{ display: 'grid', gap: '14px' }}>
        <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
          4. Dettatura vocale (RF-15.4)
        </h2>
        <p className="card-meta" style={{ margin: 0 }}>
          Premi &laquo;Detta testo di prova&raquo; e parla al microfono per verificare la
          trascrizione automatica in italiano.
        </p>

        <textarea
          rows={2}
          className="form-textarea"
          placeholder="Il testo dettato apparirà qui..."
          value={testoDettato}
          onChange={(e) => setTestoDettato(e.target.value)}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <VoiceDictationButton
            etichetta="Detta testo di prova"
            onTrascrizione={(trascritto) =>
              setTestoDettato((prev) =>
                prev.trim() ? `${prev.trim()} ${trascritto}` : trascritto
              )
            }
          />
          {testoDettato && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setTestoDettato('')}
            >
              Pulisci
            </button>
          )}
        </div>
      </section>

      {/* 5. TOLLERANZA ORTOGRAFICA NON PUNITIVA (RF-20) */}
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
          <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
            5. Valutazione tollerante agli errori ortografici (RF-20)
          </h2>
          <button
            type="button"
            className={`btn btn-sm ${tolleranzaOrtografica ? 'btn-primary' : 'btn-outline'}`}
            aria-pressed={tolleranzaOrtografica}
            onClick={() => setTolleranzaOrtografica(!tolleranzaOrtografica)}
          >
            {tolleranzaOrtografica ? 'Tolleranza attiva' : 'Attiva tolleranza'}
          </button>
        </div>

        <p className="card-meta" style={{ margin: 0 }}>
          Soluzione attesa: <strong>&laquo;{provaOrtografiaAttesa}&raquo;</strong>. Prova a
          scrivere errori minori (es. <code>clorofiliana</code>, <code>clorofillaina</code>,{' '}
          <code>klorofilliana</code>).
        </p>

        <div className="form-row-2" style={{ alignItems: 'center' }}>
          <input
            type="text"
            className="form-input"
            aria-label="Risposta di prova per tolleranza ortografica"
            value={provaOrtografiaInput}
            onChange={(e) => setProvaOrtografiaInput(e.target.value)}
          />
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={provaLinguistica}
              onChange={(e) => setProvaLinguistica(e.target.checked)}
            />
            <span>Simula materia linguistica (disattiva tolleranza)</span>
          </label>
        </div>

        <div
          role="status"
          className={`quiz-feedback ${
            esitoOrtografia.esito === 'errata' ? 'wrong' : 'correct'
          }`}
          style={{ marginTop: 0 }}
        >
          <strong>
            {esitoOrtografia.esito === 'esatta'
              ? 'Esatta — Punteggio pieno!'
              : esitoOrtografia.esito === 'esatta_con_avviso'
                ? 'Esatta con avviso non punitivo — Punteggio pieno!'
                : 'Non corretta (tolleranza disattivata o errore sostanziale)'}
          </strong>
          {esitoOrtografia.avvisoNonPunitivo && (
            <div style={{ marginTop: '4px' }}>{esitoOrtografia.avvisoNonPunitivo}</div>
          )}
        </div>
      </section>
    </div>
  );
}
