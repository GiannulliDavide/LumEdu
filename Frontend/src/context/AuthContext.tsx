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

interface RecordTokenFamiglia {
  codice: string;
  studente: ProfiloStudente;
  utilizziEffettuati: number;
  maxUtilizzi: number;
}

const TOKEN_INIZIALI: RecordTokenFamiglia[] = [
  {
    codice: 'FAM89X2K',
    studente: {
      id: 'stu-marco',
      nome: 'Marco Rossi',
      email: 'marco.rossi@salvemini.edu.it',
      istitutoId: 'ist-salvemini',
      classe: '2A',
      onboardingCompletato: true,
    },
    utilizziEffettuati: 0,
    maxUtilizzi: 2,
  },
  {
    codice: 'LUM2026B',
    studente: {
      id: 'stu-giulia',
      nome: 'Giulia Rossi',
      email: 'giulia.rossi@panettipitagora.edu.it',
      istitutoId: 'ist-panetti',
      classe: '1B',
      onboardingCompletato: true,
    },
    utilizziEffettuati: 0,
    maxUtilizzi: 2,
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
  attivaTokenFamiglia: (
    codiceToken: string,
    emailGenitore: string,
    password: string,
    nomeGenitore: string
  ) => EsitoOperazione;
  accediFamiglia: (email: string, password: string) => EsitoOperazione;
  collegaFiglioConToken: (codiceToken: string) => EsitoOperazione;
  cambiaFiglioAttivo: (figlioId: string) => void;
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
  const [registroToken, setRegistroToken] = useState<RecordTokenFamiglia[]>(TOKEN_INIZIALI);
  const [accountGenitori, setAccountGenitori] = useState<
    Record<string, { password: string; account: AccountUtente }>
  >({});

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

  const validaEConsumaToken = (
    codiceInserito: string
  ): { ok: boolean; errore?: string; studente?: ProfiloStudente } => {
    const codice = codiceInserito.trim().toUpperCase();
    const soloAlfanumerico = /^[A-Z0-9]{8,}$/.test(codice);
    if (!soloAlfanumerico) {
      return {
        ok: false,
        errore: 'Il codice di attivazione deve contenere almeno 8 caratteri alfanumerici.',
      };
    }

    const record = registroToken.find((t) => t.codice === codice);
    if (!record) {
      return { ok: false, errore: 'Codice di attivazione non valido o inesistente.' };
    }

    if (record.utilizziEffettuati >= record.maxUtilizzi) {
      return {
        ok: false,
        errore: `Codice invalidato: raggiunto il limite massimo di ${record.maxUtilizzi} utilizzi.`,
      };
    }

    setRegistroToken((precedenti) =>
      precedenti.map((t) =>
        t.codice === codice
          ? { ...t, utilizziEffettuati: t.utilizziEffettuati + 1 }
          : t
      )
    );

    return { ok: true, studente: record.studente };
  };

  const attivaTokenFamiglia = (
    codiceToken: string,
    emailGenitore: string,
    password: string,
    nomeGenitore: string
  ): EsitoOperazione => {
    const emailPulita = emailGenitore.trim().toLowerCase();
    if (!emailPulita.includes('@') || password.trim().length < 6) {
      return {
        ok: false,
        errore: 'Inserisci un indirizzo e-mail valido e una password di almeno 6 caratteri.',
      };
    }

    const esitoToken = validaEConsumaToken(codiceToken);
    if (!esitoToken.ok || !esitoToken.studente) {
      return { ok: false, errore: esitoToken.errore };
    }

    const istitutoFiglio =
      ISTITUTI_REGISTRATI.find((i) => i.id === esitoToken.studente?.istitutoId) ||
      ISTITUTI_REGISTRATI[0];

    const accountFamiglia: AccountUtente = {
      id: `fam-${Date.now()}`,
      nome: nomeGenitore.trim() || 'Genitore',
      email: emailPulita,
      ruolo: 'famiglia',
      istitutiCollegati: [istitutoFiglio],
      istitutoAttivoId: istitutoFiglio.id,
      materiePerIstituto: {},
      figliAssociati: [esitoToken.studente],
      figlioAttivoId: esitoToken.studente.id,
    };

    setAccountGenitori((prev) => ({
      ...prev,
      [emailPulita]: { password, account: accountFamiglia },
    }));

    salvaSessione(accountFamiglia);
    return { ok: true };
  };

  const accediFamiglia = (email: string, password: string): EsitoOperazione => {
    const emailPulita = email.trim().toLowerCase();
    const salvato = accountGenitori[emailPulita];

    if (salvato) {
      if (salvato.password !== password) {
        return { ok: false, errore: 'Password non corretta per questo account famiglia.' };
      }
      salvaSessione(salvato.account);
      return { ok: true };
    }

    if (emailPulita === 'famiglia.rossi@gmail.com' && password.length >= 4) {
      const demoFamiglia: AccountUtente = {
        id: 'fam-demo',
        nome: 'Laura Rossi (Genitore)',
        email: emailPulita,
        ruolo: 'famiglia',
        istitutiCollegati: [ISTITUTI_REGISTRATI[0]],
        istitutoAttivoId: ISTITUTI_REGISTRATI[0].id,
        materiePerIstituto: {},
        figliAssociati: [TOKEN_INIZIALI[0].studente],
        figlioAttivoId: TOKEN_INIZIALI[0].studente.id,
      };
      salvaSessione(demoFamiglia);
      return { ok: true };
    }

    return {
      ok: false,
      errore: 'Account famiglia non trovato. Attiva prima il profilo con il codice token.',
    };
  };

  const collegaFiglioConToken = (codiceToken: string): EsitoOperazione => {
    if (!utente || utente.ruolo !== 'famiglia') {
      return { ok: false, errore: 'Operazione consentita solo agli account Famiglia.' };
    }

    const esitoToken = validaEConsumaToken(codiceToken);
    if (!esitoToken.ok || !esitoToken.studente) {
      return { ok: false, errore: esitoToken.errore };
    }

    const figliAttuali = utente.figliAssociati ?? [];
    if (figliAttuali.some((f) => f.id === esitoToken.studente?.id)) {
      return { ok: false, errore: 'Questo studente è già associato al tuo account.' };
    }

    const accountAggiornato: AccountUtente = {
      ...utente,
      figliAssociati: [...figliAttuali, esitoToken.studente],
      figlioAttivoId: esitoToken.studente.id,
    };

    setAccountGenitori((prev) => ({
      ...prev,
      [utente.email]: {
        password: prev[utente.email]?.password ?? '123456',
        account: accountAggiornato,
      },
    }));

    salvaSessione(accountAggiornato);
    return { ok: true };
  };

  const cambiaFiglioAttivo = (figlioId: string) => {
    if (!utente || !utente.figliAssociati) return;
    if (!utente.figliAssociati.some((f) => f.id === figlioId)) return;
    salvaSessione({
      ...utente,
      figlioAttivoId: figlioId,
    });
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
    accediFamiglia('famiglia.rossi@gmail.com', '123456');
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
        attivaTokenFamiglia,
        accediFamiglia,
        collegaFiglioConToken,
        cambiaFiglioAttivo,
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