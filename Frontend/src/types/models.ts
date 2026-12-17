export type RuoloUtente = 'studente' | 'docente' | 'famiglia';

export type TemaDsa = 'crema' | 'azzurro' | 'grigio';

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
}

export interface AccountUtente {
  id: string;
  nome: string;
  email: string;
  ruolo: RuoloUtente;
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
  studentiAbilitati: string[];
  studentiDsa?: string[];
}

export type LivelloVisibilitaMateriale =
  | 'tutte_classi_materia'
  | 'singola_classe'
  | 'singolo_studente';

export interface MaterialeDidattico {
  id: string;
  istitutoId: string;
  autoreId: string;
  autoreNome: string;
  materia: string;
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
  likes: number;
  piaciutoDaMe: boolean;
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
  spiegazione: string;
  tolleranzaOrtografica: boolean;
  materialeRiferimentoId?: string;
}

export interface QuizDidattico {
  id: string;
  materia: string;
  titolo: string;
  pubblico: boolean;
  isCompitoInClasse: boolean;
  accumuloPuntiRipetizione: boolean;
  domande: DomandaQuiz[];
}

export interface MessaggioChat {
  id: string;
  stanzaId: string;
  autore: string;
  ruolo: RuoloUtente;
  testo: string;
  orario: string;
}

export interface StanzaChat {
  id: string;
  materia: string;
  titolo: string;
  studentiAbilitati: string[];
}

export interface BadgeGamification {
  id: string;
  titolo: string;
  descrizione: string;
  tipo: 'individuale' | 'cooperativo';
  sbloccato: boolean;
  progressoAttuale?: number;
  sogliaObiettivo?: number;
}

export interface NotificaSistema {
  id: string;
  destinatario: 'famiglia' | 'docente';
  categoria: 'badge' | 'quiz' | 'strumenti_dsa' | 'allerta_ripetizione' | 'suggerimento_ripasso';
  studenteNome: string;
  materia?: string;
  titolo: string;
  messaggio: string;
  dataInvio: string;
  presaVisioneDataOra?: string;
}