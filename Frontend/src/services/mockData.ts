import type {
  AccountUtente,
  DomandaQuiz,
  MessaggioChat,
  RuoloUtente,
} from '../types/models';

export const MOCK_UTENTI: Record<RuoloUtente, AccountUtente> = {
  docente: {
    id: 'doc-1',
    nome: 'Prof.ssa Elena Bianchi',
    email: 'elena.bianchi@salvemini.edu.it',
    ruolo: 'docente',
    istitutiCollegati: [
      {
        id: 'ist-salvemini',
        nome: 'Liceo Scientifico G. Salvemini',
        citta: 'Bari',
        dominio: 'salvemini.edu.it',
      },
    ],
    istitutoAttivoId: 'ist-salvemini',
    materiePerIstituto: {
      'ist-salvemini': ['Scienze', 'Matematica'],
    },
  },
  studente: {
    id: 'stu-marco',
    nome: 'Marco Rossi',
    email: 'marco.rossi@salvemini.edu.it',
    ruolo: 'studente',
    istitutiCollegati: [
      {
        id: 'ist-salvemini',
        nome: 'Liceo Scientifico G. Salvemini',
        citta: 'Bari',
        dominio: 'salvemini.edu.it',
      },
    ],
    istitutoAttivoId: 'ist-salvemini',
    materiePerIstituto: {
      'ist-salvemini': ['Scienze', 'Matematica', 'Italiano', 'Inglese'],
    },
    figliAssociati: [
      {
        id: 'stu-marco',
        nome: 'Marco Rossi',
        email: 'marco.rossi@salvemini.edu.it',
        istitutoId: 'ist-salvemini',
        classe: '2A',
        onboardingCompletato: true,
      },
    ],
    figlioAttivoId: 'stu-marco',
  },
  famiglia: {
    id: 'fam-1',
    nome: 'Laura Rossi (Genitore di Marco)',
    email: 'famiglia.rossi@gmail.com',
    ruolo: 'famiglia',
    istitutiCollegati: [
      {
        id: 'ist-salvemini',
        nome: 'Liceo Scientifico G. Salvemini',
        citta: 'Bari',
        dominio: 'salvemini.edu.it',
      },
    ],
    istitutoAttivoId: 'ist-salvemini',
    materiePerIstituto: {},
    figliAssociati: [
      {
        id: 'stu-marco',
        nome: 'Marco Rossi',
        email: 'marco.rossi@salvemini.edu.it',
        istitutoId: 'ist-salvemini',
        classe: '2A',
        onboardingCompletato: true,
      },
    ],
    figlioAttivoId: 'stu-marco',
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
    id: 'quiz-mock-1',
    materia: 'Scienze',
    tipo: 'chiusa',
    testo: 'Quale sostanza cattura l’energia della luce solare nelle foglie?',
    opzioni: ['La clorofilla', 'L’ossigeno', 'L’azoto'],
    indiceCorretto: 0,
    spiegazione: 'La clorofilla è il pigmento verde che assorbe la luce del sole.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-mock-2',
    materia: 'Scienze',
    tipo: 'chiusa',
    testo: 'Quale gas viene liberato nell’aria al termine della fotosintesi?',
    opzioni: ['Anidride carbonica', 'Ossigeno', 'Elio'],
    indiceCorretto: 1,
    spiegazione: 'Durante la fotosintesi le piante producono glucosio e liberano ossigeno.',
    tolleranzaOrtografica: false,
  },
];

export const MOCK_MESSAGGI: MessaggioChat[] = [
  {
    id: 'msg-mock-1',
    stanzaId: 'stanza-scienze-2a',
    autore: 'Prof.ssa Elena Bianchi',
    ruolo: 'docente',
    testo: 'Buongiorno ragazzi, ho caricato la scheda semplificata sulla fotosintesi!',
    orario: '09:15',
  },
  {
    id: 'msg-mock-2',
    stanzaId: 'stanza-scienze-2a',
    autore: 'Marco Rossi',
    ruolo: 'studente',
    testo: 'Grazie prof, la sto ascoltando ora con la sintesi vocale.',
    orario: '09:18',
  },
];