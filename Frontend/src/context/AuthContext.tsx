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

export interface EsitoOperazione {
  ok: boolean;
  errore?: string;
}

interface AuthContextType {
  utente: AccountUtente | null;
  isAutenticato: boolean;
  ruolo: RuoloUtente;
  nomeUtente: string;
  istitutoAttivo: Istituto | null;
  materieAttive: string[];
  figlioAttivo: ProfiloStudente | null;
  accediIstituzionale: (
    email: string,
    ruoloScelto: 'studente' | 'docente',
    nomeInserito?: string
  ) => EsitoOperazione;
  cambiaIstitutoAttivo: (istitutoId: string) => void;
  collegaNuovoIstituto: (emailSecondaria: string) => EsitoOperazione;
  completaOnboardingStudente: () => void;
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

  const trovaIstitutoDaEmail = (email: string): Istituto | undefined => {
    const parti = email.trim().toLowerCase().split('@');
    if (parti.length !== 2) return undefined;
    return ISTITUTI_REGISTRATI.find((ist) => ist.dominio === parti[1]);
  };

  const recuperaMaterieDocente = (istitutoId: string): string[] => {
    if (istitutoId === 'ist-salvemini') return ['Scienze', 'Matematica'];
    if (istitutoId === 'ist-panetti') return ['Informatica', 'Matematica'];
    return ['Italiano', 'Storia'];
  };

  const formattaNomeDaEmail = (email: string, ruoloScelto: 'studente' | 'docente'): string => {
    const prefisso = email.split('@')[0] || '';
    const parole = prefisso
      .split('.')
      .filter(Boolean)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());
    if (parole.length >= 2) {
      return ruoloScelto === 'docente' ? `Prof. ${parole.join(' ')}` : parole.join(' ');
    }
    return ruoloScelto === 'docente' ? 'Prof.ssa Elena Bianchi' : 'Marco Rossi';
  };

  const accediIstituzionale = (
    email: string,
    ruoloScelto: 'studente' | 'docente',
    nomeInserito?: string
  ): EsitoOperazione => {
    const emailPulita = email.trim().toLowerCase();
    const istituto = trovaIstitutoDaEmail(emailPulita);

    if (!istituto) {
      return {
        ok: false,
        errore:
          'Dominio non riconosciuto. Seleziona un istituto registrato (es. @salvemini.edu.it).',
      };
    }

    const nomeFinale =
      nomeInserito && nomeInserito.trim().length > 0
        ? nomeInserito.trim()
        : formattaNomeDaEmail(emailPulita, ruoloScelto);

    if (ruoloScelto === 'docente') {
      const accountDocente: AccountUtente = {
        id: `doc-${Date.now()}`,
        nome: nomeFinale,
        email: emailPulita,
        ruolo: 'docente',
        istitutiCollegati: [istituto],
        istitutoAttivoId: istituto.id,
        materiePerIstituto: {
          [istituto.id]: recuperaMaterieDocente(istituto.id),
        },
      };
      salvaSessione(accountDocente);
      return { ok: true };
    }

    const profiloStudente: ProfiloStudente = {
      id: `stu-${Date.now()}`,
      nome: nomeFinale,
      email: emailPulita,
      istitutoId: istituto.id,
      classe: '2A',
      onboardingCompletato: false,
    };

    const accountStudente: AccountUtente = {
      id: profiloStudente.id,
      nome: nomeFinale,
      email: emailPulita,
      ruolo: 'studente',
      istitutiCollegati: [istituto],
      istitutoAttivoId: istituto.id,
      materiePerIstituto: {
        [istituto.id]: ['Scienze', 'Matematica', 'Italiano', 'Inglese'],
      },
      figliAssociati: [profiloStudente],
      figlioAttivoId: profiloStudente.id,
    };

    salvaSessione(accountStudente);
    return { ok: true };
  };

  const cambiaIstitutoAttivo = (istitutoId: string) => {
    if (!utente) return;
    if (!utente.istitutiCollegati.some((i) => i.id === istitutoId)) return;
    salvaSessione({
      ...utente,
      istitutoAttivoId: istitutoId,
    });
  };

  const collegaNuovoIstituto = (emailSecondaria: string): EsitoOperazione => {
    if (!utente || utente.ruolo !== 'docente') {
      return { ok: false, errore: 'Funzione riservata agli account docente.' };
    }

    const nuovoIst = trovaIstitutoDaEmail(emailSecondaria);
    if (!nuovoIst) {
      return {
        ok: false,
        errore: 'Il dominio inserito non corrisponde a nessun istituto registrato.',
      };
    }

    if (utente.istitutiCollegati.some((i) => i.id === nuovoIst.id)) {
      return { ok: false, errore: 'Questo istituto risulta già collegato al tuo profilo.' };
    }

    salvaSessione({
      ...utente,
      istitutiCollegati: [...utente.istitutiCollegati, nuovoIst],
      istitutoAttivoId: nuovoIst.id,
      materiePerIstituto: {
        ...utente.materiePerIstituto,
        [nuovoIst.id]: recuperaMaterieDocente(nuovoIst.id),
      },
    });

    return { ok: true };
  };

  const completaOnboardingStudente = () => {
    if (!utente || !utente.figliAssociati) return;
    const aggiornati = utente.figliAssociati.map((f) =>
      f.id === utente.figlioAttivoId ? { ...f, onboardingCompletato: true } : f
    );
    salvaSessione({
      ...utente,
      figliAssociati: aggiornati,
    });
  };

  const esci = () => {
    salvaSessione(null);
  };

  const cambiaRuolo = (nuovoRuolo: RuoloUtente) => {
    if (nuovoRuolo === 'docente') {
      accediIstituzionale('elena.bianchi@salvemini.edu.it', 'docente', 'Prof.ssa Elena Bianchi');
      return;
    }
    if (nuovoRuolo === 'studente') {
      accediIstituzionale('marco.rossi@salvemini.edu.it', 'studente', 'Marco Rossi');
      return;
    }

    const istitutoDefault = ISTITUTI_REGISTRATI[0];
    salvaSessione({
      id: 'demo-famiglia',
      nome: 'Laura Rossi (Genitore)',
      email: 'famiglia.rossi@gmail.com',
      ruolo: 'famiglia',
      istitutiCollegati: [istitutoDefault],
      istitutoAttivoId: istitutoDefault.id,
      materiePerIstituto: {},
    });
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
        accediIstituzionale,
        cambiaIstitutoAttivo,
        collegaNuovoIstituto,
        completaOnboardingStudente,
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