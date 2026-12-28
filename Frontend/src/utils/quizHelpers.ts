import type { CSSProperties } from 'react';
import type { TemaDsa, TipoDomanda } from '../types/models';

export const OPZIONI_TEMA_QUIZ: {
  id: TemaDsa;
  etichetta: string;
  sfondo: string;
  accento: string;
}[] = [
  { id: 'crema', etichetta: 'Crema Caldo', sfondo: '#f6f1e6', accento: '#2563eb' },
  { id: 'azzurro', etichetta: 'Azzurro Tenue', sfondo: '#e7f1fb', accento: '#1d4ed8' },
  { id: 'grigio', etichetta: 'Grigio Neutro', sfondo: '#eaedf2', accento: '#2f4f8f' },
];

const NUMERI_PARLATI_IT: Record<string, number> = {
  zero: 0,
  uno: 1,
  una: 1,
  due: 2,
  tre: 3,
  quattro: 4,
  cinque: 5,
  sei: 6,
  sette: 7,
  otto: 8,
  nove: 9,
  dieci: 10,
  undici: 11,
  dodici: 12,
  tredici: 13,
  quattordici: 14,
  quindici: 15,
  sedici: 16,
  diciassette: 17,
  diciotto: 18,
  diciannove: 19,
  venti: 20,
};

/** Converte un numero dettato a voce (in lettere o cifre) in stringa numerica. */
export function estraiNumeroDaVoce(testoVocale: string): string {
  const pulito = testoVocale
    .trim()
    .toLowerCase()
    .replace(/[.,;:!?]+$/, '')
    .trim();
  const isNegativo = pulito.startsWith('meno ');
  const senzaSegno = isNegativo ? pulito.slice(5).trim() : pulito;

  if (senzaSegno in NUMERI_PARLATI_IT) {
    const valore = NUMERI_PARLATI_IT[senzaSegno];
    return String(isNegativo ? -valore : valore);
  }

  const soloNumero = pulito
    .replace(/\s+/g, '')
    .replace(/\./g, ',')
    .replace(/[^\d,-]/g, '');
  return soloNumero || testoVocale.trim();
}

/** Calcola gli estremi della linea dei numeri in base al valore numerico atteso. */
export function calcolaScalaNumerica(valoreAtteso?: number) {
  if (typeof valoreAtteso !== 'number' || !Number.isFinite(valoreAtteso)) {
    return { minimo: 0, massimo: 12, passo: 1, valoreIniziale: 3 };
  }
  const absVal = Math.abs(valoreAtteso);
  if (valoreAtteso < 0) {
    if (absVal <= 10) return { minimo: -10, massimo: 10, passo: 1, valoreIniziale: 0 };
    if (absVal <= 20) return { minimo: -20, massimo: 20, passo: 2, valoreIniziale: 0 };
    return { minimo: -100, massimo: 100, passo: 10, valoreIniziale: 0 };
  }
  if (absVal <= 12) return { minimo: 0, massimo: 12, passo: 1, valoreIniziale: 3 };
  if (absVal <= 20) return { minimo: 0, massimo: 20, passo: 2, valoreIniziale: 4 };
  if (absVal <= 100) return { minimo: 0, massimo: 100, passo: 10, valoreIniziale: 10 };
  return { minimo: 0, massimo: 500, passo: 50, valoreIniziale: 50 };
}

/** Stile accessibile condiviso per i toggle di personalizzazione locale DSA del quiz. */
export function stileToggleOverride(attivo: boolean): CSSProperties {
  return {
    width: '100%',
    minHeight: '46px',
    padding: '8px 12px',
    borderRadius: 'var(--radius-md)',
    border: attivo ? '2px solid var(--accent-primary)' : '1px solid var(--border-strong)',
    backgroundColor: attivo ? 'var(--accent-primary-soft)' : 'var(--bg-card)',
    color: attivo ? 'var(--accent-primary-text)' : 'var(--text-primary)',
    fontFamily: 'inherit',
    fontSize: '0.86rem',
    fontWeight: attivo ? 700 : 600,
    textAlign: 'left',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    cursor: 'pointer',
  };
}

export function etichettaTipoDomanda(
  tipo: TipoDomanda,
  soloRipasso = false
): string {
  if (tipo === 'chiusa') return 'Scelta multipla';
  if (tipo === 'numerica') return 'Calcolo numerico';
  return soloRipasso
    ? 'Risposta aperta (autovalutazione ripasso)'
    : 'Risposta aperta (valutata dal docente)';
}
