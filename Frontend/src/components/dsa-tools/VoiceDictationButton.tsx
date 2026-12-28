import { useEffect, useRef, useState } from 'react';
import { useDsa } from '../../context/DsaContext';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function ottieniSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const finestra = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return finestra.SpeechRecognition ?? finestra.webkitSpeechRecognition ?? null;
}

interface VoiceDictationButtonProps {
  onTrascrizione: (testoRiconosciuto: string) => void;
  etichetta?: string;
  disabled?: boolean;
}

export function VoiceDictationButton({
  onTrascrizione,
  etichetta = 'Detta risposta',
  disabled = false,
}: VoiceDictationButtonProps) {
  const { registraUsoStrumento } = useDsa();
  const [inAscolto, setInAscolto] = useState(false);
  const [messaggioStato, setMessaggioStato] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const fermaRiconoscimento = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignora eventuali errori se la sessione vocale è già chiusa
    }
    recognitionRef.current = null;
  };

  useEffect(() => {
    return () => {
      fermaRiconoscimento();
    };
  }, []);

  useEffect(() => {
    if (disabled) {
      fermaRiconoscimento();
    }
  }, [disabled]);

  const ascoltoAttivo = inAscolto && !disabled;
  const messaggioVisibile = disabled ? '' : messaggioStato;

  const gestisciDettatura = () => {
    if (disabled) return;

    if (inAscolto) {
      fermaRiconoscimento();
      setInAscolto(false);
      setMessaggioStato('');
      return;
    }

    const Costruttore = ottieniSpeechRecognition();
    if (!Costruttore) {
      setMessaggioStato('Dettatura vocale non supportata da questo browser.');
      return;
    }

    const recognition = new Costruttore();
    recognition.lang = 'it-IT';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setInAscolto(true);
      setMessaggioStato('Microfono attivo: parla ora...');
      registraUsoStrumento('dettatura');
    };

    recognition.onresult = (evento) => {
      let testoTrascritto = '';
      for (let i = evento.resultIndex; i < evento.results.length; i += 1) {
        if (evento.results[i].isFinal) {
          testoTrascritto += evento.results[i][0].transcript;
        }
      }
      const risultatoPulito = testoTrascritto.trim();
      if (risultatoPulito) {
        onTrascrizione(risultatoPulito);
      }
    };

    recognition.onerror = (evento) => {
      setInAscolto(false);
      recognitionRef.current = null;

      if (evento.error === 'not-allowed' || evento.error === 'service-not-allowed') {
        setMessaggioStato('Permesso microfono negato dal browser.');
      } else if (evento.error === 'audio-capture') {
        setMessaggioStato('Nessun microfono disponibile sul dispositivo.');
      } else if (evento.error === 'no-speech') {
        setMessaggioStato('Nessuna voce rilevata, riprova.');
      } else if (evento.error === 'network') {
        setMessaggioStato('Errore di rete durante la dettatura vocale.');
      } else {
        setMessaggioStato('Voce non riconosciuta, riprova.');
      }
    };

    recognition.onend = () => {
      setInAscolto(false);
      recognitionRef.current = null;
      setMessaggioStato((prev) => (prev === 'Microfono attivo: parla ora...' ? '' : prev));
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setInAscolto(false);
      setMessaggioStato('Impossibile avviare il microfono, riprova.');
    }
  };

  const isMessaggioAscolto = messaggioStato === 'Microfono attivo: parla ora...';

  return (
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
        className={`btn btn-sm ${inAscolto ? 'btn-outline' : 'btn-audio'}`}
        onClick={gestisciDettatura}
        disabled={disabled}
        aria-pressed={inAscolto}
        style={{
          borderRadius: '999px',
          padding: '6px 14px',
          boxShadow: 'var(--shadow-xs)',
          ...(inAscolto
            ? {
                backgroundColor: 'var(--accent-danger-soft)',
                borderColor: 'var(--accent-danger)',
                color: 'var(--accent-danger-text)',
              }
            : undefined),
        }}
      >
        {inAscolto ? (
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
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" x2="12" y1="19" y2="22" />
          </svg>
        )}
        <span>{ascoltoAttivo ? 'Ferma microfono' : etichetta}</span>
      </button>

      {messaggioVisibile && (
        <span
          aria-live="polite"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.82rem',
            fontWeight: 600,
            padding: '5px 10px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: isMessaggioAscolto
              ? 'var(--accent-primary-soft)'
              : 'var(--accent-warning-soft)',
            border: `1px solid ${
              isMessaggioAscolto
                ? 'var(--accent-primary)'
                : 'var(--accent-warning-border)'
            }`,
            color: isMessaggioAscolto
              ? 'var(--accent-primary-text)'
              : 'var(--accent-warning-text)',
          }}
        >
          {isMessaggioAscolto && (
            <span
              aria-hidden="true"
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: 'var(--accent-danger)',
                flexShrink: 0,
              }}
            />
          )}
          <span>{messaggioVisibile}</span>
        </span>
      )}
    </div>
  );
}