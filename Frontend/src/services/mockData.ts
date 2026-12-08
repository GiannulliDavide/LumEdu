import type { DomandaQuiz, MessaggioChat, Ruolo, Utente } from '../types/models';

export const MOCK_UTENTI: { [key in Ruolo]: Utente } = {
  docente: {
    id: 1,
    nome: 'Prof.ssa Elena Conti',
    email: 'elena.conti@liceomatera.edu.it',
    ruolo: 'docente',
    istituto: 'Liceo Scientifico Dante Alighieri',
    xp_totali: 0,
    badge: [],
  },
  studente: {
    id: 2,
    nome: 'Marco Rossi',
    email: 'marco.rossi@liceomatera.edu.it',
    ruolo: 'studente',
    istituto: 'Liceo Scientifico Dante Alighieri',
    xp_totali: 240,
    badge: ['Primo Quiz Completato', 'Costanza Settimanale'],
  },
  famiglia: {
    id: 3,
    nome: 'Laura Bianchi (Genitore di Marco)',
    email: 'famiglia.rossi@esempio.it',
    ruolo: 'famiglia',
    istituto: 'Liceo Scientifico Dante Alighieri',
    xp_totali: 0,
    badge: [],
  },
};

export const MOCK_TESTO_STUDIO = {
  titolo: 'La Fotosintesi Clorofilliana — Scheda Semplificata',
  paragrafi: [
    'La fotosintesi è il processo con cui le piante producono il proprio nutrimento usando la luce del sole.',
    'Attraverso le foglie, la pianta assorbe anidride carbonica dall’aria e acqua dalle radici.',
    'La clorofilla cattura l’energia solare e trasforma acqua e anidride carbonica in glucosio (zucchero) e ossigeno.',
  ],
};

export const MOCK_QUIZ: DomandaQuiz[] = [
  {
    id: 1,
    testo: 'Quale sostanza cattura l’energia della luce solare nelle foglie?',
    opzioni: ['La clorofilla', 'L’ossigeno', 'L’azoto'],
    rispostaCorretta: 'La clorofilla',
  },
  {
    id: 2,
    testo: 'Quale gas viene liberato nell’aria al termine della fotosintesi?',
    opzioni: ['Anidride carbonica', 'Ossigeno', 'Elio'],
    rispostaCorretta: 'Ossigeno',
  },
];

export const MOCK_MESSAGGI: MessaggioChat[] = [
  {
    id: 1,
    mittente: 'Prof.ssa Elena Conti',
    ruolo: 'docente',
    testo: 'Buongiorno ragazzi, ho caricato la scheda semplificata sulla fotosintesi!',
    orario: '09:15',
  },
  {
    id: 2,
    mittente: 'Marco Rossi',
    ruolo: 'studente',
    testo: 'Grazie prof, la sto ascoltando ora con la sintesi vocale.',
    orario: '09:18',
  },
];