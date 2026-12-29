import { useState } from 'react';
import { useDsa } from '../../context/DsaContext';

export interface SupportCalculatorProps {
  mode?: 'inline' | 'floating';
  onInserisciRisultato?: (valore: string) => void;
  onChiudi?: () => void;
  titolo?: string;
  inizialmenteAperta?: boolean;
}

interface VoceCronologia {
  espressione: string;
  risultato: string;
}

type Operatore = '+' | '-' | '×' | '÷';

function eseguiOperazione(a: number, b: number, op: Operatore): number | null {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      if (b === 0) return null;
      return a / b;
  }
}

function formattaNumero(valore: number): string {
  if (!Number.isFinite(valore)) return 'Errore';
  const arrotondato = Math.round(valore * 1e10) / 1e10;
  return String(arrotondato);
}

function simboloOperatore(op: Operatore | null): string {
  return op ?? '';
}

export function SupportCalculator({
  mode = 'inline',
  onInserisciRisultato,
  onChiudi,
  titolo = 'Calcolatrice di supporto',
  inizialmenteAperta = true,
}: SupportCalculatorProps) {
  const { leggiTesto, fermaLettura, testoInLetturaId } = useDsa();

  const [aperta, setAperta] = useState(
    mode === 'floating' ? false : inizialmenteAperta
  );
  const [display, setDisplay] = useState('0');
  const [accumulatore, setAccumulatore] = useState<number | null>(null);
  const [operatore, setOperatore] = useState<Operatore | null>(null);
  const [inAttesaOperando, setInAttesaOperando] = useState(false);
  const [erroreDivisione, setErroreDivisione] = useState(false);
  const [cronologia, setCronologia] = useState<VoceCronologia[]>([]);
  const [feedbackCopia, setFeedbackCopia] = useState('');

  const sorgenteTtsId = `calc-tts-${mode}`;
  const inLettura = testoInLetturaId === sorgenteTtsId;

  const pulisciTutto = () => {
    setDisplay('0');
    setAccumulatore(null);
    setOperatore(null);
    setInAttesaOperando(false);
    setErroreDivisione(false);
    setFeedbackCopia('');
  };

  const inserisciCifra = (cifra: string) => {
    setFeedbackCopia('');
    if (erroreDivisione) {
      setDisplay(cifra);
      setAccumulatore(null);
      setOperatore(null);
      setInAttesaOperando(false);
      setErroreDivisione(false);
      return;
    }
    if (inAttesaOperando) {
      setDisplay(cifra);
      setInAttesaOperando(false);
      return;
    }
    setDisplay((prev) => (prev === '0' ? cifra : prev.length < 16 ? prev + cifra : prev));
  };

  const inserisciPunto = () => {
    setFeedbackCopia('');
    if (erroreDivisione) {
      setDisplay('0.');
      setErroreDivisione(false);
      setInAttesaOperando(false);
      return;
    }
    if (inAttesaOperando) {
      setDisplay('0.');
      setInAttesaOperando(false);
      return;
    }
    setDisplay((prev) => (prev.includes('.') ? prev : `${prev}.`));
  };

  const cancellaUltimo = () => {
    if (erroreDivisione) {
      pulisciTutto();
      return;
    }
    if (inAttesaOperando) return;
    setDisplay((prev) => {
      if (prev.length <= 1 || (prev.length === 2 && prev.startsWith('-'))) return '0';
      return prev.slice(0, -1);
    });
  };

  const invertiSegno = () => {
    if (erroreDivisione || display === '0') return;
    setDisplay((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
  };

  const applicaPercentuale = () => {
    if (erroreDivisione) return;
    const val = Number(display);
    if (!Number.isFinite(val)) return;
    const perc =
      accumulatore !== null && (operatore === '+' || operatore === '-')
        ? (accumulatore * val) / 100
        : val / 100;
    setDisplay(formattaNumero(perc));
  };

  const scegliOperatore = (nuovoOp: Operatore) => {
    if (erroreDivisione) return;
    const valoreCorrente = Number(display);
    if (!Number.isFinite(valoreCorrente)) return;

    if (accumulatore === null) {
      setAccumulatore(valoreCorrente);
      setOperatore(nuovoOp);
      setInAttesaOperando(true);
      return;
    }

    if (operatore && !inAttesaOperando) {
      const esito = eseguiOperazione(accumulatore, valoreCorrente, operatore);
      if (esito === null) {
        setErroreDivisione(true);
        setDisplay('Impossibile ÷ 0');
        setAccumulatore(null);
        setOperatore(null);
        setInAttesaOperando(false);
        return;
      }
      const esitoStr = formattaNumero(esito);
      setCronologia((prev) => [
        {
          espressione: `${formattaNumero(accumulatore)} ${operatore} ${formattaNumero(valoreCorrente)}`,
          risultato: esitoStr,
        },
        ...prev.slice(0, 5),
      ]);
      setDisplay(esitoStr);
      setAccumulatore(esito);
    }

    setOperatore(nuovoOp);
    setInAttesaOperando(true);
  };

  const calcolaRisultato = () => {
    if (erroreDivisione || accumulatore === null || !operatore) return;
    const valoreCorrente = Number(display);
    if (!Number.isFinite(valoreCorrente)) return;

    const esito = eseguiOperazione(accumulatore, valoreCorrente, operatore);
    if (esito === null) {
      setErroreDivisione(true);
      setDisplay('Impossibile ÷ 0');
      setAccumulatore(null);
      setOperatore(null);
      setInAttesaOperando(false);
      return;
    }

    const esitoStr = formattaNumero(esito);
    setCronologia((prev) => [
      {
        espressione: `${formattaNumero(accumulatore)} ${operatore} ${formattaNumero(valoreCorrente)}`,
        risultato: esitoStr,
      },
      ...prev.slice(0, 5),
    ]);
    setDisplay(esitoStr);
    setAccumulatore(null);
    setOperatore(null);
    setInAttesaOperando(true);
  };

  const copiaRisultato = async () => {
    if (erroreDivisione) return;
    try {
      await navigator.clipboard.writeText(display);
      setFeedbackCopia('Copiato');
      window.setTimeout(() => setFeedbackCopia(''), 1800);
    } catch {
      setFeedbackCopia('Usa il pulsante Inserisci');
      window.setTimeout(() => setFeedbackCopia(''), 2000);
    }
  };

  const leggiRisultato = () => {
    if (inLettura) {
      fermaLettura();
      return;
    }
    const testo = erroreDivisione
      ? 'Attenzione: non è possibile dividere per zero.'
      : `Il risultato è ${display.replace('.', ' virgola ').replace('-', 'meno ')}`;
    leggiTesto(testo, sorgenteTtsId);
  };

  const gestisciTastiera = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      inserisciCifra(e.key);
    } else if (e.key === '.' || e.key === ',') {
      e.preventDefault();
      inserisciPunto();
    } else if (e.key === '+') {
      e.preventDefault();
      scegliOperatore('+');
    } else if (e.key === '-') {
      e.preventDefault();
      scegliOperatore('-');
    } else if (e.key === '*' || e.key === 'x' || e.key === 'X') {
      e.preventDefault();
      scegliOperatore('×');
    } else if (e.key === '/') {
      e.preventDefault();
      scegliOperatore('÷');
    } else if (e.key === '%') {
      e.preventDefault();
      applicaPercentuale();
    } else if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      calcolaRisultato();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      cancellaUltimo();
    } else if (e.key === 'Escape') {
      pulisciTutto();
    }
  };

  const stileTasto = (variante: 'num' | 'op' | 'fn' | 'eq'): React.CSSProperties => {
    const base: React.CSSProperties = {
      minWidth: '44px',
      minHeight: '46px',
      borderRadius: '10px',
      fontSize: '1.05rem',
      fontWeight: 700,
      fontVariantNumeric: 'tabular-nums',
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      border: '1px solid var(--border-color)',
      transition: 'transform 0.08s ease, background-color 0.12s ease',
    };
    if (variante === 'op') {
      return {
        ...base,
        backgroundColor: 'var(--accent-primary-soft)',
        borderColor: 'var(--accent-primary)',
        color: 'var(--accent-primary)',
      };
    }
    if (variante === 'eq') {
      return {
        ...base,
        backgroundColor: 'var(--accent-primary)',
        borderColor: 'var(--accent-primary)',
        color: '#ffffff',
      };
    }
    if (variante === 'fn') {
      return {
        ...base,
        backgroundColor: 'var(--bg-primary)',
        color: 'var(--text-secondary)',
      };
    }
    return {
      ...base,
      backgroundColor: 'var(--bg-card)',
      color: 'var(--text-primary)',
    };
  };

  const corpoCalcolatrice = (
    <div
      role="region"
      aria-label={titolo}
      tabIndex={0}
      onKeyDown={gestisciTastiera}
      style={{
        display: 'grid',
        gap: '10px',
        padding: '14px',
        borderRadius: 'var(--radius-lg)',
        backgroundColor: 'var(--bg-card)',
        border: '2px solid var(--accent-primary)',
        boxShadow:
          mode === 'floating'
            ? '0 18px 40px rgba(15, 23, 42, 0.22)'
            : '0 4px 14px rgba(15, 23, 42, 0.06)',
        width: mode === 'floating' ? 'min(340px, calc(100vw - 24px))' : '100%',
        maxWidth: mode === 'inline' ? '380px' : undefined,
        outline: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <strong style={{ fontSize: '0.96rem' }}>{titolo}</strong>
        <div style={{ display: 'flex', gap: '6px' }}>
          {mode === 'floating' && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              style={{ minHeight: '36px', padding: '4px 10px' }}
              onClick={() => setAperta(false)}
              aria-label="Riduci calcolatrice"
            >
              Riduci
            </button>
          )}
          {onChiudi && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              style={{ minHeight: '36px', padding: '4px 10px' }}
              onClick={onChiudi}
              aria-label="Chiudi calcolatrice"
            >
              Chiudi
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          padding: '10px 14px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--bg-primary)',
          border: '1px solid var(--border-color)',
          textAlign: 'right',
          display: 'grid',
          gap: '2px',
          minHeight: '64px',
        }}
      >
        <span
          className="mono-num"
          style={{
            fontSize: '0.82rem',
            color: 'var(--text-muted)',
            minHeight: '18px',
          }}
        >
          {accumulatore !== null
            ? `${formattaNumero(accumulatore)} ${simboloOperatore(operatore)}`
            : ' '}
        </span>
        <output
          aria-live="polite"
          className="mono-num"
          style={{
            fontSize: erroreDivisione ? '1.1rem' : '1.65rem',
            fontWeight: 700,
            color: erroreDivisione
              ? 'var(--accent-danger-text, #b91c1c)'
              : 'var(--text-primary)',
            wordBreak: 'break-all',
          }}
        >
          {display}
        </output>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(44px, 1fr))',
          gap: '8px',
        }}
      >
        <button type="button" style={stileTasto('fn')} onClick={pulisciTutto} aria-label="Cancella tutto">
          C
        </button>
        <button type="button" style={stileTasto('fn')} onClick={cancellaUltimo} aria-label="Cancella ultima cifra">
          ⌫
        </button>
        <button type="button" style={stileTasto('fn')} onClick={applicaPercentuale} aria-label="Percentuale">
          %
        </button>
        <button type="button" style={stileTasto('op')} onClick={() => scegliOperatore('÷')} aria-label="Diviso">
          ÷
        </button>

        {['7', '8', '9'].map((c) => (
          <button key={c} type="button" style={stileTasto('num')} onClick={() => inserisciCifra(c)}>
            {c}
          </button>
        ))}
        <button type="button" style={stileTasto('op')} onClick={() => scegliOperatore('×')} aria-label="Per">
          ×
        </button>

        {['4', '5', '6'].map((c) => (
          <button key={c} type="button" style={stileTasto('num')} onClick={() => inserisciCifra(c)}>
            {c}
          </button>
        ))}
        <button type="button" style={stileTasto('op')} onClick={() => scegliOperatore('-')} aria-label="Meno">
          −
        </button>

        {['1', '2', '3'].map((c) => (
          <button key={c} type="button" style={stileTasto('num')} onClick={() => inserisciCifra(c)}>
            {c}
          </button>
        ))}
        <button type="button" style={stileTasto('op')} onClick={() => scegliOperatore('+')} aria-label="Più">
          +
        </button>

        <button type="button" style={stileTasto('fn')} onClick={invertiSegno} aria-label="Cambia segno">
          ±
        </button>
        <button type="button" style={stileTasto('num')} onClick={() => inserisciCifra('0')}>
          0
        </button>
        <button type="button" style={stileTasto('num')} onClick={inserisciPunto} aria-label="Virgola decimale">
          .
        </button>
        <button type="button" style={stileTasto('eq')} onClick={calcolaRisultato} aria-label="Uguale">
          =
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <button
          type="button"
          className="btn btn-sm btn-audio"
          onClick={leggiRisultato}
          style={{ flex: '1 1 110px' }}
        >
          {inLettura ? 'Ferma voce' : 'Leggi risultato'}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline"
          onClick={copiaRisultato}
          style={{ flex: '1 1 90px' }}
        >
          {feedbackCopia || 'Copia'}
        </button>
        {onInserisciRisultato && (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={erroreDivisione}
            onClick={() => onInserisciRisultato(display)}
            style={{ flex: '1 1 120px' }}
          >
            Usa risposta
          </button>
        )}
      </div>

      {cronologia.length > 0 && (
        <div
          style={{
            display: 'grid',
            gap: '4px',
            paddingTop: '8px',
            borderTop: '1px solid var(--border-color)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="card-meta" style={{ fontWeight: 700 }}>
              Passaggi svolti
            </span>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              style={{ minHeight: '28px', padding: '2px 8px', fontSize: '0.75rem' }}
              onClick={() => setCronologia([])}
            >
              Svuota
            </button>
          </div>
          {cronologia.map((voce, idx) => (
            <button
              key={`${voce.espressione}-${idx}`}
              type="button"
              className="mono-num"
              onClick={() => {
                setDisplay(voce.risultato);
                setErroreDivisione(false);
                setInAttesaOperando(true);
              }}
              style={{
                textAlign: 'left',
                padding: '4px 8px',
                borderRadius: '6px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-secondary)',
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
              title="Clicca per riprendere questo risultato"
            >
              {voce.espressione} = <strong>{voce.risultato}</strong>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  if (mode === 'floating') {
    return (
      <div
        style={{
          position: 'fixed',
          right: '18px',
          bottom: '18px',
          zIndex: 950,
          display: 'grid',
          justifyItems: 'end',
          gap: '8px',
        }}
      >
        {aperta ? (
          corpoCalcolatrice
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setAperta(true)}
            aria-label="Apri calcolatrice di supporto"
            style={{
              minHeight: '48px',
              padding: '10px 18px',
              borderRadius: '999px',
              boxShadow: '0 10px 24px rgba(15, 23, 42, 0.22)',
              fontWeight: 700,
            }}
          >
            Calcolatrice
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: '8px' }}>
      <button
        type="button"
        className={`btn btn-sm ${aperta ? 'btn-primary' : 'btn-outline'}`}
        aria-expanded={aperta}
        onClick={() => setAperta((prev) => !prev)}
        style={{ justifySelf: 'start' }}
      >
        {aperta ? 'Nascondi calcolatrice di supporto' : 'Apri calcolatrice di supporto'}
      </button>
      {aperta && corpoCalcolatrice}
    </div>
  );
}
