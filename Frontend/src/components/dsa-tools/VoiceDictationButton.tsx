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

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const gestisciDettatura = () => {
    if (inAscolto) {
      recognitionRef.current?.stop();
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
      registraUsoStrumento();
    };

    recognition.onresult = (evento) => {
      let testoTrascrittto = '';
      for (let i = evento.resultIndex; i < evento.results.length; i += 1) {
        if (evento.results[i].isFinal) {
          testoTrascrittto += evento.results[i][0].transcript;
        }
      }
      const risultatoPulito = testoTrascrittto.trim();
      if (risultatoPulito) {
        onTrascrizione(risultatoPulito);
      }
    };

    recognition.onerror = (evento) => {
      setInAscolto(false);
      if (evento.error === 'not-allowed') {
        setMessaggioStato('Permesso microfono negato dal browser.');
      } else {
        setMessaggioStato('Voce non riconosciuta, riprova.');
      }
    };

    recognition.onend = () => {
      setInAscolto(false);
      setMessaggioStato((prev) => (prev === 'Microfono attivo: parla ora...' ? '' : prev));
    };

    recognitionRef.current = recognition;
    recognition.start();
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