import { Fragment, useState } from 'react';
import { useDsa } from '../../context/DsaContext';

interface TtsTextReaderProps {
  idSorgente: string;
  testo: string;
  mostraControllo?: boolean;
  etichettaAscolta?: string;
}

export function TtsTextReader({
  idSorgente,
  testo,
  mostraControllo = false,
  etichettaAscolta = 'Ascolta testo',
}: TtsTextReaderProps) {
  const { testoInLetturaId, indiceParolaAttiva, leggiTesto, fermaLettura } = useDsa();
  const [avvisoSupporto, setAvvisoSupporto] = useState('');

  const isInLettura = testoInLetturaId === idSorgente;
  const parole = testo.trim().split(/\s+/).filter(Boolean);

  const gestisciRiproduzione = () => {
    if (isInLettura) {
      fermaLettura();
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setAvvisoSupporto('Sintesi vocale non supportata da questo browser.');
      return;
    }

    setAvvisoSupporto('');
    leggiTesto(testo, idSorgente);
  };

  return (
    <div style={{ display: 'grid', gap: '10px' }}>
      <p style={{ margin: 0 }}>
        {parole.map((parola, indice) => {
          const evidenziata = isInLettura && indice === indiceParolaAttiva;
          return (
            <Fragment key={`${idSorgente}-parola-${indice}`}>
              <span className={evidenziata ? 'tts-word-active' : undefined}>{parola}</span>
              {indice < parole.length - 1 ? ' ' : ''}
            </Fragment>
          );
        })}
      </p>

      {mostraControllo && parole.length > 0 && (
        <div
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${isInLettura ? 'btn-outline' : 'btn-audio'}`}
            onClick={gestisciRiproduzione}
            aria-pressed={isInLettura}
            style={{
              borderRadius: '999px',
              padding: '6px 14px',
              boxShadow: 'var(--shadow-xs)',
              ...(isInLettura
                ? {
                    backgroundColor: 'var(--accent-danger-soft)',
                    borderColor: 'var(--accent-danger)',
                    color: 'var(--accent-danger-text)',
                  }
                : undefined),
            }}
          >
            {isInLettura ? (
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
                style={{ flexShrink: 0 }}
              >
                <rect x="6" y="6" width="12" height="12" rx="2.5" />
              </svg>
            ) : (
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
                style={{ flexShrink: 0 }}
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
            <span>{isInLettura ? 'Ferma lettura' : etichettaAscolta}</span>
          </button>

          {avvisoSupporto && (
            <span
              aria-live="polite"
              style={{
                fontSize: '0.82rem',
                fontWeight: 600,
                padding: '5px 10px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--accent-warning-soft)',
                border: '1px solid var(--accent-warning-border)',
                color: 'var(--accent-warning-text)',
              }}
            >
              {avvisoSupporto}
            </span>
          )}
        </div>
      )}
    </div>
  );
}