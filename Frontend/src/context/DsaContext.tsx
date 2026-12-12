import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { TemaDsa } from '../types/models';

export interface PreferenzeInizialiDsa {
  difficoltaLettura: boolean;
  difficoltaCalcolo: boolean;
  temaPreferito: TemaDsa;
  attivaRighello: boolean;
}

interface DsaContextType {
  tema: TemaDsa;
  setTema: (t: TemaDsa) => void;
  spaziaturaLettere: number;
  setSpaziaturaLettere: (v: number) => void;
  spaziaturaParole: number;
  setSpaziaturaParole: (v: number) => void;
  interlinea: number;
  setInterlinea: (v: number) => void;
  righelloAttivo: boolean;
  setRighelloAttivo: (v: boolean) => void;
  supportoNumericoAttivo: boolean;
  setSupportoNumericoAttivo: (v: boolean) => void;
  testoInLetturaId: string | null;
  indiceParolaAttiva: number;
  leggiTesto: (testo: string, sorgenteId?: string) => void;
  fermaLettura: () => void;
  sessioniConsecutiveDsa: number;
  registraUsoStrumento: () => void;
  applicaConfigurazioneIniziale: (preferenze: PreferenzeInizialiDsa) => void;
}

const CHIAVE_CONFIG_DSA = 'lumedu_config_dsa';

const DsaContext = createContext<DsaContextType | undefined>(undefined);

function calcolaIndiceParola(testo: string, charIndex: number): number {
  const porzione = testo.slice(0, charIndex).trim();
  if (!porzione) return 0;
  return porzione.split(/\s+/).length;
}

export function DsaProvider({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<TemaDsa>('crema');
  const [spaziaturaLettere, setSpaziaturaLettere] = useState<number>(0.04);
  const [spaziaturaParole, setSpaziaturaParole] = useState<number>(0.08);
  const [interlinea, setInterlinea] = useState<number>(1.6);
  const [righelloAttivo, setRighelloAttivo] = useState<boolean>(false);
  const [supportoNumericoAttivo, setSupportoNumericoAttivo] = useState<boolean>(true);
  const [testoInLetturaId, setTestoInLetturaId] = useState<string | null>(null);
  const [indiceParolaAttiva, setIndiceParolaAttiva] = useState<number>(-1);
  const [sessioniConsecutiveDsa, setSessioniConsecutiveDsa] = useState<number>(2);

  useEffect(() => {
    try {
      const salvate = localStorage.getItem(CHIAVE_CONFIG_DSA);
      if (!salvate) return;
      const parsed = JSON.parse(salvate) as Partial<{
        tema: TemaDsa;
        spaziaturaLettere: number;
        spaziaturaParole: number;
        interlinea: number;
        righelloAttivo: boolean;
        supportoNumericoAttivo: boolean;
      }>;
      if (parsed.tema) setTema(parsed.tema);
      if (typeof parsed.spaziaturaLettere === 'number') setSpaziaturaLettere(parsed.spaziaturaLettere);
      if (typeof parsed.spaziaturaParole === 'number') setSpaziaturaParole(parsed.spaziaturaParole);
      if (typeof parsed.interlinea === 'number') setInterlinea(parsed.interlinea);
      if (typeof parsed.righelloAttivo === 'boolean') setRighelloAttivo(parsed.righelloAttivo);
      if (typeof parsed.supportoNumericoAttivo === 'boolean') {
        setSupportoNumericoAttivo(parsed.supportoNumericoAttivo);
      }
    } catch {
      // Ignora eventuali dati corrotti in localStorage
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tema);
  }, [tema]);

  useEffect(() => {
    document.documentElement.style.setProperty('--dsa-letter-spacing', `${spaziaturaLettere}em`);
  }, [spaziaturaLettere]);

  useEffect(() => {
    document.documentElement.style.setProperty('--dsa-word-spacing', `${spaziaturaParole}em`);
  }, [spaziaturaParole]);

  useEffect(() => {
    document.documentElement.style.setProperty('--dsa-line-height', `${interlinea}`);
  }, [interlinea]);

  useEffect(() => {
    localStorage.setItem(
      CHIAVE_CONFIG_DSA,
      JSON.stringify({
        tema,
        spaziaturaLettere,
        spaziaturaParole,
        interlinea,
        righelloAttivo,
        supportoNumericoAttivo,
      })
    );
  }, [
    tema,
    spaziaturaLettere,
    spaziaturaParole,
    interlinea,
    righelloAttivo,
    supportoNumericoAttivo,
  ]);

  const registraUsoStrumento = () => {
    setSessioniConsecutiveDsa((prev) => prev + 1);
  };

  const leggiTesto = (testo: string, sorgenteId?: string) => {
    if (!('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();
    const testoPulito = testo.trim();
    if (!testoPulito) return;

    const utterance = new SpeechSynthesisUtterance(testoPulito);
    utterance.lang = 'it-IT';
    utterance.rate = 0.95;

    setTestoInLetturaId(sorgenteId ?? 'globale');
    setIndiceParolaAttiva(0);
    registraUsoStrumento();

    utterance.onboundary = (evento) => {
      if (evento.name === 'word' || typeof evento.charIndex === 'number') {
        setIndiceParolaAttiva(calcolaIndiceParola(testoPulito, evento.charIndex));
      }
    };

    utterance.onend = () => {
      setTestoInLetturaId(null);
      setIndiceParolaAttiva(-1);
    };

    utterance.onerror = () => {
      setTestoInLetturaId(null);
      setIndiceParolaAttiva(-1);
    };

    window.speechSynthesis.speak(utterance);
  };

  const fermaLettura = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTestoInLetturaId(null);
    setIndiceParolaAttiva(-1);
  };

  const applicaConfigurazioneIniziale = (preferenze: PreferenzeInizialiDsa) => {
    setTema(preferenze.temaPreferito);
    setRighelloAttivo(preferenze.attivaRighello);
    setSupportoNumericoAttivo(preferenze.difficoltaCalcolo);

    if (preferenze.difficoltaLettura) {
      setSpaziaturaLettere(0.08);
      setSpaziaturaParole(0.16);
      setInterlinea(1.8);
    } else {
      setSpaziaturaLettere(0.04);
      setSpaziaturaParole(0.08);
      setInterlinea(1.6);
    }
  };

  return (
    <DsaContext.Provider
      value={{
        tema,
        setTema,
        spaziaturaLettere,
        setSpaziaturaLettere,
        spaziaturaParole,
        setSpaziaturaParole,
        interlinea,
        setInterlinea,
        righelloAttivo,
        setRighelloAttivo,
        supportoNumericoAttivo,
        setSupportoNumericoAttivo,
        testoInLetturaId,
        indiceParolaAttiva,
        leggiTesto,
        fermaLettura,
        sessioniConsecutiveDsa,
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