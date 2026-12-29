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
  is_consigliato?: boolean;
  is_assegnato_classe?: boolean;
  gruppi_assegnati_ids?: number[];
  stato_studente?: string | null;
  num_domande: number;
  punteggio_massimo: number;
  creato_il: string;
  aggiornato_il: string;
  domande: DomandaApi[];
}

export interface DettaglioRispostaApi {
  domanda_id: number;
  ordine: number;
  tipo: string;
  domanda: string;
  risposta_studente: string;
  soluzione_corretta: string | null;
  spiegazione: string | null;
  esito: 'esatta' | 'esatta_con_avviso' | 'errata' | 'in_attesa_docente';
  punteggio_auto: number | null;
  punti_max: number;
  avviso_ortografico: string | null;
  grafia_corretta: string | null;
  motivo_tolleranza: string | null;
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
  dettaglio_risposte?: DettaglioRispostaApi[];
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

  elencoClassiDettaglio(): Promise<
    Array<{
      id: number;
      id_istituto: number;
      id_indirizzo: number;
      indirizzo_nome: string;
      nome: string;
      anno: number;
      anno_scolastico: string;
      attivo: boolean;
    }>
  > {
    return apiRequest('/istituti/classi/dettaglio');
  },

  eliminaClasse(classeId: number): Promise<void> {
    return apiRequest<void>(`/istituti/classi/${classeId}`, { method: 'DELETE' });
  },

  rimuoviStudenteDaClasse(classeId: number, studenteId: number): Promise<void> {
    return apiRequest<void>(`/istituti/classi/${classeId}/studenti/${studenteId}`, {
      method: 'DELETE',
    });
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

  toggleConsigliatoMateriale(materialeId: number): Promise<{
    materiale_id: number;
    consigliato: boolean;
  }> {
    return apiRequest(`/materiali/${materialeId}/consigliato`, { method: 'POST' });
  },

  elencoStudentiMateria(params?: {
    materia?: string;
    classe?: string;
    solo_miei_studenti?: boolean;
  }): Promise<
    Array<{
      id: number;
      nome: string;
      email: string;
      istituto_id: number;
      classe: string;
      profilo_dsa: boolean;
      onboarding_completato: boolean;
    }>
  > {
    const qs = new URLSearchParams();
    if (params?.materia) qs.set('materia', params.materia);
    if (params?.classe) qs.set('classe', params.classe);
    if (params?.solo_miei_studenti) qs.set('solo_miei_studenti', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/istituti/studenti${suffix}`);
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
    is_consigliato?: boolean;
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

  toggleSalvaQuiz(quizId: number): Promise<{
    tipo: string;
    id_elemento: number;
    salvato_da_me: boolean;
  }> {
    return apiRequest(`/quiz/${quizId}/salva`, { method: 'POST' });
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

  revisionaTentativo(
    tentativoId: number,
    punteggioFinale: number,
    opzioni?: { invia_in_chat?: boolean; messaggio_chat?: string }
  ): Promise<TentativoApi> {
    return apiRequest<TentativoApi>(`/tentativi/${tentativoId}/revisione`, {
      method: 'PATCH',
      body: {
        punteggio_finale: punteggioFinale,
        ...(opzioni?.invia_in_chat ? { invia_in_chat: true } : {}),
        ...(opzioni?.messaggio_chat ? { messaggio_chat: opzioni.messaggio_chat } : {}),
      },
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
    materia?: string;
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

  elencoErroriConsecutivi(studenteId?: number): Promise<
    Array<{
      chiave: string;
      id_studente: number;
      studente_nome: string;
      id_quiz: number;
      quiz_titolo: string;
      quiz_argomento: string | null;
      id_domanda: number;
      numero_domanda: number;
      id_materia: number;
      materia_nome: string;
      id_docente: number;
      errori_consecutivi: number;
      soglia_allerta: number;
      notifica_inviata: boolean;
      ultimo_errore_at: string | null;
    }>
  > {
    const qs = studenteId !== undefined ? `?studente_id=${studenteId}` : '';
    return apiRequest(`/notifiche/errori-consecutivi${qs}`);
  },

  ottieniReportPeriodico(params?: {
    cadenza?: 'settimanale' | 'bisettimanale' | 'mensile';
    studente_id?: number;
  }): Promise<{
    id_studente: number;
    studente_nome: string;
    cadenza: 'settimanale' | 'bisettimanale' | 'mensile';
    inizio_periodo_corrente: string;
    fine_periodo_corrente: string;
    inizio_periodo_precedente: string;
    fine_periodo_precedente: string;
    voci_per_materia: Array<{
      id_materia: number;
      materia_codice: string;
      materia_nome: string;
      punteggio_assoluto_totale: number;
      punteggio_periodo_corrente: number;
      punteggio_periodo_precedente: number;
      incremento: number;
      tentativi_nel_periodo: number;
    }>;
    materie_punteggio_piu_alto: Array<{
      id_materia: number;
      materia_codice: string;
      materia_nome: string;
      punteggio_assoluto_totale: number;
      punteggio_periodo_corrente: number;
      punteggio_periodo_precedente: number;
      incremento: number;
      tentativi_nel_periodo: number;
    }>;
    materie_incremento_maggiore: Array<{
      id_materia: number;
      materia_codice: string;
      materia_nome: string;
      punteggio_assoluto_totale: number;
      punteggio_periodo_corrente: number;
      punteggio_periodo_precedente: number;
      incremento: number;
      tentativi_nel_periodo: number;
    }>;
  }> {
    const qs = new URLSearchParams();
    if (params?.cadenza) qs.set('cadenza', params.cadenza);
    if (params?.studente_id !== undefined) qs.set('studente_id', String(params.studente_id));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/progressi/report-periodico${suffix}`);
  },

  spiegaRispostaAI(payload: {
    domanda_id?: number;
    domanda: string;
    risposta_studente: string;
    soluzione_corretta: string;
    esito: string;
    spiegazione_base?: string;
    materia?: string;
    is_materia_linguistica?: boolean;
  }): Promise<{
    spiegazione_ai: string;
    modalita_ai: string;
    tempo_elaborazione_ms: number;
  }> {
    return apiRequest('/ai/spiega-risposta', { method: 'POST', body: payload });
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
    num_parole?: number;
    modalita_ai?: string;
    tempo_elaborazione_ms?: number;
  }> {
    return apiRequest('/ai/semplifica-testo', { method: 'POST', body: { testo } });
  },

  generaAvvisoFamigliaAI(payload: {
    studente_nome: string;
    materia: string;
    classe_nome: string;
    errori_consecutivi?: number;
    argomento_errore?: string;
    xp_materia?: number;
    quiz_completati?: number;
    variante_seed?: number;
    testo_precedente?: string;
  }): Promise<{
    titolo: string;
    messaggio: string;
    modalita_ai: string;
    variante_id: number;
    tempo_elaborazione_ms: number;
  }> {
    return apiRequest('/ai/genera-avviso-famiglia', { method: 'POST', body: payload });
  },

  generaQuizAI(payload: {
    materia_id: string | number;
    titolo?: string;
    prompt?: string;
    contenuto?: string;
    materiale_id?: number;
    num_domande: number;
    variante_seed?: number;
  }): Promise<{
    materia_id: number;
    materiale_id: number | null;
    num_parole: number;
    modalita_ai: string;
    tempo_elaborazione_ms: number;
    bozze_domande: Array<{
      tipo: 'chiusa' | 'aperta' | 'numerica';
      sottotipo_chiusa?: 'scelta_multipla' | 'risposta_breve' | null;
      testo: string;
      opzioni?: string[] | null;
      indice_corretto?: number | null;
      risposta_attesa?: string | null;
      valore_numerico?: number | null;
      punti_max: number;
      spiegazione?: string | null;
      tolleranza_ortografica: boolean;
    }>;
  }> {
    return apiRequest('/ai/genera-quiz', { method: 'POST', body: payload });
  },

  generaMaterialeAI(payload: {
    prompt: string;
    materia: string;
  }): Promise<{
    titolo: string;
    contenuto: string;
    contenuto_semplificato: string;
    parole_chiave: string[];
    nodi_mappa: Array<{ etichetta: string; dettaglio: string }>;
    modalita_ai: string;
    tempo_elaborazione_ms: number;
  }> {
    return apiRequest('/ai/genera-materiale', { method: 'POST', body: payload });
  },

  generaMappaConcettualeAI(payload: {
    titolo: string;
    contenuto: string;
    max_nodi?: number;
  }): Promise<{
    titolo: string;
    nodi: Array<{ etichetta: string; dettaglio: string }>;
    modalita_ai: string;
    tempo_elaborazione_ms: number;
  }> {
    return apiRequest('/ai/genera-mappa-concettuale', { method: 'POST', body: payload });
  },
};
