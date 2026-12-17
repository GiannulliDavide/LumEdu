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

  const scalaIniziale: ScalaPreset = {
    id: 'iniziale',
    etichetta: `${minimo} – ${massimo} (passo ${Math.max(1, passo)})`,
    minimo,
    massimo: Math.max(minimo + 1, massimo),
    passo: Math.max(1, passo),
  };

  const presetCorrispondente = SCALE_PRESET.find(
    (p) =>
      p.minimo === scalaIniziale.minimo &&
      p.massimo === scalaIniziale.massimo &&
      p.passo === scalaIniziale.passo
  );

  const [scalaSelezionataId, setScalaSelezionataId] = useState<string>(
    presetCorrispondente?.id ?? 'iniziale'
  );

  const scalaAttiva =
    SCALE_PRESET.find((p) => p.id === scalaSelezionataId) ?? scalaIniziale;

  const [numeroSelezionato, setNumeroSelezionato] = useState<number>(() =>
    Math.max(scalaAttiva.minimo, Math.min(valoreIniziale, scalaAttiva.massimo))
  );

  if (!supportoNumericoAttivo) {
    return null;
  }

  const opzioniScale = presetCorrispondente
    ? SCALE_PRESET
    : [scalaIniziale, ...SCALE_PRESET];

  const nodi: number[] = [];
  for (let v = scalaAttiva.minimo; v <= scalaAttiva.massimo; v += scalaAttiva.passo) {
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
    <div className="visual-math-box" role="region" aria-label="Supporto visivo per il calcolo">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <span className="dsa-label">{descrizione}</span>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <label htmlFor={selectScalaId} className="user-badge">
            Scala:
          </label>
          <select
            id={selectScalaId}
            value={scalaSelezionataId}
            onChange={(e) => gestisciCambioScala(e.target.value)}
            className="form-select"
            style={{ width: 'auto', minWidth: '170px', padding: '6px 10px' }}
          >
            {opzioniScale.map((scala) => (
              <option key={scala.id} value={scala.id}>
                {scala.etichetta}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="dsa-group" style={{ flexWrap: 'wrap' }}>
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

        <strong className="score-badge mono-code" aria-live="polite">
          Valore: {numeroSelezionato}
        </strong>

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

      <div className="number-line" role="group" aria-label="Linea dei numeri interattiva">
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
        aria-label={`Rappresentazione a blocchi: ${isNegativo ? 'meno ' : ''}${numeroCentinaia} centinaia, ${numeroDecine} decine e ${numeroUnita} unità`}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '10px',
          paddingTop: '4px',
        }}
      >
        <span className="dsa-label">Blocchi logici:</span>

        {numeroSelezionato === 0 && (
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Nessun blocco (quantità zero)
          </span>
        )}

        {isNegativo && (
          <span
            className="mono-code"
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              backgroundColor: 'var(--accent-danger-soft)',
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
              borderRadius: '8px',
              backgroundColor: 'var(--accent-primary-hover)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.88rem',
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
                borderRadius: '8px',
                backgroundColor: 'var(--accent-primary-hover)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.88rem',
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
              borderRadius: '8px',
              backgroundColor: 'var(--accent-primary)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.88rem',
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
              width: '34px',
              height: '34px',
              borderRadius: '8px',
              border: '2px solid var(--accent-audio)',
              backgroundColor: 'var(--accent-audio-soft)',
              color: 'var(--text-primary)',
              display: 'inline-grid',
              placeItems: 'center',
              fontWeight: 700,
              fontSize: '0.85rem',
            }}
          >
            1
          </span>
        ))}
      </div>
    </div>
  );
}