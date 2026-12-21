export type RuoloUtente = 'studente' | 'docente' | 'famiglia';

export type TemaDsa = 'crema' | 'azzurro' | 'grigio';

export type SezioneMateria = 'lezioni' | 'quiz' | 'chat';

export interface ConfigurazioneDsaBase {
  tema: TemaDsa;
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
}

export type OverrideDsaLocale = Partial<ConfigurazioneDsaBase>;

export interface EsitoOnboardingDsa {
  completatoAt: string;
  motivazioni: string[];
  suggerisciDettatura: boolean;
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
  isDsa?: boolean;
  risultatoOnboarding?: EsitoOnboardingDsa;
}

export interface AccountUtente {
  id: string;
  nome: string;
  email: string;
  ruolo: RuoloUtente;
  classe?: string;
  isDsa?: boolean;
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
  studentiAbilitati: string[];
  studentiDsa?: string[];
}

export type LivelloVisibilitaMateriale =
  | 'tutte_classi_materia'
  | 'singola_classe'
  | 'singolo_studente';

export type OrigineMateriale = 'docente' | 'archivio_pubblico';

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
  pubblico: boolean;
  isBozza?: boolean;
  dataAggiornamento?: string;
  consigliatoDalDocente: boolean;
  consigliatoDaDocenteId?: string;
  consigliatoDaDocenteNome?: string;
  likes: number;
  piaciutoDaMe: boolean;
  piaciutiDaUtenti?: string[];
}

export type TipoDomanda = 'chiusa' | 'aperta' | 'numerica';

export interface DomandaQuiz {
  id: string;
  materia: string;
  tipo: TipoDomanda;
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
  pubblico: boolean;
  isCompitoInClasse: boolean;
  accumuloPuntiRipetizione: boolean;
  sogliaErroriAllerta?: number;
  dataPubblicazione?: string;
  domande: DomandaQuiz[];
}

export type StatoValutazioneRisposta =
  | 'provvisoria_automatica'
  | 'in_attesa_docente'
  | 'confermata_docente'
  | 'revisionata_docente';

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
  avvisoOrtografico?: string;
  grafiaCorrettaSuggerita?: string;
  feedbackDocente?: string;
  spiegazioneSbloccata?: boolean;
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
  inviatoAlDocente: boolean;
  dataInvio: string;
  stato: StatoTentativoQuiz;
  risposte: RispostaDataStudente[];
  punteggioAutoChiuse: number;
  punteggioDocenteTotale?: number;
  punteggioMassimoTotale: number;
  puntiAssegnati: number;
  overrideDsaUsati?: OverrideDsaLocale;
}

export interface TracciamentoErroriEsercizio {
  chiave: string;
  studenteId: string;
  studenteNome: string;
  quizId: string;
  quizTitolo: string;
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

export interface NotificaDidattica {
  id: string;
  tipo: TipoNotifica;
  titolo: string;
  messaggio: string;
  destinatarioRuolo: RuoloUtente | 'tutti';
  letta: boolean;
  dataOra: string;
  presaVisioneDataOra?: string;
  istitutoId?: string;
  studenteRiferimento?: string;
  docenteId?: string;
  studenteId?: string;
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