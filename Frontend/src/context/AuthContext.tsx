import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { ApiError, leggiAccessToken, salvaAccessToken } from '../services/apiClient';
import { authService, mapIstitutoApi } from '../services/authService';
import type { ProfiloUtenteApi, StudenteClasseApi } from '../services/authService';
import { ottieniIstitutiRegistrati } from '../services/istitutiService';
import type {
  AccountUtente,
  CadenzaRiepilogo,
  ConfigurazioneDsaBase,
  ConfigurazioneStrumentiDsa,
  EsitoOnboardingDsa,
  Istituto,
  ProfiloStudente,
  RuoloUtente,
} from '../types/models';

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

export interface EsitoOperazione {
  ok: boolean;
  errore?: string;
}

interface AuthContextType {
  utente: AccountUtente | null;
  isAutenticato: boolean;
  caricamentoSessione: boolean;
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
    password: string,
    ruoloScelto?: 'studente' | 'docente'
  ) => Promise<EsitoOperazione>;
  cambiaIstitutoAttivo: (istitutoId: string) => Promise<void>;
  collegaNuovoIstituto: (emailSecondaria: string) => Promise<EsitoOperazione>;
  attivaTokenFamiglia: (
    codiceToken: string,
    emailGenitore: string,
    password: string,
    nomeGenitore: string
  ) => Promise<EsitoOperazione>;
  accediFamiglia: (email: string, password: string) => Promise<EsitoOperazione>;
  collegaFiglioConToken: (codiceToken: string) => Promise<EsitoOperazione>;
  cambiaFiglioAttivo: (figlioId: string) => void;
  completaOnboardingStudente: (risultato?: EsitoOnboardingDsa) => void;
  riapriOnboardingStudente: () => void;
  esci: () => void;
  ricaricaProfilo: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapProfiloApiToAccount(profilo: ProfiloUtenteApi): AccountUtente {
  const istitutiCollegati = profilo.istituti_collegati.map(mapIstitutoApi);
  const istitutoAttivoId = profilo.istituto_attivo
    ? String(profilo.istituto_attivo.id)
    : (istitutiCollegati[0]?.id ?? '');

  const figliAssociati: ProfiloStudente[] | undefined =
    profilo.ruolo === 'famiglia'
      ? profilo.figli_associati.map((f) => ({
          id: String(f.id),
          nome: f.nome,
          email: f.email,
          istitutoId: String(f.istituto_id),
          classe: f.classe,
          isDsa: true,
          onboardingCompletato: f.onboarding_completato,
          risultatoOnboarding: f.risultato_onboarding ?? undefined,
          configurazioneDsa: f.configurazione_dsa as ConfigurazioneDsaBase | undefined,
          configurazioneStrumenti: f.configurazione_strumenti as
            | ConfigurazioneStrumentiDsa
            | undefined,
        }))
      : profilo.ruolo === 'studente'
        ? [
            {
              id: String(profilo.id),
              nome: profilo.nome,
              email: profilo.email,
              istitutoId: istitutoAttivoId,
              classe: profilo.classe ?? '',
              isDsa: true,
              onboardingCompletato: Boolean(profilo.onboarding_completato),
              risultatoOnboarding: profilo.risultato_onboarding ?? undefined,
              configurazioneDsa: profilo.configurazione_dsa as
                | ConfigurazioneDsaBase
                | undefined,
              configurazioneStrumenti: profilo.configurazione_strumenti as
                | ConfigurazioneStrumentiDsa
                | undefined,
            },
          ]
        : undefined;

  return {
    id: String(profilo.id),
    nome: profilo.nome,
    email: profilo.email,
    ruolo: profilo.ruolo,
    classe: profilo.classe ?? undefined,
    isDsa: profilo.ruolo === 'studente' ? true : undefined,
    onboardingCompletato:
      profilo.ruolo === 'studente'
        ? Boolean(profilo.onboarding_completato)
        : undefined,
    risultatoOnboarding: profilo.risultato_onboarding ?? undefined,
    configurazioneDsa: profilo.configurazione_dsa as ConfigurazioneDsaBase | undefined,
    configurazioneStrumenti: profilo.configurazione_strumenti as
      | ConfigurazioneStrumentiDsa
      | undefined,
    cadenzaRiepilogo: profilo.cadenza_riepilogo ?? 'settimanale',
    istitutiCollegati,
    istitutoAttivoId,
    materiePerIstituto: profilo.materie_per_istituto ?? {},
    figliAssociati,
    figlioAttivoId:
      profilo.figlio_attivo_id !== null
        ? String(profilo.figlio_attivo_id)
        : figliAssociati?.[0]?.id,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [utente, setUtente] = useState<AccountUtente | null>(null);
  const [caricamentoSessione, setCaricamentoSessione] = useState<boolean>(() =>
    Boolean(leggiAccessToken())
  );
  const [classiCache, setClassiCache] = useState<string[]>([]);
  const [studentiCache, setStudentiCache] = useState<StudenteClasseApi[]>([]);
  const [tokenCache, setTokenCache] = useState<Record<string, StatoTokenStudente>>({});
  const [familiariCache, setFamiliariCache] = useState<
    Record<string, FamiliareAssociato[]>
  >({});

  const caricaMetadatiUtente = useCallback(async (account: AccountUtente) => {
    void ottieniIstitutiRegistrati().catch(() => {});

    if (account.ruolo === 'docente') {
      try {
        const [classi, studenti] = await Promise.all([
          authService.elencoClassi(),
          authService.elencoStudenti(),
        ]);
        setClassiCache(classi);
        setStudentiCache(studenti);

        const nextToken: Record<string, StatoTokenStudente> = {};
        const nextFam: Record<string, FamiliareAssociato[]> = {};
        await Promise.all(
          studenti.map(async (s) => {
            try {
              const [tok, fams] = await Promise.all([
                authService.ottieniTokenStudente(s.id),
                authService.ottieniFamiliariStudente(s.id),
              ]);
              if (tok) {
                nextToken[String(s.id)] = {
                  codice: tok.codice,
                  utilizziEffettuati: tok.utilizzi_attuali,
                  maxUtilizzi: tok.max_utilizzi,
                };
              }
              nextFam[String(s.id)] = fams.map((f) => ({
                id: String(f.id),
                nome: f.nome,
                email: f.email,
              }));
            } catch {
              // Ignora errori singoli di dettaglio
            }
          })
        );
        setTokenCache(nextToken);
        setFamiliariCache(nextFam);
      } catch {
        setClassiCache([]);
        setStudentiCache([]);
      }
      return;
    }

    if (account.ruolo === 'studente') {
      try {
        const idNum = Number(account.id);
        const [classi, tok, fams] = await Promise.all([
          authService.elencoClassi().catch(() => []),
          Number.isFinite(idNum)
            ? authService.ottieniTokenStudente(idNum).catch(() => null)
            : Promise.resolve(null),
          Number.isFinite(idNum)
            ? authService.ottieniFamiliariStudente(idNum).catch(() => [])
            : Promise.resolve([]),
        ]);
        setClassiCache(classi);
        if (tok) {
          setTokenCache({
            [account.id]: {
              codice: tok.codice,
              utilizziEffettuati: tok.utilizzi_attuali,
              maxUtilizzi: tok.max_utilizzi,
            },
          });
        }
        setFamiliariCache({
          [account.id]: fams.map((f) => ({
            id: String(f.id),
            nome: f.nome,
            email: f.email,
          })),
        });
      } catch {
        // Ignora
      }
    }
  }, []);

  const ricaricaProfilo = useCallback(async () => {
    const token = leggiAccessToken();
    if (!token) {
      setUtente(null);
      setCaricamentoSessione(false);
      return;
    }
    try {
      const profilo = await authService.me();
      const account = mapProfiloApiToAccount(profilo);
      setUtente(account);
      await caricaMetadatiUtente(account);
    } catch {
      salvaAccessToken(null);
      setUtente(null);
    } finally {
      setCaricamentoSessione(false);
    }
  }, [caricaMetadatiUtente]);

  useEffect(() => {
    void ottieniIstitutiRegistrati().catch(() => {});
    if (leggiAccessToken()) {
      void ricaricaProfilo();
    } else {
      setCaricamentoSessione(false);
    }
  }, [ricaricaProfilo]);

  const accediIstituzionale = async (
    email: string,
    password: string,
    ruoloScelto?: 'studente' | 'docente'
  ): Promise<EsitoOperazione> => {
    try {
      const res = await authService.login(email.trim().toLowerCase(), password);
      if (ruoloScelto && res.ruolo !== ruoloScelto) {
        return {
          ok: false,
          errore: `Questa e-mail appartiene a un account ${res.ruolo}. Seleziona il ruolo corretto.`,
        };
      }
      salvaAccessToken(res.access_token);
      const account = mapProfiloApiToAccount(res);
      setUtente(account);
      await caricaMetadatiUtente(account);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Errore durante l\'accesso. Riprova.';
      return { ok: false, errore: msg };
    }
  };

  const accediFamiglia = async (
    email: string,
    password: string
  ): Promise<EsitoOperazione> => {
    try {
      const res = await authService.login(email.trim().toLowerCase(), password);
      if (res.ruolo !== 'famiglia') {
        return {
          ok: false,
          errore: 'Questa e-mail non è associata a un account famiglia.',
        };
      }
      salvaAccessToken(res.access_token);
      const account = mapProfiloApiToAccount(res);
      setUtente(account);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'E-mail o password non validi.';
      return { ok: false, errore: msg };
    }
  };

  const attivaTokenFamiglia = async (
    codiceToken: string,
    emailGenitore: string,
    password: string,
    nomeGenitore: string
  ): Promise<EsitoOperazione> => {
    try {
      const res = await authService.attivaTokenFamiglia({
        codice_token: codiceToken.trim().toUpperCase(),
        email: emailGenitore.trim().toLowerCase(),
        password,
        nome: nomeGenitore.trim(),
      });
      salvaAccessToken(res.access_token);
      await ricaricaProfilo();
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Impossibile attivare il codice famiglia.';
      return { ok: false, errore: msg };
    }
  };

  const collegaFiglioConToken = async (
    codiceToken: string
  ): Promise<EsitoOperazione> => {
    try {
      await authService.collegaFiglio(codiceToken.trim().toUpperCase());
      await ricaricaProfilo();
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Impossibile collegare lo studente.';
      return { ok: false, errore: msg };
    }
  };

  const cambiaIstitutoAttivo = async (istitutoId: string) => {
    const idNum = Number(istitutoId);
    if (!Number.isFinite(idNum)) return;
    try {
      const res = await authService.cambiaIstitutoAttivo(idNum);
      salvaAccessToken(res.access_token);
      const account = mapProfiloApiToAccount(res);
      setUtente(account);
      await caricaMetadatiUtente(account);
    } catch {
      // Ignora
    }
  };

  const collegaNuovoIstituto = async (
    emailSecondaria: string
  ): Promise<EsitoOperazione> => {
    try {
      const res = await authService.collegaNuovoIstituto(emailSecondaria.trim().toLowerCase());
      salvaAccessToken(res.access_token);
      const account = mapProfiloApiToAccount(res);
      setUtente(account);
      await caricaMetadatiUtente(account);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Impossibile collegare il nuovo istituto.';
      return { ok: false, errore: msg };
    }
  };

  const setCadenzaRiepilogo = (cadenza: CadenzaRiepilogo) => {
    if (!utente) return;
    setUtente((prev) => (prev ? { ...prev, cadenzaRiepilogo: cadenza } : prev));
    if (utente.ruolo === 'studente') {
      void authService.aggiornaCadenzaRiepilogo(cadenza).catch(() => {});
    }
  };

  const completaOnboardingStudente = (risultato?: EsitoOnboardingDsa) => {
    if (!utente || utente.ruolo !== 'studente') return;
    setUtente((prev) =>
      prev
        ? {
            ...prev,
            onboardingCompletato: true,
            risultatoOnboarding: risultato ?? prev.risultatoOnboarding,
            figliAssociati: prev.figliAssociati?.map((f) => ({
              ...f,
              onboardingCompletato: true,
              risultatoOnboarding: risultato ?? f.risultatoOnboarding,
            })),
          }
        : prev
    );
    void authService.aggiornaOnboarding(true, risultato).catch(() => {});
  };

  const riapriOnboardingStudente = () => {
    if (!utente || utente.ruolo !== 'studente') return;
    setUtente((prev) =>
      prev
        ? {
            ...prev,
            onboardingCompletato: false,
            figliAssociati: prev.figliAssociati?.map((f) => ({
              ...f,
              onboardingCompletato: false,
            })),
          }
        : prev
    );
    void authService.aggiornaOnboarding(false).catch(() => {});
  };

  const cambiaFiglioAttivo = (figlioId: string) => {
    setUtente((prev) => {
      if (!prev || prev.ruolo !== 'famiglia') return prev;
      const figlio = prev.figliAssociati?.find((f) => f.id === figlioId);
      if (!figlio) return prev;
      return {
        ...prev,
        figlioAttivoId: figlio.id,
        istitutoAttivoId: figlio.istitutoId,
      };
    });
  };

  const esci = () => {
    salvaAccessToken(null);
    setUtente(null);
    setClassiCache([]);
    setStudentiCache([]);
    setTokenCache({});
    setFamiliariCache({});
  };

  const ottieniClassiIstituto = (_istitutoId: string): string[] => classiCache;

  const ottieniStudentiClasse = (
    _istitutoId: string,
    classe: string
  ): ProfiloStudente[] => {
    const target = classe.trim().toUpperCase();
    return studentiCache
      .filter((s) => s.classe.trim().toUpperCase() === target)
      .map((s) => ({
        id: String(s.id),
        nome: s.nome,
        email: s.email,
        istitutoId: String(s.istituto_id),
        classe: s.classe,
        isDsa: true,
        onboardingCompletato: s.onboarding_completato,
      }));
  };

  const ottieniFamiliariStudente = (
    studenteId: string,
    _studenteNome?: string
  ): FamiliareAssociato[] => familiariCache[studenteId] ?? [];

  const ottieniTokenStudente = (
    studenteId: string
  ): StatoTokenStudente | null => tokenCache[studenteId] ?? null;

  const istitutoAttivo = useMemo(() => {
    if (!utente) return null;
    return (
      utente.istitutiCollegati.find((i) => i.id === utente.istitutoAttivoId) ??
      utente.istitutiCollegati[0] ??
      null
    );
  }, [utente]);

  const figlioAttivo = useMemo(() => {
    if (!utente?.figliAssociati || utente.figliAssociati.length === 0) return null;
    return (
      utente.figliAssociati.find((f) => f.id === utente.figlioAttivoId) ??
      utente.figliAssociati[0]
    );
  }, [utente]);

  const materieAttive = useMemo(() => {
    if (!utente || !istitutoAttivo) return [];
    return utente.materiePerIstituto[istitutoAttivo.id] ?? [];
  }, [utente, istitutoAttivo]);

  const classeAttiva =
    utente?.ruolo === 'studente'
      ? (utente.classe ?? figlioAttivo?.classe ?? null)
      : utente?.ruolo === 'famiglia'
        ? (figlioAttivo?.classe ?? null)
        : null;

  return (
    <AuthContext.Provider
      value={{
        utente,
        isAutenticato: utente !== null,
        caricamentoSessione,
        ruolo: utente?.ruolo ?? 'studente',
        nomeUtente: utente?.nome ?? '',
        istitutoAttivo,
        classeAttiva,
        materieAttive,
        figlioAttivo,
        cadenzaRiepilogo: utente?.cadenzaRiepilogo ?? 'settimanale',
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
        esci,
        ricaricaProfilo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve essere usato dentro AuthProvider');
  }
  return ctx;
}
