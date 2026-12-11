import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { TemaDsa } from '../types/models';

interface DsaContextType {
  tema: TemaDsa;
  setTema: (t: TemaDsa) => void;
  spaziaturaLettere: number;
  setSpaziaturaLettere: (v: number) => void;
  interlinea: number;
  setInterlinea: (v: number) => void;
  righelloAttivo: boolean;
  setRighelloAttivo: (v: boolean) => void;
  leggiTesto: (testo: string) => void;
  fermaLettura: () => void;
}

const DsaContext = createContext<DsaContextType | undefined>(undefined);

export function DsaProvider({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<TemaDsa>('crema');
  const [spaziaturaLettere, setSpaziaturaLettere] = useState<number>(0.04);
  const [interlinea, setInterlinea] = useState<number>(1.6);
  const [righelloAttivo, setRighelloAttivo] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tema);
  }, [tema]);

  useEffect(() => {
    document.documentElement.style.setProperty('--dsa-letter-spacing', `${spaziaturaLettere}em`);
  }, [spaziaturaLettere]);

  useEffect(() => {
    document.documentElement.style.setProperty('--dsa-line-height', `${interlinea}`);
  }, [interlinea]);

  const leggiTesto = (testo: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(testo);
      utterance.lang = 'it-IT';
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    }
  };

  const fermaLettura = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  return (
    <DsaContext.Provider
      value={{
        tema,
        setTema,
        spaziaturaLettere,
        setSpaziaturaLettere,
        interlinea,
        setInterlinea,
        righelloAttivo,
        setRighelloAttivo,
        leggiTesto,
        fermaLettura,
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