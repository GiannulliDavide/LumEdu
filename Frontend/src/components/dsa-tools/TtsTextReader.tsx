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
        <div style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className={`btn btn-sm ${isInLettura ? 'btn-outline' : 'btn-audio'}`}
            onClick={gestisciRiproduzione}
            aria-pressed={isInLettura}
          >
            {isInLettura ? 'Ferma lettura' : etichettaAscolta}
          </button>

          {avvisoSupporto && (
            <span
              aria-live="polite"
              style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}
            >
              {avvisoSupporto}
            </span>
          )}
        </div>
      )}
    </div>
  );
}