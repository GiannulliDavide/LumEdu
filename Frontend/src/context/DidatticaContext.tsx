import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  DomandaQuiz,
  GruppoClasse,
  LivelloVisibilitaMateriale,
  MaterialeDidattico,
  MessaggioChat,
  RuoloUtente,
  TipoDomanda,
} from '../types/models';

export interface NuovoMaterialeInput {
  istitutoId: string;
  autoreId: string;
  autoreNome: string;
  materia: string;
  titolo: string;
  contenuto: string;
  contenutoSemplificato?: string;
  paroleChiave?: string[];
  visibilita: LivelloVisibilitaMateriale;
  destinatarioSpecifica?: string;
  pubblico: boolean;
}

export interface NuovaDomandaQuizInput {
  materia: string;
  tipo: TipoDomanda;
  testo: string;
  opzioni?: string[];
  indiceCorretto?: number;
  rispostaAttesa?: string;
  valoreNumerico?: number;
  spiegazione: string;
  tolleranzaOrtografica: boolean;
}

export interface EsitoValutazioneQuiz {
  corretta: boolean;
  correttaConTolleranza: boolean;
  spiegazione: string;
}

export type ModalitaQuiz = 'verifica' | 'ripasso';

export interface TentativoQuiz {
  id: string;
  studenteNome: string;
  materia: string;
  domandaId: string;
  modalita: ModalitaQuiz;
  corretta: boolean;
  correttaConTolleranza: boolean;
  dataOra: string;
}

export interface ObiettivoClasse {
  classe: string;
  titolo: string;
  puntiAttuali: number;
  puntiObiettivo: number;
}

export interface StanzaChatDidattica {
  id: string;
  istitutoId: string;
  classe: string;
  materia: string;
  nomeStanza: string;
}

export type TipoNotifica =
  | 'allerta_errori'
  | 'traguardo_raggiunto'
  | 'nuovo_materiale'
  | 'comunicazione';

export interface NotificaDidattica {
  id: string;
  destinatarioRuolo: 'docente' | 'famiglia' | 'tutti';
  studenteRiferimento?: string;
  materia?: string;
  tipo: TipoNotifica;
  titolo: string;
  messaggio: string;
  dataOra: string;
  letta: boolean;
}

interface DidatticaContextType {
  gruppiClasse: GruppoClasse[];
  materiali: MaterialeDidattico[];
  domandeQuiz: DomandaQuiz[];
  storicoTentativi: TentativoQuiz[];
  erroriConsecutiviPerMateria: Record<string, number>;
  puntiXp: number;
  badgeSbloccati: string[];
  obiettivoClasse: ObiettivoClasse;
  stanzeChat: StanzaChatDidattica[];
  messaggiChat: MessaggioChat[];
  notifiche: NotificaDidattica[];
  creaGruppoClasse: (istitutoId: string, nome: string, materia: string) => void;
  aggiungiStudenteAClasse: (gruppoId: string, nomeStudente: string) => void;
  pubblicaMateriale: (dati: NuovoMaterialeInput) => void;
  attivaLikeMateriale: (materialeId: string) => void;
  attivaConsigliatoDocente: (materialeId: string) => void;
  semplificaTestoConIA: (testoOriginale: string) => string;
  estraiParoleChiaveIA: (testo: string) => string[];
  applicaSemplificazioneAMateriale: (materialeId: string) => void;
  aggiungiDomandaQuiz: (dati: NuovaDomandaQuizInput) => void;
  valutaRispostaQuiz: (domandaId: string, rispostaUtente: string) => EsitoValutazioneQuiz;
  registraTentativoQuiz: (dati: {
    studenteNome: string;
    materia: string;
    domandaId: string;
    modalita: ModalitaQuiz;
    corretta: boolean;
    correttaConTolleranza: boolean;
  }) => { allertaAttivata: boolean };
  verificaAllertaErrori: (materia: string) => boolean;
  generaDomandeDaMaterialeIA: (materialeId: string) => DomandaQuiz[];
  assegnaXp: (punti: number, nuovoBadge?: string) => void;
  inviaMessaggioChat: (
    stanzaId: string,
    autore: string,
    ruolo: RuoloUtente,
    testo: string
  ) => void;
  inviaNotifica: (dati: Omit<NotificaDidattica, 'id' | 'dataOra' | 'letta'>) => void;
  segnaNotificaLetta: (notificaId: string) => void;
  segnaTutteNotificheLette: (ruolo?: 'docente' | 'famiglia') => void;
}

const SOGLIA_ERRORI_CONSECUTIVI = 2;

const STOPWORDS_IT = new Set([
  'della',
  'dello',
  'delle',
  'degli',
  'nella',
  'nello',
  'nelle',
  'negli',
  'sulla',
  'sullo',
  'sulle',
  'sugli',
  'quale',
  'quali',
  'questo',
  'questa',
  'questi',
  'queste',
  'quello',
  'quella',
  'sono',
  'essere',
  'avere',
  'come',
  'dove',
  'quando',
  'perche',
  'anche',
  'solo',
  'ogni',
  'altri',
  'altre',
  'altro',
  'altra',
  'mediante',
  'attraverso',
  'partire',
  'proprio',
]);

const GRUPPI_INIZIALI: GruppoClasse[] = [
  {
    id: 'grp-2a-scienze',
    istitutoId: 'ist-salvemini',
    nome: '2A',
    materia: 'Scienze',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
  },
  {
    id: 'grp-2a-mate',
    istitutoId: 'ist-salvemini',
    nome: '2A',
    materia: 'Matematica',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri'],
  },
  {
    id: 'grp-1b-info',
    istitutoId: 'ist-panetti',
    nome: '1B',
    materia: 'Informatica',
    studentiAbilitati: ['Giulia Rossi', 'Davide Blu'],
  },
];

const MATERIALI_INIZIALI: MaterialeDidattico[] = [
  {
    id: 'mat-fotosintesi-1',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-1',
    autoreNome: 'Prof.ssa Elena Bianchi',
    materia: 'Scienze',
    titolo: 'La Fotosintesi Clorofilliana — Scheda Guidata',
    contenuto:
      'La fotosintesi clorofilliana è il processo biochimico mediante il quale gli organismi autotrofi convertono l’energia luminosa in energia chimica, sintetizzando glucosio a partire da anidride carbonica e acqua con liberazione di ossigeno.',
    contenutoSemplificato:
      'La fotosintesi è il modo in cui le piante preparano il proprio cibo usando la luce del sole. Le foglie prendono anidride carbonica dall’aria e acqua dalle radici, e producono zucchero (glucosio) e ossigeno.',
    paroleChiave: ['Clorofilla', 'Energia solare', 'Glucosio', 'Ossigeno'],
    visibilita: 'tutte_classi_materia',
    pubblico: true,
    consigliatoDalDocente: true,
    likes: 18,
    piaciutoDaMe: false,
  },
  {
    id: 'mat-frazioni-2',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-1',
    autoreNome: 'Prof.ssa Elena Bianchi',
    materia: 'Matematica',
    titolo: 'Frazioni Equivalenti e Semplificazione',
    contenuto:
      'Due frazioni si dicono equivalenti quando rappresentano la stessa quantità rispetto all’intero. Moltiplicando o dividendo numeratore e denominatore per uno stesso numero diverso da zero si ottiene una frazione equivalente.',
    contenutoSemplificato:
      'Due frazioni sono equivalenti se indicano la stessa parte dell’intero, anche con numeri diversi (per esempio 1/2 e 2/4). Puoi ottenerle moltiplicando o dividendo sopra e sotto per lo stesso numero.',
    paroleChiave: ['Numeratore', 'Denominatore', 'Equivalenza', 'Intero'],
    visibilita: 'singola_classe',
    destinatarioSpecifica: '2A',
    pubblico: true,
    consigliatoDalDocente: true,
    likes: 14,
    piaciutoDaMe: true,
  },
  {
    id: 'mat-piano-marco-3',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-1',
    autoreNome: 'Prof.ssa Elena Bianchi',
    materia: 'Matematica',
    titolo: 'Schema Passo-Passo: Equivalenze con i Multipli del Metro',
    contenuto:
      'Per passare da un’unità di misura più grande a una più piccola si moltiplica per 10 ad ogni gradino della scala (km, hm, dam, m, dm, cm, mm).',
    contenutoSemplificato:
      'Usa la scala delle misure: ogni passo verso destra moltiplica per 10, ogni passo verso sinistra divide per 10.',
    paroleChiave: ['Scala misure', 'Multipli', 'Sottomultipli'],
    visibilita: 'singolo_studente',
    destinatarioSpecifica: 'Marco Rossi',
    pubblico: false,
    consigliatoDalDocente: false,
    likes: 0,
    piaciutoDaMe: false,
  },
];

const DOMANDE_QUIZ_INIZIALI: DomandaQuiz[] = [
  {
    id: 'quiz-scienze-1',
    materia: 'Scienze',
    tipo: 'chiusa',
    testo: 'Quale sostanza cattura l’energia della luce solare nelle foglie?',
    opzioni: ['La clorofilla', 'L’ossigeno', 'L’azoto'],
    indiceCorretto: 0,
    spiegazione: 'La clorofilla è il pigmento verde che assorbe l’energia luminosa del sole.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-scienze-2',
    materia: 'Scienze',
    tipo: 'aperta',
    testo: 'Quale gas viene liberato dalle piante nell’aria durante la fotosintesi?',
    rispostaAttesa: 'Ossigeno',
    spiegazione: 'Durante la fotosintesi la pianta produce glucosio e libera ossigeno nell’aria.',
    tolleranzaOrtografica: true,
  },
  {
    id: 'quiz-mate-1',
    materia: 'Matematica',
    tipo: 'numerica',
    testo: 'Quanti centimetri (cm) corrispondono a 3 metri (m)? Scrivi il numero.',
    valoreNumerico: 300,
    spiegazione: 'Per passare da metri a centimetri si scendono due gradini: 3 × 10 × 10 = 300 cm.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-mate-2',
    materia: 'Matematica',
    tipo: 'chiusa',
    testo: 'Quale tra queste frazioni è equivalente a 1/2?',
    opzioni: ['2/4', '1/3', '3/4'],
    indiceCorretto: 0,
    spiegazione: 'Moltiplicando numeratore e denominatore di 1/2 per 2 si ottiene 2/4.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-info-1',
    materia: 'Informatica',
    tipo: 'aperta',
    testo: 'Quale componente hardware memorizza temporaneamente i dati dei programmi in esecuzione?',
    rispostaAttesa: 'RAM',
    spiegazione: 'La memoria RAM è la memoria centrale volatile usata durante l’esecuzione.',
    tolleranzaOrtografica: true,
  },
];

const TENTATIVI_INIZIALI: TentativoQuiz[] = [
  {
    id: 'tent-1',
    studenteNome: 'Marco Rossi',
    materia: 'Scienze',
    domandaId: 'quiz-scienze-1',
    modalita: 'verifica',
    corretta: true,
    correttaConTolleranza: false,
    dataOra: 'Oggi, 09:40',
  },
  {
    id: 'tent-2',
    studenteNome: 'Marco Rossi',
    materia: 'Matematica',
    domandaId: 'quiz-mate-1',
    modalita: 'ripasso',
    corretta: true,
    correttaConTolleranza: false,
    dataOra: 'Ieri, 16:20',
  },
];

const STANZE_CHAT_INIZIALI: StanzaChatDidattica[] = [
  {
    id: 'stanza-scienze-2a',
    istitutoId: 'ist-salvemini',
    classe: '2A',
    materia: 'Scienze',
    nomeStanza: 'Classe 2A — Scienze',
  },
  {
    id: 'stanza-mate-2a',
    istitutoId: 'ist-salvemini',
    classe: '2A',
    materia: 'Matematica',
    nomeStanza: 'Classe 2A — Matematica',
  },
  {
    id: 'stanza-info-1b',
    istitutoId: 'ist-panetti',
    classe: '1B',
    materia: 'Informatica',
    nomeStanza: 'Classe 1B — Informatica',
  },
];

const MESSAGGI_CHAT_INIZIALI: MessaggioChat[] = [
  {
    id: 'msg-1',
    stanzaId: 'stanza-scienze-2a',
    autore: 'Prof.ssa Elena Bianchi',
    ruolo: 'docente',
    testo: 'Buongiorno ragazzi, ho caricato la scheda semplificata sulla fotosintesi!',
    orario: '09:15',
  },
  {
    id: 'msg-2',
    stanzaId: 'stanza-scienze-2a',
    autore: 'Marco Rossi',
    ruolo: 'studente',
    testo: 'Grazie prof, la sto ascoltando ora con la sintesi vocale.',
    orario: '09:18',
  },
  {
    id: 'msg-3',
    stanzaId: 'stanza-mate-2a',
    autore: 'Prof.ssa Elena Bianchi',
    ruolo: 'docente',
    testo: 'Ricordate di attivare la linea dei numeri nei quiz sulle equivalenze.',
    orario: '10:05',
  },
];

const NOTIFICHE_INIZIALI: NotificaDidattica[] = [
  {
    id: 'not-1',
    destinatarioRuolo: 'famiglia',
    studenteRiferimento: 'Marco Rossi',
    materia: 'Scienze',
    tipo: 'traguardo_raggiunto',
    titolo: 'Nuovo badge sbloccato da Marco Rossi',
    messaggio: 'Marco ha ottenuto il badge "Costanza Settimanale" completando le attività di Scienze.',
    dataOra: 'Oggi, 09:42',
    letta: false,
  },
  {
    id: 'not-2',
    destinatarioRuolo: 'famiglia',
    studenteRiferimento: 'Marco Rossi',
    materia: 'Matematica',
    tipo: 'nuovo_materiale',
    titolo: 'Nuovo piano personalizzato pubblicato',
    messaggio:
      'La Prof.ssa Elena Bianchi ha condiviso lo schema passo-passo sulle equivalenze con il metro.',
    dataOra: 'Ieri, 15:10',
    letta: true,
  },
  {
    id: 'not-3',
    destinatarioRuolo: 'docente',
    studenteRiferimento: 'Marco Rossi',
    materia: 'Scienze',
    tipo: 'comunicazione',
    titolo: 'Verifica completata con supporti compensativi',
    messaggio:
      'Marco Rossi ha completato il quiz di Scienze utilizzando la sintesi vocale sincronizzata.',
    dataOra: 'Oggi, 09:41',
    letta: false,
  },
];

function normalizzaTesto(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:!?()«»"’']/g, '');
}

function calcolaDistanzaLevenshtein(a: string, b: string): number {
  const righe = a.length + 1;
  const colonne = b.length + 1;
  const matrice: number[][] = Array.from({ length: righe }, () => Array(colonne).fill(0));

  for (let i = 0; i < righe; i += 1) matrice[i][0] = i;
  for (let j = 0; j < colonne; j += 1) matrice[0][j] = j;

  for (let i = 1; i < righe; i += 1) {
    for (let j = 1; j < colonne; j += 1) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      matrice[i][j] = Math.min(
        matrice[i - 1][j] + 1,
        matrice[i][j - 1] + 1,
        matrice[i - 1][j - 1] + costo
      );
    }
  }

  return matrice[a.length][b.length];
}

const DidatticaContext = createContext<DidatticaContextType | undefined>(undefined);

export function DidatticaProvider({ children }: { children: ReactNode }) {
  const [gruppiClasse, setGruppiClasse] = useState<GruppoClasse[]>(GRUPPI_INIZIALI);
  const [materiali, setMateriali] = useState<MaterialeDidattico[]>(MATERIALI_INIZIALI);
  const [domandeQuiz, setDomandeQuiz] = useState<DomandaQuiz[]>(DOMANDE_QUIZ_INIZIALI);
  const [storicoTentativi, setStoricoTentativi] = useState<TentativoQuiz[]>(TENTATIVI_INIZIALI);
  const [erroriConsecutiviPerMateria, setErroriConsecutiviPerMateria] = useState<
    Record<string, number>
  >({});
  const [puntiXp, setPuntiXp] = useState<number>(240);
  const [badgeSbloccati, setBadgeSbloccati] = useState<string[]>([
    'Primo Quiz Completato',
    'Costanza Settimanale',
  ]);
  const [obiettivoClasse, setObiettivoClasse] = useState<ObiettivoClasse>({
    classe: '2A',
    titolo: 'Sfida Cooperativa 2A: 1.000 XP di gruppo',
    puntiAttuali: 780,
    puntiObiettivo: 1000,
  });
  const [stanzeChat] = useState<StanzaChatDidattica[]>(STANZE_CHAT_INIZIALI);
  const [messaggiChat, setMessaggiChat] = useState<MessaggioChat[]>(MESSAGGI_CHAT_INIZIALI);
  const [notifiche, setNotifiche] = useState<NotificaDidattica[]>(NOTIFICHE_INIZIALI);

  const creaGruppoClasse = (istitutoId: string, nome: string, materia: string) => {
    const nomePulito = nome.trim().toUpperCase();
    const materiaPulita = materia.trim();
    if (!nomePulito || !materiaPulita) return;

    const esisteGia = gruppiClasse.some(
      (g) =>
        g.istitutoId === istitutoId &&
        g.nome.toUpperCase() === nomePulito &&
        g.materia.toLowerCase() === materiaPulita.toLowerCase()
    );
    if (esisteGia) return;

    const nuovoGruppo: GruppoClasse = {
      id: `grp-${Date.now()}`,
      istitutoId,
      nome: nomePulito,
      materia: materiaPulita,
      studentiAbilitati: [],
    };

    setGruppiClasse((prev) => [...prev, nuovoGruppo]);
  };

  const aggiungiStudenteAClasse = (gruppoId: string, nomeStudente: string) => {
    const studentePulito = nomeStudente.trim();
    if (!studentePulito) return;

    setGruppiClasse((prev) =>
      prev.map((gruppo) => {
        if (gruppo.id !== gruppoId) return gruppo;
        if (gruppo.studentiAbilitati.includes(studentePulito)) return gruppo;
        return {
          ...gruppo,
          studentiAbilitati: [...gruppo.studentiAbilitati, studentePulito],
        };
      })
    );
  };

  const estraiParoleChiaveIA = (testo: string): string[] => {
    const parole = testo
      .toLowerCase()
      .replace(/[.,;:!?()«»"’']/g, ' ')
      .split(/\s+/)
      .filter((parola) => parola.length >= 5 && !STOPWORDS_IT.has(parola));

    const frequenze = new Map<string, number>();
    for (const parola of parole) {
      frequenze.set(parola, (frequenze.get(parola) ?? 0) + 1);
    }

    const ordinate = Array.from(frequenze.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([parola]) => parola.charAt(0).toUpperCase() + parola.slice(1));

    return ordinate.length > 0 ? ordinate : ['Concetto chiave'];
  };

  const semplificaTestoConIA = (testoOriginale: string): string => {
    const testoPulito = testoOriginale.trim();
    if (!testoPulito) return '';

    const semplificato = testoPulito
      .replace(/mediante il quale/gi, 'con cui')
      .replace(/a partire da/gi, 'usando')
      .replace(/si dicono equivalenti quando rappresentano/gi, 'sono equivalenti se indicano')
      .replace(/;\s*/g, '. ')
      .replace(/,\s+(e|ma|quindi|perciò)\s+/gi, '. ');

    const frasi = semplificato
      .split(/\.\s+/)
      .map((frase) => frase.trim())
      .filter(Boolean)
      .map((frase) => {
        const conInizialeMaiuscola = frase.charAt(0).toUpperCase() + frase.slice(1);
        return conInizialeMaiuscola.endsWith('.')
          ? conInizialeMaiuscola
          : `${conInizialeMaiuscola}.`;
      });

    return frasi.join(' ');
  };

  const pubblicaMateriale = (dati: NuovoMaterialeInput) => {
    const titoloPulito = dati.titolo.trim();
    const contenutoPulito = dati.contenuto.trim();
    if (!titoloPulito || !contenutoPulito) return;

    const paroleChiaveFinali =
      dati.paroleChiave && dati.paroleChiave.length > 0
        ? dati.paroleChiave
        : estraiParoleChiaveIA(contenutoPulito);

    const nuovoMateriale: MaterialeDidattico = {
      id: `mat-${Date.now()}`,
      istitutoId: dati.istitutoId,
      autoreId: dati.autoreId,
      autoreNome: dati.autoreNome,
      materia: dati.materia,
      titolo: titoloPulito,
      contenuto: contenutoPulito,
      contenutoSemplificato: dati.contenutoSemplificato?.trim() || undefined,
      paroleChiave: paroleChiaveFinali,
      visibilita: dati.visibilita,
      destinatarioSpecifica: dati.destinatarioSpecifica?.trim() || undefined,
      pubblico: dati.pubblico,
      consigliatoDalDocente: false,
      likes: 0,
      piaciutoDaMe: false,
    };

    setMateriali((prev) => [nuovoMateriale, ...prev]);
  };

  const attivaLikeMateriale = (materialeId: string) => {
    setMateriali((prev) =>
      prev.map((mat) => {
        if (mat.id !== materialeId) return mat;
        const nuovoStato = !mat.piaciutoDaMe;
        return {
          ...mat,
          piaciutoDaMe: nuovoStato,
          likes: nuovoStato ? mat.likes + 1 : Math.max(0, mat.likes - 1),
        };
      })
    );
  };

  const attivaConsigliatoDocente = (materialeId: string) => {
    setMateriali((prev) =>
      prev.map((mat) =>
        mat.id === materialeId
          ? { ...mat, consigliatoDalDocente: !mat.consigliatoDalDocente }
          : mat
      )
    );
  };

  const applicaSemplificazioneAMateriale = (materialeId: string) => {
    setMateriali((prev) =>
      prev.map((mat) => {
        if (mat.id !== materialeId) return mat;
        return {
          ...mat,
          contenutoSemplificato: semplificaTestoConIA(mat.contenuto),
          paroleChiave: estraiParoleChiaveIA(mat.contenuto),
        };
      })
    );
  };

  const aggiungiDomandaQuiz = (dati: NuovaDomandaQuizInput) => {
    const testoPulito = dati.testo.trim();
    if (!testoPulito) return;

    const nuovaDomanda: DomandaQuiz = {
      id: `quiz-${Date.now()}`,
      materia: dati.materia,
      tipo: dati.tipo,
      testo: testoPulito,
      opzioni: dati.tipo === 'chiusa' ? dati.opzioni ?? [] : undefined,
      indiceCorretto: dati.tipo === 'chiusa' ? dati.indiceCorretto ?? 0 : undefined,
      rispostaAttesa: dati.tipo === 'aperta' ? dati.rispostaAttesa?.trim() : undefined,
      valoreNumerico: dati.tipo === 'numerica' ? dati.valoreNumerico : undefined,
      spiegazione: dati.spiegazione.trim() || 'Verifica il concetto nella scheda di studio.',
      tolleranzaOrtografica: dati.tolleranzaOrtografica,
    };

    setDomandeQuiz((prev) => [...prev, nuovaDomanda]);
  };

  const valutaRispostaQuiz = (
    domandaId: string,
    rispostaUtente: string
  ): EsitoValutazioneQuiz => {
    const domanda = domandeQuiz.find((d) => d.id === domandaId);
    if (!domanda) {
      return { corretta: false, correttaConTolleranza: false, spiegazione: '' };
    }

    if (domanda.tipo === 'chiusa') {
      const indiceScelto = Number(rispostaUtente);
      const corretta =
        !Number.isNaN(indiceScelto) && indiceScelto === (domanda.indiceCorretto ?? 0);
      return {
        corretta,
        correttaConTolleranza: false,
        spiegazione: domanda.spiegazione,
      };
    }

    if (domanda.tipo === 'numerica') {
      const atteso =
        typeof domanda.valoreNumerico === 'number'
          ? domanda.valoreNumerico
          : Number((domanda.rispostaAttesa ?? '').trim().replace(',', '.'));
      const inserito = Number(rispostaUtente.trim().replace(',', '.'));
      const corretta =
        rispostaUtente.trim().length > 0 &&
        !Number.isNaN(atteso) &&
        !Number.isNaN(inserito) &&
        Math.abs(atteso - inserito) < 0.0001;

      return {
        corretta,
        correttaConTolleranza: false,
        spiegazione: domanda.spiegazione,
      };
    }

    const attesoNorm = normalizzaTesto(domanda.rispostaAttesa ?? '');
    const inseritoNorm = normalizzaTesto(rispostaUtente);

    if (!inseritoNorm) {
      return {
        corretta: false,
        correttaConTolleranza: false,
        spiegazione: domanda.spiegazione,
      };
    }

    if (inseritoNorm === attesoNorm) {
      return {
        corretta: true,
        correttaConTolleranza: false,
        spiegazione: domanda.spiegazione,
      };
    }

    if (domanda.tolleranzaOrtografica && attesoNorm.length >= 4) {
      const soglia = attesoNorm.length >= 7 ? 2 : 1;
      const distanza = calcolaDistanzaLevenshtein(inseritoNorm, attesoNorm);
      if (distanza <= soglia) {
        return {
          corretta: true,
          correttaConTolleranza: true,
          spiegazione: domanda.spiegazione,
        };
      }
    }

    return {
      corretta: false,
      correttaConTolleranza: false,
      spiegazione: domanda.spiegazione,
    };
  };

  const registraTentativoQuiz = (dati: {
    studenteNome: string;
    materia: string;
    domandaId: string;
    modalita: ModalitaQuiz;
    corretta: boolean;
    correttaConTolleranza: boolean;
  }): { allertaAttivata: boolean } => {
    const ora = new Date().toLocaleTimeString('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const nuovoTentativo: TentativoQuiz = {
      id: `tent-${Date.now()}`,
      studenteNome: dati.studenteNome,
      materia: dati.materia,
      domandaId: dati.domandaId,
      modalita: dati.modalita,
      corretta: dati.corretta,
      correttaConTolleranza: dati.correttaConTolleranza,
      dataOra: `Oggi, ${ora}`,
    };

    setStoricoTentativi((prev) => [nuovoTentativo, ...prev]);

    if (dati.modalita !== 'verifica') {
      return { allertaAttivata: false };
    }

    const attuali = erroriConsecutiviPerMateria[dati.materia] ?? 0;
    const aggiornati = dati.corretta ? 0 : attuali + 1;

    setErroriConsecutiviPerMateria((prev) => ({
      ...prev,
      [dati.materia]: aggiornati,
    }));

    const allertaAttivata = !dati.corretta && aggiornati >= SOGLIA_ERRORI_CONSECUTIVI;

    if (allertaAttivata) {
      const nuovaNotifica: NotificaDidattica = {
        id: `not-${Date.now()}-err`,
        destinatarioRuolo: 'docente',
        studenteRiferimento: dati.studenteNome,
        materia: dati.materia,
        tipo: 'allerta_errori',
        titolo: `Supporto consigliato in ${dati.materia}`,
        messaggio: `${dati.studenteNome} ha commesso ${aggiornati} errori consecutivi in ${dati.materia} durante la verifica.`,
        dataOra: `Oggi, ${ora}`,
        letta: false,
      };
      setNotifiche((prev) => [nuovaNotifica, ...prev]);
    }

    return { allertaAttivata };
  };

  const verificaAllertaErrori = (materia: string): boolean => {
    return (erroriConsecutiviPerMateria[materia] ?? 0) >= SOGLIA_ERRORI_CONSECUTIVI;
  };

  const generaDomandeDaMaterialeIA = (materialeId: string): DomandaQuiz[] => {
    const materiale = materiali.find((m) => m.id === materialeId);
    if (!materiale) return [];

    const paroleChiave =
      materiale.paroleChiave.length > 0
        ? materiale.paroleChiave
        : estraiParoleChiaveIA(materiale.contenuto);

    const concettoPrincipale = paroleChiave[0];
    const fraseGuida = (materiale.contenutoSemplificato ?? materiale.contenuto)
      .split(/\.\s+/)[0]
      .trim();

    const baseId = Date.now();
    const domandaChiusa: DomandaQuiz = {
      id: `quiz-ia-${baseId}-1`,
      materia: materiale.materia,
      tipo: 'chiusa',
      testo: `Nella scheda "${materiale.titolo}", quale tra questi è un concetto chiave centrale?`,
      opzioni: [
        concettoPrincipale,
        'Nessuno dei concetti indicati nella scheda',
        'Un elemento estraneo all’argomento',
      ],
      indiceCorretto: 0,
      spiegazione: `Riferimento dalla scheda: ${fraseGuida}.`,
      tolleranzaOrtografica: false,
    };

    const domandaAperta: DomandaQuiz = {
      id: `quiz-ia-${baseId}-2`,
      materia: materiale.materia,
      tipo: 'aperta',
      testo: `Scrivi la parola chiave principale affrontata nella scheda "${materiale.titolo}":`,
      rispostaAttesa: concettoPrincipale,
      spiegazione: `La parola chiave attesa è "${concettoPrincipale}" (${fraseGuida}).`,
      tolleranzaOrtografica: true,
    };

    setDomandeQuiz((prev) => [...prev, domandaChiusa, domandaAperta]);
    return [domandaChiusa, domandaAperta];
  };

  const assegnaXp = (punti: number, nuovoBadge?: string) => {
    const incremento = Math.max(0, Math.round(punti));
    if (incremento > 0) {
      setPuntiXp((prev) => prev + incremento);
      setObiettivoClasse((prev) => ({
        ...prev,
        puntiAttuali: Math.min(prev.puntiObiettivo, prev.puntiAttuali + incremento),
      }));
    }

    const badgePulito = nuovoBadge?.trim();
    if (badgePulito) {
      setBadgeSbloccati((prev) => (prev.includes(badgePulito) ? prev : [...prev, badgePulito]));
    }
  };

  const inviaMessaggioChat = (
    stanzaId: string,
    autore: string,
    ruolo: RuoloUtente,
    testo: string
  ) => {
    const testoPulito = testo.trim();
    if (!testoPulito) return;

    const ora = new Date().toLocaleTimeString('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const nuovoMessaggio: MessaggioChat = {
      id: `msg-${Date.now()}`,
      stanzaId,
      autore,
      ruolo,
      testo: testoPulito,
      orario: ora,
    };

    setMessaggiChat((prev) => [...prev, nuovoMessaggio]);
  };

  const inviaNotifica = (dati: Omit<NotificaDidattica, 'id' | 'dataOra' | 'letta'>) => {
    const titoloPulito = dati.titolo.trim();
    const messaggioPulito = dati.messaggio.trim();
    if (!titoloPulito || !messaggioPulito) return;

    const ora = new Date().toLocaleTimeString('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const nuovaNotifica: NotificaDidattica = {
      id: `not-${Date.now()}`,
      destinatarioRuolo: dati.destinatarioRuolo,
      studenteRiferimento: dati.studenteRiferimento?.trim() || undefined,
      materia: dati.materia?.trim() || undefined,
      tipo: dati.tipo,
      titolo: titoloPulito,
      messaggio: messaggioPulito,
      dataOra: `Oggi, ${ora}`,
      letta: false,
    };

    setNotifiche((prev) => [nuovaNotifica, ...prev]);
  };

  const segnaNotificaLetta = (notificaId: string) => {
    setNotifiche((prev) =>
      prev.map((notifica) =>
        notifica.id === notificaId ? { ...notifica, letta: true } : notifica
      )
    );
  };

  const segnaTutteNotificheLette = (ruolo?: 'docente' | 'famiglia') => {
    setNotifiche((prev) =>
      prev.map((notifica) => {
        if (
          !ruolo ||
          notifica.destinatarioRuolo === ruolo ||
          notifica.destinatarioRuolo === 'tutti'
        ) {
          return { ...notifica, letta: true };
        }
        return notifica;
      })
    );
  };

  return (
    <DidatticaContext.Provider
      value={{
        gruppiClasse,
        materiali,
        domandeQuiz,
        storicoTentativi,
        erroriConsecutiviPerMateria,
        puntiXp,
        badgeSbloccati,
        obiettivoClasse,
        stanzeChat,
        messaggiChat,
        notifiche,
        creaGruppoClasse,
        aggiungiStudenteAClasse,
        pubblicaMateriale,
        attivaLikeMateriale,
        attivaConsigliatoDocente,
        semplificaTestoConIA,
        estraiParoleChiaveIA,
        applicaSemplificazioneAMateriale,
        aggiungiDomandaQuiz,
        valutaRispostaQuiz,
        registraTentativoQuiz,
        verificaAllertaErrori,
        generaDomandeDaMaterialeIA,
        assegnaXp,
        inviaMessaggioChat,
        inviaNotifica,
        segnaNotificaLetta,
        segnaTutteNotificheLette,
      }}
    >
      {children}
    </DidatticaContext.Provider>
  );
}

export function useDidattica() {
  const ctx = useContext(DidatticaContext);
  if (!ctx) throw new Error('useDidattica deve essere usato dentro DidatticaProvider');
  return ctx;
}