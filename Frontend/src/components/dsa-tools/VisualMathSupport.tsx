import { useState } from 'react';
import { useDsa } from '../../context/DsaContext';

interface VisualMathSupportProps {
  valoreIniziale?: number;
  massimo?: number;
  descrizione?: string;
}

export function VisualMathSupport({
  valoreIniziale = 4,
  massimo = 15,
  descrizione = 'Usa la linea dei numeri o i blocchi visivi per contare e confrontare le quantità:',
}: VisualMathSupportProps) {
  const { supportoNumericoAttivo } = useDsa();

  const limiteMassimo = Math.max(5, massimo);
  const [numeroSelezionato, setNumeroSelezionato] = useState<number>(() =>
    Math.max(0, Math.min(valoreIniziale, limiteMassimo))
  );

  if (!supportoNumericoAttivo) {
    return null;
  }

  const numeri = Array.from({ length: limiteMassimo + 1 }, (_, indice) => indice);
  const numeroDecine = Math.floor(numeroSelezionato / 10);
  const numeroUnita = numeroSelezionato % 10;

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

        <div className="dsa-group">
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => setNumeroSelezionato((prev) => Math.max(0, prev - 1))}
            disabled={numeroSelezionato <= 0}
            aria-label="Diminuisci di 1"
          >
            - 1
          </button>

          <strong className="score-badge mono-code" aria-live="polite">
            Valore: {numeroSelezionato}
          </strong>

          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => setNumeroSelezionato((prev) => Math.min(limiteMassimo, prev + 1))}
            disabled={numeroSelezionato >= limiteMassimo}
            aria-label="Aumenta di 1"
          >
            + 1
          </button>
        </div>
      </div>

      <div className="number-line" role="group" aria-label="Linea dei numeri interattiva">
        {numeri.map((valore) => {
          const attivo = valore === numeroSelezionato;
          return (
            <button
              key={valore}
              type="button"
              className={`number-node ${attivo ? 'highlighted' : ''}`}
              aria-pressed={attivo}
              onClick={() => setNumeroSelezionato(valore)}
              style={{
                minWidth: '44px',
                minHeight: '44px',
                cursor: 'pointer',
              }}
            >
              {valore}
            </button>
          );
        })}
      </div>

      <div
        aria-label={`Rappresentazione a blocchi: ${numeroDecine} decine e ${numeroUnita} unità`}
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