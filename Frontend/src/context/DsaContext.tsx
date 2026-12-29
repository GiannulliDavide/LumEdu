import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import type { TemaDsa, TipoFontDsa } from '../types/models';

export type TipoStrumentoDsa = 'tts' | 'righello' | 'dettatura' | 'altro';

export interface ContatoriStrumentiDsa {
  tts: number;
  righello: number;
  dettatura: number;
}

export interface ImpostazioniDsaVisive {
  tema: TemaDsa;
  tipoFont?: TipoFontDsa;
  dimensioneTesto: number;
  spaziaturaLettere: number;
  spaziaturaParole: number;
  interlinea: number;
  righelloAttivo: boolean;
  bordiAltoContrasto: boolean;
  supportoNumericoAttivo: boolean;
  calcolatriceAttiva?: boolean;
  tolleranzaOrtografica: boolean;
  sintesiVocaleAutomatica: boolean;
  dettaturaAttiva?: boolean;
}

export type OverrideDsaQuizLocale = Partial<ImpostazioniDsaVisive>;

export interface EsitoOnboardingQuiz {
  completatoIl: string;
  punteggioLettura: number;
  punteggioCalcolo: number;
  tempoMedioRispostaSec: number;
  erroriOrtograficiRilevati: number;
  risposteCorrette: number;
  totaleDomande: number;
  supportiSuggeriti: string[];
  risposte?: Record<string, string | number>;
  motivazioni?: string[];
  suggerisciDettatura?: boolean;
  configurazioneConsigliata?: OverrideDsaQuizLocale;
}

export interface PreferenzeInizialiDsa {
  difficoltaLettura: boolean;
  difficoltaCalcolo: boolean;
  temaPreferito: TemaDsa;
  attivaRighello: boolean;
  difficoltaOrtografia?: boolean;
  tolleranzaOrtografica?: boolean;
  preferenzaAudio?: boolean;
  bordiAltoContrasto?: boolean;
  tipoFont?: TipoFontDsa;
  dettaturaAttiva?: boolean;
  dimensioneTesto?: number;
  spaziaturaLettere?: number;
  spaziaturaParole?: number;
  interlinea?: number;
  esitoQuiz?: EsitoOnboardingQuiz;
}

interface ConfigDsaSalvata extends ImpostazioniDsaVisive {
  tipoFont: TipoFontDsa;
  calcolatriceAttiva: boolean;
  dettaturaAttiva: boolean;
  sessioniConsecutiveDsa: number;
  ultimaDataSessione: string | null;
  utilizziStrumenti: ContatoriStrumentiDsa;
  onboardingCompletato: boolean;
  esitoOnboarding: EsitoOnboardingQuiz | null;
}

interface DsaContextType {
  tema: TemaDsa;
  setTema: (t: TemaDsa) => void;
  tipoFont: TipoFontDsa;
  setTipoFont: (f: TipoFontDsa) => void;
  dimensioneTesto: number;
  setDimensioneTesto: (v: number) => void;
  spaziaturaLettere: number;
  setSpaziaturaLettere: (v: number) => void;
  spaziaturaParole: number;
  setSpaziaturaParole: (v: number) => void;
  interlinea: number;
  setInterlinea: (v: number) => void;
  righelloAttivo: boolean;
  setRighelloAttivo: (v: boolean) => void;
  bordiAltoContrasto: boolean;
  setBordiAltoContrasto: (v: boolean) => void;
  supportoNumericoAttivo: boolean;
  setSupportoNumericoAttivo: (v: boolean) => void;
  calcolatriceAttiva: boolean;
  setCalcolatriceAttiva: (v: boolean) => void;
  tolleranzaOrtografica: boolean;
  setTolleranzaOrtografica: (v: boolean) => void;
  sintesiVocaleAutomatica: boolean;
  setSintesiVocaleAutomatica: (v: boolean) => void;
  dettaturaAttiva: boolean;
  setDettaturaAttiva: (v: boolean) => void;
  configGlobale: ImpostazioniDsaVisive;
  overrideLocale: OverrideDsaQuizLocale | null;
  haOverrideLocale: boolean;
  impostaOverrideLocale: (override: OverrideDsaQuizLocale | null) => void;
  aggiornaOverrideLocale: (parziale: OverrideDsaQuizLocale) => void;
  azzeraOverrideLocale: () => void;
  salvaOverrideComeGlobale: () => void;
  testoInLetturaId: string | null;
  indiceParolaAttiva: number;
  leggiTesto: (testo: string, sorgenteId?: string) => void;
  fermaLettura: () => void;
  ripristinaPredefinitiDsa: () => void;
  sessioniConsecutiveDsa: number;
  utilizziStrumenti: ContatoriStrumentiDsa;
  registraUsoStrumento: (strumento?: TipoStrumentoDsa) => void;
  registraSessioneStudioConStrumenti: (usatoStrumenti: boolean) => number;
  onboardingCompletato: boolean;
  esitoOnboarding: EsitoOnboardingQuiz | null;
  applicaConfigurazioneIniziale: (preferenze: PreferenzeInizialiDsa) => void;
  ripristinaOnboarding: () => void;
  utenteDsaAttivoId: string | null;
  impostaUtenteDsaAttivo: (utenteId: string | null, onboardingFallback?: boolean) => void;
}

const CHIAVE_CONFIG_DSA = 'lumedu_config_dsa';

const CONFIG_DEFAULT: ConfigDsaSalvata = {
  tema: 'crema',
  tipoFont: 'sans',
  dimensioneTesto: 16.5,
  spaziaturaLettere: 0.03,
  spaziaturaParole: 0.08,
  interlinea: 1.58,
  righelloAttivo: false,
  bordiAltoContrasto: false,
  supportoNumericoAttivo: true,
  calcolatriceAttiva: false,
  tolleranzaOrtografica: true,
  sintesiVocaleAutomatica: false,
  dettaturaAttiva: false,
  sessioniConsecutiveDsa: 0,
  ultimaDataSessione: null,
  utilizziStrumenti: {
    tts: 0,
    righello: 0,
    dettatura: 0,
  },
  onboardingCompletato: false,
  esitoOnboarding: null,
};

const DsaContext = createContext<DsaContextType | undefined>(undefined);

function calcolaChiaveStorage(utenteId: string | null): string {
  return utenteId ? `${CHIAVE_CONFIG_DSA}_${utenteId}` : CHIAVE_CONFIG_DSA;
}

function isTemaValido(valore: unknown): valore is TemaDsa {
  return valore === 'crema' || valore === 'azzurro' || valore === 'grigio';
}

function isTipoFontValido(valore: unknown): valore is TipoFontDsa {
  return valore === 'sans' || valore === 'mono';
}

function isNumeroValido(valore: unknown, min: number, max: number): valore is number {
  return typeof valore === 'number' && Number.isFinite(valore) && valore >= min && valore <= max;
}

function isRecord(valore: unknown): valore is Record<string, unknown> {
  return typeof valore === 'object' && valore !== null && !Array.isArray(valore);
}

function pulisciOverride(
  override: OverrideDsaQuizLocale | null
): OverrideDsaQuizLocale | null {
  if (!override) return null;
  const pulito: OverrideDsaQuizLocale = {};

  if (isTemaValido(override.tema)) {
    pulito.tema = override.tema;
  }
  if (isTipoFontValido(override.tipoFont)) {
    pulito.tipoFont = override.tipoFont;
  }
  if (isNumeroValido(override.dimensioneTesto, 15, 24)) {
    pulito.dimensioneTesto = override.dimensioneTesto;
  }
  if (isNumeroValido(override.spaziaturaLettere, 0, 0.4)) {
    pulito.spaziaturaLettere = override.spaziaturaLettere;
  }
  if (isNumeroValido(override.spaziaturaParole, 0, 0.8)) {
    pulito.spaziaturaParole = override.spaziaturaParole;
  }
  if (isNumeroValido(override.interlinea, 1.0, 3.0)) {
    pulito.interlinea = override.interlinea;
  }
  if (typeof override.righelloAttivo === 'boolean') {
    pulito.righelloAttivo = override.righelloAttivo;
  }
  if (typeof override.bordiAltoContrasto === 'boolean') {
    pulito.bordiAltoContrasto = override.bordiAltoContrasto;
  }
  if (typeof override.supportoNumericoAttivo === 'boolean') {
    pulito.supportoNumericoAttivo = override.supportoNumericoAttivo;
  }
  if (typeof override.calcolatriceAttiva === 'boolean') {
    pulito.calcolatriceAttiva = override.calcolatriceAttiva;
  }
  if (typeof override.tolleranzaOrtografica === 'boolean') {
    pulito.tolleranzaOrtografica = override.tolleranzaOrtografica;
  }
  if (typeof override.sintesiVocaleAutomatica === 'boolean') {
    pulito.sintesiVocaleAutomatica = override.sintesiVocaleAutomatica;
  }
  if (typeof override.dettaturaAttiva === 'boolean') {
    pulito.dettaturaAttiva = override.dettaturaAttiva;
  }

  return Object.keys(pulito).length > 0 ? pulito : null;
}

function parseEsitoOnboarding(raw: unknown): EsitoOnboardingQuiz | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.completatoIl !== 'string') return null;
  if (!isNumeroValido(raw.punteggioLettura, 0, 100)) return null;
  if (!isNumeroValido(raw.punteggioCalcolo, 0, 100)) return null;
  if (!isNumeroValido(raw.tempoMedioRispostaSec, 0, 3600)) return null;
  if (!isNumeroValido(raw.erroriOrtograficiRilevati, 0, 1000)) return null;
  if (!isNumeroValido(raw.risposteCorrette, 0, 100)) return null;
  if (!isNumeroValido(raw.totaleDomande, 1, 100)) return null;

  const supportiSuggeriti = Array.isArray(raw.supportiSuggeriti)
    ? raw.supportiSuggeriti.filter((voce): voce is string => typeof voce === 'string')
    : [];

  const motivazioni = Array.isArray(raw.motivazioni)
    ? raw.motivazioni.filter((voce): voce is string => typeof voce === 'string')
    : undefined;

  let risposte: Record<string, string | number> | undefined;
  if (isRecord(raw.risposte)) {
    const mappaPulita: Record<string, string | number> = {};
    for (const [chiave, valore] of Object.entries(raw.risposte)) {
      if (
        typeof valore === 'string' ||
        (typeof valore === 'number' && Number.isFinite(valore))
      ) {
        mappaPulita[chiave] = valore;
      }
    }
    risposte = mappaPulita;
  }

  const configurazioneConsigliata = isRecord(raw.configurazioneConsigliata)
    ? pulisciOverride(raw.configurazioneConsigliata as OverrideDsaQuizLocale) ?? undefined
    : undefined;

  return {
    completatoIl: raw.completatoIl,
    punteggioLettura: raw.punteggioLettura,
    punteggioCalcolo: raw.punteggioCalcolo,
    tempoMedioRispostaSec: raw.tempoMedioRispostaSec,
    erroriOrtograficiRilevati: Math.floor(raw.erroriOrtograficiRilevati),
    risposteCorrette: Math.floor(raw.risposteCorrette),
    totaleDomande: Math.floor(raw.totaleDomande),
    supportiSuggeriti,
    ...(risposte ? { risposte } : {}),
    ...(motivazioni ? { motivazioni } : {}),
    ...(typeof raw.suggerisciDettatura === 'boolean'
      ? { suggerisciDettatura: raw.suggerisciDettatura }
      : {}),
    ...(configurazioneConsigliata ? { configurazioneConsigliata } : {}),
  };
}

function applicaOverrideSuConfig(
  base: ConfigDsaSalvata,
  override: OverrideDsaQuizLocale | null
): ConfigDsaSalvata {
  if (!override) return base;
  return {
    ...base,
    tema: override.tema ?? base.tema,
    tipoFont: override.tipoFont ?? base.tipoFont,
    dimensioneTesto: override.dimensioneTesto ?? base.dimensioneTesto,
    spaziaturaLettere: override.spaziaturaLettere ?? base.spaziaturaLettere,
    spaziaturaParole: override.spaziaturaParole ?? base.spaziaturaParole,
    interlinea: override.interlinea ?? base.interlinea,
    righelloAttivo: override.righelloAttivo ?? base.righelloAttivo,
    bordiAltoContrasto: override.bordiAltoContrasto ?? base.bordiAltoContrasto,
    supportoNumericoAttivo:
      override.supportoNumericoAttivo ?? base.supportoNumericoAttivo,
    calcolatriceAttiva:
      override.calcolatriceAttiva ?? base.calcolatriceAttiva,
    tolleranzaOrtografica:
      override.tolleranzaOrtografica ?? base.tolleranzaOrtografica,
    sintesiVocaleAutomatica:
      override.sintesiVocaleAutomatica ?? base.sintesiVocaleAutomatica,
    dettaturaAttiva: override.dettaturaAttiva ?? base.dettaturaAttiva,
  };
}

function ottieniDataLocaleOggi(): string {
  const adesso = new Date();
  const anno = adesso.getFullYear();
  const mese = String(adesso.getMonth() + 1).padStart(2, '0');
  const giorno = String(adesso.getDate()).padStart(2, '0');
  return `${anno}-${mese}-${giorno}`;
}

function differenzaGiorniCalendario(dataInizio: string, dataFine: string): number | null {
  const partiInizio = dataInizio.split('-').map(Number);
  const partiFine = dataFine.split('-').map(Number);
  if (partiInizio.length !== 3 || partiFine.length !== 3) return null;
  if (partiInizio.some(Number.isNaN) || partiFine.some(Number.isNaN)) return null;

  const utcInizio = Date.UTC(partiInizio[0], partiInizio[1] - 1, partiInizio[2]);
  const utcFine = Date.UTC(partiFine[0], partiFine[1] - 1, partiFine[2]);
  return Math.round((utcFine - utcInizio) / 86_400_000);
}

function caricaConfigIniziale(
  chiaveStorage: string = CHIAVE_CONFIG_DSA,
  onboardingFallback?: boolean
): ConfigDsaSalvata {
  const baseDefault: ConfigDsaSalvata =
    typeof onboardingFallback === 'boolean'
      ? { ...CONFIG_DEFAULT, onboardingCompletato: onboardingFallback }
      : CONFIG_DEFAULT;

  if (typeof window === 'undefined') return baseDefault;

  try {
    const salvate = window.localStorage.getItem(chiaveStorage);
    if (!salvate) return baseDefault;

    const parsed: unknown = JSON.parse(salvate);
    if (!isRecord(parsed)) return baseDefault;

    const utilizziRaw = isRecord(parsed.utilizziStrumenti) ? parsed.utilizziStrumenti : {};

    return {
      tema: isTemaValido(parsed.tema) ? parsed.tema : baseDefault.tema,
      tipoFont: isTipoFontValido(parsed.tipoFont) ? parsed.tipoFont : baseDefault.tipoFont,
      dimensioneTesto: isNumeroValido(parsed.dimensioneTesto, 15, 24)
        ? parsed.dimensioneTesto
        : baseDefault.dimensioneTesto,
      spaziaturaLettere: isNumeroValido(parsed.spaziaturaLettere, 0, 0.4)
        ? parsed.spaziaturaLettere
        : baseDefault.spaziaturaLettere,
      spaziaturaParole: isNumeroValido(parsed.spaziaturaParole, 0, 0.8)
        ? parsed.spaziaturaParole
        : baseDefault.spaziaturaParole,
      interlinea: isNumeroValido(parsed.interlinea, 1.0, 3.0)
        ? parsed.interlinea
        : baseDefault.interlinea,
      righelloAttivo:
        typeof parsed.righelloAttivo === 'boolean'
          ? parsed.righelloAttivo
          : baseDefault.righelloAttivo,
      bordiAltoContrasto:
        typeof parsed.bordiAltoContrasto === 'boolean'
          ? parsed.bordiAltoContrasto
          : baseDefault.bordiAltoContrasto,
      supportoNumericoAttivo:
        typeof parsed.supportoNumericoAttivo === 'boolean'
          ? parsed.supportoNumericoAttivo
          : baseDefault.supportoNumericoAttivo,
      calcolatriceAttiva:
        typeof parsed.calcolatriceAttiva === 'boolean'
          ? parsed.calcolatriceAttiva
          : baseDefault.calcolatriceAttiva,
      tolleranzaOrtografica:
        typeof parsed.tolleranzaOrtografica === 'boolean'
          ? parsed.tolleranzaOrtografica
          : baseDefault.tolleranzaOrtografica,
      sintesiVocaleAutomatica:
        typeof parsed.sintesiVocaleAutomatica === 'boolean'
          ? parsed.sintesiVocaleAutomatica
          : baseDefault.sintesiVocaleAutomatica,
      dettaturaAttiva:
        typeof parsed.dettaturaAttiva === 'boolean'
          ? parsed.dettaturaAttiva
          : baseDefault.dettaturaAttiva,
      sessioniConsecutiveDsa: isNumeroValido(parsed.sessioniConsecutiveDsa, 0, 10000)
        ? Math.floor(parsed.sessioniConsecutiveDsa)
        : baseDefault.sessioniConsecutiveDsa,
      ultimaDataSessione:
        typeof parsed.ultimaDataSessione === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(parsed.ultimaDataSessione)
          ? parsed.ultimaDataSessione
          : null,
      utilizziStrumenti: {
        tts: isNumeroValido(utilizziRaw.tts, 0, 1_000_000)
          ? Math.floor(utilizziRaw.tts)
          : 0,
        righello: isNumeroValido(utilizziRaw.righello, 0, 1_000_000)
          ? Math.floor(utilizziRaw.righello)
          : 0,
        dettatura: isNumeroValido(utilizziRaw.dettatura, 0, 1_000_000)
          ? Math.floor(utilizziRaw.dettatura)
          : 0,
      },
      onboardingCompletato:
        typeof parsed.onboardingCompletato === 'boolean'
          ? parsed.onboardingCompletato
          : baseDefault.onboardingCompletato,
      esitoOnboarding: parseEsitoOnboarding(parsed.esitoOnboarding),
    };
  } catch {
    return baseDefault;
  }
}

function aggiornaStatoUsoStrumento(
  precedente: ConfigDsaSalvata,
  strumento: TipoStrumentoDsa
): ConfigDsaSalvata {
  const oggi = ottieniDataLocaleOggi();
  const utilizziAggiornati: ContatoriStrumentiDsa =
    strumento === 'tts' || strumento === 'righello' || strumento === 'dettatura'
      ? {
          ...precedente.utilizziStrumenti,
          [strumento]: precedente.utilizziStrumenti[strumento] + 1,
        }
      : precedente.utilizziStrumenti;

  let sessioniAggiornate = precedente.sessioniConsecutiveDsa;
  let ultimaData = precedente.ultimaDataSessione;

  if (ultimaData !== oggi) {
    const differenza = ultimaData ? differenzaGiorniCalendario(ultimaData, oggi) : null;
    if (differenza === 1) {
      sessioniAggiornate = precedente.sessioniConsecutiveDsa + 1;
    } else if (differenza === null || differenza > 1) {
      sessioniAggiornate = 1;
    }
    if (differenza === null || differenza >= 1) {
      ultimaData = oggi;
    }
  }

  return {
    ...precedente,
    sessioniConsecutiveDsa: sessioniAggiornate,
    ultimaDataSessione: ultimaData,
    utilizziStrumenti: utilizziAggiornati,
  };
}

function calcolaIndiceParola(testo: string, charIndex: number): number {
  const parole = testo.trim().split(/\s+/).filter(Boolean);
  if (parole.length === 0) return 0;

  const indiceSicuro = Math.max(0, Math.min(charIndex, testo.length));
  const porzione = testo.slice(0, indiceSicuro);
  const paroleComplete = porzione.match(/\S+\s+/g)?.length ?? 0;

  return Math.min(paroleComplete, parole.length - 1);
}

function selezionaVoceItaliana(voci: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (voci.length === 0) return null;

  const vociItEsatte = voci.filter((v) => v.lang.toLowerCase() === 'it-it');
  if (vociItEsatte.length > 0) {
    return (
      vociItEsatte.find((v) => v.localService) ??
      vociItEsatte.find((v) => v.default) ??
      vociItEsatte[0]
    );
  }

  return voci.find((v) => v.lang.toLowerCase().startsWith('it')) ?? null;
}

export function DsaProvider({ children }: { children: ReactNode }) {
  const [utenteDsaAttivoId, setUtenteDsaAttivoId] = useState<string | null>(null);
  const [config, setConfig] = useState<ConfigDsaSalvata>(() =>
    caricaConfigIniziale(CHIAVE_CONFIG_DSA)
  );
  const [overrideLocale, setOverrideLocale] = useState<OverrideDsaQuizLocale | null>(null);
  const [testoInLetturaId, setTestoInLetturaId] = useState<string | null>(null);
  const [indiceParolaAttiva, setIndiceParolaAttiva] = useState<number>(-1);

  const utenteDsaAttivoIdRef = useRef<string | null>(null);
  const vociRef = useRef<SpeechSynthesisVoice[]>([]);
  const letturaTokenRef = useRef(0);
  const ttsFallbackTimerRef = useRef<number | null>(null);

  const chiaveStorage = calcolaChiaveStorage(utenteDsaAttivoId);

  const configEffettiva = useMemo(
    () => applicaOverrideSuConfig(config, overrideLocale),
    [config, overrideLocale]
  );

  const configGlobale = useMemo<ImpostazioniDsaVisive>(
    () => ({
      tema: config.tema,
      tipoFont: config.tipoFont,
      dimensioneTesto: config.dimensioneTesto,
      spaziaturaLettere: config.spaziaturaLettere,
      spaziaturaParole: config.spaziaturaParole,
      interlinea: config.interlinea,
      righelloAttivo: config.righelloAttivo,
      bordiAltoContrasto: config.bordiAltoContrasto,
      supportoNumericoAttivo: config.supportoNumericoAttivo,
      calcolatriceAttiva: config.calcolatriceAttiva,
      tolleranzaOrtografica: config.tolleranzaOrtografica,
      sintesiVocaleAutomatica: config.sintesiVocaleAutomatica,
      dettaturaAttiva: config.dettaturaAttiva,
    }),
    [
      config.tema,
      config.tipoFont,
      config.dimensioneTesto,
      config.spaziaturaLettere,
      config.spaziaturaParole,
      config.interlinea,
      config.righelloAttivo,
      config.bordiAltoContrasto,
      config.supportoNumericoAttivo,
      config.calcolatriceAttiva,
      config.tolleranzaOrtografica,
      config.sintesiVocaleAutomatica,
      config.dettaturaAttiva,
    ]
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', configEffettiva.tema);
  }, [configEffettiva.tema]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font', configEffettiva.tipoFont);
    document.documentElement.style.setProperty(
      '--dsa-font-family',
      configEffettiva.tipoFont === 'mono'
        ? '"Courier New", Consolas, monospace'
        : 'Verdana, Arial, Helvetica, sans-serif'
    );
  }, [configEffettiva.tipoFont]);

  useEffect(() => {
    if (configEffettiva.bordiAltoContrasto) {
      document.documentElement.setAttribute('data-high-contrast', 'true');
    } else {
      document.documentElement.removeAttribute('data-high-contrast');
    }
  }, [configEffettiva.bordiAltoContrasto]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--dsa-font-size',
      `${configEffettiva.dimensioneTesto}px`
    );
  }, [configEffettiva.dimensioneTesto]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--dsa-letter-spacing',
      `${configEffettiva.spaziaturaLettere}em`
    );
  }, [configEffettiva.spaziaturaLettere]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--dsa-word-spacing',
      `${configEffettiva.spaziaturaParole}em`
    );
  }, [configEffettiva.spaziaturaParole]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--dsa-line-height',
      `${configEffettiva.interlinea}`
    );
  }, [configEffettiva.interlinea]);

  // Persiste solo la configurazione globale dell'utente attivo, mai gli override locali del quiz
  useEffect(() => {
    try {
      window.localStorage.setItem(chiaveStorage, JSON.stringify(config));
    } catch {
      // Ignora eventuali limiti di quota dello storage locale
    }
  }, [chiaveStorage, config]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const aggiornaVoci = () => {
      vociRef.current = window.speechSynthesis.getVoices();
    };

    aggiornaVoci();
    window.speechSynthesis.addEventListener('voiceschanged', aggiornaVoci);

    return () => {
      letturaTokenRef.current += 1;
      if (ttsFallbackTimerRef.current !== null) {
        window.clearInterval(ttsFallbackTimerRef.current);
        ttsFallbackTimerRef.current = null;
      }
      window.speechSynthesis.removeEventListener('voiceschanged', aggiornaVoci);
      window.speechSynthesis.cancel();
    };
  }, []);

  const fermaLettura = useCallback(() => {
    letturaTokenRef.current += 1;
    if (ttsFallbackTimerRef.current !== null) {
      window.clearInterval(ttsFallbackTimerRef.current);
      ttsFallbackTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTestoInLetturaId(null);
    setIndiceParolaAttiva(-1);
  }, []);

  const impostaUtenteDsaAttivo = useCallback(
    (utenteId: string | null, onboardingFallback?: boolean) => {
      const idNormalizzato = utenteId && utenteId.trim() ? utenteId.trim() : null;
      if (utenteDsaAttivoIdRef.current === idNormalizzato) return;

      utenteDsaAttivoIdRef.current = idNormalizzato;
      fermaLettura();
      setOverrideLocale(null);
      setUtenteDsaAttivoId(idNormalizzato);

      const nuovaChiave = calcolaChiaveStorage(idNormalizzato);
      setConfig(caricaConfigIniziale(nuovaChiave, onboardingFallback));
    },
    [fermaLettura]
  );

  const setTema = (tema: TemaDsa) => {
    setConfig((prev) => ({ ...prev, tema }));
  };

  const setTipoFont = (tipoFont: TipoFontDsa) => {
    if (!isTipoFontValido(tipoFont)) return;
    setConfig((prev) => ({ ...prev, tipoFont }));
  };

  const setDimensioneTesto = (dimensioneTesto: number) => {
    if (!isNumeroValido(dimensioneTesto, 15, 24)) return;
    setConfig((prev) => ({ ...prev, dimensioneTesto }));
  };

  const setSpaziaturaLettere = (spaziaturaLettere: number) => {
    if (!isNumeroValido(spaziaturaLettere, 0, 0.4)) return;
    setConfig((prev) => ({ ...prev, spaziaturaLettere }));
  };

  const setSpaziaturaParole = (spaziaturaParole: number) => {
    if (!isNumeroValido(spaziaturaParole, 0, 0.8)) return;
    setConfig((prev) => ({ ...prev, spaziaturaParole }));
  };

  const setInterlinea = (interlinea: number) => {
    if (!isNumeroValido(interlinea, 1.0, 3.0)) return;
    setConfig((prev) => ({ ...prev, interlinea }));
  };

  const setBordiAltoContrasto = (bordiAltoContrasto: boolean) => {
    setConfig((prev) => ({ ...prev, bordiAltoContrasto }));
  };

  const setSupportoNumericoAttivo = (supportoNumericoAttivo: boolean) => {
    setConfig((prev) => ({ ...prev, supportoNumericoAttivo }));
  };

  const setCalcolatriceAttiva = (calcolatriceAttiva: boolean) => {
    setConfig((prev) => ({ ...prev, calcolatriceAttiva }));
  };

  const setTolleranzaOrtografica = (tolleranzaOrtografica: boolean) => {
    setConfig((prev) => ({ ...prev, tolleranzaOrtografica }));
  };

  const setSintesiVocaleAutomatica = (sintesiVocaleAutomatica: boolean) => {
    setConfig((prev) => ({ ...prev, sintesiVocaleAutomatica }));
  };

  const registraUsoStrumento = (strumento: TipoStrumentoDsa = 'altro') => {
    setConfig((prev) => aggiornaStatoUsoStrumento(prev, strumento));
  };

  const registraSessioneStudioConStrumenti = (usatoStrumenti: boolean): number => {
    const oggi = ottieniDataLocaleOggi();
    const nuovoConteggio = usatoStrumenti ? config.sessioniConsecutiveDsa + 1 : 0;
    setConfig((prev) => ({
      ...prev,
      sessioniConsecutiveDsa: usatoStrumenti ? prev.sessioniConsecutiveDsa + 1 : 0,
      ultimaDataSessione: oggi,
    }));
    return nuovoConteggio;
  };

  const setRighelloAttivo = (attivo: boolean) => {
    setConfig((prev) => {
      if (prev.righelloAttivo === attivo) return prev;
      if (!attivo) return { ...prev, righelloAttivo: false };
      return aggiornaStatoUsoStrumento({ ...prev, righelloAttivo: true }, 'righello');
    });
  };

  const setDettaturaAttiva = (attiva: boolean) => {
    setConfig((prev) => {
      if (prev.dettaturaAttiva === attiva) return prev;
      if (!attiva) return { ...prev, dettaturaAttiva: false };
      return aggiornaStatoUsoStrumento({ ...prev, dettaturaAttiva: true }, 'dettatura');
    });
  };

  const registraStrumentiAttivati = (strumenti: Array<'righello' | 'dettatura'>) => {
    if (strumenti.length === 0) return;
    setConfig((prev) =>
      strumenti.reduce(
        (acc, strumento) => aggiornaStatoUsoStrumento(acc, strumento),
        prev
      )
    );
  };

  const impostaOverrideLocale = (override: OverrideDsaQuizLocale | null) => {
    const pulito = pulisciOverride(override);
    const eraRighelloAttivo = overrideLocale?.righelloAttivo ?? config.righelloAttivo;
    const eraDettaturaAttiva = overrideLocale?.dettaturaAttiva ?? config.dettaturaAttiva;
    setOverrideLocale(pulito);

    const nuoviStrumenti: Array<'righello' | 'dettatura'> = [];
    if (pulito?.righelloAttivo === true && !eraRighelloAttivo) {
      nuoviStrumenti.push('righello');
    }
    if (pulito?.dettaturaAttiva === true && !eraDettaturaAttiva) {
      nuoviStrumenti.push('dettatura');
    }
    registraStrumentiAttivati(nuoviStrumenti);
  };

  const aggiornaOverrideLocale = (parziale: OverrideDsaQuizLocale) => {
    const eraRighelloAttivo = overrideLocale?.righelloAttivo ?? config.righelloAttivo;
    const eraDettaturaAttiva = overrideLocale?.dettaturaAttiva ?? config.dettaturaAttiva;

    setOverrideLocale((prev) => pulisciOverride({ ...(prev ?? {}), ...parziale }));

    const nuoviStrumenti: Array<'righello' | 'dettatura'> = [];
    if (parziale.righelloAttivo === true && !eraRighelloAttivo) {
      nuoviStrumenti.push('righello');
    }
    if (parziale.dettaturaAttiva === true && !eraDettaturaAttiva) {
      nuoviStrumenti.push('dettatura');
    }
    registraStrumentiAttivati(nuoviStrumenti);
  };

  const azzeraOverrideLocale = () => {
    setOverrideLocale(null);
  };

  const salvaOverrideComeGlobale = () => {
    if (!overrideLocale) return;
    setConfig((prev) => applicaOverrideSuConfig(prev, overrideLocale));
    setOverrideLocale(null);
  };

  const ripristinaPredefinitiDsa = () => {
    setOverrideLocale(null);
    setConfig((prev) => ({
      ...prev,
      tema: CONFIG_DEFAULT.tema,
      tipoFont: CONFIG_DEFAULT.tipoFont,
      dimensioneTesto: CONFIG_DEFAULT.dimensioneTesto,
      spaziaturaLettere: CONFIG_DEFAULT.spaziaturaLettere,
      spaziaturaParole: CONFIG_DEFAULT.spaziaturaParole,
      interlinea: CONFIG_DEFAULT.interlinea,
      righelloAttivo: CONFIG_DEFAULT.righelloAttivo,
      bordiAltoContrasto: CONFIG_DEFAULT.bordiAltoContrasto,
      supportoNumericoAttivo: CONFIG_DEFAULT.supportoNumericoAttivo,
      calcolatriceAttiva: CONFIG_DEFAULT.calcolatriceAttiva,
      tolleranzaOrtografica: CONFIG_DEFAULT.tolleranzaOrtografica,
      sintesiVocaleAutomatica: CONFIG_DEFAULT.sintesiVocaleAutomatica,
      dettaturaAttiva: CONFIG_DEFAULT.dettaturaAttiva,
    }));
  };

  const leggiTesto = (testo: string, sorgenteId?: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const testoPulito = testo.trim();
    if (!testoPulito) return;

    letturaTokenRef.current += 1;
    const tokenCorrente = letturaTokenRef.current;

    if (ttsFallbackTimerRef.current !== null) {
      window.clearInterval(ttsFallbackTimerRef.current);
      ttsFallbackTimerRef.current = null;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(testoPulito);
    utterance.lang = 'it-IT';
    utterance.rate = 0.95;

    const vociDisponibili =
      vociRef.current.length > 0 ? vociRef.current : window.speechSynthesis.getVoices();
    const voceItaliana = selezionaVoceItaliana(vociDisponibili);
    if (voceItaliana) {
      utterance.voice = voceItaliana;
    }

    const parole = testoPulito.split(/\s+/).filter(Boolean);
    let boundaryRicevuto = false;
    let idxTimer = 0;

    setTestoInLetturaId(sorgenteId ?? 'globale');
    setIndiceParolaAttiva(0);
    registraUsoStrumento('tts');

    // Fallback sincronizzato se la voce TTS del browser non emette eventi onboundary
    const msPerParola = Math.max(240, Math.round(370 / utterance.rate));
    ttsFallbackTimerRef.current = window.setInterval(() => {
      if (letturaTokenRef.current !== tokenCorrente || boundaryRicevuto) {
        if (ttsFallbackTimerRef.current !== null) {
          window.clearInterval(ttsFallbackTimerRef.current);
          ttsFallbackTimerRef.current = null;
        }
        return;
      }
      if (idxTimer + 1 < parole.length) {
        idxTimer += 1;
        setIndiceParolaAttiva(idxTimer);
      } else if (ttsFallbackTimerRef.current !== null) {
        window.clearInterval(ttsFallbackTimerRef.current);
        ttsFallbackTimerRef.current = null;
      }
    }, msPerParola);

    utterance.onboundary = (evento) => {
      if (letturaTokenRef.current !== tokenCorrente) return;
      if (evento.name === 'word' || typeof evento.charIndex === 'number') {
        boundaryRicevuto = true;
        if (ttsFallbackTimerRef.current !== null) {
          window.clearInterval(ttsFallbackTimerRef.current);
          ttsFallbackTimerRef.current = null;
        }
        setIndiceParolaAttiva(calcolaIndiceParola(testoPulito, evento.charIndex));
      }
    };

    utterance.onend = () => {
      if (letturaTokenRef.current !== tokenCorrente) return;
      if (ttsFallbackTimerRef.current !== null) {
        window.clearInterval(ttsFallbackTimerRef.current);
        ttsFallbackTimerRef.current = null;
      }
      setTestoInLetturaId(null);
      setIndiceParolaAttiva(-1);
    };

    utterance.onerror = () => {
      if (letturaTokenRef.current !== tokenCorrente) return;
      if (ttsFallbackTimerRef.current !== null) {
        window.clearInterval(ttsFallbackTimerRef.current);
        ttsFallbackTimerRef.current = null;
      }
      setTestoInLetturaId(null);
      setIndiceParolaAttiva(-1);
    };

    window.speechSynthesis.speak(utterance);
  };

  const applicaConfigurazioneIniziale = (preferenze: PreferenzeInizialiDsa) => {
    setOverrideLocale(null);
    setConfig((prev) => {
      const tolleranzaFinale =
        typeof preferenze.tolleranzaOrtografica === 'boolean'
          ? preferenze.tolleranzaOrtografica
          : preferenze.difficoltaOrtografia
            ? true
            : prev.tolleranzaOrtografica;

      return {
        ...prev,
        tema: isTemaValido(preferenze.temaPreferito)
          ? preferenze.temaPreferito
          : prev.tema,
        tipoFont: isTipoFontValido(preferenze.tipoFont)
          ? preferenze.tipoFont
          : prev.tipoFont,
        righelloAttivo: preferenze.attivaRighello,
        supportoNumericoAttivo: preferenze.difficoltaCalcolo,
        bordiAltoContrasto: preferenze.bordiAltoContrasto ?? prev.bordiAltoContrasto,
        tolleranzaOrtografica: tolleranzaFinale,
        sintesiVocaleAutomatica:
          preferenze.preferenzaAudio ?? prev.sintesiVocaleAutomatica,
        dettaturaAttiva:
          typeof preferenze.dettaturaAttiva === 'boolean'
            ? preferenze.dettaturaAttiva
            : preferenze.esitoQuiz?.suggerisciDettatura ?? prev.dettaturaAttiva,
        dimensioneTesto: isNumeroValido(preferenze.dimensioneTesto, 15, 24)
          ? preferenze.dimensioneTesto
          : preferenze.difficoltaLettura
            ? 18
            : CONFIG_DEFAULT.dimensioneTesto,
        spaziaturaLettere: isNumeroValido(preferenze.spaziaturaLettere, 0, 0.4)
          ? preferenze.spaziaturaLettere
          : preferenze.difficoltaLettura
            ? 0.08
            : CONFIG_DEFAULT.spaziaturaLettere,
        spaziaturaParole: isNumeroValido(preferenze.spaziaturaParole, 0, 0.8)
          ? preferenze.spaziaturaParole
          : preferenze.difficoltaLettura
            ? 0.16
            : CONFIG_DEFAULT.spaziaturaParole,
        interlinea: isNumeroValido(preferenze.interlinea, 1.0, 3.0)
          ? preferenze.interlinea
          : preferenze.difficoltaLettura
            ? 1.8
            : CONFIG_DEFAULT.interlinea,
        onboardingCompletato: true,
        esitoOnboarding: preferenze.esitoQuiz
          ? parseEsitoOnboarding(preferenze.esitoQuiz) ?? prev.esitoOnboarding
          : prev.esitoOnboarding,
      };
    });
  };

  const ripristinaOnboarding = () => {
    setOverrideLocale(null);
    setConfig((prev) => ({
      ...prev,
      onboardingCompletato: false,
      esitoOnboarding: null,
    }));
  };

  return (
    <DsaContext.Provider
      value={{
        tema: configEffettiva.tema,
        setTema,
        tipoFont: configEffettiva.tipoFont,
        setTipoFont,
        dimensioneTesto: configEffettiva.dimensioneTesto,
        setDimensioneTesto,
        spaziaturaLettere: configEffettiva.spaziaturaLettere,
        setSpaziaturaLettere,
        spaziaturaParole: configEffettiva.spaziaturaParole,
        setSpaziaturaParole,
        interlinea: configEffettiva.interlinea,
        setInterlinea,
        righelloAttivo: configEffettiva.righelloAttivo,
        setRighelloAttivo,
        bordiAltoContrasto: configEffettiva.bordiAltoContrasto,
        setBordiAltoContrasto,
        supportoNumericoAttivo: configEffettiva.supportoNumericoAttivo,
        setSupportoNumericoAttivo,
        calcolatriceAttiva: configEffettiva.calcolatriceAttiva,
        setCalcolatriceAttiva,
        tolleranzaOrtografica: configEffettiva.tolleranzaOrtografica,
        setTolleranzaOrtografica,
        sintesiVocaleAutomatica: configEffettiva.sintesiVocaleAutomatica,
        setSintesiVocaleAutomatica,
        dettaturaAttiva: configEffettiva.dettaturaAttiva,
        setDettaturaAttiva,
        configGlobale,
        overrideLocale,
        haOverrideLocale: overrideLocale !== null,
        impostaOverrideLocale,
        aggiornaOverrideLocale,
        azzeraOverrideLocale,
        salvaOverrideComeGlobale,
        testoInLetturaId,
        indiceParolaAttiva,
        leggiTesto,
        fermaLettura,
        ripristinaPredefinitiDsa,
        sessioniConsecutiveDsa: config.sessioniConsecutiveDsa,
        utilizziStrumenti: config.utilizziStrumenti,
        registraUsoStrumento,
        registraSessioneStudioConStrumenti,
        onboardingCompletato: config.onboardingCompletato,
        esitoOnboarding: config.esitoOnboarding,
        applicaConfigurazioneIniziale,
        ripristinaOnboarding,
        utenteDsaAttivoId,
        impostaUtenteDsaAttivo,
      }}
    >
      {children}
    </DsaContext.Provider>
  );
}

export function useDsa() {
  const ctx = useContext(DsaContext);
  if (!ctx) throw new Error('useDsa deve essere usato dentro DsaProvider');
  return ctx;
}