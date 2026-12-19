import { createContext, useContext, useEffect, useMemo, useState } from 'react';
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
  isBozza?: boolean;
}

export type ModificaMaterialeInput = Partial<
  Pick<
    MaterialeDidattico,
    | 'titolo'
    | 'materia'
    | 'contenuto'
    | 'contenutoSemplificato'
    | 'paroleChiave'
    | 'visibilita'
    | 'destinatarioSpecifica'
    | 'pubblico'
    | 'isBozza'
  >
>;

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
  materialeRiferimentoId?: string;
}

export type ModificaDomandaQuizInput = Partial<NuovaDomandaQuizInput>;

export interface EsitoValutazioneQuiz {
  corretta: boolean;
  correttaConTolleranza: boolean;
  spiegazione: string;
}

export interface OpzioniValutazioneQuiz {
  tolleranzaOrtograficaAttiva?: boolean;
}

export type ModalitaQuiz = 'verifica' | 'ripasso';

export interface TentativoQuiz {
  id: string;
  istitutoId?: string;
  studenteNome: string;
  materia: string;
  domandaId: string;
  modalita: ModalitaQuiz;
  corretta: boolean;
  correttaConTolleranza: boolean;
  dataOra: string;
}

export interface ObiettivoClasse {
  istitutoId?: string;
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
  studentiAbilitati: string[];
}

export type TipoNotifica =
  | 'allerta_errori'
  | 'traguardo_raggiunto'
  | 'nuovo_materiale'
  | 'suggerimento_ripasso'
  | 'comunicazione';

export interface NotificaDidattica {
  id: string;
  destinatarioRuolo: 'docente' | 'famiglia' | 'tutti';
  istitutoId?: string;
  studenteRiferimento?: string;
  materia?: string;
  tipo: TipoNotifica;
  titolo: string;
  messaggio: string;
  dataOra: string;
  letta: boolean;
  presaVisioneDataOra?: string;
}

export interface AllertaStudente {
  studenteNome: string;
  materia: string;
  erroriConsecutivi: number;
}

export interface OpzioniAssegnaXp {
  studenteNome?: string;
  istitutoId?: string;
  classe?: string;
  domandaId?: string;
}

interface StatoDidattica {
  gruppiClasse: GruppoClasse[];
  materiali: MaterialeDidattico[];
  domandeQuiz: DomandaQuiz[];
  storicoTentativi: TentativoQuiz[];
  erroriConsecutiviPerStudenteMateria: Record<string, Record<string, number>>;
  nomiStudentiTracciati: Record<string, string>;
  puntiXpPerStudente: Record<string, number>;
  badgePerStudente: Record<string, string[]>;
  domandeSuperatePerStudente: Record<string, string[]>;
  obiettiviClasse: ObiettivoClasse[];
  stanzeChat: StanzaChatDidattica[];
  messaggiChat: MessaggioChat[];
  notifiche: NotificaDidattica[];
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
  obiettiviClasse: ObiettivoClasse[];
  stanzeChat: StanzaChatDidattica[];
  messaggiChat: MessaggioChat[];
  notifiche: NotificaDidattica[];
  creaGruppoClasse: (istitutoId: string, nome: string, materia: string) => void;
  eliminaGruppoClasse: (gruppoId: string) => void;
  aggiungiStudenteAClasse: (gruppoId: string, nomeStudente: string, isDsa?: boolean) => void;
  rimuoviStudenteDaClasse: (gruppoId: string, nomeStudente: string) => void;
  impostaStudenteDsa: (gruppoId: string, nomeStudente: string, isDsa: boolean) => void;
  haObiettivoCooperativo: (istitutoId: string, classe: string) => boolean;
  pubblicaMateriale: (dati: NuovoMaterialeInput) => void;
  modificaMateriale: (materialeId: string, modifiche: ModificaMaterialeInput) => void;
  pubblicaDaArchivioPersonale: (
    materialeId: string,
    opzioni?: {
      visibilita?: LivelloVisibilitaMateriale;
      destinatarioSpecifica?: string;
      pubblico?: boolean;
    }
  ) => void;
  eliminaMateriale: (materialeId: string) => void;
  attivaLikeMateriale: (materialeId: string, utenteId?: string) => void;
  attivaConsigliatoDocente: (materialeId: string) => void;
  semplificaTestoConIA: (testoOriginale: string) => string;
  estraiParoleChiaveIA: (testo: string) => string[];
  applicaSemplificazioneAMateriale: (materialeId: string) => void;
  aggiungiDomandaQuiz: (dati: NuovaDomandaQuizInput) => void;
  modificaDomandaQuiz: (domandaId: string, modifiche: ModificaDomandaQuizInput) => void;
  eliminaDomandaQuiz: (domandaId: string) => void;
  valutaRispostaQuiz: (
    domandaId: string,
    rispostaUtente: string,
    opzioni?: OpzioniValutazioneQuiz
  ) => EsitoValutazioneQuiz;
  registraTentativoQuiz: (dati: {
    studenteNome: string;
    materia: string;
    domandaId: string;
    modalita: ModalitaQuiz;
    corretta: boolean;
    correttaConTolleranza: boolean;
    istitutoId?: string;
  }) => { allertaAttivata: boolean };
  verificaAllertaErrori: (materia: string, studenteNome?: string) => boolean;
  ottieniErroriStudente: (studenteNome: string) => Record<string, number>;
  ottieniStudentiConAllerta: (istitutoId?: string) => AllertaStudente[];
  generaDomandeDaMaterialeIA: (materialeId: string) => DomandaQuiz[];
  ottieniXpStudente: (studenteNome: string) => number;
  ottieniBadgeStudente: (studenteNome: string) => string[];
  ottieniObiettivoClasse: (istitutoId: string, classe: string) => ObiettivoClasse | null;
  haSuperatoDomanda: (domandaId: string, studenteNome?: string) => boolean;
  assegnaXp: (
    punti: number,
    nuovoBadge?: string,
    opzioni?: OpzioniAssegnaXp
  ) => { xpAssegnati: number; badgeSbloccato: boolean };
  aggiornaPartecipanteStanzaChat: (
    stanzaId: string,
    nomeStudente: string,
    azione: 'aggiungi' | 'rimuovi'
  ) => void;
  inviaMessaggioChat: (
    stanzaId: string,
    autore: string,
    ruolo: RuoloUtente,
    testo: string
  ) => void;
  inviaNotifica: (dati: Omit<NotificaDidattica, 'id' | 'dataOra' | 'letta'>) => void;
  inviaSuggerimentoRipasso: (dati: {
    studenteNome: string;
    materia: string;
    titolo?: string;
    messaggio: string;
    istitutoId?: string;
  }) => void;
  segnaNotificaLetta: (notificaId: string) => void;
  confermaPresaVisione: (notificaId: string) => void;
  segnaTutteNotificheLette: (
    ruolo?: 'docente' | 'famiglia',
    studenteRiferimento?: string,
    istitutoId?: string
  ) => void;
}

const CHIAVE_STORAGE_DIDATTICA = 'lumedu_didattica_v1';
const SOGLIA_ERRORI_CONSECUTIVI = 2;
const STUDENTE_RIFERIMENTO_DEFAULT = 'Marco Rossi';
const ID_STUDENTE_DEFAULT = 'stu-marco';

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
    studentiDsa: ['Marco Rossi', 'Sara Neri'],
  },
  {
    id: 'grp-2a-mate',
    istitutoId: 'ist-salvemini',
    nome: '2A',
    materia: 'Matematica',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri'],
    studentiDsa: ['Marco Rossi', 'Sara Neri'],
  },
  {
    id: 'grp-1b-info',
    istitutoId: 'ist-panetti',
    nome: '1B',
    materia: 'Informatica',
    studentiAbilitati: ['Giulia Rossi', 'Davide Blu'],
    studentiDsa: ['Giulia Rossi'],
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
    isBozza: false,
    consigliatoDalDocente: true,
    likes: 18,
    piaciutoDaMe: false,
    piaciutiDaUtenti: [],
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
    isBozza: false,
    consigliatoDalDocente: true,
    likes: 14,
    piaciutoDaMe: true,
    piaciutiDaUtenti: [ID_STUDENTE_DEFAULT],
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
    isBozza: false,
    consigliatoDalDocente: false,
    likes: 0,
    piaciutoDaMe: false,
    piaciutiDaUtenti: [],
  },
  {
    id: 'mat-bozza-respirazione-4',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-1',
    autoreNome: 'Prof.ssa Elena Bianchi',
    materia: 'Scienze',
    titolo: 'Respirazione Cellulare — Bozza Personale',
    contenuto:
      'La respirazione cellulare permette alle cellule di ricavare energia utilizzabile dalla scomposizione controllata del glucosio in presenza di ossigeno.',
    paroleChiave: ['Glucosio', 'Ossigeno', 'Energia', 'Cellule'],
    visibilita: 'singola_classe',
    destinatarioSpecifica: '2A',
    pubblico: false,
    isBozza: true,
    dataAggiornamento: 'Ieri, 18:10',
    consigliatoDalDocente: false,
    likes: 0,
    piaciutoDaMe: false,
    piaciutiDaUtenti: [],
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
    istitutoId: 'ist-salvemini',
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
    istitutoId: 'ist-salvemini',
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
    studentiAbilitati: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
  },
  {
    id: 'stanza-mate-2a',
    istitutoId: 'ist-salvemini',
    classe: '2A',
    materia: 'Matematica',
    nomeStanza: 'Classe 2A — Matematica',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri'],
  },
  {
    id: 'stanza-info-1b',
    istitutoId: 'ist-panetti',
    classe: '1B',
    materia: 'Informatica',
    nomeStanza: 'Classe 1B — Informatica',
    studentiAbilitati: ['Giulia Rossi', 'Davide Blu'],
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
    istitutoId: 'ist-salvemini',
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
    istitutoId: 'ist-salvemini',
    studenteRiferimento: 'Marco Rossi',
    materia: 'Matematica',
    tipo: 'nuovo_materiale',
    titolo: 'Nuovo piano personalizzato pubblicato',
    messaggio:
      'La Prof.ssa Elena Bianchi ha condiviso lo schema passo-passo sulle equivalenze con il metro.',
    dataOra: 'Ieri, 15:10',
    letta: true,
    presaVisioneDataOra: 'Ieri, 17:05',
  },
  {
    id: 'not-3',
    destinatarioRuolo: 'docente',
    istitutoId: 'ist-salvemini',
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

const OBIETTIVO_DEFAULT: ObiettivoClasse = {
  istitutoId: 'ist-salvemini',
  classe: '2A',
  titolo: 'Sfida Cooperativa 2A: 1.000 XP di gruppo',
  puntiAttuali: 780,
  puntiObiettivo: 1000,
};

function normalizzaTesto(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:!?()«»"’']/g, '')
    .replace(/\s+/g, ' ');
}

function generaId(prefisso: string): string {
  return `${prefisso}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function formattaOraCorrente(): string {
  return new Date().toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formattaDataOraCorrente(): string {
  return `Oggi, ${formattaOraCorrente()}`;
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

function contaStudentiDsaUnici(
  gruppi: GruppoClasse[],
  istitutoId: string,
  classe: string
): number {
  const setDsa = new Set<string>();
  const classeUpper = classe.trim().toUpperCase();

  for (const gruppo of gruppi) {
    if (gruppo.istitutoId === istitutoId && gruppo.nome.toUpperCase() === classeUpper) {
      for (const nome of gruppo.studentiDsa ?? []) {
        const norm = normalizzaTesto(nome);
        if (norm) setDsa.add(norm);
      }
    }
  }

  return setDsa.size;
}

function trovaIstitutoStudente(
  gruppi: GruppoClasse[],
  studenteNorm: string,
  materia?: string
): string | undefined {
  if (materia) {
    const matchConMateria = gruppi.find(
      (g) =>
        normalizzaTesto(g.materia) === normalizzaTesto(materia) &&
        g.studentiAbilitati.some((n) => normalizzaTesto(n) === studenteNorm)
    );
    if (matchConMateria) return matchConMateria.istitutoId;
  }

  return gruppi.find((g) =>
    g.studentiAbilitati.some((n) => normalizzaTesto(n) === studenteNorm)
  )?.istitutoId;
}

function sincronizzaObiettivoClasse(
  obiettivi: ObiettivoClasse[],
  gruppi: GruppoClasse[],
  istitutoId: string,
  classe: string
): ObiettivoClasse[] {
  const classeUpper = classe.trim().toUpperCase();
  const haAlmenoDueDsa = contaStudentiDsaUnici(gruppi, istitutoId, classeUpper) >= 2;
  if (!haAlmenoDueDsa) return obiettivi;

  const esiste = obiettivi.some(
    (obj) =>
      (obj.istitutoId ?? 'ist-salvemini') === istitutoId &&
      obj.classe.toUpperCase() === classeUpper
  );
  if (esiste) return obiettivi;

  return [
    ...obiettivi,
    {
      istitutoId,
      classe: classeUpper,
      titolo: `Sfida Cooperativa ${classeUpper}: 1.000 XP di gruppo`,
      puntiAttuali: 0,
      puntiObiettivo: 1000,
    },
  ];
}

function creaStatoIniziale(): StatoDidattica {
  const chiaveMarco = normalizzaTesto('Marco Rossi');
  const chiaveSara = normalizzaTesto('Sara Neri');
  const chiaveLuca = normalizzaTesto('Luca Verdi');
  const chiaveGiulia = normalizzaTesto('Giulia Rossi');

  return {
    gruppiClasse: GRUPPI_INIZIALI,
    materiali: MATERIALI_INIZIALI,
    domandeQuiz: DOMANDE_QUIZ_INIZIALI,
    storicoTentativi: TENTATIVI_INIZIALI,
    erroriConsecutiviPerStudenteMateria: {},
    nomiStudentiTracciati: {
      [chiaveMarco]: 'Marco Rossi',
      [chiaveSara]: 'Sara Neri',
      [chiaveLuca]: 'Luca Verdi',
      [chiaveGiulia]: 'Giulia Rossi',
    },
    puntiXpPerStudente: {
      [chiaveMarco]: 240,
      [chiaveSara]: 180,
      [chiaveLuca]: 90,
      [chiaveGiulia]: 120,
    },
    badgePerStudente: {
      [chiaveMarco]: ['Primo Quiz Completato', 'Costanza Settimanale'],
      [chiaveSara]: ['Primo Quiz Completato'],
      [chiaveGiulia]: ['Primo Quiz Completato'],
    },
    domandeSuperatePerStudente: {},
    obiettiviClasse: [OBIETTIVO_DEFAULT],
    stanzeChat: STANZE_CHAT_INIZIALI,
    messaggiChat: MESSAGGI_CHAT_INIZIALI,
    notifiche: NOTIFICHE_INIZIALI,
  };
}

function isRecord(valore: unknown): valore is Record<string, unknown> {
  return typeof valore === 'object' && valore !== null && !Array.isArray(valore);
}

function caricaStatoDidattica(): StatoDidattica {
  const base = creaStatoIniziale();
  if (typeof window === 'undefined') return base;

  try {
    const raw = window.localStorage.getItem(CHIAVE_STORAGE_DIDATTICA);
    if (!raw) return base;

    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return base;

    const stanzeSalvate = Array.isArray(parsed.stanzeChat)
      ? (parsed.stanzeChat as StanzaChatDidattica[]).map((stanza) => ({
          ...stanza,
          studentiAbilitati: Array.isArray(stanza.studentiAbilitati)
            ? stanza.studentiAbilitati
            : [],
        }))
      : base.stanzeChat;

    const gruppiSalvati = Array.isArray(parsed.gruppiClasse)
      ? (parsed.gruppiClasse as GruppoClasse[]).map((gruppo) => ({
          ...gruppo,
          studentiAbilitati: Array.isArray(gruppo.studentiAbilitati)
            ? gruppo.studentiAbilitati
            : [],
          studentiDsa: Array.isArray(gruppo.studentiDsa) ? gruppo.studentiDsa : [],
        }))
      : base.gruppiClasse;

    const materialiSalvati = Array.isArray(parsed.materiali)
      ? (parsed.materiali as MaterialeDidattico[]).map((mat) => ({
          ...mat,
          paroleChiave: Array.isArray(mat.paroleChiave) ? mat.paroleChiave : [],
          piaciutiDaUtenti: Array.isArray(mat.piaciutiDaUtenti)
            ? mat.piaciutiDaUtenti
            : mat.piaciutoDaMe
              ? [ID_STUDENTE_DEFAULT]
              : [],
        }))
      : base.materiali;

    let obiettiviSalvati: ObiettivoClasse[] =
      Array.isArray(parsed.obiettiviClasse) && parsed.obiettiviClasse.length > 0
        ? (parsed.obiettiviClasse as ObiettivoClasse[])
        : base.obiettiviClasse;

    for (const gruppo of gruppiSalvati) {
      obiettiviSalvati = sincronizzaObiettivoClasse(
        obiettiviSalvati,
        gruppiSalvati,
        gruppo.istitutoId,
        gruppo.nome
      );
    }

    return {
      gruppiClasse: gruppiSalvati,
      materiali: materialiSalvati,
      domandeQuiz: Array.isArray(parsed.domandeQuiz)
        ? (parsed.domandeQuiz as DomandaQuiz[])
        : base.domandeQuiz,
      storicoTentativi: Array.isArray(parsed.storicoTentativi)
        ? (parsed.storicoTentativi as TentativoQuiz[])
        : base.storicoTentativi,
      erroriConsecutiviPerStudenteMateria: isRecord(parsed.erroriConsecutiviPerStudenteMateria)
        ? (parsed.erroriConsecutiviPerStudenteMateria as Record<
            string,
            Record<string, number>
          >)
        : base.erroriConsecutiviPerStudenteMateria,
      nomiStudentiTracciati: isRecord(parsed.nomiStudentiTracciati)
        ? (parsed.nomiStudentiTracciati as Record<string, string>)
        : base.nomiStudentiTracciati,
      puntiXpPerStudente: isRecord(parsed.puntiXpPerStudente)
        ? (parsed.puntiXpPerStudente as Record<string, number>)
        : base.puntiXpPerStudente,
      badgePerStudente: isRecord(parsed.badgePerStudente)
        ? (parsed.badgePerStudente as Record<string, string[]>)
        : base.badgePerStudente,
      domandeSuperatePerStudente: isRecord(parsed.domandeSuperatePerStudente)
        ? (parsed.domandeSuperatePerStudente as Record<string, string[]>)
        : base.domandeSuperatePerStudente,
      obiettiviClasse: obiettiviSalvati,
      stanzeChat: stanzeSalvate,
      messaggiChat: Array.isArray(parsed.messaggiChat)
        ? (parsed.messaggiChat as MessaggioChat[])
        : base.messaggiChat,
      notifiche: Array.isArray(parsed.notifiche)
        ? (parsed.notifiche as NotificaDidattica[])
        : base.notifiche,
    };
  } catch {
    return base;
  }
}

const DidatticaContext = createContext<DidatticaContextType | undefined>(undefined);

export function DidatticaProvider({ children }: { children: ReactNode }) {
  const [stato, setStato] = useState<StatoDidattica>(caricaStatoDidattica);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CHIAVE_STORAGE_DIDATTICA, JSON.stringify(stato));
    } catch {
      // Ignora eventuali limiti di quota dello storage del browser
    }
  }, [stato]);

  const chiaveDefault = normalizzaTesto(STUDENTE_RIFERIMENTO_DEFAULT);

  const puntiXp = stato.puntiXpPerStudente[chiaveDefault] ?? 0;
  const badgeSbloccati = stato.badgePerStudente[chiaveDefault] ?? [];
  const obiettivoClasse = stato.obiettiviClasse[0] ?? OBIETTIVO_DEFAULT;

  const erroriConsecutiviPerMateria = useMemo(() => {
    const aggregato: Record<string, number> = {};
    for (const mappaMaterie of Object.values(stato.erroriConsecutiviPerStudenteMateria)) {
      for (const [materia, count] of Object.entries(mappaMaterie)) {
        if ((aggregato[materia] ?? 0) < count) {
          aggregato[materia] = count;
        }
      }
    }
    return aggregato;
  }, [stato.erroriConsecutiviPerStudenteMateria]);

  const haObiettivoCooperativo = (istitutoId: string, classe: string): boolean => {
    return contaStudentiDsaUnici(stato.gruppiClasse, istitutoId, classe) >= 2;
  };

  const creaGruppoClasse = (istitutoId: string, nome: string, materia: string) => {
    const nomePulito = nome.trim().toUpperCase();
    const materiaPulita = materia.trim();
    if (!nomePulito || !materiaPulita) return;

    const materiaNorm = normalizzaTesto(materiaPulita);

    setStato((prev) => {
      const esisteGia = prev.gruppiClasse.some(
        (g) =>
          g.istitutoId === istitutoId &&
          g.nome.toUpperCase() === nomePulito &&
          normalizzaTesto(g.materia) === materiaNorm
      );
      if (esisteGia) return prev;

      const nuovoGruppo: GruppoClasse = {
        id: generaId('grp'),
        istitutoId,
        nome: nomePulito,
        materia: materiaPulita,
        studentiAbilitati: [],
        studentiDsa: [],
      };

      const stanzaEsiste = prev.stanzeChat.some(
        (s) =>
          s.istitutoId === istitutoId &&
          s.classe.toUpperCase() === nomePulito &&
          normalizzaTesto(s.materia) === materiaNorm
      );

      const stanzeAggiornate = stanzaEsiste
        ? prev.stanzeChat
        : [
            ...prev.stanzeChat,
            {
              id: generaId('stanza'),
              istitutoId,
              classe: nomePulito,
              materia: materiaPulita,
              nomeStanza: `Classe ${nomePulito} — ${materiaPulita}`,
              studentiAbilitati: [],
            },
          ];

      return {
        ...prev,
        gruppiClasse: [...prev.gruppiClasse, nuovoGruppo],
        stanzeChat: stanzeAggiornate,
      };
    });
  };

  const eliminaGruppoClasse = (gruppoId: string) => {
    setStato((prev) => {
      const target = prev.gruppiClasse.find((g) => g.id === gruppoId);
      if (!target) return prev;

      const targetMateriaNorm = normalizzaTesto(target.materia);
      const idsStanzeRimosse = new Set(
        prev.stanzeChat
          .filter(
            (s) =>
              s.istitutoId === target.istitutoId &&
              s.classe.toUpperCase() === target.nome.toUpperCase() &&
              normalizzaTesto(s.materia) === targetMateriaNorm
          )
          .map((s) => s.id)
      );

      return {
        ...prev,
        gruppiClasse: prev.gruppiClasse.filter((g) => g.id !== gruppoId),
        stanzeChat: prev.stanzeChat.filter((s) => !idsStanzeRimosse.has(s.id)),
        messaggiChat: prev.messaggiChat.filter((m) => !idsStanzeRimosse.has(m.stanzaId)),
      };
    });
  };

  const aggiungiStudenteAClasse = (
    gruppoId: string,
    nomeStudente: string,
    isDsa = false
  ) => {
    const studentePulito = nomeStudente.trim();
    if (!studentePulito) return;
    const studenteNorm = normalizzaTesto(studentePulito);

    setStato((prev) => {
      const target = prev.gruppiClasse.find((g) => g.id === gruppoId);
      if (!target) return prev;

      const targetMateriaNorm = normalizzaTesto(target.materia);

      const gruppiAggiornati = prev.gruppiClasse.map((gruppo) => {
        if (gruppo.id !== gruppoId) return gruppo;

        const giaAbilitato = gruppo.studentiAbilitati.some(
          (nome) => normalizzaTesto(nome) === studenteNorm
        );
        const listaDsaAttuale = gruppo.studentiDsa ?? [];
        const giaDsa = listaDsaAttuale.some(
          (nome) => normalizzaTesto(nome) === studenteNorm
        );

        return {
          ...gruppo,
          studentiAbilitati: giaAbilitato
            ? gruppo.studentiAbilitati
            : [...gruppo.studentiAbilitati, studentePulito],
          studentiDsa:
            isDsa && !giaDsa ? [...listaDsaAttuale, studentePulito] : listaDsaAttuale,
        };
      });

      const stanzeAggiornate = prev.stanzeChat.map((stanza) => {
        const corrisponde =
          stanza.istitutoId === target.istitutoId &&
          stanza.classe.toUpperCase() === target.nome.toUpperCase() &&
          normalizzaTesto(stanza.materia) === targetMateriaNorm;
        if (!corrisponde) return stanza;

        const giaPresente = stanza.studentiAbilitati.some(
          (nome) => normalizzaTesto(nome) === studenteNorm
        );
        if (giaPresente) return stanza;

        return {
          ...stanza,
          studentiAbilitati: [...stanza.studentiAbilitati, studentePulito],
        };
      });

      const obiettiviAggiornati = sincronizzaObiettivoClasse(
        prev.obiettiviClasse,
        gruppiAggiornati,
        target.istitutoId,
        target.nome
      );

      return {
        ...prev,
        gruppiClasse: gruppiAggiornati,
        stanzeChat: stanzeAggiornate,
        obiettiviClasse: obiettiviAggiornati,
        nomiStudentiTracciati: {
          ...prev.nomiStudentiTracciati,
          [studenteNorm]: studentePulito,
        },
      };
    });
  };

  const rimuoviStudenteDaClasse = (gruppoId: string, nomeStudente: string) => {
    const studenteNorm = normalizzaTesto(nomeStudente);
    if (!studenteNorm) return;

    setStato((prev) => {
      const target = prev.gruppiClasse.find((g) => g.id === gruppoId);
      if (!target) return prev;

      const targetMateriaNorm = normalizzaTesto(target.materia);

      const gruppiAggiornati = prev.gruppiClasse.map((gruppo) => {
        if (gruppo.id !== gruppoId) return gruppo;
        return {
          ...gruppo,
          studentiAbilitati: gruppo.studentiAbilitati.filter(
            (nome) => normalizzaTesto(nome) !== studenteNorm
          ),
          studentiDsa: (gruppo.studentiDsa ?? []).filter(
            (nome) => normalizzaTesto(nome) !== studenteNorm
          ),
        };
      });

      const stanzeAggiornate = prev.stanzeChat.map((stanza) => {
        const corrisponde =
          stanza.istitutoId === target.istitutoId &&
          stanza.classe.toUpperCase() === target.nome.toUpperCase() &&
          normalizzaTesto(stanza.materia) === targetMateriaNorm;
        if (!corrisponde) return stanza;
        return {
          ...stanza,
          studentiAbilitati: stanza.studentiAbilitati.filter(
            (nome) => normalizzaTesto(nome) !== studenteNorm
          ),
        };
      });

      return {
        ...prev,
        gruppiClasse: gruppiAggiornati,
        stanzeChat: stanzeAggiornate,
      };
    });
  };

  const impostaStudenteDsa = (
    gruppoId: string,
    nomeStudente: string,
    isDsa: boolean
  ) => {
    const studentePulito = nomeStudente.trim();
    const studenteNorm = normalizzaTesto(studentePulito);
    if (!studenteNorm) return;

    setStato((prev) => {
      const target = prev.gruppiClasse.find((g) => g.id === gruppoId);
      if (!target) return prev;

      const gruppiAggiornati = prev.gruppiClasse.map((gruppo) => {
        if (gruppo.id !== gruppoId) return gruppo;
        const listaDsaAttuale = gruppo.studentiDsa ?? [];
        const giaPresente = listaDsaAttuale.some(
          (nome) => normalizzaTesto(nome) === studenteNorm
        );

        if (isDsa && !giaPresente) {
          return { ...gruppo, studentiDsa: [...listaDsaAttuale, studentePulito] };
        }
        if (!isDsa && giaPresente) {
          return {
            ...gruppo,
            studentiDsa: listaDsaAttuale.filter(
              (nome) => normalizzaTesto(nome) !== studenteNorm
            ),
          };
        }
        return gruppo;
      });

      const obiettiviAggiornati = sincronizzaObiettivoClasse(
        prev.obiettiviClasse,
        gruppiAggiornati,
        target.istitutoId,
        target.nome
      );

      return {
        ...prev,
        gruppiClasse: gruppiAggiornati,
        obiettiviClasse: obiettiviAggiornati,
      };
    });
  };

  const estraiParoleChiaveIA = (testo: string): string[] => {
    const parole = testo
      .toLowerCase()
      .replace(/[.,;:!?()«»"’']/g, ' ')
      .split(/\s+/)
      .filter((parola) => {
        if (parola.length < 5) return false;
        const parolaNorm = parola.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return !STOPWORDS_IT.has(parolaNorm);
      });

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
      .split(/(?<=[.!?])\s+/)
      .map((frase) => frase.trim())
      .filter(Boolean)
      .map((frase) => {
        const conInizialeMaiuscola = frase.charAt(0).toUpperCase() + frase.slice(1);
        return /[.!?]$/.test(conInizialeMaiuscola)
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

    const salvatoComeBozza = Boolean(dati.isBozza);

    const nuovoMateriale: MaterialeDidattico = {
      id: generaId('mat'),
      istitutoId: dati.istitutoId,
      autoreId: dati.autoreId,
      autoreNome: dati.autoreNome,
      materia: dati.materia,
      titolo: titoloPulito,
      contenuto: contenutoPulito,
      contenutoSemplificato: dati.contenutoSemplificato?.trim() || undefined,
      paroleChiave: paroleChiaveFinali,
      visibilita: dati.visibilita,
      destinatarioSpecifica:
        dati.visibilita === 'tutte_classi_materia'
          ? undefined
          : dati.destinatarioSpecifica?.trim() || undefined,
      pubblico: salvatoComeBozza ? false : dati.pubblico,
      isBozza: salvatoComeBozza,
      dataAggiornamento: formattaDataOraCorrente(),
      consigliatoDalDocente: false,
      likes: 0,
      piaciutoDaMe: false,
      piaciutiDaUtenti: [],
    };

    setStato((prev) => ({
      ...prev,
      materiali: [nuovoMateriale, ...prev.materiali],
    }));
  };

  const modificaMateriale = (materialeId: string, modifiche: ModificaMaterialeInput) => {
    setStato((prev) => ({
      ...prev,
      materiali: prev.materiali.map((mat) => {
        if (mat.id !== materialeId) return mat;
        const nextBozza = modifiche.isBozza ?? mat.isBozza ?? false;
        const nextPubblico = nextBozza ? false : (modifiche.pubblico ?? mat.pubblico);
        const nextVisibilita = modifiche.visibilita ?? mat.visibilita;
        const nextDestinatario =
          nextVisibilita === 'tutte_classi_materia'
            ? undefined
            : modifiche.destinatarioSpecifica !== undefined
              ? modifiche.destinatarioSpecifica.trim() || undefined
              : mat.destinatarioSpecifica;

        return {
          ...mat,
          ...modifiche,
          titolo: modifiche.titolo !== undefined ? modifiche.titolo.trim() || mat.titolo : mat.titolo,
          contenuto:
            modifiche.contenuto !== undefined
              ? modifiche.contenuto.trim() || mat.contenuto
              : mat.contenuto,
          visibilita: nextVisibilita,
          destinatarioSpecifica: nextDestinatario,
          isBozza: nextBozza,
          pubblico: nextPubblico,
          dataAggiornamento: formattaDataOraCorrente(),
        };
      }),
    }));
  };

  const pubblicaDaArchivioPersonale = (
    materialeId: string,
    opzioni?: {
      visibilita?: LivelloVisibilitaMateriale;
      destinatarioSpecifica?: string;
      pubblico?: boolean;
    }
  ) => {
    setStato((prev) => ({
      ...prev,
      materiali: prev.materiali.map((mat) => {
        if (mat.id !== materialeId) return mat;
        const visibilitaFinale = opzioni?.visibilita ?? mat.visibilita;
        return {
          ...mat,
          isBozza: false,
          visibilita: visibilitaFinale,
          destinatarioSpecifica:
            visibilitaFinale === 'tutte_classi_materia'
              ? undefined
              : (opzioni?.destinatarioSpecifica?.trim() ?? mat.destinatarioSpecifica),
          pubblico: opzioni?.pubblico ?? mat.pubblico,
          dataAggiornamento: formattaDataOraCorrente(),
        };
      }),
    }));
  };

  const eliminaMateriale = (materialeId: string) => {
    setStato((prev) => ({
      ...prev,
      materiali: prev.materiali.filter((mat) => mat.id !== materialeId),
    }));
  };

  const attivaLikeMateriale = (materialeId: string, utenteId?: string) => {
    const idPulito = utenteId?.trim();

    setStato((prev) => ({
      ...prev,
      materiali: prev.materiali.map((mat) => {
        if (mat.id !== materialeId) return mat;

        if (idPulito) {
          const listaAttuale = mat.piaciutiDaUtenti ?? [];
          const giaPiaciuto = listaAttuale.includes(idPulito);
          const prossimaLista = giaPiaciuto
            ? listaAttuale.filter((id) => id !== idPulito)
            : [...listaAttuale, idPulito];

          return {
            ...mat,
            piaciutiDaUtenti: prossimaLista,
            piaciutoDaMe:
              idPulito === ID_STUDENTE_DEFAULT ? !giaPiaciuto : mat.piaciutoDaMe,
            likes: giaPiaciuto ? Math.max(0, mat.likes - 1) : mat.likes + 1,
          };
        }

        const nuovoStato = !mat.piaciutoDaMe;
        return {
          ...mat,
          piaciutoDaMe: nuovoStato,
          likes: nuovoStato ? mat.likes + 1 : Math.max(0, mat.likes - 1),
        };
      }),
    }));
  };

  const attivaConsigliatoDocente = (materialeId: string) => {
    setStato((prev) => ({
      ...prev,
      materiali: prev.materiali.map((mat) =>
        mat.id === materialeId
          ? { ...mat, consigliatoDalDocente: !mat.consigliatoDalDocente }
          : mat
      ),
    }));
  };

  const applicaSemplificazioneAMateriale = (materialeId: string) => {
    setStato((prev) => ({
      ...prev,
      materiali: prev.materiali.map((mat) => {
        if (mat.id !== materialeId) return mat;
        return {
          ...mat,
          contenutoSemplificato: semplificaTestoConIA(mat.contenuto),
          paroleChiave: estraiParoleChiaveIA(mat.contenuto),
          dataAggiornamento: formattaDataOraCorrente(),
        };
      }),
    }));
  };

  const aggiungiDomandaQuiz = (dati: NuovaDomandaQuizInput) => {
    const testoPulito = dati.testo.trim();
    if (!testoPulito) return;

    const nuovaDomanda: DomandaQuiz = {
      id: generaId('quiz'),
      materia: dati.materia,
      tipo: dati.tipo,
      testo: testoPulito,
      opzioni: dati.tipo === 'chiusa' ? (dati.opzioni ?? []) : undefined,
      indiceCorretto: dati.tipo === 'chiusa' ? (dati.indiceCorretto ?? 0) : undefined,
      rispostaAttesa: dati.tipo === 'aperta' ? dati.rispostaAttesa?.trim() : undefined,
      valoreNumerico: dati.tipo === 'numerica' ? dati.valoreNumerico : undefined,
      spiegazione: dati.spiegazione.trim() || 'Verifica il concetto nella scheda di studio.',
      tolleranzaOrtografica: dati.tolleranzaOrtografica,
      materialeRiferimentoId: dati.materialeRiferimentoId,
    };

    setStato((prev) => ({
      ...prev,
      domandeQuiz: [...prev.domandeQuiz, nuovaDomanda],
    }));
  };

  const modificaDomandaQuiz = (domandaId: string, modifiche: ModificaDomandaQuizInput) => {
    setStato((prev) => ({
      ...prev,
      domandeQuiz: prev.domandeQuiz.map((dom) => {
        if (dom.id !== domandaId) return dom;
        const tipoFinale = modifiche.tipo ?? dom.tipo;
        return {
          ...dom,
          ...modifiche,
          tipo: tipoFinale,
          testo: modifiche.testo !== undefined ? modifiche.testo.trim() || dom.testo : dom.testo,
          opzioni: tipoFinale === 'chiusa' ? (modifiche.opzioni ?? dom.opzioni ?? []) : undefined,
          indiceCorretto:
            tipoFinale === 'chiusa'
              ? (modifiche.indiceCorretto ?? dom.indiceCorretto ?? 0)
              : undefined,
          rispostaAttesa:
            tipoFinale === 'aperta'
              ? (modifiche.rispostaAttesa?.trim() ?? dom.rispostaAttesa)
              : undefined,
          valoreNumerico:
            tipoFinale === 'numerica'
              ? (modifiche.valoreNumerico ?? dom.valoreNumerico)
              : undefined,
          spiegazione:
            modifiche.spiegazione !== undefined
              ? modifiche.spiegazione.trim() || dom.spiegazione
              : dom.spiegazione,
        };
      }),
    }));
  };

  const eliminaDomandaQuiz = (domandaId: string) => {
    setStato((prev) => {
      const superatePulite: Record<string, string[]> = {};
      for (const [chiaveStudente, ids] of Object.entries(prev.domandeSuperatePerStudente)) {
        superatePulite[chiaveStudente] = ids.filter((id) => id !== domandaId);
      }

      return {
        ...prev,
        domandeQuiz: prev.domandeQuiz.filter((dom) => dom.id !== domandaId),
        domandeSuperatePerStudente: superatePulite,
      };
    });
  };

  const valutaRispostaQuiz = (
    domandaId: string,
    rispostaUtente: string,
    opzioni?: OpzioniValutazioneQuiz
  ): EsitoValutazioneQuiz => {
    const domanda = stato.domandeQuiz.find((d) => d.id === domandaId);
    if (!domanda) {
      return { corretta: false, correttaConTolleranza: false, spiegazione: '' };
    }

    if (domanda.tipo === 'chiusa') {
      const rispostaPulita = rispostaUtente.trim();
      const indiceScelto = Number(rispostaPulita);
      const corretta =
        rispostaPulita.length > 0 &&
        Number.isInteger(indiceScelto) &&
        indiceScelto === (domanda.indiceCorretto ?? 0);
      return {
        corretta,
        correttaConTolleranza: false,
        spiegazione: domanda.spiegazione,
      };
    }

    if (domanda.tipo === 'numerica') {
      const rispostaPulita = rispostaUtente.trim();
      const atteso =
        typeof domanda.valoreNumerico === 'number'
          ? domanda.valoreNumerico
          : Number((domanda.rispostaAttesa ?? '').trim().replace(',', '.'));
      const inserito = Number(rispostaPulita.replace(',', '.'));
      const corretta =
        rispostaPulita.length > 0 &&
        Number.isFinite(atteso) &&
        Number.isFinite(inserito) &&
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

    const tolleranzaAttiva =
      domanda.tolleranzaOrtografica && (opzioni?.tolleranzaOrtograficaAttiva ?? true);

    if (tolleranzaAttiva && attesoNorm.length >= 4) {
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
    istitutoId?: string;
  }): { allertaAttivata: boolean } => {
    const studentePulito = dati.studenteNome.trim() || STUDENTE_RIFERIMENTO_DEFAULT;
    const studenteNorm = normalizzaTesto(studentePulito);
    const dataOra = formattaDataOraCorrente();

    const attuali =
      stato.erroriConsecutiviPerStudenteMateria[studenteNorm]?.[dati.materia] ?? 0;
    const allertaAttivata =
      dati.modalita === 'verifica' &&
      !dati.corretta &&
      attuali + 1 >= SOGLIA_ERRORI_CONSECUTIVI;

    setStato((prev) => {
      const istitutoRilevato =
        dati.istitutoId ?? trovaIstitutoStudente(prev.gruppiClasse, studenteNorm, dati.materia);

      const nuovoTentativo: TentativoQuiz = {
        id: generaId('tent'),
        istitutoId: istitutoRilevato,
        studenteNome: studentePulito,
        materia: dati.materia,
        domandaId: dati.domandaId,
        modalita: dati.modalita,
        corretta: dati.corretta,
        correttaConTolleranza: dati.correttaConTolleranza,
        dataOra,
      };

      const nomiAggiornati = {
        ...prev.nomiStudentiTracciati,
        [studenteNorm]: studentePulito,
      };

      if (dati.modalita !== 'verifica') {
        return {
          ...prev,
          storicoTentativi: [nuovoTentativo, ...prev.storicoTentativi],
          nomiStudentiTracciati: nomiAggiornati,
        };
      }

      const mappaStudente = prev.erroriConsecutiviPerStudenteMateria[studenteNorm] ?? {};
      const precedenti = mappaStudente[dati.materia] ?? 0;
      const aggiornati = dati.corretta ? 0 : precedenti + 1;

      const erroriAggiornati = {
        ...prev.erroriConsecutiviPerStudenteMateria,
        [studenteNorm]: {
          ...mappaStudente,
          [dati.materia]: aggiornati,
        },
      };

      const notificheAggiornate =
        !dati.corretta && aggiornati >= SOGLIA_ERRORI_CONSECUTIVI
          ? [
              {
                id: generaId('not-err'),
                destinatarioRuolo: 'docente' as const,
                istitutoId: istitutoRilevato,
                studenteRiferimento: studentePulito,
                materia: dati.materia,
                tipo: 'allerta_errori' as const,
                titolo: `Supporto consigliato in ${dati.materia}`,
                messaggio: `${studentePulito} ha commesso ${aggiornati} errori consecutivi in ${dati.materia} durante la verifica.`,
                dataOra,
                letta: false,
              },
              ...prev.notifiche,
            ]
          : prev.notifiche;

      return {
        ...prev,
        storicoTentativi: [nuovoTentativo, ...prev.storicoTentativi],
        erroriConsecutiviPerStudenteMateria: erroriAggiornati,
        nomiStudentiTracciati: nomiAggiornati,
        notifiche: notificheAggiornate,
      };
    });

    return { allertaAttivata };
  };

  const verificaAllertaErrori = (materia: string, studenteNome?: string): boolean => {
    if (studenteNome) {
      const studenteNorm = normalizzaTesto(studenteNome);
      return (
        (stato.erroriConsecutiviPerStudenteMateria[studenteNorm]?.[materia] ?? 0) >=
        SOGLIA_ERRORI_CONSECUTIVI
      );
    }
    return (erroriConsecutiviPerMateria[materia] ?? 0) >= SOGLIA_ERRORI_CONSECUTIVI;
  };

  const ottieniErroriStudente = (studenteNome: string): Record<string, number> => {
    return stato.erroriConsecutiviPerStudenteMateria[normalizzaTesto(studenteNome)] ?? {};
  };

  const ottieniStudentiConAllerta = (istitutoId?: string): AllertaStudente[] => {
    const lista: AllertaStudente[] = [];
    for (const [chiaveStudente, mappaMaterie] of Object.entries(
      stato.erroriConsecutiviPerStudenteMateria
    )) {
      const nomeVisuale = stato.nomiStudentiTracciati[chiaveStudente] ?? chiaveStudente;
      for (const [materia, erroriConsecutivi] of Object.entries(mappaMaterie)) {
        if (erroriConsecutivi < SOGLIA_ERRORI_CONSECUTIVI) continue;
        if (istitutoId) {
          const istitutoStudente =
            trovaIstitutoStudente(stato.gruppiClasse, chiaveStudente, materia) ??
            stato.storicoTentativi.find(
              (t) =>
                normalizzaTesto(t.studenteNome) === chiaveStudente &&
                normalizzaTesto(t.materia) === normalizzaTesto(materia) &&
                Boolean(t.istitutoId)
            )?.istitutoId;
          if (istitutoStudente && istitutoStudente !== istitutoId) continue;
        }
        lista.push({ studenteNome: nomeVisuale, materia, erroriConsecutivi });
      }
    }
    return lista;
  };

  const generaDomandeDaMaterialeIA = (materialeId: string): DomandaQuiz[] => {
    const materiale = stato.materiali.find((m) => m.id === materialeId);
    if (!materiale || materiale.contenuto.trim().length < 15) return [];

    const paroleChiave =
      materiale.paroleChiave.length > 0
        ? materiale.paroleChiave
        : estraiParoleChiaveIA(materiale.contenuto);

    const concettoPrincipale = paroleChiave[0];
    const fraseGuida = (materiale.contenutoSemplificato ?? materiale.contenuto)
      .split(/\.\s+/)[0]
      .trim()
      .replace(/\.+$/, '');

    if (!concettoPrincipale || !fraseGuida) return [];

    const testoChiusa = `Nella scheda "${materiale.titolo}", quale tra questi è un concetto chiave centrale?`;
    const testoAperta = `Scrivi la parola chiave principale affrontata nella scheda "${materiale.titolo}":`;

    const testiEsistenti = new Set(
      stato.domandeQuiz
        .filter((d) => !d.materialeRiferimentoId || d.materialeRiferimentoId === materiale.id)
        .map((d) => normalizzaTesto(d.testo))
    );

    const daAggiungere: DomandaQuiz[] = [];

    if (!testiEsistenti.has(normalizzaTesto(testoChiusa))) {
      daAggiungere.push({
        id: generaId('quiz-ia-c'),
        materia: materiale.materia,
        tipo: 'chiusa',
        testo: testoChiusa,
        opzioni: [
          concettoPrincipale,
          'Nessuno dei concetti indicati nella scheda',
          'Un elemento estraneo all’argomento',
        ],
        indiceCorretto: 0,
        spiegazione: `Riferimento dalla scheda: ${fraseGuida}.`,
        tolleranzaOrtografica: false,
        materialeRiferimentoId: materiale.id,
      });
    }

    if (!testiEsistenti.has(normalizzaTesto(testoAperta))) {
      daAggiungere.push({
        id: generaId('quiz-ia-a'),
        materia: materiale.materia,
        tipo: 'aperta',
        testo: testoAperta,
        rispostaAttesa: concettoPrincipale,
        spiegazione: `La parola chiave attesa è "${concettoPrincipale}" (${fraseGuida}).`,
        tolleranzaOrtografica: true,
        materialeRiferimentoId: materiale.id,
      });
    }

    if (daAggiungere.length === 0) return [];

    setStato((prev) => {
      const testiAttuali = new Set(
        prev.domandeQuiz
          .filter((d) => !d.materialeRiferimentoId || d.materialeRiferimentoId === materiale.id)
          .map((d) => normalizzaTesto(d.testo))
      );
      const uniche = daAggiungere.filter((d) => !testiAttuali.has(normalizzaTesto(d.testo)));
      if (uniche.length === 0) return prev;
      return {
        ...prev,
        domandeQuiz: [...prev.domandeQuiz, ...uniche],
      };
    });

    return daAggiungere;
  };

  const ottieniXpStudente = (studenteNome: string): number => {
    return stato.puntiXpPerStudente[normalizzaTesto(studenteNome)] ?? 0;
  };

  const ottieniBadgeStudente = (studenteNome: string): string[] => {
    return stato.badgePerStudente[normalizzaTesto(studenteNome)] ?? [];
  };

  const ottieniObiettivoClasse = (
    istitutoId: string,
    classe: string
  ): ObiettivoClasse | null => {
    if (!haObiettivoCooperativo(istitutoId, classe)) return null;
    const classeUpper = classe.trim().toUpperCase();
    return (
      stato.obiettiviClasse.find(
        (obj) =>
          (obj.istitutoId ?? 'ist-salvemini') === istitutoId &&
          obj.classe.toUpperCase() === classeUpper
      ) ?? {
        istitutoId,
        classe: classeUpper,
        titolo: `Sfida Cooperativa ${classeUpper}: 1.000 XP di gruppo`,
        puntiAttuali: 0,
        puntiObiettivo: 1000,
      }
    );
  };

  const haSuperatoDomanda = (domandaId: string, studenteNome?: string): boolean => {
    const chiave = normalizzaTesto(studenteNome ?? STUDENTE_RIFERIMENTO_DEFAULT);
    return (stato.domandeSuperatePerStudente[chiave] ?? []).includes(domandaId);
  };

  const assegnaXp = (
    punti: number,
    nuovoBadge?: string,
    opzioni?: OpzioniAssegnaXp
  ): { xpAssegnati: number; badgeSbloccato: boolean } => {
    const studentePulito = opzioni?.studenteNome?.trim() || STUDENTE_RIFERIMENTO_DEFAULT;
    const studenteNorm = normalizzaTesto(studentePulito);
    const incrementoRichiesto = Math.max(0, Math.round(punti));
    const giaSuperata =
      opzioni?.domandaId !== undefined &&
      (stato.domandeSuperatePerStudente[studenteNorm] ?? []).includes(opzioni.domandaId);

    const xpAssegnati = giaSuperata ? 0 : incrementoRichiesto;
    const badgePulito = nuovoBadge?.trim() || undefined;
    const badgeGiaPresente =
      badgePulito !== undefined &&
      (stato.badgePerStudente[studenteNorm] ?? []).includes(badgePulito);
    const badgeSbloccato = Boolean(badgePulito && !badgeGiaPresente);

    if (xpAssegnati === 0 && !badgeSbloccato && !opzioni?.domandaId) {
      return { xpAssegnati: 0, badgeSbloccato: false };
    }

    setStato((prev) => {
      const superateAttuali = prev.domandeSuperatePerStudente[studenteNorm] ?? [];
      const giaRegistrata =
        opzioni?.domandaId !== undefined && superateAttuali.includes(opzioni.domandaId);

      const xpEffettivi = giaRegistrata ? 0 : incrementoRichiesto;
      const superateAggiornate =
        opzioni?.domandaId && !giaRegistrata
          ? {
              ...prev.domandeSuperatePerStudente,
              [studenteNorm]: [...superateAttuali, opzioni.domandaId],
            }
          : prev.domandeSuperatePerStudente;

      const puntiAggiornati =
        xpEffettivi > 0
          ? {
              ...prev.puntiXpPerStudente,
              [studenteNorm]: (prev.puntiXpPerStudente[studenteNorm] ?? 0) + xpEffettivi,
            }
          : prev.puntiXpPerStudente;

      let obiettiviAggiornati = prev.obiettiviClasse;
      if (xpEffettivi > 0 && opzioni?.istitutoId && opzioni?.classe) {
        const classeUpper = opzioni.classe.trim().toUpperCase();
        const cooperativo =
          contaStudentiDsaUnici(prev.gruppiClasse, opzioni.istitutoId, classeUpper) >= 2;
        if (cooperativo) {
          const sincronizzati = sincronizzaObiettivoClasse(
            prev.obiettiviClasse,
            prev.gruppiClasse,
            opzioni.istitutoId,
            classeUpper
          );
          obiettiviAggiornati = sincronizzati.map((obj) =>
            (obj.istitutoId ?? 'ist-salvemini') === opzioni.istitutoId &&
            obj.classe.toUpperCase() === classeUpper
              ? {
                  ...obj,
                  puntiAttuali: Math.min(obj.puntiObiettivo, obj.puntiAttuali + xpEffettivi),
                }
              : obj
          );
        }
      } else if (xpEffettivi > 0 && !opzioni?.istitutoId && !opzioni?.classe) {
        obiettiviAggiornati = prev.obiettiviClasse.map((obj, idx) =>
          idx === 0
            ? {
                ...obj,
                puntiAttuali: Math.min(obj.puntiObiettivo, obj.puntiAttuali + xpEffettivi),
              }
            : obj
        );
      }

      const badgeAttuali = prev.badgePerStudente[studenteNorm] ?? [];
      const sbloccaNuovo = Boolean(badgePulito && !badgeAttuali.includes(badgePulito));
      const badgeAggiornati =
        sbloccaNuovo && badgePulito
          ? {
              ...prev.badgePerStudente,
              [studenteNorm]: [...badgeAttuali, badgePulito],
            }
          : prev.badgePerStudente;

      const istitutoBadge =
        opzioni?.istitutoId ?? trovaIstitutoStudente(prev.gruppiClasse, studenteNorm);

      const notificheAggiornate =
        sbloccaNuovo && badgePulito
          ? [
              {
                id: generaId('not-badge'),
                destinatarioRuolo: 'famiglia' as const,
                istitutoId: istitutoBadge,
                studenteRiferimento: studentePulito,
                tipo: 'traguardo_raggiunto' as const,
                titolo: `Nuovo badge sbloccato da ${studentePulito}`,
                messaggio: `${studentePulito} ha ottenuto il badge "${badgePulito}"!`,
                dataOra: formattaDataOraCorrente(),
                letta: false,
              },
              ...prev.notifiche,
            ]
          : prev.notifiche;

      return {
        ...prev,
        puntiXpPerStudente: puntiAggiornati,
        badgePerStudente: badgeAggiornati,
        domandeSuperatePerStudente: superateAggiornate,
        obiettiviClasse: obiettiviAggiornati,
        nomiStudentiTracciati: {
          ...prev.nomiStudentiTracciati,
          [studenteNorm]: studentePulito,
        },
        notifiche: notificheAggiornate,
      };
    });

    return { xpAssegnati, badgeSbloccato };
  };

  const aggiornaPartecipanteStanzaChat = (
    stanzaId: string,
    nomeStudente: string,
    azione: 'aggiungi' | 'rimuovi'
  ) => {
    const studentePulito = nomeStudente.trim();
    const studenteNorm = normalizzaTesto(studentePulito);
    if (!studenteNorm) return;

    setStato((prev) => ({
      ...prev,
      stanzeChat: prev.stanzeChat.map((stanza) => {
        if (stanza.id !== stanzaId) return stanza;
        if (azione === 'aggiungi') {
          const giaPresente = stanza.studentiAbilitati.some(
            (n) => normalizzaTesto(n) === studenteNorm
          );
          if (giaPresente) return stanza;
          return {
            ...stanza,
            studentiAbilitati: [...stanza.studentiAbilitati, studentePulito],
          };
        }
        return {
          ...stanza,
          studentiAbilitati: stanza.studentiAbilitati.filter(
            (n) => normalizzaTesto(n) !== studenteNorm
          ),
        };
      }),
    }));
  };

  const inviaMessaggioChat = (
    stanzaId: string,
    autore: string,
    ruolo: RuoloUtente,
    testo: string
  ) => {
    const testoPulito = testo.trim();
    if (!testoPulito) return;

    const nuovoMessaggio: MessaggioChat = {
      id: generaId('msg'),
      stanzaId,
      autore,
      ruolo,
      testo: testoPulito,
      orario: formattaOraCorrente(),
    };

    setStato((prev) => ({
      ...prev,
      messaggiChat: [...prev.messaggiChat, nuovoMessaggio],
    }));
  };

  const inviaNotifica = (dati: Omit<NotificaDidattica, 'id' | 'dataOra' | 'letta'>) => {
    const titoloPulito = dati.titolo.trim();
    const messaggioPulito = dati.messaggio.trim();
    if (!titoloPulito || !messaggioPulito) return;

    const nuovaNotifica: NotificaDidattica = {
      id: generaId('not'),
      destinatarioRuolo: dati.destinatarioRuolo,
      istitutoId: dati.istitutoId,
      studenteRiferimento: dati.studenteRiferimento?.trim() || undefined,
      materia: dati.materia?.trim() || undefined,
      tipo: dati.tipo,
      titolo: titoloPulito,
      messaggio: messaggioPulito,
      dataOra: formattaDataOraCorrente(),
      letta: false,
      presaVisioneDataOra: dati.presaVisioneDataOra,
    };

    setStato((prev) => ({
      ...prev,
      notifiche: [nuovaNotifica, ...prev.notifiche],
    }));
  };

  const inviaSuggerimentoRipasso = (dati: {
    studenteNome: string;
    materia: string;
    titolo?: string;
    messaggio: string;
    istitutoId?: string;
  }) => {
    const studentePulito = dati.studenteNome.trim();
    const messaggioPulito = dati.messaggio.trim();
    if (!studentePulito || !messaggioPulito) return;

    const istitutoRilevato =
      dati.istitutoId ??
      trovaIstitutoStudente(stato.gruppiClasse, normalizzaTesto(studentePulito), dati.materia);

    inviaNotifica({
      destinatarioRuolo: 'famiglia',
      istitutoId: istitutoRilevato,
      studenteRiferimento: studentePulito,
      materia: dati.materia.trim() || undefined,
      tipo: 'suggerimento_ripasso',
      titolo: dati.titolo?.trim() || `Suggerimento di ripasso in ${dati.materia}`,
      messaggio: messaggioPulito,
    });
  };

  const segnaNotificaLetta = (notificaId: string) => {
    setStato((prev) => ({
      ...prev,
      notifiche: prev.notifiche.map((notifica) =>
        notifica.id === notificaId ? { ...notifica, letta: true } : notifica
      ),
    }));
  };

  const confermaPresaVisione = (notificaId: string) => {
    const timestamp = formattaDataOraCorrente();
    setStato((prev) => ({
      ...prev,
      notifiche: prev.notifiche.map((notifica) =>
        notifica.id === notificaId
          ? {
              ...notifica,
              letta: true,
              presaVisioneDataOra: notifica.presaVisioneDataOra ?? timestamp,
            }
          : notifica
      ),
    }));
  };

  const segnaTutteNotificheLette = (
    ruolo?: 'docente' | 'famiglia',
    studenteRiferimento?: string,
    istitutoId?: string
  ) => {
    const rifNorm = studenteRiferimento ? normalizzaTesto(studenteRiferimento) : null;

    setStato((prev) => ({
      ...prev,
      notifiche: prev.notifiche.map((notifica) => {
        const matchRuolo =
          !ruolo ||
          notifica.destinatarioRuolo === ruolo ||
          notifica.destinatarioRuolo === 'tutti';

        const matchStudente =
          !rifNorm ||
          !notifica.studenteRiferimento ||
          normalizzaTesto(notifica.studenteRiferimento) === rifNorm;

        const matchIstituto =
          !istitutoId || !notifica.istitutoId || notifica.istitutoId === istitutoId;

        if (matchRuolo && matchStudente && matchIstituto) {
          return { ...notifica, letta: true };
        }
        return notifica;
      }),
    }));
  };

  return (
    <DidatticaContext.Provider
      value={{
        gruppiClasse: stato.gruppiClasse,
        materiali: stato.materiali,
        domandeQuiz: stato.domandeQuiz,
        storicoTentativi: stato.storicoTentativi,
        erroriConsecutiviPerMateria,
        puntiXp,
        badgeSbloccati,
        obiettivoClasse,
        obiettiviClasse: stato.obiettiviClasse,
        stanzeChat: stato.stanzeChat,
        messaggiChat: stato.messaggiChat,
        notifiche: stato.notifiche,
        creaGruppoClasse,
        eliminaGruppoClasse,
        aggiungiStudenteAClasse,
        rimuoviStudenteDaClasse,
        impostaStudenteDsa,
        haObiettivoCooperativo,
        pubblicaMateriale,
        modificaMateriale,
        pubblicaDaArchivioPersonale,
        eliminaMateriale,
        attivaLikeMateriale,
        attivaConsigliatoDocente,
        semplificaTestoConIA,
        estraiParoleChiaveIA,
        applicaSemplificazioneAMateriale,
        aggiungiDomandaQuiz,
        modificaDomandaQuiz,
        eliminaDomandaQuiz,
        valutaRispostaQuiz,
        registraTentativoQuiz,
        verificaAllertaErrori,
        ottieniErroriStudente,
        ottieniStudentiConAllerta,
        generaDomandeDaMaterialeIA,
        ottieniXpStudente,
        ottieniBadgeStudente,
        ottieniObiettivoClasse,
        haSuperatoDomanda,
        assegnaXp,
        aggiornaPartecipanteStanzaChat,
        inviaMessaggioChat,
        inviaNotifica,
        inviaSuggerimentoRipasso,
        segnaNotificaLetta,
        confermaPresaVisione,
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