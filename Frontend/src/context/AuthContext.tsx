import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  AccountUtente,
  Istituto,
  ProfiloStudente,
  RuoloUtente,
} from '../types/models';

export const ISTITUTI_REGISTRATI: Istituto[] = [
  {
    id: 'ist-salvemini',
    nome: 'Liceo Scientifico G. Salvemini',
    citta: 'Bari',
    dominio: 'salvemini.edu.it',
  },
  {
    id: 'ist-panetti',
    nome: 'I.I.S.S. Panetti-Pitagora',
    citta: 'Bari',
    dominio: 'panettipitagora.edu.it',
  },
  {
    id: 'ist-duni',
    nome: 'Liceo Classico E. Duni',
    citta: 'Matera',
    dominio: 'liceoduni.edu.it',
  },
];

interface AuthContextType {
  utente: AccountUtente | null;
  isAutenticato: boolean;
  ruolo: RuoloUtente;
  nomeUtente: string;
  istitutoAttivo: Istituto | null;
  materieAttive: string[];
  figlioAttivo: ProfiloStudente | null;
  cambiaRuolo: (nuovoRuolo: RuoloUtente) => void;
  esci: () => void;
}

const CHIAVE_SESSIONE = 'lumedu_account_attivo';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function caricaSessioneIniziale(): AccountUtente | null {
  try {
    const dati = localStorage.getItem(CHIAVE_SESSIONE);
    return dati ? (JSON.parse(dati) as AccountUtente) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [utente, setUtente] = useState<AccountUtente | null>(() => caricaSessioneIniziale());

  const salvaSessione = (nuovoUtente: AccountUtente | null) => {
    setUtente(nuovoUtente);
    if (nuovoUtente) {
      localStorage.setItem(CHIAVE_SESSIONE, JSON.stringify(nuovoUtente));
    } else {
      localStorage.removeItem(CHIAVE_SESSIONE);
    }
  };

  const esci = () => {
    salvaSessione(null);
  };

  const cambiaRuolo = (nuovoRuolo: RuoloUtente) => {
    const istitutoDefault = ISTITUTI_REGISTRATI[0];
    const accountDemo: AccountUtente = {
      id: `demo-${nuovoRuolo}`,
      nome:
        nuovoRuolo === 'docente'
          ? 'Prof.ssa Elena Bianchi'
          : nuovoRuolo === 'famiglia'
            ? 'Laura Rossi (Genitore)'
            : 'Marco Rossi',
      email:
        nuovoRuolo === 'docente'
          ? 'elena.bianchi@salvemini.edu.it'
          : nuovoRuolo === 'famiglia'
            ? 'famiglia.rossi@gmail.com'
            : 'marco.rossi@salvemini.edu.it',
      ruolo: nuovoRuolo,
      istitutiCollegati: [istitutoDefault],
      istitutoAttivoId: istitutoDefault.id,
      materiePerIstituto: {
        [istitutoDefault.id]: ['Scienze', 'Matematica'],
      },
    };
    salvaSessione(accountDemo);
  };

  const istitutoAttivo =
    utente?.istitutiCollegati.find((i) => i.id === utente.istitutoAttivoId) ?? null;

  const materieAttive = utente
    ? utente.materiePerIstituto[utente.istitutoAttivoId] ?? []
    : [];

  const figlioAttivo =
    utente?.figliAssociati?.find((f) => f.id === utente.figlioAttivoId) ?? null;

  return (
    <AuthContext.Provider
      value={{
        utente,
        isAutenticato: utente !== null,
        ruolo: utente?.ruolo ?? 'studente',
        nomeUtente: utente?.nome ?? 'Marco Rossi',
        istitutoAttivo,
        materieAttive,
        figlioAttivo,
        cambiaRuolo,
        esci,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve essere usato dentro AuthProvider');
  return ctx;
}