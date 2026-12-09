import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

export type Ruolo = 'studente' | 'docente';

interface AuthContextType {
  ruolo: Ruolo;
  nomeUtente: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ruolo] = useState<Ruolo>('studente');
  const [nomeUtente] = useState<string>('Marco Rossi');

  return (
    <AuthContext.Provider value={{ ruolo, nomeUtente }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve essere usato dentro AuthProvider');
  return ctx;
}