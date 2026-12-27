import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ISTITUTI_REGISTRATI,
  formattaNomeStudenteDaEmail,
  generaIdStudenteDaEmail,
} from '../services/istitutiService';
import type {
  AccountUtente,
  CadenzaRiepilogo,
  EsitoOnboardingDsa,
  Istituto,
  ProfiloStudente,
  RuoloUtente,
} from '../types/models';

export { ISTITUTI_REGISTRATI };

export const CLASSI_PER_ISTITUTO: Record<string, string[]> = {
  'ist-salvemini': ['2A', '3B'],
  'ist-panetti': ['1B', '2C'],
  'ist-duni': ['1A', '3A'],
};

interface RecordTokenFamiglia {
  codice: string;
  studente: ProfiloStudente;
  utilizziEffettuati: number;
  maxUtilizzi: number;
}

interface AccountGenitoreSalvato {
  password: string;
  account: AccountUtente;
}

export const MAX_UTILIZZI_TOKEN_FAMIGLIA = 2;

export interface FamiliareAssociato {
  id: string;
  nome: string;
  email: string;
}

export interface StatoTokenStudente {
  codice: string;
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
      isDsa: true,
    },
    // famiglia.rossi@gmail.com occupa già 1 dei 2 posti disponibili
    utilizziEffettuati: 1,
    maxUtilizzi: MAX_UTILIZZI_TOKEN_FAMIGLIA,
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
      isDsa: true,
    },
    utilizziEffettuati: 0,
    maxUtilizzi: MAX_UTILIZZI_TOKEN_FAMIGLIA,
  },
  {
    codice: 'SAR2026A',
    studente: {
      id: 'stu-sara',
      nome: 'Sara Neri',
      email: 'sara.neri@salvemini.edu.it',
      istitutoId: 'ist-salvemini',
      classe: '2A',
      onboardingCompletato: true,
      isDsa: true,
    },
    utilizziEffettuati: 0,
    maxUtilizzi: MAX_UTILIZZI_TOKEN_FAMIGLIA,
  },
  {
    codice: 'LUC2026C',
    studente: {
      id: 'stu-luca',
      nome: 'Luca Verdi',
      email: 'luca.verdi@salvemini.edu.it',
      istitutoId: 'ist-salvemini',
      classe: '2A',
      onboardingCompletato: true,
      isDsa: true,
    },
    utilizziEffettuati: 0,
    maxUtilizzi: MAX_UTILIZZI_TOKEN_FAMIGLIA,
  },
  {
    codice: 'DAV2026D',
    studente: {
      id: 'stu-davide',
      nome: 'Davide Blu',
      email: 'davide.blu@panettipitagora.edu.it',
      istitutoId: 'ist-panetti',
      classe: '1B',
      onboardingCompletato: true,
      isDsa: true,
    },
    utilizziEffettuati: 0,
    maxUtilizzi: MAX_UTILIZZI_TOKEN_FAMIGLIA,
  },
];

// LumEdu è riservata esclusivamente agli studenti con DSA
const ANAGRAFICA_STUDENTI_DEMO: Record<
  string,
  { id: string; nome: string; classe: string; isDsa: true }
> = {
  'marco.rossi@salvemini.edu.it': {
    id: 'stu-marco',
    nome: 'Marco Rossi',
    classe: '2A',
    isDsa: true,
  },
  'sara.neri@salvemini.edu.it': {
    id: 'stu-sara',
    nome: 'Sara Neri',
    classe: '2A',
    isDsa: true,
  },
  'luca.verdi@salvemini.edu.it': {
    id: 'stu-luca',
    nome: 'Luca Verdi',
    classe: '2A',
    isDsa: true,
  },
  'giulia.rossi@panettipitagora.edu.it': {
    id: 'stu-giulia',
    nome: 'Giulia Rossi',
    classe: '1B',
    isDsa: true,
  },
  'davide.blu@panettipitagora.edu.it': {
    id: 'stu-davide',
    nome: 'Davide Blu',
    classe: '1B',
    isDsa: true,
  },
};

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isEmailValida(email: string): boolean {
  return REGEX_EMAIL.test(email.trim().toLowerCase());
}

function isRecord(valore: unknown): valore is Record<string, unknown> {
  return typeof valore === 'object' && valore !== null && !Array.isArray(valore);
}

function isCadenzaValida(valore: unknown): valore is CadenzaRiepilogo {
  return (
    valore === 'settimanale' ||
    valore === 'bisettimanale' ||
    valore === 'mensile'
  );
}

function isIstitutoValido(valore: unknown): valore is Istituto {
  if (!isRecord(valore)) return false;
  return (
    typeof valore.id === 'string' &&
    typeof valore.nome === 'string' &&
    typeof valore.citta === 'string' &&
    typeof valore.dominio === 'string'
  );
}

function isAccountUtenteValido(valore: unknown): valore is AccountUtente {
  if (!isRecord(valore)) return false;
  const ruoloValido =
    valore.ruolo === 'studente' ||
    valore.ruolo === 'docente' ||
    valore.ruolo === 'famiglia';

  return (
    typeof valore.id === 'string' &&
    typeof valore.nome === 'string' &&
    typeof valore.email === 'string' &&
    ruoloValido &&
    (valore.classe === undefined || typeof valore.classe === 'string') &&
    (valore.isDsa === undefined || typeof valore.isDsa === 'boolean') &&
    (valore.cadenzaRiepilogo === undefined ||
      isCadenzaValida(valore.cadenzaRiepilogo)) &&
    Array.isArray(valore.istitutiCollegati) &&
    valore.istitutiCollegati.every(isIstitutoValido) &&
    typeof valore.istitutoAttivoId === 'string' &&
    isRecord(valore.materiePerIstituto) &&
    (valore.figliAssociati === undefined || Array.isArray(valore.figliAssociati)) &&
    (valore.figlioAttivoId === undefined || typeof valore.figlioAttivoId === 'string')
  );
}

function isRecordTokenValido(valore: unknown): valore is RecordTokenFamiglia {
  if (!isRecord(valore) || !isRecord(valore.studente)) return false;
  return (
    typeof valore.codice === 'string' &&
    typeof valore.utilizziEffettuati === 'number' &&
    typeof valore.maxUtilizzi === 'number' &&
    typeof valore.studente.id === 'string' &&
    typeof valore.studente.nome === 'string' &&
    typeof valore.studente.email === 'string' &&
    typeof valore.studente.istitutoId === 'string'
  );
}

function normalizzaAccountUtente(account: AccountUtente): AccountUtente {
  if (account.ruolo !== 'studente') {
    if (!account.figliAssociati) return account;
    return {
      ...account,
      figliAssociati: account.figliAssociati.map((figlio) => ({
        ...figlio,
        isDsa: true as const,
      })),
    };
  }

  const profiloAttivo = account.figliAssociati?.find(
    (f) => f.id === account.figlioAttivoId
  );

  const classeNormalizzata =
    account.classe?.trim().toUpperCase() ||
    profiloAttivo?.classe?.trim().toUpperCase() ||
    undefined;

  const cadenzaNormalizzata: CadenzaRiepilogo = isCadenzaValida(
    account.cadenzaRiepilogo
  )
    ? account.cadenzaRiepilogo
    : 'settimanale';

  return {
    ...account,
    classe: classeNormalizzata,
    isDsa: true as const,
    cadenzaRiepilogo: cadenzaNormalizzata,
    figliAssociati: account.figliAssociati?.map((figlio) => ({
      ...figlio,
      isDsa: true as const,
      ...(figlio.id === account.figlioAttivoId && classeNormalizzata
        ? { classe: classeNormalizzata }
        : {}),
    })),
  };
}

function creaAccountIstituzionaliIniziali(): Record<string, AccountUtente> {
  const salvemini = ISTITUTI_REGISTRATI[0];
  const profiloMarco: ProfiloStudente = { ...TOKEN_INIZIALI[0].studente };

  return {
    'elena.bianchi@salvemini.edu.it': {
      id: 'doc-1',
      nome: 'Prof.ssa Elena Bianchi',
      email: 'elena.bianchi@salvemini.edu.it',
      ruolo: 'docente',
      istitutiCollegati: [salvemini],
      istitutoAttivoId: salvemini.id,
      materiePerIstituto: {
        [salvemini.id]: ['Scienze', 'Matematica'],
      },
    },
    'lorenzo.conti@salvemini.edu.it': {
      id: 'doc-2',
      nome: 'Prof. Lorenzo Conti',
      email: 'lorenzo.conti@salvemini.edu.it',
      ruolo: 'docente',
      istitutiCollegati: [salvemini],
      istitutoAttivoId: salvemini.id,
      materiePerIstituto: {
        [salvemini.id]: ['Italiano'],
      },
    },
    'giulia.ferri@salvemini.edu.it': {
      id: 'doc-3',
      nome: 'Prof.ssa Giulia Ferri',
      email: 'giulia.ferri@salvemini.edu.it',
      ruolo: 'docente',
      istitutiCollegati: [salvemini],
      istitutoAttivoId: salvemini.id,
      materiePerIstituto: {
        [salvemini.id]: ['Inglese'],
      },
    },
    'marco.rossi@salvemini.edu.it': {
      id: profiloMarco.id,
      nome: profiloMarco.nome,
      email: profiloMarco.email,
      ruolo: 'studente',
      classe: profiloMarco.classe,
      isDsa: true,
      cadenzaRiepilogo: 'settimanale',
      istitutiCollegati: [salvemini],
      istitutoAttivoId: salvemini.id,
      materiePerIstituto: {
        [salvemini.id]: ['Scienze', 'Matematica', 'Italiano', 'Inglese'],
      },
      figliAssociati: [profiloMarco],
      figlioAttivoId: profiloMarco.id,
    },
  };
}

// Credenziali esclusivamente dimostrative lato client per l'ambiente locale
function creaAccountGenitoriIniziali(): Record<string, AccountGenitoreSalvato> {
  const salvemini = ISTITUTI_REGISTRATI[0];
  const profiloMarco: ProfiloStudente = { ...TOKEN_INIZIALI[0].studente };

  return {
    'famiglia.rossi@gmail.com': {
      password: '123456',
      account: {
        id: 'fam-demo',
        nome: 'Laura Rossi (Genitore)',
        email: 'famiglia.rossi@gmail.com',
        ruolo: 'famiglia',
        istitutiCollegati: [salvemini],
        istitutoAttivoId: salvemini.id,
        materiePerIstituto: {},
        figliAssociati: [profiloMarco],
        figlioAttivoId: profiloMarco.id,
      },
    },
  };
}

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
  classeAttiva: string | null;
  materieAttive: string[];
  figlioAttivo: ProfiloStudente | null;
  cadenzaRiepilogo: CadenzaRiepilogo;
  setCadenzaRiepilogo: (cadenza: CadenzaRiepilogo) => void;
  ottieniClassiIstituto: (istitutoId: string) => string[];
  ottieniStudentiClasse: (istitutoId: string, classe: string) => ProfiloStudente[];
  ottieniFamiliariStudente: (
    studenteId: string,
    studenteNome?: string
  ) => FamiliareAssociato[];
  ottieniTokenStudente: (studenteId: string) => StatoTokenStudente | null;
  accediIstituzionale: (
    email: string,
    ruoloScelto: 'studente' | 'docente',
    nomeInserito?: string,
    classeScelta?: string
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
  completaOnboardingStudente: (risultato?: EsitoOnboardingDsa) => void;
  riapriOnboardingStudente: () => void;
  cambiaRuolo: (nuovoRuolo: RuoloUtente) => void;
  esci: () => void;
}

const CHIAVE_SESSIONE = 'lumedu_account_attivo';
const CHIAVE_TOKEN = 'lumedu_token_famiglia_v1';
const CHIAVE_GENITORI = 'lumedu_account_genitori_v1';
const CHIAVE_ISTITUZIONALI = 'lumedu_account_istituzionali_v1';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function caricaSessioneIniziale(): AccountUtente | null {
  if (typeof window === 'undefined') return null;
  try {
    const dati = window.localStorage.getItem(CHIAVE_SESSIONE);
    if (!dati) return null;
    const parsed: unknown = JSON.parse(dati);
    return isAccountUtenteValido(parsed) ? normalizzaAccountUtente(parsed) : null;
  } catch {
    return null;
  }
}

function caricaRegistroToken(): RecordTokenFamiglia[] {
  if (typeof window === 'undefined') return TOKEN_INIZIALI;
  try {
    const dati = window.localStorage.getItem(CHIAVE_TOKEN);
    if (!dati) return TOKEN_INIZIALI;
    const parsed: unknown = JSON.parse(dati);
    if (!Array.isArray(parsed)) return TOKEN_INIZIALI;
    const validi = parsed.filter(isRecordTokenValido).map((record) => ({
      ...record,
      studente: {
        ...record.studente,
        isDsa: true as const,
      },
    }));
    if (validi.length === 0) return TOKEN_INIZIALI;
    const codiciEsistenti = new Set(validi.map((v) => v.codice));
    const mancanti = TOKEN_INIZIALI.filter((t) => !codiciEsistenti.has(t.codice));
    return mancanti.length > 0 ? [...validi, ...mancanti] : validi;
  } catch {
    return TOKEN_INIZIALI;
  }
}

function caricaAccountGenitori(): Record<string, AccountGenitoreSalvato> {
  const base = creaAccountGenitoriIniziali();
  if (typeof window === 'undefined') return base;
  try {
    const dati = window.localStorage.getItem(CHIAVE_GENITORI);
    if (!dati) return base;
    const parsed: unknown = JSON.parse(dati);
    if (!isRecord(parsed)) return base;

    const risultato: Record<string, AccountGenitoreSalvato> = { ...base };
    for (const [chiave, valore] of Object.entries(parsed)) {
      if (
        isRecord(valore) &&
        typeof valore.password === 'string' &&
        isAccountUtenteValido(valore.account)
      ) {
        risultato[chiave] = {
          password: valore.password,
          account: normalizzaAccountUtente(valore.account),
        };
      }
    }
    return risultato;
  } catch {
    return base;
  }
}

function caricaAccountIstituzionali(): Record<string, AccountUtente> {
  const base = creaAccountIstituzionaliIniziali();
  if (typeof window === 'undefined') return base;
  try {
    const dati = window.localStorage.getItem(CHIAVE_ISTITUZIONALI);
    if (!dati) return base;
    const parsed: unknown = JSON.parse(dati);
    if (!isRecord(parsed)) return base;

    const risultato: Record<string, AccountUtente> = { ...base };
    for (const [chiave, valore] of Object.entries(parsed)) {
      if (isAccountUtenteValido(valore)) {
        risultato[chiave] = normalizzaAccountUtente(valore);
      }
    }
    return risultato;
  } catch {
    return base;
  }
}

function salvaInStorage(chiave: string, valore: unknown) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(chiave, JSON.stringify(valore));
  } catch {
    // Ignora eventuali limiti di quota dello storage locale
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [utente, setUtente] = useState<AccountUtente | null>(caricaSessioneIniziale);
  const [registroToken, setRegistroToken] =
    useState<RecordTokenFamiglia[]>(caricaRegistroToken);
  const [accountGenitori, setAccountGenitori] = useState<
    Record<string, AccountGenitoreSalvato>
  >(caricaAccountGenitori);
  const [accountIstituzionali, setAccountIstituzionali] = useState<
    Record<string, AccountUtente>
  >(caricaAccountIstituzionali);

  useEffect(() => {
    salvaInStorage(CHIAVE_TOKEN, registroToken);
  }, [registroToken]);

  useEffect(() => {
    salvaInStorage(CHIAVE_GENITORI, accountGenitori);
  }, [accountGenitori]);

  useEffect(() => {
    salvaInStorage(CHIAVE_ISTITUZIONALI, accountIstituzionali);
  }, [accountIstituzionali]);

  const salvaSessione = (nuovoUtente: AccountUtente | null) => {
    setUtente(nuovoUtente);
    if (typeof window === 'undefined') return;
    try {
      if (nuovoUtente) {
        window.localStorage.setItem(CHIAVE_SESSIONE, JSON.stringify(nuovoUtente));
      } else {
        window.localStorage.removeItem(CHIAVE_SESSIONE);
      }
    } catch {
      // Ignora eventuali limiti di quota dello storage locale
    }
  };

  const aggiornaAccountPersistito = (accountAggiornato: AccountUtente) => {
    const finale = normalizzaAccountUtente(accountAggiornato);
    const emailNorm = finale.email.trim().toLowerCase();

    if (finale.ruolo === 'famiglia') {
      setAccountGenitori((prev) => {
        const esistente = prev[emailNorm];
        if (!esistente) return prev;
        return {
          ...prev,
          [emailNorm]: {
            ...esistente,
            account: finale,
          },
        };
      });
    } else {
      setAccountIstituzionali((prev) => ({
        ...prev,
        [emailNorm]: finale,
      }));
    }
    salvaSessione(finale);
  };

  const trovaIstitutoDaEmail = (email: string): Istituto | undefined => {
    const emailPulita = email.trim().toLowerCase();
    if (!isEmailValida(emailPulita)) return undefined;
    const dominio = emailPulita.split('@')[1];
    return ISTITUTI_REGISTRATI.find((ist) => ist.dominio === dominio);
  };

  const ottieniClassiIstituto = (istitutoId: string): string[] => {
    return CLASSI_PER_ISTITUTO[istitutoId] ?? ['1A', '2A'];
  };

  const ottieniStudentiClasse = (
    istitutoId: string,
    classe: string
  ): ProfiloStudente[] => {
    const classeNorm = classe.trim().toUpperCase();
    const istituto = ISTITUTI_REGISTRATI.find((i) => i.id === istitutoId);
    const mappa = new Map<string, ProfiloStudente>();

    if (istituto) {
      for (const [email, info] of Object.entries(ANAGRAFICA_STUDENTI_DEMO)) {
        if (!email.endsWith(`@${istituto.dominio}`)) continue;
        if (info.classe.trim().toUpperCase() !== classeNorm) continue;

        const salvato = accountIstituzionali[email];
        const profiloSalvato = salvato?.figliAssociati?.find(
          (f) => f.id === info.id
        );
        const tokenMatch = TOKEN_INIZIALI.find(
          (t) => t.studente.id === info.id
        );

        mappa.set(info.id, {
          id: info.id,
          nome: salvato?.nome ?? info.nome,
          email,
          istitutoId,
          classe: classeNorm,
          isDsa: true,
          onboardingCompletato:
            profiloSalvato?.onboardingCompletato ??
            tokenMatch?.studente.onboardingCompletato ??
            false,
          ...(profiloSalvato?.risultatoOnboarding
            ? { risultatoOnboarding: profiloSalvato.risultatoOnboarding }
            : {}),
        });
      }
    }

    for (const account of Object.values(accountIstituzionali)) {
      if (account.ruolo !== 'studente') continue;
      if (account.istitutoAttivoId !== istitutoId) continue;

      const profilo = account.figliAssociati?.find(
        (f) => f.id === account.figlioAttivoId
      );
      const classeAccount = (account.classe ?? profilo?.classe ?? '')
        .trim()
        .toUpperCase();
      if (classeAccount !== classeNorm) continue;

      mappa.set(account.id, {
        id: account.id,
        nome: account.nome,
        email: account.email,
        istitutoId,
        classe: classeNorm,
        isDsa: true,
        onboardingCompletato: profilo?.onboardingCompletato ?? false,
        ...(profilo?.risultatoOnboarding
          ? { risultatoOnboarding: profilo.risultatoOnboarding }
          : {}),
      });
    }

    return Array.from(mappa.values());
  };

  const recuperaMaterieDocente = (istitutoId: string): string[] => {
    if (istitutoId === 'ist-salvemini') return ['Scienze', 'Matematica'];
    if (istitutoId === 'ist-panetti') return ['Informatica', 'Matematica'];
    return ['Italiano', 'Storia'];
  };

  const recuperaMaterieStudente = (istitutoId: string): string[] => {
    if (istitutoId === 'ist-panetti') {
      return ['Informatica', 'Matematica', 'Italiano', 'Inglese'];
    }
    if (istitutoId === 'ist-duni') {
      return ['Italiano', 'Storia', 'Inglese', 'Matematica'];
    }
    return ['Scienze', 'Matematica', 'Italiano', 'Inglese'];
  };

  const formattaNomeDaEmail = (
    email: string,
    ruoloScelto: 'studente' | 'docente'
  ): string => {
    const prefisso = email.split('@')[0] || '';
    const parole = prefisso
      .split(/[._-]+/)
      .filter(Boolean)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());

    if (parole.length >= 2) {
      return ruoloScelto === 'docente' ? `Prof. ${parole.join(' ')}` : parole.join(' ');
    }
    if (parole.length === 1) {
      return ruoloScelto === 'docente' ? `Prof. ${parole[0]}` : parole[0];
    }
    return ruoloScelto === 'docente' ? 'Docente' : 'Studente';
  };

  const accediIstituzionale = (
    email: string,
    ruoloScelto: 'studente' | 'docente',
    nomeInserito?: string,
    classeScelta?: string
  ): EsitoOperazione => {
    const emailPulita = email.trim().toLowerCase();
    if (!isEmailValida(emailPulita)) {
      return {
        ok: false,
        errore: 'Inserisci un indirizzo e-mail istituzionale valido.',
      };
    }

    const istituto = trovaIstitutoDaEmail(emailPulita);
    if (!istituto) {
      return {
        ok: false,
        errore:
          'Dominio non riconosciuto. Seleziona un istituto registrato (es. @salvemini.edu.it).',
      };
    }

    const salvato = accountIstituzionali[emailPulita];
    if (salvato) {
      if (salvato.ruolo !== ruoloScelto) {
        return {
          ok: false,
          errore: `Questa e-mail è già registrata come account ${salvato.ruolo}. Seleziona il ruolo corretto per accedere.`,
        };
      }

      let aggiornato = salvato;
      const classePulita = classeScelta?.trim().toUpperCase();

      if (ruoloScelto === 'studente') {
        const classeDaUsare =
          classePulita ||
          salvato.classe?.trim().toUpperCase() ||
          salvato.figliAssociati
            ?.find((figlio) => figlio.id === salvato.figlioAttivoId)
            ?.classe?.trim()
            .toUpperCase();

        if (classeDaUsare) {
          aggiornato = {
            ...salvato,
            classe: classeDaUsare,
            isDsa: true,
            figliAssociati: salvato.figliAssociati?.map((figlio) =>
              figlio.id === salvato.figlioAttivoId
                ? { ...figlio, classe: classeDaUsare, isDsa: true }
                : { ...figlio, isDsa: true }
            ),
          };
        }
      }

      aggiornaAccountPersistito(aggiornato);
      return { ok: true };
    }

    const anagraficaStudente = ANAGRAFICA_STUDENTI_DEMO[emailPulita];
    const nomeFinale =
      nomeInserito && nomeInserito.trim().length > 0
        ? nomeInserito.trim()
        : ruoloScelto === 'studente'
          ? (anagraficaStudente?.nome ?? formattaNomeStudenteDaEmail(emailPulita))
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
      aggiornaAccountPersistito(accountDocente);
      return { ok: true };
    }

    const classiIstituto = ottieniClassiIstituto(istituto.id);
    const classeFinale =
      classeScelta && classeScelta.trim().length > 0
        ? classeScelta.trim().toUpperCase()
        : (anagraficaStudente?.classe ?? classiIstituto[0]);

    const profiloStudente: ProfiloStudente = {
      id: anagraficaStudente?.id ?? generaIdStudenteDaEmail(emailPulita),
      nome: nomeFinale,
      email: emailPulita,
      istitutoId: istituto.id,
      classe: classeFinale,
      onboardingCompletato: false,
      isDsa: true,
    };

    const accountStudente: AccountUtente = {
      id: profiloStudente.id,
      nome: nomeFinale,
      email: emailPulita,
      ruolo: 'studente',
      classe: classeFinale,
      isDsa: true,
      cadenzaRiepilogo: 'settimanale',
      istitutiCollegati: [istituto],
      istitutoAttivoId: istituto.id,
      materiePerIstituto: {
        [istituto.id]: recuperaMaterieStudente(istituto.id),
      },
      figliAssociati: [profiloStudente],
      figlioAttivoId: profiloStudente.id,
    };

    aggiornaAccountPersistito(accountStudente);
    return { ok: true };
  };

  const setCadenzaRiepilogo = (cadenza: CadenzaRiepilogo) => {
    if (!utente || !isCadenzaValida(cadenza)) return;
    aggiornaAccountPersistito({
      ...utente,
      cadenzaRiepilogo: cadenza,
    });
  };

  const cambiaIstitutoAttivo = (istitutoId: string) => {
    if (!utente) return;
    if (!utente.istitutiCollegati.some((i) => i.id === istitutoId)) return;
    aggiornaAccountPersistito({
      ...utente,
      istitutoAttivoId: istitutoId,
    });
  };

  const collegaNuovoIstituto = (emailSecondaria: string): EsitoOperazione => {
    if (!utente || utente.ruolo !== 'docente') {
      return { ok: false, errore: 'Funzione riservata agli account docente.' };
    }

    if (!isEmailValida(emailSecondaria)) {
      return { ok: false, errore: 'Inserisci un indirizzo e-mail istituzionale valido.' };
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

    aggiornaAccountPersistito({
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

  const ottieniFamiliariStudente = (
    studenteId: string,
    studenteNome?: string
  ): FamiliareAssociato[] => {
    const idNorm = studenteId.trim().toLowerCase();
    const nomeNorm = studenteNome?.trim().toLowerCase() ?? '';
    const visti = new Set<string>();
    const lista: FamiliareAssociato[] = [];

    for (const entry of Object.values(accountGenitori)) {
      const acc = entry.account;
      const figli = acc.figliAssociati ?? [];
      const associato = figli.some(
        (f) =>
          f.id.trim().toLowerCase() === idNorm ||
          (nomeNorm.length > 0 && f.nome.trim().toLowerCase() === nomeNorm)
      );
      if (!associato) continue;
      const emailKey = acc.email.trim().toLowerCase();
      if (visti.has(emailKey)) continue;
      visti.add(emailKey);
      lista.push({
        id: acc.id,
        nome: acc.nome,
        email: acc.email,
      });
    }

    return lista.slice(0, MAX_UTILIZZI_TOKEN_FAMIGLIA);
  };

  const ottieniTokenStudente = (studenteId: string): StatoTokenStudente | null => {
    const rec = registroToken.find((t) => t.studente.id === studenteId);
    if (!rec) return null;
    return {
      codice: rec.codice,
      utilizziEffettuati: rec.utilizziEffettuati,
      maxUtilizzi: rec.maxUtilizzi,
    };
  };

  const validaTokenSoloLettura = (
    codiceInserito: string
  ): { ok: boolean; errore?: string; codice?: string; studente?: ProfiloStudente } => {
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

    const familiariRegistrati = ottieniFamiliariStudente(
      record.studente.id,
      record.studente.nome
    );
    if (
      record.utilizziEffettuati >= record.maxUtilizzi ||
      familiariRegistrati.length >= record.maxUtilizzi
    ) {
      return {
        ok: false,
        errore: `Codice invalidato: raggiunto il limite massimo di ${record.maxUtilizzi} utilizzi per questo studente.`,
      };
    }

    return {
      ok: true,
      codice,
      studente: { ...record.studente, isDsa: true },
    };
  };

  const consumaToken = (codice: string) => {
    setRegistroToken((precedenti) =>
      precedenti.map((t) =>
        t.codice === codice
          ? { ...t, utilizziEffettuati: t.utilizziEffettuati + 1 }
          : t
      )
    );
  };

  const attivaTokenFamiglia = (
    codiceToken: string,
    emailGenitore: string,
    password: string,
    nomeGenitore: string
  ): EsitoOperazione => {
    const emailPulita = emailGenitore.trim().toLowerCase();
    if (!isEmailValida(emailPulita) || password.trim().length < 6) {
      return {
        ok: false,
        errore: 'Inserisci un indirizzo e-mail valido e una password di almeno 6 caratteri.',
      };
    }

    if (accountGenitori[emailPulita]) {
      return {
        ok: false,
        errore:
          'Esiste già un account famiglia registrato con questa e-mail. Usa la scheda Accedi.',
      };
    }

    const esitoToken = validaTokenSoloLettura(codiceToken);
    if (!esitoToken.ok || !esitoToken.codice || !esitoToken.studente) {
      return { ok: false, errore: esitoToken.errore };
    }

    consumaToken(esitoToken.codice);

    const istitutoFiglio =
      ISTITUTI_REGISTRATI.find((i) => i.id === esitoToken.studente?.istitutoId) ??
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

    if (!salvato) {
      return {
        ok: false,
        errore: 'Account famiglia non trovato. Attiva prima il profilo con il codice token.',
      };
    }

    if (salvato.password !== password) {
      return { ok: false, errore: 'Password non corretta per questo account famiglia.' };
    }

    salvaSessione(salvato.account);
    return { ok: true };
  };

  const collegaFiglioConToken = (codiceToken: string): EsitoOperazione => {
    if (!utente || utente.ruolo !== 'famiglia') {
      return { ok: false, errore: 'Operazione consentita solo agli account Famiglia.' };
    }

    const esitoToken = validaTokenSoloLettura(codiceToken);
    if (!esitoToken.ok || !esitoToken.codice || !esitoToken.studente) {
      return { ok: false, errore: esitoToken.errore };
    }

    const figliAttuali = utente.figliAssociati ?? [];
    if (figliAttuali.some((f) => f.id === esitoToken.studente?.id)) {
      return { ok: false, errore: 'Questo studente è già associato al tuo account.' };
    }

    consumaToken(esitoToken.codice);

    const istitutoFiglio = ISTITUTI_REGISTRATI.find(
      (i) => i.id === esitoToken.studente?.istitutoId
    );
    const istitutiAggiornati =
      istitutoFiglio && !utente.istitutiCollegati.some((i) => i.id === istitutoFiglio.id)
        ? [...utente.istitutiCollegati, istitutoFiglio]
        : utente.istitutiCollegati;

    const accountAggiornato: AccountUtente = {
      ...utente,
      istitutiCollegati: istitutiAggiornati,
      istitutoAttivoId: istitutoFiglio?.id ?? utente.istitutoAttivoId,
      figliAssociati: [...figliAttuali, esitoToken.studente],
      figlioAttivoId: esitoToken.studente.id,
    };

    aggiornaAccountPersistito(accountAggiornato);
    return { ok: true };
  };

  const cambiaFiglioAttivo = (figlioId: string) => {
    if (!utente || !utente.figliAssociati) return;
    const figlioScelto = utente.figliAssociati.find((f) => f.id === figlioId);
    if (!figlioScelto) return;

    const istitutoFiglio = ISTITUTI_REGISTRATI.find((i) => i.id === figlioScelto.istitutoId);
    const istitutiAggiornati =
      istitutoFiglio && !utente.istitutiCollegati.some((i) => i.id === istitutoFiglio.id)
        ? [...utente.istitutiCollegati, istitutoFiglio]
        : utente.istitutiCollegati;

    aggiornaAccountPersistito({
      ...utente,
      istitutiCollegati: istitutiAggiornati,
      istitutoAttivoId: figlioScelto.istitutoId,
      figlioAttivoId: figlioId,
    });
  };

  const completaOnboardingStudente = (risultato?: EsitoOnboardingDsa) => {
    if (!utente || !utente.figliAssociati) return;
    const aggiornati = utente.figliAssociati.map((f) =>
      f.id === utente.figlioAttivoId
        ? {
            ...f,
            onboardingCompletato: true,
            isDsa: true as const,
            ...(risultato ? { risultatoOnboarding: risultato } : {}),
          }
        : f
    );
    aggiornaAccountPersistito({
      ...utente,
      figliAssociati: aggiornati,
    });
  };

  const riapriOnboardingStudente = () => {
    if (!utente || utente.ruolo !== 'studente' || !utente.figliAssociati) return;
    const aggiornati = utente.figliAssociati.map((f) =>
      f.id === utente.figlioAttivoId
        ? {
            ...f,
            onboardingCompletato: false,
          }
        : f
    );
    aggiornaAccountPersistito({
      ...utente,
      figliAssociati: aggiornati,
    });
  };

  const esci = () => {
    salvaSessione(null);
  };

  const cambiaRuolo = (nuovoRuolo: RuoloUtente) => {
    if (nuovoRuolo === 'docente') {
      accediIstituzionale(
        'elena.bianchi@salvemini.edu.it',
        'docente',
        'Prof.ssa Elena Bianchi'
      );
      return;
    }
    if (nuovoRuolo === 'studente') {
      accediIstituzionale('marco.rossi@salvemini.edu.it', 'studente', 'Marco Rossi');
      return;
    }
    accediFamiglia('famiglia.rossi@gmail.com', '123456');
  };

  const ruolo = utente?.ruolo ?? 'studente';

  const istitutoAttivo =
    utente?.istitutiCollegati.find((i) => i.id === utente.istitutoAttivoId) ??
    utente?.istitutiCollegati[0] ??
    null;

  const materieAttive = utente
    ? (utente.materiePerIstituto[utente.istitutoAttivoId] ?? [])
    : [];

  const figlioAttivo =
    utente?.figliAssociati?.find((f) => f.id === utente.figlioAttivoId) ?? null;

  const classeAttiva =
    ruolo === 'studente'
      ? (utente?.classe ?? figlioAttivo?.classe ?? null)
      : ruolo === 'famiglia'
        ? (figlioAttivo?.classe ?? null)
        : null;

  const cadenzaRiepilogo: CadenzaRiepilogo = isCadenzaValida(
    utente?.cadenzaRiepilogo
  )
    ? utente.cadenzaRiepilogo
    : 'settimanale';

  return (
    <AuthContext.Provider
      value={{
        utente,
        isAutenticato: utente !== null,
        ruolo,
        nomeUtente: utente?.nome ?? 'Marco Rossi',
        istitutoAttivo,
        classeAttiva,
        materieAttive,
        figlioAttivo,
        cadenzaRiepilogo,
        setCadenzaRiepilogo,
        ottieniClassiIstituto,
        ottieniStudentiClasse,
        ottieniFamiliariStudente,
        ottieniTokenStudente,
        accediIstituzionale,
        cambiaIstitutoAttivo,
        collegaNuovoIstituto,
        attivaTokenFamiglia,
        accediFamiglia,
        collegaFiglioConToken,
        cambiaFiglioAttivo,
        completaOnboardingStudente,
        riapriOnboardingStudente,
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