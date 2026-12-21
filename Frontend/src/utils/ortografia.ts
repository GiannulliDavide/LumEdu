export type TipologiaErroreOrtografico = 'doppie' | 'inversione' | 'omofoni';

export type EsitoValutazioneTestuale = 'esatta' | 'esatta_con_avviso' | 'errata';

export interface RisultatoValutazioneTestuale {
  esito: EsitoValutazioneTestuale;
  punteggioPieno: boolean;
  grafiaCorretta?: string;
  tipologieErrore: TipologiaErroreOrtografico[];
  avvisoNonPunitivo?: string;
}

const COPPIE_CAMBIO_SIGNIFICATO = new Set<string>([
  'a|ha',
  'anno|hanno',
  'e|è',
  'o|ho',
  'da|dà',
  'ce|c\'è',
  'cera|c\'era',
  'lago|l\'ago',
  'caro|carro',
  'casa|cassa',
  'cane|canne',
  'cappello|capello',
  'dita|ditta',
  'eco|ecco',
  'fato|fatto',
  'moto|motto',
  'nonno|nono',
  'palla|pala',
  'papa|papà',
  'pene|penne',
  'polo|pollo',
  'rosa|rossa',
  'sera|serra',
  'sete|sette',
  'sono|sonno',
  'torre|tore',
  'velo|vello',
  'cielo|celo',
]);

function alteraSignificato(a: string, b: string): boolean {
  return (
    COPPIE_CAMBIO_SIGNIFICATO.has(`${a}|${b}`) ||
    COPPIE_CAMBIO_SIGNIFICATO.has(`${b}|${a}`)
  );
}

function pulisciFrase(testo: string): string {
  return testo
    .trim()
    .toLowerCase()
    .replace(/[.,;:!?()[\]{}"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function rimuoviDoppie(parola: string): string {
  return parola.replace(/(.)\1+/g, '$1');
}

function haInversioneAdiacenteSingola(a: string, b: string): boolean {
  if (a.length < 4 || a.length !== b.length) return false;
  const diff: number[] = [];
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) diff.push(i);
    if (diff.length > 2) return false;
  }
  if (diff.length !== 2) return false;
  const [i1, i2] = diff;
  return i2 === i1 + 1 && a[i1] === b[i2] && a[i2] === b[i1];
}

function normalizzaOmofoni(parola: string): string {
  let out = parola
    .replace(/scie/g, '§e')
    .replace(/sce/g, '§e')
    .replace(/sci(?=[aou])/g, '§')
    .replace(/sc(?=[ei])/g, '§')
    .replace(/cie/g, 'ce')
    .replace(/gie/g, 'ge')
    .replace(/cqu|qqu|qu|cu/g, 'ku')
    .replace(/gn(?=[aeiou])/g, 'ɲ')
    .replace(/ni(?=[aeiou])/g, 'ɲ')
    .replace(/gli(?=[aeiou])/g, 'li')
    .replace(/ph/g, 'f');

  if (out.length >= 4 && out.startsWith('h')) {
    out = out.slice(1);
  }
  return out;
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
  );

  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      let valore = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + costo
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        valore = Math.min(valore, dp[i - 2][j - 2] + costo);
      }
      dp[i][j] = valore;
    }
  }
  return dp[m][n];
}

function analizzaSingolaParola(
  studente: string,
  attesa: string
): { valida: boolean; errore?: TipologiaErroreOrtografico } {
  if (studente === attesa) {
    return { valida: true };
  }

  if (/\d/.test(studente) || /\d/.test(attesa)) {
    return { valida: false };
  }

  if (alteraSignificato(studente, attesa)) {
    return { valida: false };
  }

  const distanza = damerauLevenshtein(studente, attesa);

  if (
    distanza <= 2 &&
    rimuoviDoppie(studente) === rimuoviDoppie(attesa) &&
    Math.abs(studente.length - attesa.length) <= 2
  ) {
    return { valida: true, errore: 'doppie' };
  }

  if (haInversioneAdiacenteSingola(studente, attesa)) {
    return { valida: true, errore: 'inversione' };
  }

  if (
    studente.length >= 4 &&
    attesa.length >= 4 &&
    distanza <= 2 &&
    normalizzaOmofoni(studente) === normalizzaOmofoni(attesa)
  ) {
    return { valida: true, errore: 'omofoni' };
  }

  return { valida: false };
}

function valutaControSoluzione(
  rispostaPulita: string,
  soluzioneOriginale: string,
  isMateriaLinguistica: boolean,
  tolleranzaAttiva: boolean
): RisultatoValutazioneTestuale {
  const soluzionePulita = pulisciFrase(soluzioneOriginale);

  if (!rispostaPulita || !soluzionePulita) {
    return { esito: 'errata', punteggioPieno: false, tipologieErrore: [] };
  }

  if (rispostaPulita === soluzionePulita) {
    return { esito: 'esatta', punteggioPieno: true, tipologieErrore: [] };
  }

  if (isMateriaLinguistica || !tolleranzaAttiva) {
    return { esito: 'errata', punteggioPieno: false, tipologieErrore: [] };
  }

  // I numeri devono corrispondere sempre in modo esatto
  const numeriStudente = rispostaPulita.match(/\d+/g)?.join('|') ?? '';
  const numeriAttesi = soluzionePulita.match(/\d+/g)?.join('|') ?? '';
  if (numeriStudente !== numeriAttesi) {
    return { esito: 'errata', punteggioPieno: false, tipologieErrore: [] };
  }

  const paroleStudente = rispostaPulita.split(' ');
  const paroleAttese = soluzionePulita.split(' ');
  if (paroleStudente.length !== paroleAttese.length) {
    return { esito: 'errata', punteggioPieno: false, tipologieErrore: [] };
  }

  const errori = new Set<TipologiaErroreOrtografico>();
  for (let i = 0; i < paroleStudente.length; i += 1) {
    const esitoParola = analizzaSingolaParola(paroleStudente[i], paroleAttese[i]);
    if (!esitoParola.valida) {
      return { esito: 'errata', punteggioPieno: false, tipologieErrore: [] };
    }
    if (esitoParola.errore) {
      errori.add(esitoParola.errore);
    }
  }

  const tipologieErrore = Array.from(errori);
  const grafiaCorretta = soluzioneOriginale.trim();

  return {
    esito: 'esatta_con_avviso',
    punteggioPieno: true,
    grafiaCorretta,
    tipologieErrore,
    avvisoNonPunitivo: `Risposta esatta! Punteggio pieno assegnato. Piccolo promemoria di grafia: «${grafiaCorretta}».`,
  };
}

export function valutaRispostaTestuale(params: {
  rispostaStudente: string;
  soluzioneAttesa: string;
  isMateriaLinguistica: boolean;
  tolleranzaAttiva?: boolean;
  sinonimiAccettati?: string[];
}): RisultatoValutazioneTestuale {
  const {
    rispostaStudente,
    soluzioneAttesa,
    isMateriaLinguistica,
    tolleranzaAttiva = true,
    sinonimiAccettati = [],
  } = params;

  const rispostaPulita = pulisciFrase(rispostaStudente);
  const candidati = [soluzioneAttesa, ...sinonimiAccettati];

  let migliorRisultato: RisultatoValutazioneTestuale = {
    esito: 'errata',
    punteggioPieno: false,
    tipologieErrore: [],
  };

  for (const candidato of candidati) {
    const esito = valutaControSoluzione(
      rispostaPulita,
      candidato,
      isMateriaLinguistica,
      tolleranzaAttiva
    );
    if (esito.esito === 'esatta') return esito;
    if (esito.esito === 'esatta_con_avviso') migliorRisultato = esito;
  }

  return migliorRisultato;
}