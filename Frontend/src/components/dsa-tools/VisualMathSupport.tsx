import { useId, useState } from 'react';
import { useDsa } from '../../context/DsaContext';

interface ScalaPreset {
  id: string;
  etichetta: string;
  minimo: number;
  massimo: number;
  passo: number;
}

const SCALE_PRESET: ScalaPreset[] = [
  { id: '0-12', etichetta: '0 – 12 (passo 1)', minimo: 0, massimo: 12, passo: 1 },
  { id: '0-20', etichetta: '0 – 20 (passo 2)', minimo: 0, massimo: 20, passo: 2 },
  { id: '0-100', etichetta: '0 – 100 (passo 10)', minimo: 0, massimo: 100, passo: 10 },
  { id: '0-500', etichetta: '0 – 500 (passo 50)', minimo: 0, massimo: 500, passo: 50 },
  { id: '0-1000', etichetta: '0 – 1000 (passo 100)', minimo: 0, massimo: 1000, passo: 100 },
  { id: '-10-10', etichetta: '-10 – +10 (passo 1)', minimo: -10, massimo: 10, passo: 1 },
];

const MAX_NODI_VISIBILI = 60;

interface VisualMathSupportProps {
  valoreIniziale?: number;
  minimo?: number;
  massimo?: number;
  passo?: number;
  descrizione?: string;
}

export function VisualMathSupport({
  valoreIniziale = 4,
  minimo = 0,
  massimo = 15,
  passo = 1,
  descrizione = 'Usa la linea dei numeri o i blocchi visivi per contare e confrontare le quantità:',
}: VisualMathSupportProps) {
  const { supportoNumericoAttivo } = useDsa();
  const selectScalaId = useId();

  const passoSicuro = Number.isFinite(passo) ? Math.max(1, Math.round(passo)) : 1;
  const minimoSicuro = Number.isFinite(minimo) ? Math.round(minimo) : 0;
  const massimoSicuro = Number.isFinite(massimo)
    ? Math.max(minimoSicuro + 1, Math.round(massimo))
    : Math.max(minimoSicuro + 1, 15);
  const valoreInizialeSicuro = Number.isFinite(valoreIniziale)
    ? Math.round(valoreIniziale)
    : minimoSicuro;
  const valoreInizialeClamped = Math.max(
    minimoSicuro,
    Math.min(valoreInizialeSicuro, massimoSicuro)
  );

  const scalaIniziale: ScalaPreset = {
    id: 'iniziale',
    etichetta: `${minimoSicuro} – ${massimoSicuro} (passo ${passoSicuro})`,
    minimo: minimoSicuro,
    massimo: massimoSicuro,
    passo: passoSicuro,
  };

  const presetCorrispondente = SCALE_PRESET.find(
    (p) =>
      p.minimo === scalaIniziale.minimo &&
      p.massimo === scalaIniziale.massimo &&
      p.passo === scalaIniziale.passo
  );

  const idScalaIniziale = presetCorrispondente?.id ?? 'iniziale';
  const chiaveProps = `${minimoSicuro}|${massimoSicuro}|${passoSicuro}|${valoreInizialeClamped}`;

  const [prevChiaveProps, setPrevChiaveProps] = useState<string>(chiaveProps);
  const [scalaSelezionataId, setScalaSelezionataId] = useState<string>(idScalaIniziale);
  const [numeroSelezionato, setNumeroSelezionato] = useState<number>(valoreInizialeClamped);

  if (prevChiaveProps !== chiaveProps) {
    setPrevChiaveProps(chiaveProps);
    setScalaSelezionataId(idScalaIniziale);
    setNumeroSelezionato(valoreInizialeClamped);
  }

  if (!supportoNumericoAttivo) {
    return null;
  }

  const opzioniScale = presetCorrispondente
    ? SCALE_PRESET
    : [scalaIniziale, ...SCALE_PRESET];

  const scalaAttiva =
    opzioniScale.find((p) => p.id === scalaSelezionataId) ?? scalaIniziale;

  const ampiezza = scalaAttiva.massimo - scalaAttiva.minimo;
  const passoNodi =
    ampiezza / scalaAttiva.passo > MAX_NODI_VISIBILI
      ? Math.ceil(ampiezza / MAX_NODI_VISIBILI)
      : scalaAttiva.passo;

  const nodi: number[] = [];
  for (let v = scalaAttiva.minimo; v <= scalaAttiva.massimo; v += passoNodi) {
    nodi.push(v);
  }
  if (nodi[nodi.length - 1] !== scalaAttiva.massimo) {
    nodi.push(scalaAttiva.massimo);
  }

  const gestisciCambioScala = (nuovoId: string) => {
    const trovata = opzioniScale.find((s) => s.id === nuovoId);
    if (!trovata) return;
    setScalaSelezionataId(trovata.id);
    setNumeroSelezionato((prev) =>
      Math.max(trovata.minimo, Math.min(prev, trovata.massimo))
    );
  };

  const modificaDi = (delta: number) => {
    setNumeroSelezionato((prev) =>
      Math.max(scalaAttiva.minimo, Math.min(scalaAttiva.massimo, prev + delta))
    );
  };

  const isNegativo = numeroSelezionato < 0;
  const valoreAssoluto = Math.abs(numeroSelezionato);
  const numeroCentinaia = Math.floor(valoreAssoluto / 100);
  const numeroDecine = Math.floor((valoreAssoluto % 100) / 10);
  const numeroUnita = valoreAssoluto % 10;

  return (
    <div
      className="visual-math-box"
      role="region"
      aria-label="Supporto visivo per il calcolo"
      style={{
        gap: '14px',
        padding: '16px',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border-color)',
        backgroundColor: 'var(--bg-card)',
        boxShadow: 'var(--shadow-xs)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          paddingBottom: '10px',
          borderBottom: '1px solid var(--border-color)',
        }}
      >
        <div style={{ display: 'grid', gap: '4px', flex: '1 1 240px', minWidth: 0 }}>
          <div>
            <span className="subject-tag" style={{ fontSize: '0.7rem', padding: '3px 9px' }}>
              Supporto visivo calcolo
            </span>
          </div>
          <span className="dsa-label" style={{ fontSize: '0.94rem', color: 'var(--text-primary)' }}>
            {descrizione}
          </span>
        </div>

        <div
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <label htmlFor={selectScalaId} className="dsa-label" style={{ fontSize: '0.84rem' }}>
            Scala:
          </label>
          <select
            id={selectScalaId}
            value={scalaSelezionataId}
            onChange={(e) => gestisciCambioScala(e.target.value)}
            className="form-select"
            style={{
              width: 'auto',
              minWidth: '180px',
              padding: '6px 12px',
              backgroundColor: 'var(--bg-primary)',
            }}
          >
            {opzioniScale.map((scala) => (
              <option key={scala.id} value={scala.id}>
                {scala.etichetta}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          padding: '10px 12px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--bg-primary)',
          border: '1px solid var(--border-color)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          {scalaAttiva.passo > 1 && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => modificaDi(-scalaAttiva.passo)}
              disabled={numeroSelezionato <= scalaAttiva.minimo}
              aria-label={`Diminuisci di ${scalaAttiva.passo}`}
            >
              − {scalaAttiva.passo}
            </button>
          )}

          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => modificaDi(-1)}
            disabled={numeroSelezionato <= scalaAttiva.minimo}
            aria-label="Diminuisci di 1"
          >
            − 1
          </button>
        </div>

        <strong
          className="score-badge mono-code"
          aria-live="polite"
          style={{ fontSize: '0.96rem', padding: '6px 18px' }}
        >
          Valore: {numeroSelezionato}
        </strong>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => modificaDi(1)}
            disabled={numeroSelezionato >= scalaAttiva.massimo}
            aria-label="Aumenta di 1"
          >
            + 1
          </button>

          {scalaAttiva.passo > 1 && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => modificaDi(scalaAttiva.passo)}
              disabled={numeroSelezionato >= scalaAttiva.massimo}
              aria-label={`Aumenta di ${scalaAttiva.passo}`}
            >
              + {scalaAttiva.passo}
            </button>
          )}
        </div>
      </div>

      <div
        className="number-line"
        role="group"
        aria-label="Linea dei numeri interattiva"
        style={{
          padding: '10px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--bg-primary)',
          border: '1px solid var(--border-color)',
        }}
      >
        {nodi.map((valore) => {
          const attivo = valore === numeroSelezionato;
          return (
            <button
              key={valore}
              type="button"
              className={`number-node ${attivo ? 'highlighted' : ''}`}
              aria-pressed={attivo}
              onClick={() => setNumeroSelezionato(valore)}
            >
              {valore}
            </button>
          );
        })}
      </div>

      <div
        role="group"
        aria-label={`Rappresentazione a blocchi: ${isNegativo ? 'meno ' : ''}${numeroCentinaia} centinaia, ${numeroDecine} decine e ${numeroUnita} unità`}
        style={{
          display: 'grid',
          gap: '10px',
          padding: '12px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--bg-primary)',
          border: '1px solid var(--border-color)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <span className="dsa-label" style={{ fontSize: '0.88rem' }}>
            Blocchi logici
          </span>
          <span className="value-pill mono-code">
            {isNegativo ? '− ' : ''}
            {numeroCentinaia}C · {numeroDecine}D · {numeroUnita}U
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {numeroSelezionato === 0 && (
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Nessun blocco (quantità zero)
            </span>
          )}

          {isNegativo && (
            <span
              className="mono-code"
              style={{
                padding: '6px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--accent-danger-soft)',
                border: '1px solid var(--accent-danger)',
                color: 'var(--accent-danger-text)',
                fontWeight: 700,
                fontSize: '0.85rem',
              }}
            >
              Segno negativo (−)
            </span>
          )}

          {numeroCentinaia > 6 ? (
            <span
              className="mono-code"
              style={{
                padding: '6px 14px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--accent-primary-hover)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.86rem',
                boxShadow: 'var(--shadow-xs)',
              }}
            >
              {numeroCentinaia} × 100 (Centinaia)
            </span>
          ) : (
            Array.from({ length: numeroCentinaia }).map((_, idxCentinaio) => (
              <span
                key={`centinaio-${idxCentinaio}`}
                className="mono-code"
                style={{
                  padding: '6px 14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--accent-primary-hover)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  boxShadow: 'var(--shadow-xs)',
                }}
              >
                100 (Centinaio)
              </span>
            ))
          )}

          {Array.from({ length: numeroDecine }).map((_, idxDecina) => (
            <span
              key={`decina-${idxDecina}`}
              className="mono-code"
              style={{
                padding: '6px 14px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--accent-primary)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.86rem',
                boxShadow: 'var(--shadow-xs)',
              }}
            >
              10 (Decina)
            </span>
          ))}

          {Array.from({ length: numeroUnita }).map((_, idxUnita) => (
            <span
              key={`unita-${idxUnita}`}
              className="mono-code"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-sm)',
                border: '2px solid var(--accent-audio)',
                backgroundColor: 'var(--accent-audio-soft)',
                color: 'var(--accent-audio-text)',
                display: 'inline-grid',
                placeItems: 'center',
                fontWeight: 700,
                fontSize: '0.86rem',
              }}
            >
              1
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}