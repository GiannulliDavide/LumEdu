import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import type { GruppoClasse } from '../types/models';

interface DidatticaContextType {
  gruppiClasse: GruppoClasse[];
  creaGruppoClasse: (istitutoId: string, nome: string, materia: string) => void;
  aggiungiStudenteAClasse: (gruppoId: string, nomeStudente: string) => void;
}

const GRUPPI_INIZIALI: GruppoClasse[] = [
  {
    id: 'grp-2a-scienze',
    istitutoId: 'ist-salvemini',
    nome: '2A',
    materia: 'Scienze',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
  },
  {
    id: 'grp-2a-mate',
    istitutoId: 'ist-salvemini',
    nome: '2A',
    materia: 'Matematica',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri'],
  },
  {
    id: 'grp-1b-info',
    istitutoId: 'ist-panetti',
    nome: '1B',
    materia: 'Informatica',
    studentiAbilitati: ['Giulia Rossi', 'Davide Blu'],
  },
];

const DidatticaContext = createContext<DidatticaContextType | undefined>(undefined);

export function DidatticaProvider({ children }: { children: ReactNode }) {
  const [gruppiClasse, setGruppiClasse] = useState<GruppoClasse[]>(GRUPPI_INIZIALI);

  const creaGruppoClasse = (istitutoId: string, nome: string, materia: string) => {
    const nomePulito = nome.trim().toUpperCase();
    const materiaPulita = materia.trim();
    if (!nomePulito || !materiaPulita) return;

    const esisteGia = gruppiClasse.some(
      (g) =>
        g.istitutoId === istitutoId &&
        g.nome.toUpperCase() === nomePulito &&
        g.materia.toLowerCase() === materiaPulita.toLowerCase()
    );
    if (esisteGia) return;

    const nuovoGruppo: GruppoClasse = {
      id: `grp-${Date.now()}`,
      istitutoId,
      nome: nomePulito,
      materia: materiaPulita,
      studentiAbilitati: [],
    };

    setGruppiClasse((prev) => [...prev, nuovoGruppo]);
  };

  const aggiungiStudenteAClasse = (gruppoId: string, nomeStudente: string) => {
    const studentePulito = nomeStudente.trim();
    if (!studentePulito) return;

    setGruppiClasse((prev) =>
      prev.map((gruppo) => {
        if (gruppo.id !== gruppoId) return gruppo;
        if (gruppo.studentiAbilitati.includes(studentePulito)) return gruppo;
        return {
          ...gruppo,
          studentiAbilitati: [...gruppo.studentiAbilitati, studentePulito],
        };
      })
    );
  };

  return (
    <DidatticaContext.Provider
      value={{
        gruppiClasse,
        creaGruppoClasse,
        aggiungiStudenteAClasse,
      }}
    >
      {children}
    </DidatticaContext.Provider>
  );
}

export function useDidattica() {
  const ctx = useContext(DidatticaContext);
  if (!ctx) throw new Error('useDidattica deve essere usato dentro DidatticaProvider');
  return ctx;
}