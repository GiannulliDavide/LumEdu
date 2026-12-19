import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { TemaDsa } from '../types/models';

export type TipoStrumentoDsa = 'tts' | 'righello' | 'dettatura' | 'altro';

export interface ContatoriStrumentiDsa {
  tts: number;
  righello: number;
  dettatura: number;
}

export interface PreferenzeInizialiDsa {
  difficoltaLettura: boolean;
  difficoltaCalcolo: boolean;
  temaPreferito: TemaDsa;
  attivaRighello: boolean;
}

interface ConfigDsaSalvata {
  tema: TemaDsa;
  dimensioneTesto: number;
  spaziaturaLettere: number;
  spaziaturaParole: number;
  interlinea: number;
  righelloAttivo: boolean;
  bordiAltoContrasto: boolean;
  supportoNumericoAttivo: boolean;
  tolleranzaOrtografica: boolean;
  sintesiVocaleAutomatica: boolean;
  sessioniConsecutiveDsa: number;
  ultimaDataSessione: string | null;
  utilizziStrumenti: ContatoriStrumentiDsa;
}

interface DsaContextType {
  tema: TemaDsa;
  setTema: (t: TemaDsa) => void;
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
  tolleranzaOrtografica: boolean;
  setTolleranzaOrtografica: (v: boolean) => void;
  sintesiVocaleAutomatica: boolean;
  setSintesiVocaleAutomatica: (v: boolean) => void;
  testoInLetturaId: string | null;
  indiceParolaAttiva: number;
  leggiTesto: (testo: string, sorgenteId?: string) => void;
  fermaLettura: () => void;
  ripristinaPredefinitiDsa: () => void;
  sessioniConsecutiveDsa: number;
  utilizziStrumenti: ContatoriStrumentiDsa;
  registraUsoStrumento: (strumento?: TipoStrumentoDsa) => void;
  applicaConfigurazioneIniziale: (preferenze: PreferenzeInizialiDsa) => void;
}

const CHIAVE_CONFIG_DSA = 'lumedu_config_dsa';

const CONFIG_DEFAULT: ConfigDsaSalvata = {
  tema: 'crema',
  dimensioneTesto: 16.5,
  spaziaturaLettere: 0.03,
  spaziaturaParole: 0.08,
  interlinea: 1.58,
  righelloAttivo: false,
  bordiAltoContrasto: false,
  supportoNumericoAttivo: true,
  tolleranzaOrtografica: true,
  sintesiVocaleAutomatica: false,
  sessioniConsecutiveDsa: 0,
  ultimaDataSessione: null,
  utilizziStrumenti: {
    tts: 0,
    righello: 0,
    dettatura: 0,
  },
};

const DsaContext = createContext<DsaContextType | undefined>(undefined);

function isTemaValido(valore: unknown): valore is TemaDsa {
  return valore === 'crema' || valore === 'azzurro' || valore === 'grigio';
}

function isNumeroValido(valore: unknown, min: number, max: number): valore is number {
  return typeof valore === 'number' && Number.isFinite(valore) && valore >= min && valore <= max;
}

function isRecord(valore: unknown): valore is Record<string, unknown> {
  return typeof valore === 'object' && valore !== null && !Array.isArray(valore);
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

function caricaConfigIniziale(): ConfigDsaSalvata {
  if (typeof window === 'undefined') return CONFIG_DEFAULT;

  try {
    const salvate = window.localStorage.getItem(CHIAVE_CONFIG_DSA);
    if (!salvate) return CONFIG_DEFAULT;

    const parsed: unknown = JSON.parse(salvate);
    if (!isRecord(parsed)) return CONFIG_DEFAULT;

    const utilizziRaw = isRecord(parsed.utilizziStrumenti) ? parsed.utilizziStrumenti : {};

    return {
      tema: isTemaValido(parsed.tema) ? parsed.tema : CONFIG_DEFAULT.tema,
      dimensioneTesto: isNumeroValido(parsed.dimensioneTesto, 15, 24)
        ? parsed.dimensioneTesto
        : CONFIG_DEFAULT.dimensioneTesto,
      spaziaturaLettere: isNumeroValido(parsed.spaziaturaLettere, 0, 0.4)
        ? parsed.spaziaturaLettere
        : CONFIG_DEFAULT.spaziaturaLettere,
      spaziaturaParole: isNumeroValido(parsed.spaziaturaParole, 0, 0.8)
        ? parsed.spaziaturaParole
        : CONFIG_DEFAULT.spaziaturaParole,
      interlinea: isNumeroValido(parsed.interlinea, 1.0, 3.0)
        ? parsed.interlinea
        : CONFIG_DEFAULT.interlinea,
      righelloAttivo:
        typeof parsed.righelloAttivo === 'boolean'
          ? parsed.righelloAttivo
          : CONFIG_DEFAULT.righelloAttivo,
      bordiAltoContrasto:
        typeof parsed.bordiAltoContrasto === 'boolean'
          ? parsed.bordiAltoContrasto
          : CONFIG_DEFAULT.bordiAltoContrasto,
      supportoNumericoAttivo:
        typeof parsed.supportoNumericoAttivo === 'boolean'
          ? parsed.supportoNumericoAttivo
          : CONFIG_DEFAULT.supportoNumericoAttivo,
      tolleranzaOrtografica:
        typeof parsed.tolleranzaOrtografica === 'boolean'
          ? parsed.tolleranzaOrtografica
          : CONFIG_DEFAULT.tolleranzaOrtografica,
      sintesiVocaleAutomatica:
        typeof parsed.sintesiVocaleAutomatica === 'boolean'
          ? parsed.sintesiVocaleAutomatica
          : CONFIG_DEFAULT.sintesiVocaleAutomatica,
      sessioniConsecutiveDsa: isNumeroValido(parsed.sessioniConsecutiveDsa, 0, 10000)
        ? Math.floor(parsed.sessioniConsecutiveDsa)
        : CONFIG_DEFAULT.sessioniConsecutiveDsa,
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
    };
  } catch {
    return CONFIG_DEFAULT;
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
  const [config, setConfig] = useState<ConfigDsaSalvata>(caricaConfigIniziale);
  const [testoInLetturaId, setTestoInLetturaId] = useState<string | null>(null);
  const [indiceParolaAttiva, setIndiceParolaAttiva] = useState<number>(-1);

  const vociRef = useRef<SpeechSynthesisVoice[]>([]);
  const letturaTokenRef = useRef(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', config.tema);
  }, [config.tema]);

  useEffect(() => {
    if (config.bordiAltoContrasto) {
      document.documentElement.setAttribute('data-high-contrast', 'true');
    } else {
      document.documentElement.removeAttribute('data-high-contrast');
    }
  }, [config.bordiAltoContrasto]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--dsa-font-size',
      `${config.dimensioneTesto}px`
    );
  }, [config.dimensioneTesto]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--dsa-letter-spacing',
      `${config.spaziaturaLettere}em`
    );
  }, [config.spaziaturaLettere]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--dsa-word-spacing',
      `${config.spaziaturaParole}em`
    );
  }, [config.spaziaturaParole]);

  useEffect(() => {
    document.documentElement.style.setProperty('--dsa-line-height', `${config.interlinea}`);
  }, [config.interlinea]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHIAVE_CONFIG_DSA, JSON.stringify(config));
    } catch {
      // Ignora eventuali limiti di quota dello storage locale
    }
  }, [config]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const aggiornaVoci = () => {
      vociRef.current = window.speechSynthesis.getVoices();
    };

    aggiornaVoci();
    window.speechSynthesis.addEventListener('voiceschanged', aggiornaVoci);

    return () => {
      letturaTokenRef.current += 1;
      window.speechSynthesis.removeEventListener('voiceschanged', aggiornaVoci);
      window.speechSynthesis.cancel();
    };
  }, []);

  const setTema = (tema: TemaDsa) => {
    setConfig((prev) => ({ ...prev, tema }));
  };

  const setDimensioneTesto = (dimensioneTesto: number) => {
    setConfig((prev) => ({ ...prev, dimensioneTesto }));
  };

  const setSpaziaturaLettere = (spaziaturaLettere: number) => {
    setConfig((prev) => ({ ...prev, spaziaturaLettere }));
  };

  const setSpaziaturaParole = (spaziaturaParole: number) => {
    setConfig((prev) => ({ ...prev, spaziaturaParole }));
  };

  const setInterlinea = (interlinea: number) => {
    setConfig((prev) => ({ ...prev, interlinea }));
  };

  const setBordiAltoContrasto = (bordiAltoContrasto: boolean) => {
    setConfig((prev) => ({ ...prev, bordiAltoContrasto }));
  };

  const setSupportoNumericoAttivo = (supportoNumericoAttivo: boolean) => {
    setConfig((prev) => ({ ...prev, supportoNumericoAttivo }));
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

  const setRighelloAttivo = (attivo: boolean) => {
    setConfig((prev) => {
      if (prev.righelloAttivo === attivo) return prev;
      if (!attivo) return { ...prev, righelloAttivo: false };
      return aggiornaStatoUsoStrumento({ ...prev, righelloAttivo: true }, 'righello');
    });
  };

  const ripristinaPredefinitiDsa = () => {
    setConfig((prev) => ({
      ...prev,
      tema: CONFIG_DEFAULT.tema,
      dimensioneTesto: CONFIG_DEFAULT.dimensioneTesto,
      spaziaturaLettere: CONFIG_DEFAULT.spaziaturaLettere,
      spaziaturaParole: CONFIG_DEFAULT.spaziaturaParole,
      interlinea: CONFIG_DEFAULT.interlinea,
      righelloAttivo: CONFIG_DEFAULT.righelloAttivo,
      bordiAltoContrasto: CONFIG_DEFAULT.bordiAltoContrasto,
      supportoNumericoAttivo: CONFIG_DEFAULT.supportoNumericoAttivo,
      tolleranzaOrtografica: CONFIG_DEFAULT.tolleranzaOrtografica,
      sintesiVocaleAutomatica: CONFIG_DEFAULT.sintesiVocaleAutomatica,
    }));
  };

  const leggiTesto = (testo: string, sorgenteId?: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const testoPulito = testo.trim();
    if (!testoPulito) return;

    letturaTokenRef.current += 1;
    const tokenCorrente = letturaTokenRef.current;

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

    setTestoInLetturaId(sorgenteId ?? 'globale');
    setIndiceParolaAttiva(0);
    registraUsoStrumento('tts');

    utterance.onboundary = (evento) => {
      if (letturaTokenRef.current !== tokenCorrente) return;
      if (evento.name === 'word' || typeof evento.charIndex === 'number') {
        setIndiceParolaAttiva(calcolaIndiceParola(testoPulito, evento.charIndex));
      }
    };

    utterance.onend = () => {
      if (letturaTokenRef.current !== tokenCorrente) return;
      setTestoInLetturaId(null);
      setIndiceParolaAttiva(-1);
    };

    utterance.onerror = () => {
      if (letturaTokenRef.current !== tokenCorrente) return;
      setTestoInLetturaId(null);
      setIndiceParolaAttiva(-1);
    };

    window.speechSynthesis.speak(utterance);
  };

  const fermaLettura = () => {
    letturaTokenRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTestoInLetturaId(null);
    setIndiceParolaAttiva(-1);
  };

  const applicaConfigurazioneIniziale = (preferenze: PreferenzeInizialiDsa) => {
    setConfig((prev) => ({
      ...prev,
      tema: preferenze.temaPreferito,
      righelloAttivo: preferenze.attivaRighello,
      supportoNumericoAttivo: preferenze.difficoltaCalcolo,
      spaziaturaLettere: preferenze.difficoltaLettura ? 0.08 : CONFIG_DEFAULT.spaziaturaLettere,
      spaziaturaParole: preferenze.difficoltaLettura ? 0.16 : CONFIG_DEFAULT.spaziaturaParole,
      interlinea: preferenze.difficoltaLettura ? 1.8 : CONFIG_DEFAULT.interlinea,
    }));
  };

  return (
    <DsaContext.Provider
      value={{
        tema: config.tema,
        setTema,
        dimensioneTesto: config.dimensioneTesto,
        setDimensioneTesto,
        spaziaturaLettere: config.spaziaturaLettere,
        setSpaziaturaLettere,
        spaziaturaParole: config.spaziaturaParole,
        setSpaziaturaParole,
        interlinea: config.interlinea,
        setInterlinea,
        righelloAttivo: config.righelloAttivo,
        setRighelloAttivo,
        bordiAltoContrasto: config.bordiAltoContrasto,
        setBordiAltoContrasto,
        supportoNumericoAttivo: config.supportoNumericoAttivo,
        setSupportoNumericoAttivo,
        tolleranzaOrtografica: config.tolleranzaOrtografica,
        setTolleranzaOrtografica,
        sintesiVocaleAutomatica: config.sintesiVocaleAutomatica,
        setSintesiVocaleAutomatica,
        testoInLetturaId,
        indiceParolaAttiva,
        leggiTesto,
        fermaLettura,
        ripristinaPredefinitiDsa,
        sessioniConsecutiveDsa: config.sessioniConsecutiveDsa,
        utilizziStrumenti: config.utilizziStrumenti,
        registraUsoStrumento,
        applicaConfigurazioneIniziale,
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