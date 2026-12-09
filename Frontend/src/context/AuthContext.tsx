import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

export type Ruolo = 'studente' | 'docente';

interface AuthContextType {
  ruolo: Ruolo;
  nomeUtente: string;
  cambiaRuolo: (nuovoRuolo: Ruolo) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ruolo, setRuolo] = useState<Ruolo>('studente');
  const [nomeUtente, setNomeUtente] = useState<string>('Marco Rossi');

  const cambiaRuolo = (nuovoRuolo: Ruolo) => {
    setRuolo(nuovoRuolo);
    setNomeUtente(nuovoRuolo === 'studente' ? 'Marco Rossi' : 'Prof.ssa Elena Bianchi');
  };

  return (
    <AuthContext.Provider value={{ ruolo, nomeUtente, cambiaRuolo }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve essere usato dentro AuthProvider');
  return ctx;
}