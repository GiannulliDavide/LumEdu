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
    if (disabled && inAscolto) {
      fermaRiconoscimento();
      setInAscolto(false);
      setMessaggioStato('');
    }
  }, [disabled, inAscolto]);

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

  return (
    <div style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
      <button
        type="button"
        className={`btn btn-sm ${inAscolto ? 'btn-primary' : 'btn-audio'}`}
        onClick={gestisciDettatura}
        disabled={disabled}
        aria-pressed={inAscolto}
      >
        {inAscolto ? 'Ferma microfono' : etichetta}
      </button>

      {messaggioStato && (
        <span
          aria-live="polite"
          style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}
        >
          {messaggioStato}
        </span>
      )}
    </div>
  );
}