export type Ruolo = 'docente' | 'studente' | 'famiglia';
export type TemaDsa = 'crema' | 'azzurro' | 'grigio';

export interface Utente {
  id: number;
  nome: string;
  email: string;
  ruolo: Ruolo;
  istituto: string;
  xp_totali: number;
  badge: string[];
}

export interface DomandaQuiz {
  id: number;
  testo: string;
  opzioni: string[];
  rispostaCorretta: string;
}

export interface MessaggioChat {
  id: number;
  mittente: string;
  ruolo: Ruolo;
  testo: string;
  orario: string;
}