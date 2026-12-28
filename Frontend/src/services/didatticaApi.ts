import { apiRequest } from './apiClient';

export interface MateriaApi {
  id: number;
  codice: string;
  nome: string;
  is_linguistica: boolean;
}

export interface StudenteMinApi {
  id: number;
  nome: string;
  email: string;
  classe: string;
}

export interface GruppoApi {
  id: number;
  istituto_id: number;
  id_classe: number | null;
  nome: string;
  descrizione: string | null;
  materia_id: number;
  materia_codice: string;
  materia_nome: string;
  docente_id: number;
  docente_nome: string;
  is_linguistica: boolean;
  is_privato: boolean;
  soglia_punti_cooperativa: number;
  obbiettivo_nome: string | null;
  obbiettivo_raggiunto: boolean;
  num_studenti: number;
  is_cooperativo_attivo: boolean;
  conversazione_id: number | null;
  studenti: StudenteMinApi[];
}

export interface MaterialeApi {
  id: number;
  autore_id: number;
  autore_nome: string;
  materia_id: number;
  materia_codice: string;
  materia_nome: string;
  titolo: string;
  contenuto: string;
  contenuto_semplificato: string | null;
  parole_chiave: string[];
  is_pubblico: boolean;
  is_bozza: boolean;
  num_like: number;
  piaciuto_da_me: boolean;
  salvato_da_me: boolean;
  consigliato: boolean;
  gruppi_ids: number[];
  gruppi_nomi: string[];
  studenti_ids: number[];
  studenti_nomi: string[];
  creato_il: string;
  aggiornato_il: string;
}

export interface DomandaApi {
  id: number;
  tipo: 'risposta_multipla' | 'risposta_aperta' | 'correzione_docente' | 'numerica';
  id_quiz: number;
  ordine: number;
  domanda: string;
  soluzione: string | null;
  opzioni: string[] | null;
  punti_max: number;
  spiegazione: string | null;
  tolleranza_ortografica: boolean;
}

export interface QuizApi {
  id: number;
  id_docente: number;
  docente_nome: string;
  id_materia: number;
  materia_codice: string;
  materia_nome: string;
  is_materia_linguistica: boolean;
  titolo: string;
  argomento: string | null;
  is_compito_in_classe: boolean;
  is_pubblico: boolean;
  is_bozza: boolean;
  accumulo_punti_ripetizione: boolean;
  soglia_errori_allerta: number;
  num_like: number;
  piaciuto_da_me: boolean;
  salvato_da_me: boolean;
  gruppi_ids: number[];
  gruppi_nomi: string[];
  num_domande: number;
  punteggio_massimo: number;
  creato_il: string;
  aggiornato_il: string;
  domande: DomandaApi[];
}

export interface TentativoApi {
  id: number;
  id_quiz_gruppo_studente: number;
  id_studente: number;
  studente_nome: string;
  id_quiz: number;
  quiz_titolo: string;
  id_materia: number;
  materia_nome: string;
  id_gruppo: number | null;
  numero_tentativo: number;
  risposte: Record<string, unknown>;
  avvisi_ortografici: Array<Record<string, unknown>>;
  punteggio_auto: number | null;
  punteggio_finale: number | null;
  punteggio_massimo: number;
  punti_xp: number;
  conteggia_nel_percorso: boolean;
  stato: 'in_attesa_docente' | 'revisionato_docente';
  data_invio: string;
  data_revisione_docente: string | null;
  id_docente_revisore: number | null;
}

export interface ConversazioneApi {
  id: number;
  id_gruppo: number;
  gruppo_nome: string;
  is_gruppo_privato: boolean;
  tipo: 'gruppo' | 'privata';
  testo: string | null;
  id_materia: number;
  materia_codice: string;
  materia_nome: string;
  id_docente: number;
  docente_nome: string;
  id_studente: number | null;
  studente_nome: string | null;
  num_messaggi: number;
  ultimo_messaggio: string | null;
  ultimo_orario: string | null;
  creata_il: string;
}

export interface MessaggioApi {
  id: number;
  id_conversazione: number;
  id_utente: number;
  mittente_nome: string;
  mittente_ruolo: string;
  testo: string;
  orario: string;
}

export interface NotificaApi {
  id: number;
  id_docente: number | null;
  docente_nome: string | null;
  id_materia: number | null;
  materia_nome: string | null;
  id_studente: number;
  studente_nome: string;
  id_famiglia: number | null;
  tipo: string;
  titolo: string | null;
  testo: string;
  orario: string;
  letta: boolean;
  presa_visione_at: string | null;
}

export interface ProgressiStudenteApi {
  id_studente: number;
  studente_nome: string;
  punteggio_generale: number;
  quiz_completati_totali: number;
  per_materia: Array<{
    id_materia: number;
    materia_codice: string;
    materia_nome: string;
    punteggio_totale: number;
    quiz_completati: number;
    punteggio_periodo_corrente: number;
    punteggio_periodo_precedente: number;
    incremento: number;
  }>;
  badge: Array<{
    id: number;
    codice: string;
    titolo: string;
    descrizione: string;
    icona: string;
    ambito: 'individuale' | 'cooperativo';
    regola_tipo: string;
    soglia_punti: number;
    id_materia: number | null;
    sbloccato: boolean;
    sbloccato_at: string | null;
  }>;
  obiettivi: Array<{
    id: number;
    id_gruppo: number;
    gruppo_nome: string;
    materia_nome: string;
    nome: string;
    soglia_punti: number;
    raggiunto: boolean;
    raggiunto_at: string | null;
    punti_gruppo: number;
  }>;
}

export const didatticaApi = {
  elencoMaterie(): Promise<MateriaApi[]> {
    return apiRequest<MateriaApi[]>('/materie');
  },

  elencoGruppi(params?: {
    materia_id?: string | number;
    studente_id?: number;
    includi_privati?: boolean;
  }): Promise<GruppoApi[]> {
    const qs = new URLSearchParams();
    if (params?.materia_id !== undefined) qs.set('materia_id', String(params.materia_id));
    if (params?.studente_id !== undefined) qs.set('studente_id', String(params.studente_id));
    if (params?.includi_privati) qs.set('includi_privati', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<GruppoApi[]>(`/gruppi${suffix}`);
  },

  creaGruppo(payload: {
    nome: string;
    materia_id: string | number;
    descrizione?: string;
    soglia_punti_cooperativa?: number;
    studenti_ids?: number[];
  }): Promise<GruppoApi> {
    return apiRequest<GruppoApi>('/gruppi', { method: 'POST', body: payload });
  },

  iscriviStudenteGruppo(
    gruppoId: number,
    payload: { studente_id?: number; email?: string }
  ): Promise<GruppoApi> {
    return apiRequest<GruppoApi>(`/gruppi/${gruppoId}/studenti`, {
      method: 'POST',
      body: payload,
    });
  },

  rimuoviStudenteGruppo(gruppoId: number, studenteId: number): Promise<GruppoApi> {
    return apiRequest<GruppoApi>(`/gruppi/${gruppoId}/studenti/${studenteId}`, {
      method: 'DELETE',
    });
  },

  eliminaGruppo(gruppoId: number): Promise<void> {
    return apiRequest<void>(`/gruppi/${gruppoId}`, { method: 'DELETE' });
  },

  elencoMateriali(params?: {
    solo_pubblici?: boolean;
    solo_bozze?: boolean;
    gruppo_id?: number;
    studente_id?: number;
  }): Promise<MaterialeApi[]> {
    const qs = new URLSearchParams();
    if (params?.solo_pubblici) qs.set('solo_pubblici', 'true');
    if (params?.solo_bozze) qs.set('solo_bozze', 'true');
    if (params?.gruppo_id !== undefined) qs.set('gruppo_id', String(params.gruppo_id));
    if (params?.studente_id !== undefined) qs.set('studente_id', String(params.studente_id));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<MaterialeApi[]>(`/materiali${suffix}`);
  },

  creaMateriale(payload: {
    materia_id: string | number;
    titolo: string;
    contenuto: string;
    contenuto_semplificato?: string;
    parole_chiave?: string[];
    is_pubblico?: boolean;
    is_bozza?: boolean;
    gruppi_ids?: number[];
    studenti_ids?: number[];
    is_consigliato?: boolean;
  }): Promise<MaterialeApi> {
    return apiRequest<MaterialeApi>('/materiali', { method: 'POST', body: payload });
  },

  aggiornaMateriale(
    materialeId: number,
    payload: Partial<{
      titolo: string;
      contenuto: string;
      contenuto_semplificato: string;
      parole_chiave: string[];
      is_pubblico: boolean;
      is_bozza: boolean;
      gruppi_ids: number[];
      studenti_ids: number[];
      is_consigliato: boolean;
    }>
  ): Promise<MaterialeApi> {
    return apiRequest<MaterialeApi>(`/materiali/${materialeId}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  eliminaMateriale(materialeId: number): Promise<void> {
    return apiRequest<void>(`/materiali/${materialeId}`, { method: 'DELETE' });
  },

  toggleLikeMateriale(materialeId: number): Promise<{
    materiale_id: number;
    num_like: number;
    piaciuto_da_me: boolean;
  }> {
    return apiRequest(`/materiali/${materialeId}/like`, { method: 'POST' });
  },

  toggleSalvaMateriale(materialeId: number): Promise<{
    tipo: string;
    id_elemento: number;
    salvato_da_me: boolean;
  }> {
    return apiRequest(`/materiali/${materialeId}/salva`, { method: 'POST' });
  },

  elencoQuiz(params?: {
    gruppo_id?: number;
    solo_bozze?: boolean;
    studente_id?: number;
  }): Promise<QuizApi[]> {
    const qs = new URLSearchParams();
    if (params?.gruppo_id !== undefined) qs.set('gruppo_id', String(params.gruppo_id));
    if (params?.solo_bozze) qs.set('solo_bozze', 'true');
    if (params?.studente_id !== undefined) qs.set('studente_id', String(params.studente_id));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<QuizApi[]>(`/quiz${suffix}`);
  },

  elencoQuizPubblici(): Promise<QuizApi[]> {
    return apiRequest<QuizApi[]>('/quiz/archivio-pubblico');
  },

  creaQuiz(payload: {
    materia_id: string | number;
    titolo: string;
    argomento?: string;
    is_compito_in_classe?: boolean;
    is_pubblico?: boolean;
    is_bozza?: boolean;
    accumulo_punti_ripetizione?: boolean;
    soglia_errori_allerta?: number;
    domande: Array<{
      tipo: 'risposta_multipla' | 'risposta_aperta' | 'correzione_docente' | 'numerica';
      ordine: number;
      domanda: string;
      soluzione?: string;
      opzioni?: string[];
      punti_max: number;
      spiegazione?: string;
      tolleranza_ortografica: boolean;
    }>;
    gruppi_ids?: number[];
    studenti_ids?: number[];
  }): Promise<QuizApi> {
    return apiRequest<QuizApi>('/quiz', { method: 'POST', body: payload });
  },

  aggiornaQuiz(
    quizId: number,
    payload: Partial<{
      titolo: string;
      argomento: string;
      is_compito_in_classe: boolean;
      is_pubblico: boolean;
      is_bozza: boolean;
      accumulo_punti_ripetizione: boolean;
      soglia_errori_allerta: number;
    }>
  ): Promise<QuizApi> {
    return apiRequest<QuizApi>(`/quiz/${quizId}`, { method: 'PATCH', body: payload });
  },

  inviaQuiz(
    quizId: number,
    payload: { gruppi_ids?: number[]; studenti_ids?: number[]; is_consigliato?: boolean }
  ): Promise<{ gruppi_aggiunti: number; studenti_aggiunti: number }> {
    return apiRequest(`/quiz/${quizId}/invia`, { method: 'POST', body: payload });
  },

  eliminaQuiz(quizId: number): Promise<void> {
    return apiRequest<void>(`/quiz/${quizId}`, { method: 'DELETE' });
  },

  toggleLikeQuiz(quizId: number): Promise<{
    quiz_id: number;
    num_like: number;
    piaciuto_da_me: boolean;
  }> {
    return apiRequest(`/quiz/${quizId}/like`, { method: 'POST' });
  },

  consegnaQuiz(
    quizId: number,
    payload: {
      risposte: Record<string, unknown>;
      tolleranza_ortografica_attiva: boolean;
      override_json?: Record<string, unknown>;
    }
  ): Promise<TentativoApi> {
    return apiRequest<TentativoApi>(`/quiz/${quizId}/consegna`, {
      method: 'POST',
      body: payload,
    });
  },

  elencoTentativi(params?: { quiz_id?: number; studente_id?: number }): Promise<TentativoApi[]> {
    const qs = new URLSearchParams();
    if (params?.quiz_id !== undefined) qs.set('quiz_id', String(params.quiz_id));
    if (params?.studente_id !== undefined) qs.set('studente_id', String(params.studente_id));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<TentativoApi[]>(`/tentativi${suffix}`);
  },

  revisionaTentativo(tentativoId: number, punteggioFinale: number): Promise<TentativoApi> {
    return apiRequest<TentativoApi>(`/tentativi/${tentativoId}/revisione`, {
      method: 'PATCH',
      body: { punteggio_finale: punteggioFinale },
    });
  },

  elencoConversazioni(tipo: 'gruppo' | 'privata' | 'tutte' = 'gruppo'): Promise<ConversazioneApi[]> {
    return apiRequest<ConversazioneApi[]>(`/chat/stanze?tipo=${tipo}`);
  },

  elencoChatPrivate(): Promise<ConversazioneApi[]> {
    return apiRequest<ConversazioneApi[]>('/chat/private');
  },

  elencoMessaggi(conversazioneId: number): Promise<MessaggioApi[]> {
    return apiRequest<MessaggioApi[]>(`/chat/stanze/${conversazioneId}/messaggi`);
  },

  inviaMessaggio(conversazioneId: number, testo: string): Promise<MessaggioApi> {
    return apiRequest<MessaggioApi>(`/chat/stanze/${conversazioneId}/messaggi`, {
      method: 'POST',
      body: { testo },
    });
  },

  elencoNotifiche(studenteId?: number): Promise<NotificaApi[]> {
    const qs = studenteId !== undefined ? `?studente_id=${studenteId}` : '';
    return apiRequest<NotificaApi[]>(`/notifiche${qs}`);
  },

  segnaNotificaLetta(notificaId: number): Promise<NotificaApi> {
    return apiRequest<NotificaApi>(`/notifiche/${notificaId}/letta`, { method: 'PATCH' });
  },

  confermaPresaVisione(notificaId: number): Promise<NotificaApi> {
    return apiRequest<NotificaApi>(`/notifiche/${notificaId}/presa-visione`, {
      method: 'PATCH',
    });
  },

  inviaSuggerimentoRipasso(payload: {
    id_studente: number;
    id_materia?: number;
    tipo?: 'comunicazione' | 'suggerimento_ripasso';
    titolo: string;
    testo: string;
    id_famiglia?: number;
  }): Promise<NotificaApi[]> {
    return apiRequest<NotificaApi[]>('/notifiche/suggerimento-ripasso', {
      method: 'POST',
      body: payload,
    });
  },

  registraSessioneCompensativa(payload: {
    id_materia?: number;
    strumenti_usati?: string[];
  }): Promise<{
    sessione_consecutiva_num: number;
    soglia_k: number;
    notifica_inviata: boolean;
  }> {
    return apiRequest('/notifiche/sessione-compensativa', {
      method: 'POST',
      body: payload,
    });
  },

  ottieniProgressi(studenteId?: number): Promise<ProgressiStudenteApi> {
    const qs = studenteId !== undefined ? `?studente_id=${studenteId}` : '';
    return apiRequest<ProgressiStudenteApi>(`/progressi${qs}`);
  },

  semplificaTestoAI(testo: string): Promise<{
    contenuto_semplificato: string;
    parole_chiave: string[];
  }> {
    return apiRequest('/ai/semplifica-testo', { method: 'POST', body: { testo } });
  },
};
