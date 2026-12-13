import { Fragment } from 'react';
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
  const {
    testoInLetturaId,
    indiceParolaAttiva,
    leggiTesto,
    fermaLettura,
  } = useDsa();

  const isInLettura = testoInLetturaId === idSorgente;
  const parole = testo.trim().split(/\s+/).filter(Boolean);

  const gestisciRiproduzione = () => {
    if (isInLettura) {
      fermaLettura();
    } else {
      leggiTesto(testo, idSorgente);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '10px' }}>
      <p style={{ margin: 0 }}>
        {parole.map((parola, indice) => {
          const evidenziata = isInLettura && indice === indiceParolaAttiva;
          return (
            <Fragment key={`${idSorgente}-parola-${indice}`}>
              <span className={evidenziata ? 'tts-word-active' : undefined}>
                {parola}
              </span>
              {indice < parole.length - 1 ? ' ' : ''}
            </Fragment>
          );
        })}
      </p>

      {mostraControllo && (
        <div>
          <button
            type="button"
            className={`btn btn-sm ${isInLettura ? 'btn-outline' : 'btn-audio'}`}
            onClick={gestisciRiproduzione}
            aria-pressed={isInLettura}
          >
            {isInLettura ? 'Ferma lettura' : etichettaAscolta}
          </button>
        </div>
      )}
    </div>
  );
}