import { apiRequest } from './apiClient';
import type { CadenzaRiepilogo, EsitoOnboardingDsa, Istituto } from '../types/models';

export interface IstitutoApi {
  id: number;
  nome: string;
  citta: string;
  dominio_email: string;
}

export interface ContattoSuggeritoApi {
  email: string;
  nome: string;
  ruolo: 'studente' | 'docente';
  istituto: IstitutoApi;
}

export interface FiglioAssociatoApi {
  id: number;
  nome: string;
  email: string;
  istituto_id: number;
  classe: string;
  profilo_dsa: boolean;
  onboarding_completato: boolean;
  risultato_onboarding?: EsitoOnboardingDsa | null;
  configurazione_dsa?: Record<string, unknown> | null;
  configurazione_strumenti?: Record<string, unknown> | null;
}

export interface ProfiloUtenteApi {
  id: number;
  nome: string;
  email: string;
  ruolo: 'studente' | 'docente' | 'famiglia';
  istituto_attivo: IstitutoApi | null;
  istituti_collegati: IstitutoApi[];
  materie_attive: string[];
  materie_per_istituto: Record<string, string[]>;
  classe: string | null;
  profilo_dsa: boolean;
  onboarding_completato: boolean | null;
  cadenza_riepilogo: CadenzaRiepilogo | null;
  risultato_onboarding?: EsitoOnboardingDsa | null;
  configurazione_dsa?: Record<string, unknown> | null;
  configurazione_strumenti?: Record<string, unknown> | null;
  figli_associati: FiglioAssociatoApi[];
  figlio_attivo_id: number | null;
}

export interface LoginResponseApi extends ProfiloUtenteApi {
  access_token: string;
  token_type: string;
}

export interface TokenFamigliaApi {
  codice: string;
  studente_id: number;
  studente_nome: string;
  istituto_id: number;
  max_utilizzi: number;
  utilizzi_attuali: number;
  scadenza: string;
  attivo: boolean;
}

export interface FamiliareAssociatoApi {
  id: number;
  nome: string;
  email: string;
}

export interface StudenteClasseApi {
  id: number;
  nome: string;
  email: string;
  istituto_id: number;
  classe: string;
  profilo_dsa: boolean;
  onboarding_completato: boolean;
}

export function mapIstitutoApi(api: IstitutoApi): Istituto {
  return {
    id: String(api.id),
    nome: api.nome,
    citta: api.citta,
    dominio: api.dominio_email,
  };
}

export const authService = {
  elencoIstituti(signal?: AbortSignal): Promise<IstitutoApi[]> {
    return apiRequest<IstitutoApi[]>('/auth/istituti', { auth: false, signal });
  },

  suggerimentiIstituti(q: string, signal?: AbortSignal): Promise<IstitutoApi[]> {
    const query = encodeURIComponent(q);
    return apiRequest<IstitutoApi[]>(`/auth/istituti/suggerimenti?q=${query}`, {
      auth: false,
      signal,
    });
  },

  suggerimentiContatti(
    q: string,
    ruolo?: 'studente' | 'docente',
    signal?: AbortSignal
  ): Promise<ContattoSuggeritoApi[]> {
    const params = new URLSearchParams({ q });
    if (ruolo) params.set('ruolo', ruolo);
    return apiRequest<ContattoSuggeritoApi[]>(
      `/auth/contatti/suggerimenti?${params.toString()}`,
      { auth: false, signal }
    );
  },

  login(email: string, password: string): Promise<LoginResponseApi> {
    return apiRequest<LoginResponseApi>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
    });
  },

  me(): Promise<ProfiloUtenteApi> {
    return apiRequest<ProfiloUtenteApi>('/auth/me');
  },

  cambiaIstitutoAttivo(istitutoId: number): Promise<LoginResponseApi> {
    return apiRequest<LoginResponseApi>('/istituti/cambia-attivo', {
      method: 'POST',
      body: { istituto_id: istitutoId },
    });
  },

  collegaNuovoIstituto(emailSecondaria: string, materie?: string[]): Promise<LoginResponseApi> {
    return apiRequest<LoginResponseApi>('/istituti/collega-docente', {
      method: 'POST',
      body: { email_secondaria: emailSecondaria, materie },
    });
  },

  elencoClassi(): Promise<string[]> {
    return apiRequest<string[]>('/istituti/classi');
  },

  elencoStudenti(classe?: string): Promise<StudenteClasseApi[]> {
    const qs = classe ? `?classe=${encodeURIComponent(classe)}` : '';
    return apiRequest<StudenteClasseApi[]>(`/istituti/studenti${qs}`);
  },

  attivaTokenFamiglia(payload: {
    codice_token: string;
    nome: string;
    email: string;
    password: string;
  }): Promise<{
    id: number;
    nome: string;
    email: string;
    access_token: string;
  }> {
    return apiRequest('/famiglia/attiva-token', {
      method: 'POST',
      auth: false,
      body: payload,
    });
  },

  collegaFiglio(codiceToken: string): Promise<{
    utilizzi_rimasti: number;
    figli_associati: Array<{
      id: number;
      nome: string;
      email: string;
      classe: string;
      profilo_dsa: boolean;
      onboarding_completato: boolean;
      istituto: IstitutoApi;
    }>;
  }> {
    return apiRequest('/famiglia/collega-figlio', {
      method: 'POST',
      body: { codice_token: codiceToken },
    });
  },

  ottieniTokenStudente(studenteId: number): Promise<TokenFamigliaApi | null> {
    return apiRequest<TokenFamigliaApi | null>(`/famiglia/token/${studenteId}`);
  },

  generaTokenStudente(studenteId: number): Promise<TokenFamigliaApi> {
    return apiRequest<TokenFamigliaApi>('/famiglia/token', {
      method: 'POST',
      body: { studente_id: studenteId, max_utilizzi: 2, durata_giorni: 30 },
    });
  },

  ottieniFamiliariStudente(studenteId: number): Promise<FamiliareAssociatoApi[]> {
    return apiRequest<FamiliareAssociatoApi[]>(
      `/famiglia/studenti/${studenteId}/familiari`
    );
  },

  aggiornaOnboarding(
    onboardingCompletato: boolean,
    risultatoOnboarding?: EsitoOnboardingDsa
  ): Promise<ProfiloUtenteApi> {
    return apiRequest<ProfiloUtenteApi>('/studenti/me/onboarding', {
      method: 'PATCH',
      body: {
        onboarding_completato: onboardingCompletato,
        risultato_onboarding: risultatoOnboarding ?? null,
      },
    });
  },

  aggiornaPreferenzeDsa(payload: {
    configurazione_dsa?: Record<string, unknown>;
    configurazione_strumenti?: Record<string, unknown>;
  }): Promise<ProfiloUtenteApi> {
    return apiRequest<ProfiloUtenteApi>('/studenti/me/preferenze-dsa', {
      method: 'PATCH',
      body: payload,
    });
  },

  aggiornaCadenzaRiepilogo(cadenza: CadenzaRiepilogo): Promise<ProfiloUtenteApi> {
    return apiRequest<ProfiloUtenteApi>('/studenti/me/cadenza-riepilogo', {
      method: 'PATCH',
      body: { cadenza_riepilogo: cadenza },
    });
  },
};
