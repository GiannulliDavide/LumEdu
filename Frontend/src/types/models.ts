export type RuoloUtente = 'studente' | 'docente' | 'famiglia';

export type TemaDsa = 'crema' | 'azzurro' | 'grigio';

export type TipoFontDsa = 'sans' | 'mono';

/** Sezioni interne alla singola materia nella sidebar studente. */
export type SezioneMateria = 'lezioni' | 'quiz' | 'chat';

/** Tutte le viste principali dell'applicazione (materie + voci allo stesso livello). */
export type SezioneApplicazione =
  | SezioneMateria
  | 'chat_private'
  | 'archivio_pubblico'
  | 'badge'
  | 'profilo'
  | 'avvisi';

/** Alias retrocompatibile usato da Topbar e componenti esistenti. */
export type SezioneAttiva = SezioneApplicazione;

/** Strumenti compensativi gestiti da onboarding, profilo globale e override del singolo quiz. */
export interface ConfigurazioneStrumentiDsa {
  fontAltaLeggibilita: boolean;
  spaziaturaAumentata: boolean;
  sintesiVocaleAttiva: boolean;
  dettaturaVocaleAttiva: boolean;
  evidenziazioneRigaAttiva: boolean;
  mappaConcettualeRapida: boolean;
  lineaDeiNumeriAttiva: boolean;
  calcolatriceSupporto: boolean;
  tolleranzaOrtograficaAttiva: boolean;
  modalitaTestoSemplificato: boolean;
}

export type OverrideLocaleStrumentiQuiz = Partial<ConfigurazioneStrumentiDsa>;

export interface ConfigurazioneDsaBase {
  tema: TemaDsa;
  tipoFont?: TipoFontDsa;
  dimensioneTesto: number;
  spaziaturaLettere: number;
  spaziaturaParole: number;
  interlinea: number;
  righelloAttivo: boolean;
  bordiAltoContrasto: boolean;
  supportoNumericoAttivo: boolean;
  tolleranzaOrtografica: boolean;
  sintesiVocaleAutomatica: boolean;
  dettaturaAttiva?: boolean;
  fontAltaLeggibilita?: boolean;
  spaziaturaAumentata?: boolean;
  mappaConcettualeRapida?: boolean;
  calcolatriceSupporto?: boolean;
  modalitaTestoSemplificato?: boolean;
}

export type OverrideDsaLocale = Partial<ConfigurazioneDsaBase>;

export interface EsitoOnboardingDsa {
  completatoAt: string;
  motivazioni: string[];
  suggerisciDettatura: boolean;
  /** Punteggio del quiz iniziale di cultura generale. */
  punteggioCorrette?: number;
  totaleDomande?: number;
  /** Risposte al quiz iniziale di cultura generale usate per auto-configurare gli strumenti. */
  risposte?: Record<string, string | number>;
  /** Elenco leggibile degli strumenti abilitati automaticamente. */
  strumentiAttivati?: string[];
  /** Snapshot della configurazione visiva proposta. */
  configurazioneConsigliata?: Partial<ConfigurazioneDsaBase>;
  /** Snapshot strutturato degli strumenti abilitati dall'onboarding. */
  configurazioneStrumentiConsigliata?: ConfigurazioneStrumentiDsa;
}

export interface Istituto {
  id: string;
  nome: string;
  citta: string;
  dominio: string;
}

export interface ProfiloStudente {
  id: string;
  nome: string;
  email: string;
  istitutoId: string;
  classe: string;
  onboardingCompletato: boolean;
  /** LumEdu è esclusivamente per studenti con DSA. */
  isDsa?: true;
  risultatoOnboarding?: EsitoOnboardingDsa;
  configurazioneDsa?: ConfigurazioneDsaBase;
  configurazioneStrumenti?: ConfigurazioneStrumentiDsa;
}

export interface AccountUtente {
  id: string;
  nome: string;
  email: string;
  ruolo: RuoloUtente;
  classe?: string;
  /** Per gli account studente, tutti gli utenti della piattaforma sono DSA. */
  isDsa?: true;
  /** Stato del quiz iniziale di cultura generale per account studente. */
  onboardingCompletato?: boolean;
  risultatoOnboarding?: EsitoOnboardingDsa;
  configurazioneDsa?: ConfigurazioneDsaBase;
  configurazioneStrumenti?: ConfigurazioneStrumentiDsa;
  /** Cadenza del riepilogo periodico nel profilo studente (default: 'settimanale'). */
  cadenzaRiepilogo?: CadenzaRiepilogo;
  istitutiCollegati: Istituto[];
  istitutoAttivoId: string;
  materiePerIstituto: Record<string, string[]>;
  figliAssociati?: ProfiloStudente[];
  figlioAttivoId?: string;
}

export interface GruppoClasse {
  id: string;
  istitutoId: string;
  nome: string;
  materia: string;
  materiaId?: string;
  isLinguistica?: boolean;
  docenteId?: string;
  docenteNome?: string;
  /**
   * Elenco degli studenti iscritti al gruppo classe.
   * Poiché LumEdu è esclusivamente per studenti DSA, ogni elemento qui presente è uno studente DSA.
   * Chat di gruppo e percorso cooperativo si attivano quando `studentiAbilitati.length >= 2`.
   */
  studentiAbilitati: string[];
  /** Elenco strutturato con e-mail istituzionale dei partecipanti al gruppo classe. */
  partecipanti?: PartecipanteClasse[];
  /** @deprecated Usare `studentiAbilitati`: tutti gli studenti LumEdu sono DSA. */
  studentiDsa?: string[];
  /** Soglia cumulativa di punti del percorso cooperativo (se >= 2 studenti). */
  sogliaPuntiCooperativa?: number;
}

export type LivelloVisibilitaMateriale =
  | 'tutte_classi_materia'
  | 'singola_classe'
  | 'piu_classi'
  | 'singolo_studente'
  | 'alunni_specifici'
  | 'solo_archivio_pubblico';

export type OrigineMateriale = 'docente' | 'archivio_pubblico';

export interface PartecipanteClasse {
  id?: string;
  nome: string;
  email: string;
}

export interface AdozioneArchivio {
  docenteId: string;
  istitutoId: string;
  classeId: string;
  destinatariStudenti?: string[];
  isBozza?: boolean;
}

export type VistaDocenteSezione =
  | 'crea_classe'
  | 'classe_chat'
  | 'classe_materiale'
  | 'classe_quiz'
  | 'archivio_privato'
  | 'archivio_pubblico'
  | 'i_miei_post'
  | 'chat_private'
  | 'comunicazioni'
  | 'bozze_materiali'
  | 'bozze_quiz'
  | 'crea_materiale'
  | 'crea_quiz'
  | 'avvisi'
  | 'prova_strumenti';

export type TabArchivioPrivato =
  | 'miei'
  | 'salvati'
  | 'crea_materiale'
  | 'crea_quiz';

export interface NavigazioneDocente {
  materia: string;
  vista: VistaDocenteSezione;
  classeId?: string;
  gruppoId?: string;
  studenteChatNome?: string;
  materialeDaModificareId?: string;
  quizDaModificareId?: string;
  tabArchivioPrivato?: TabArchivioPrivato;
}

export type VistaFamigliaSezione =
  | 'dashboard'
  | 'andamento'
  | 'comunicazioni'
  | 'aggiungi_studente'
  | 'prova_strumenti';

export interface NavigazioneFamiglia {
  figlioId?: string;
  vista: VistaFamigliaSezione;
}

export interface MaterialeDidattico {
  id: string;
  istitutoId: string;
  autoreId: string;
  autoreNome: string;
  materia: string;
  materiaId?: string;
  classeId?: string;
  origine?: OrigineMateriale;
  titolo: string;
  contenuto: string;
  contenutoSemplificato?: string;
  paroleChiave: string[];
  visibilita: LivelloVisibilitaMateriale;
  destinatarioSpecifica?: string;
  classiDestinatarie?: string[];
  destinatariStudenti?: string[];
  destinatariStudentiIds?: string[];
  adottatoPerClassi?: AdozioneArchivio[];
  pubblico: boolean;
  isBozza?: boolean;
  dataAggiornamento?: string;
  consigliatoDalDocente: boolean;
  consigliatoDaDocenteId?: string;
  consigliatoDaDocenteNome?: string;
  /** Consente a più docenti della stessa materia di consigliare la stessa risorsa pubblica. */
  consigliatoDaDocentiIds?: string[];
  likes: number;
  piaciutoDaMe: boolean;
  piaciutiDaUtenti?: string[];
}

export type TipoDomanda = 'chiusa' | 'aperta' | 'numerica';

export type SottotipoDomandaChiusa = 'scelta_multipla' | 'risposta_breve';

export interface DomandaQuiz {
  id: string;
  materia: string;
  tipo: TipoDomanda;
  /**
   * Per `tipo === 'chiusa'`:
   * - `scelta_multipla` (default): usa `opzioni` + `indiceCorretto`
   * - `risposta_breve`: usa `rispostaAttesa` (con tolleranza ortografica non punitiva su materie non linguistiche)
   * Per `tipo === 'aperta'`: valutata esclusivamente dal docente.
   * Per `tipo === 'numerica'`: usa `valoreNumerico`.
   */
  sottotipoChiusa?: SottotipoDomandaChiusa;
  testo: string;
  opzioni?: string[];
  indiceCorretto?: number;
  rispostaAttesa?: string;
  valoreNumerico?: number;
  sinonimiAccettati?: string[];
  puntiMax?: number;
  spiegazione: string;
  tolleranzaOrtografica: boolean;
  materialeRiferimentoId?: string;
}

export interface QuizDidattico {
  id: string;
  istitutoId?: string;
  classeId?: string;
  materia: string;
  materiaId?: string;
  docenteId?: string;
  docenteNome?: string;
  isMateriaLinguistica?: boolean;
  titolo: string;
  argomento?: string;
  origine?: OrigineMateriale;
  isBozza?: boolean;
  visibilita?: LivelloVisibilitaMateriale;
  destinatarioSpecifica?: string;
  classiDestinatarie?: string[];
  destinatariStudenti?: string[];
  destinatariStudentiIds?: string[];
  adottatoPerClassi?: AdozioneArchivio[];
  /** Condivisione nell'archivio pubblico della piattaforma (non controlla la visibilità in classe). */
  pubblico: boolean;
  /** Flag pubblicazione visibilità agli studenti della classe (default: true). */
  pubblicato?: boolean;
  consigliatoDalDocente?: boolean;
  consigliatoDaDocenteNome?: string;
  /** True se il quiz è stato inviato allo studente come consigliato (non assegnato obbligatoriamente alla classe). */
  isConsigliato?: boolean;
  /** True se il quiz è assegnato al gruppo classe dello studente. */
  isAssegnatoClasse?: boolean;
  gruppiAssegnatiIds?: string[];
  statoStudente?: string;
  isCompitoInClasse: boolean;
  /** False = punti solo al 1° completamento; True = punti accumulabili anche sui tentativi Ripassa. */
  accumuloPuntiRipetizione: boolean;
  /** Soglia errori consecutivi per inviare notifica di allerta al docente (default: 3). */
  sogliaErroriAllerta?: number;
  dataPubblicazione?: string;
  likes?: number;
  piaciutoDaMe?: boolean;
  piaciutiDaUtenti?: string[];
  domande: DomandaQuiz[];
}

export interface RipassoQuizArchivioPubblico {
  quizId: string;
  studenteId: string;
  numeroRipassi: number;
  ultimoSvolgimentoIso: string;
  ultimoPunteggioAuto: number;
  punteggioAutoMax: number;
}

export type StatoValutazioneRisposta =
  | 'provvisoria_automatica'
  | 'in_attesa_docente'
  | 'confermata_docente'
  | 'revisionata_docente';

export type TipoErroreOrtograficoMinore =
  | 'omissione_doppia'
  | 'inversione_adiacente'
  | 'grafema_omofono';

export interface RispostaDataStudente {
  domandaId: string;
  tipo: TipoDomanda;
  indiceSelezionato?: number;
  testoRisposta?: string;
  usataDettatura?: boolean;
  esitoAutomatico?: 'esatta' | 'esatta_con_avviso' | 'errata' | 'in_attesa_docente';
  punteggioMax: number;
  punteggioAutomatico?: number;
  punteggioFinale?: number;
  statoValutazione: StatoValutazioneRisposta;
  tipoErroreOrtografico?: TipoErroreOrtograficoMinore;
  tipiErroreOrtografico?: TipoErroreOrtograficoMinore[];
  avvisoOrtografico?: string;
  grafiaCorrettaSuggerita?: string;
  feedbackDocente?: string;
  spiegazioneSbloccata?: boolean;
  /** Testo/soluzione/spiegazione restituiti dal backend post-consegna (RF-19, RF-20). */
  soluzioneCorretta?: string;
  spiegazioneBase?: string;
  spiegazioneAi?: string;
  modalitaAi?: string;
}

export type StatoTentativoQuiz =
  | 'inviato_in_attesa'
  | 'revisionato_docente';

export interface TentativoQuiz {
  id: string;
  quizId: string;
  materia: string;
  materiaId?: string;
  classeId?: string;
  studenteId: string;
  studenteNome: string;
  numeroTentativo: number;
  isRipasso: boolean;
  /** Indica esplicitamente se questo tentativo contribuisce al punteggio del percorso. */
  conteggiaNelPercorso?: boolean;
  inviatoAlDocente: boolean;
  /** Data e ora in formato ISO 8601 per il confronto affidabile nel riepilogo periodico. */
  dataInvio: string;
  stato: StatoTentativoQuiz;
  risposte: RispostaDataStudente[];
  punteggioAutoChiuse: number;
  punteggioDocenteTotale?: number;
  punteggioMassimoTotale: number;
  puntiAssegnati: number;
  dataRevisioneDocente?: string;
  docenteRevisoreNome?: string;
  overrideDsaUsati?: OverrideDsaLocale;
  overrideStrumentiUsati?: OverrideLocaleStrumentiQuiz;
}

export interface TracciamentoErroriEsercizio {
  chiave: string;
  studenteId: string;
  studenteNome: string;
  quizId: string;
  quizTitolo: string;
  quizArgomento?: string;
  domandaId: string;
  numeroDomanda: number;
  materia: string;
  materiaId?: string;
  classeId?: string;
  docenteId?: string;
  erroriConsecutivi: number;
  notificaInviataPerSerie: boolean;
  ultimoErroreAt: string;
}

export type TipoCanaleChat = 'classe' | 'privato';

export interface MessaggioChat {
  id: string;
  stanzaId: string;
  istitutoId?: string;
  tipoCanale?: TipoCanaleChat;
  classeId?: string;
  materiaId?: string;
  materia?: string;
  mittenteId?: string;
  destinatarioId?: string;
  destinatarioNome?: string;
  autore: string;
  ruolo: RuoloUtente;
  testo: string;
  orario: string;
  timestamp?: string;
}

export type TipoNotifica =
  | 'comunicazione'
  | 'allerta_errori'
  | 'suggerimento_ripasso'
  | 'traguardo_raggiunto'
  | 'nuovo_materiale'
  | 'consegna_quiz'
  | 'revisione_quiz';

export type EventoAutomaticoFamiglia =
  | 'nuovo_badge'
  | 'percorso_quiz'
  | 'strumenti_compensativi';

export interface NotificaDidattica {
  id: string;
  tipo: TipoNotifica;
  eventoFamiglia?: EventoAutomaticoFamiglia;
  titolo: string;
  messaggio: string;
  destinatarioRuolo: RuoloUtente | 'tutti';
  letta: boolean;
  dataOra: string;
  presaVisioneDataOra?: string;
  istitutoId?: string;
  studenteRiferimento?: string;
  docenteId?: string;
  docenteNome?: string;
  studenteId?: string;
  studenteEmail?: string;
  destinatariFamiglia?: string[];
  classeId?: string;
  materiaId?: string;
  materia?: string;
  quizId?: string;
  domandaId?: string;
  numeroDomanda?: number;
}

export type CadenzaRiepilogo = 'settimanale' | 'bisettimanale' | 'mensile';

export type AmbitoBadge = 'individuale' | 'cooperativo';

export interface BadgeTraguardo {
  id: string;
  titolo: string;
  descrizione: string;
  icona: string;
  ambito: AmbitoBadge;
  sogliaPunti: number;
  materia?: string;
  materiaId?: string;
  classeId?: string;
  sbloccato: boolean;
  sbloccatoAt?: string;
}

export interface VoceAndamentoMateria {
  materia: string;
  materiaId?: string;
  punteggioAssolutoTotale: number;
  punteggioPeriodoCorrente: number;
  punteggioPeriodoPrecedente: number;
  incremento: number;
  tentativiNelPeriodo: number;
}

export interface RiepilogoPeriodicoStudente {
  cadenza: CadenzaRiepilogo;
  inizioPeriodoCorrente: string;
  finePeriodoCorrente: string;
  inizioPeriodoPrecedente: string;
  finePeriodoPrecedente: string;
  vociPerMateria: VoceAndamentoMateria[];
  materiePunteggioPiuAlto: VoceAndamentoMateria[];
  materieIncrementoMaggiore: VoceAndamentoMateria[];
}