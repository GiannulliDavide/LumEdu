export type EsitoValutazioneTestuale = 'esatta' | 'esatta_con_avviso' | 'errata';

export type TipoTolleranzaApplicata =
  | 'omissione_doppia'
  | 'inversione_adiacente'
  | 'grafema_omofono'
  | 'combinazione_minore';

export interface InputValutazioneTestuale {
  rispostaStudente: string;
  soluzioneAttesa: string;
  isMateriaLinguistica: boolean;
  tolleranzaAttiva: boolean;
  sinonimiAccettati?: string[];
}

export interface RisultatoValutazioneTestuale {
  esito: EsitoValutazioneTestuale;
  punteggioPieno: boolean;
  avvisoNonPunitivo?: string;
  grafiaCorretta?: string;
  motivoTolleranza?: TipoTolleranzaApplicata;
}

/**
 * Coppie minime italiane in cui omissione/raddoppiamento, h muta o omofonia
 * alterano il significato della parola: NON vanno mai tollerate.
 */
const COPPIE_SIGNIFICATO_DIVERSO: ReadonlyArray<readonly [string, string]> = [
  ['anno', 'hanno'],
  ['a', 'ha'],
  ['o', 'ho'],
  ['ai', 'hai'],
  ['casa', 'cassa'],
  ['caro', 'carro'],
  ['pala', 'palla'],
  ['note', 'notte'],
  ['rosa', 'rossa'],
  ['nono', 'nonno'],
  ['polo', 'pollo'],
  ['seta', 'setta'],
  ['fato', 'fatto'],
  ['moto', 'motto'],
  ['tono', 'tonno'],
  ['vano', 'vanno'],
  ['sono', 'sonno'],
  ['copia', 'coppia'],
  ['pena', 'penna'],
  ['bara', 'barra'],
  ['faro', 'farro'],
  ['mola', 'molla'],
  ['camino', 'cammino'],
  ['capello', 'cappello'],
  ['dita', 'ditta'],
  ['mole', 'molle'],
  ['papa', 'pappa'],
  ['tore', 'torre'],
  ['sera', 'serra'],
  ['spala', 'spalla'],
  ['tufo', 'tuffo'],
  ['cane', 'canne'],
  ['bevi', 'bevvi'],
  ['belo', 'bello'],
  ['cieco', 'ceco'],
  ['mago', 'maggio'],
  ['sede', 'sedie'],
  ['messo', 'meso'],
  ['fuso', 'fusso'],
];

const MAPPA_COUPLE_SET = new Set<string>(
  COPPIE_SIGNIFICATO_DIVERSO.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`])
);

function pulisciBase(testo: string): string {
  return testo
    .trim()
    .toLowerCase()
    .replace(/[.,;:!?()«»"’'[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function rimuoviAccenti(testo: string): string {
  return testo.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function isSoloNumerica(parola: string): boolean {
  return /^[+-]?\d+([.,]\d+)?$/.test(parola);
}

function alteraSignificato(studente: string, attesa: string): boolean {
  const s = rimuoviAccenti(studente);
  const a = rimuoviAccenti(attesa);
  if (s === a) return false;
  return MAPPA_COUPLE_SET.has(`${s}|${a}`);
}

/** Riduce sequenze di lettere identiche consecutive a una sola occorrenza. */
function collassaDoppie(parola: string): string {
  return parola.replace(/(.)\1+/g, '$1');
}

/**
 * Tollera l'omissione di doppie (o raddoppiamento involontario isolato)
 * senza accettare parole troncate o alterazioni di altre lettere.
 */
function isErroreDoppie(studente: string, attesa: string): boolean {
  const s = rimuoviAccenti(studente);
  const a = rimuoviAccenti(attesa);
  if (s === a || s.length < 4 || a.length < 4) return false;
  if (isSoloNumerica(s) || isSoloNumerica(a)) return false;

  const diffLunghezza = Math.abs(s.length - a.length);
  const limiteDiff = a.length >= 8 ? 2 : 1;
  if (diffLunghezza === 0 || diffLunghezza > limiteDiff) return false;

  return collassaDoppie(s) === collassaDoppie(a);
}

/**
 * Tollera una sola inversione tra due lettere adiacenti (es. "glcuosio" vs "glucosio"),
 * esclusi acronimi brevi (<= 3 lettere, es. RAM vs ARM) e numeri.
 */
function isInversioneAdiacente(studente: string, attesa: string): boolean {
  const s = rimuoviAccenti(studente);
  const a = rimuoviAccenti(attesa);
  if (s === a || s.length !== a.length || a.length < 4) return false;
  if (isSoloNumerica(s) || isSoloNumerica(a)) return false;

  const differenze: number[] = [];
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] !== a[i]) differenze.push(i);
    if (differenze.length > 2) return false;
  }

  if (differenze.length !== 2) return false;
  const [i, j] = differenze;
  return j === i + 1 && s[i] === a[j] && s[j] === a[i];
}

/**
 * Normalizzazione fonetica controllata per i principali grafemi omofoni italiani:
 * cqu / qqu / qu / cu+vocale, cie/ce, gie/ge, scie/sce, gn/ni, gli+vocale/li, ch/k.
 */
function normalizzaOmofoni(parola: string): string {
  return rimuoviAccenti(parola)
    .replace(/ph/g, 'f')
    .replace(/y/g, 'i')
    .replace(/np/g, 'mp')
    .replace(/nb/g, 'mb')
    .replace(/cqu/g, 'ku')
    .replace(/qqu/g, 'ku')
    .replace(/cq/g, 'k')
    .replace(/qu/g, 'ku')
    .replace(/cu(?=[aeio])/g, 'ku')
    .replace(/scie/g, 'sce')
    .replace(/cie/g, 'ce')
    .replace(/gie/g, 'ge')
    .replace(/gli(?=[aeou])/g, 'li')
    .replace(/gni/g, 'ni')
    .replace(/gn/g, 'ni')
    .replace(/ch(?=[ei])/g, 'k')
    .replace(/k(?=[aouei])/g, 'k')
    .replace(/c(?=[aou])/g, 'k');
}

function distanzaDamerauLevenshtein(a: string, b: string): number {
  const lenA = a.length;
  const lenB = b.length;
  if (a === b) return 0;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
    new Array<number>(lenB + 1).fill(0)
  );
  for (let i = 0; i <= lenA; i += 1) dp[i][0] = i;
  for (let j = 0; j <= lenB; j += 1) dp[0][j] = j;

  for (let i = 1; i <= lenA; i += 1) {
    for (let j = 1; j <= lenB; j += 1) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + costo
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[lenA][lenB];
}

function isScambioOmofono(studente: string, attesa: string): boolean {
  const s = rimuoviAccenti(studente);
  const a = rimuoviAccenti(attesa);
  if (s === a || a.length < 3) return false;
  if (isSoloNumerica(s) || isSoloNumerica(a)) return false;

  return normalizzaOmofoni(s) === normalizzaOmofoni(a);
}

function valutaCoppiaParole(
  studente: string,
  attesa: string
): { valida: boolean; motivo?: TipoTolleranzaApplicata } {
  const sNorm = rimuoviAccenti(studente);
  const aNorm = rimuoviAccenti(attesa);

  if (sNorm === aNorm) {
    return { valida: true };
  }

  // Guardia semantica prioritaria: se cambia significato, rifiuta sempre.
  if (alteraSignificato(studente, attesa)) {
    return { valida: false };
  }

  if (isErroreDoppie(studente, attesa)) {
    return { valida: true, motivo: 'omissione_doppia' };
  }

  if (isInversioneAdiacente(studente, attesa)) {
    return { valida: true, motivo: 'inversione_adiacente' };
  }

  if (isScambioOmofono(studente, attesa)) {
    return { valida: true, motivo: 'grafema_omofono' };
  }

  // Combinazione minore sicura (es. "insuficente" -> omofonia cie/ce + doppia f mancante)
  const sCombo = collassaDoppie(normalizzaOmofoni(studente));
  const aCombo = collassaDoppie(normalizzaOmofoni(attesa));
  if (
    aNorm.length >= 5 &&
    !isSoloNumerica(sNorm) &&
    !isSoloNumerica(aNorm) &&
    Math.abs(sNorm.length - aNorm.length) <= 2 &&
    sCombo === aCombo
  ) {
    return { valida: true, motivo: 'combinazione_minore' };
  }

  // Tolleranza lieve Damerau-Levenshtein (anche combinata con omofoni/doppie)
  if (
    aNorm.length >= 5 &&
    !isSoloNumerica(sNorm) &&
    !isSoloNumerica(aNorm)
  ) {
    const sOmof = normalizzaOmofoni(sNorm);
    const aOmof = normalizzaOmofoni(aNorm);
    const dist = Math.min(
      distanzaDamerauLevenshtein(sNorm, aNorm),
      distanzaDamerauLevenshtein(sOmof, aOmof)
    );
    const soglia = aNorm.length >= 9 ? 2 : 1;
    if (dist <= soglia) {
      return { valida: true, motivo: 'combinazione_minore' };
    }
  }

  return { valida: false };
}

function confrontaConCandidata(
  rispostaStudente: string,
  soluzioneCanon: string,
  isMateriaLinguistica: boolean,
  tolleranzaAttiva: boolean
): RisultatoValutazioneTestuale {
  const sPulita = pulisciBase(rispostaStudente);
  const aPulita = pulisciBase(soluzioneCanon);

  if (!sPulita || !aPulita) {
    return { esito: 'errata', punteggioPieno: false };
  }

  // Nelle materie linguistiche accenti e grafia devono coincidere esattamente.
  if (isMateriaLinguistica) {
    return sPulita === aPulita
      ? { esito: 'esatta', punteggioPieno: true }
      : { esito: 'errata', punteggioPieno: false };
  }

  // Nelle materie non linguistiche il match esatto (o solo accenti) vale punteggio pieno.
  if (sPulita === aPulita || rimuoviAccenti(sPulita) === rimuoviAccenti(aPulita)) {
    return { esito: 'esatta', punteggioPieno: true };
  }

  if (!tolleranzaAttiva) {
    return { esito: 'errata', punteggioPieno: false };
  }

  const paroleStudente = sPulita.split(' ');
  const paroleAttese = aPulita.split(' ');
  if (paroleStudente.length !== paroleAttese.length) {
    return { esito: 'errata', punteggioPieno: false };
  }

  const motiviRilevati: TipoTolleranzaApplicata[] = [];
  for (let i = 0; i < paroleStudente.length; i += 1) {
    const verifica = valutaCoppiaParole(paroleStudente[i], paroleAttese[i]);
    if (!verifica.valida) {
      return { esito: 'errata', punteggioPieno: false };
    }
    if (verifica.motivo) {
      motiviRilevati.push(verifica.motivo);
    }
  }

  const motivoFinale: TipoTolleranzaApplicata | undefined =
    motiviRilevati.length === 0
      ? undefined
      : new Set(motiviRilevati).size === 1
        ? motiviRilevati[0]
        : 'combinazione_minore';

  return {
    esito: 'esatta_con_avviso',
    punteggioPieno: true,
    grafiaCorretta: soluzioneCanon.trim(),
    motivoTolleranza: motivoFinale,
    avvisoNonPunitivo: `Risposta esatta! Punteggio pieno assegnato. Piccolo promemoria di grafia: «${soluzioneCanon.trim()}».`,
  };
}

export function valutaRispostaTestuale(
  input: InputValutazioneTestuale
): RisultatoValutazioneTestuale {
  const candidate = [
    input.soluzioneAttesa,
    ...(input.sinonimiAccettati ?? []),
  ].filter((c) => c.trim().length > 0);

  let migliorRisultatoConAvviso: RisultatoValutazioneTestuale | null = null;

  for (const candidata of candidate) {
    const esito = confrontaConCandidata(
      input.rispostaStudente,
      candidata,
      input.isMateriaLinguistica,
      input.tolleranzaAttiva
    );

    if (esito.esito === 'esatta') {
      return esito;
    }

    if (esito.esito === 'esatta_con_avviso' && !migliorRisultatoConAvviso) {
      migliorRisultatoConAvviso = esito;
    }
  }

  return migliorRisultatoConAvviso ?? { esito: 'errata', punteggioPieno: false };
}