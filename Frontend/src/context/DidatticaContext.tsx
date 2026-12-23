import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  BadgeTraguardo,
  CadenzaRiepilogo,
  DomandaQuiz,
  GruppoClasse,
  LivelloVisibilitaMateriale,
  MaterialeDidattico,
  MessaggioChat,
  NotificaDidattica,
  OrigineMateriale,
  OverrideDsaLocale,
  QuizDidattico,
  RiepilogoPeriodicoStudente,
  RipassoQuizArchivioPubblico,
  RispostaDataStudente,
  RuoloUtente,
  TentativoQuiz as ConsegnaQuiz,
  TipoCanaleChat,
  TipoDomanda,
  TipoNotifica,
  TracciamentoErroriEsercizio,
  VoceAndamentoMateria,
} from '../types/models';
import { valutaRispostaTestuale } from '../utils/ortografia';
import {
  CONFIGURAZIONE_STRUMENTI_DEFAULT,
  calcolaConfigurazioneDaOnboarding,
  risolviStrumentiEffettivi,
} from '../data/quizOnboarding';
import type {
  ConfigurazioneStrumentiDsa,
  EsitoConfigurazioneOnboarding,
  OverrideLocaleStrumentiQuiz,
  RispostaOnboarding,
} from '../data/quizOnboarding';

export type { NotificaDidattica, TipoNotifica, ConsegnaQuiz };

export interface NuovoMaterialeInput {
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
    | 'origine'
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
  sinonimiAccettati?: string[];
  puntiMax?: number;
  spiegazione: string;
  tolleranzaOrtografica: boolean;
  materialeRiferimentoId?: string;
}

export type ModificaDomandaQuizInput = Partial<NuovaDomandaQuizInput>;

export interface NuovoQuizInput {
  istitutoId: string;
  classeId: string;
  materia: string;
  docenteId: string;
  docenteNome: string;
  titolo: string;
  argomento: string;
  domande: DomandaQuiz[];
  pubblico?: boolean;
  pubblicato?: boolean;
  isCompitoInClasse?: boolean;
  accumuloPuntiRipetizione?: boolean;
  sogliaErroriAllerta?: number;
}

export interface VoceEsitoRipassoArchivio {
  domandaId: string;
  numero: number;
  testo: string;
  tipo: TipoDomanda;
  rispostaStudente: string;
  soluzioneCorretta: string;
  esito: 'esatta' | 'esatta_con_avviso' | 'errata' | 'autovalutazione';
  puntiOttenutiAuto: number;
  puntiMaxAuto: number;
  avvisoOrtografico?: string;
  grafiaCorrettaSuggerita?: string;
  spiegazione: string;
}

export interface EsitoRipassoArchivioPubblico {
  quizId: string;
  punteggioAuto: number;
  punteggioAutoMax: number;
  numeroDomandeAperte: number;
  numeroRipassiTotali: number;
  voci: VoceEsitoRipassoArchivio[];
}

export interface EsitoValutazioneQuiz {
  corretta: boolean;
  correttaConTolleranza: boolean;
  spiegazione: string;
  avvisoOrtografico?: string;
  grafiaCorrettaSuggerita?: string;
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
  materiaId?: string;
  docenteId?: string;
  docenteNome?: string;
  nomeStanza: string;
  studentiAbilitati: string[];
}

export interface ContattiChatMateria {
  stanzaId: string | null;
  docenteId: string | null;
  docenteNome: string | null;
  studentiClasse: string[];
  chatGruppoAttiva: boolean;
}

export interface VoceMateriaSidebar {
  materia: string;
  materiaId: string;
  isLinguistica: boolean;
  docenteId: string | null;
  docenteNome: string | null;
  numeroCompagniDsa: number;
  stanzaChatId: string | null;
}

export interface RiepilogoQuizStudente {
  quiz: QuizDidattico;
  svoltoAlmenoUnaVolta: boolean;
  mostraPulsanteRipassa: boolean;
  ultimaConsegna: ConsegnaQuiz | null;
  numeroTentativi: number;
  migliorPunteggio: number;
  punteggioMassimo: number;
  puntiTotaliGuadagnati: number;
  inAttesaRevisioneDocente: boolean;
}

export interface VoceRiepilogoPreInvio {
  domandaId: string;
  numero: number;
  testo: string;
  tipo: TipoDomanda;
  rispostaStudente: string;
  compilata: boolean;
  valutataDaDocente: boolean;
  puntiMax: number;
}

export interface VoceConfrontoConsegna {
  domandaId: string;
  numero: number;
  testo: string;
  tipo: TipoDomanda;
  rispostaStudente: string;
  soluzioneCorretta: string;
  esitoAutomatico: RispostaDataStudente['esitoAutomatico'];
  statoValutazione: RispostaDataStudente['statoValutazione'];
  punteggioMax: number;
  punteggioProvvisorio?: number;
  punteggioFinale?: number;
  avvisoOrtografico?: string;
  grafiaCorrettaSuggerita?: string;
  feedbackDocente?: string;
  spiegazioneSbloccata: boolean;
  spiegazione?: string;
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

export interface InputRispostaQuiz {
  domandaId: string;
  indiceSelezionato?: number;
  testoRisposta?: string;
  usataDettatura?: boolean;
}

export interface InputInvioConsegnaQuiz {
  quizId: string;
  studenteId: string;
  studenteNome: string;
  classeId: string;
  istitutoId?: string;
  risposte: InputRispostaQuiz[];
  tolleranzaOrtograficaAttiva?: boolean;
  overrideDsaUsati?: OverrideDsaLocale;
}

export interface ValutazioneRispostaDocenteInput {
  domandaId: string;
  punteggioFinale: number;
  feedbackDocente?: string;
  azione?: 'conferma' | 'revisiona';
}

export interface FiltroMessaggiChat {
  tipoCanale: TipoCanaleChat;
  istitutoId?: string;
  classeId: string;
  materiaId: string;
  utenteCorrenteId: string;
  interlocutoreId?: string;
}

export interface MetaMessaggioChat {
  tipoCanale?: TipoCanaleChat;
  classeId?: string;
  materiaId?: string;
  materia?: string;
  mittenteId?: string;
  destinatarioId?: string;
  destinatarioNome?: string;
}

export interface ProgressoIndividualeProfilo {
  puntiAttuali: number;
  puntiObiettivo: number;
  percentuale: number;
  quizCompletati: number;
  materiaFiltro?: string;
}

export interface ProgressoCooperativoProfilo {
  classe: string;
  titolo: string;
  puntiAttuali: number;
  puntiObiettivo: number;
  percentuale: number;
  numeroStudentiDsa: number;
  studentiDsa: string[];
  materiaFiltro?: string;
}

interface StatoDidattica {
  gruppiClasse: GruppoClasse[];
  materiali: MaterialeDidattico[];
  consigliatiPerDocente: Record<string, string[]>;
  domandeQuiz: DomandaQuiz[];
  quizDidattici: QuizDidattico[];
  consegneQuiz: ConsegnaQuiz[];
  ripassiArchivioPubblico: Record<string, RipassoQuizArchivioPubblico>;
  tracciamentoErroriEsercizi: Record<string, TracciamentoErroriEsercizio>;
  storicoTentativi: TentativoQuiz[];
  erroriConsecutiviPerStudenteMateria: Record<string, Record<string, number>>;
  nomiStudentiTracciati: Record<string, string>;
  puntiXpPerStudente: Record<string, number>;
  badgePerStudente: Record<string, string[]>;
  domandeSuperatePerStudente: Record<string, string[]>;
  configurazioneStrumentiPerStudente: Record<string, ConfigurazioneStrumentiDsa>;
  overrideStrumentiPerQuiz: Record<string, OverrideLocaleStrumentiQuiz>;
  esitoOnboardingPerStudente: Record<string, EsitoConfigurazioneOnboarding>;
  obiettiviClasse: ObiettivoClasse[];
  stanzeChat: StanzaChatDidattica[];
  messaggiChat: MessaggioChat[];
  notifiche: NotificaDidattica[];
  cadenzaRiepilogo: CadenzaRiepilogo;
}

interface DidatticaContextType {
  gruppiClasse: GruppoClasse[];
  materiali: MaterialeDidattico[];
  domandeQuiz: DomandaQuiz[];
  quizDidattici: QuizDidattico[];
  consegneQuiz: ConsegnaQuiz[];
  ripassiArchivioPubblico: Record<string, RipassoQuizArchivioPubblico>;
  tracciamentoErroriEsercizi: Record<string, TracciamentoErroriEsercizio>;
  storicoTentativi: TentativoQuiz[];
  erroriConsecutiviPerMateria: Record<string, number>;
  puntiXp: number;
  badgeSbloccati: string[];
  obiettivoClasse: ObiettivoClasse;
  obiettiviClasse: ObiettivoClasse[];
  stanzeChat: StanzaChatDidattica[];
  messaggiChat: MessaggioChat[];
  notifiche: NotificaDidattica[];
  cadenzaRiepilogo: CadenzaRiepilogo;
  setCadenzaRiepilogo: (cadenza: CadenzaRiepilogo) => void;
  completaOnboardingQuiz: (
    studenteId: string,
    risposte: RispostaOnboarding[]
  ) => EsitoConfigurazioneOnboarding;
  ottieniEsitoOnboardingStudente: (
    studenteId: string
  ) => EsitoConfigurazioneOnboarding | null;
  ottieniStrumentiGlobaliStudente: (studenteId: string) => ConfigurazioneStrumentiDsa;
  aggiornaStrumentiGlobaliStudente: (
    studenteId: string,
    patch: Partial<ConfigurazioneStrumentiDsa>
  ) => void;
  ottieniOverrideStrumentiQuiz: (
    studenteId: string,
    quizId: string
  ) => OverrideLocaleStrumentiQuiz;
  aggiornaOverrideStrumentiQuiz: (
    studenteId: string,
    quizId: string,
    patch: OverrideLocaleStrumentiQuiz
  ) => void;
  resetOverrideStrumentiQuiz: (studenteId: string, quizId: string) => void;
  ottieniStrumentiEffettiviQuiz: (
    studenteId: string,
    quizId: string
  ) => ConfigurazioneStrumentiDsa;
  isMateriaLinguistica: (materia: string) => boolean;
  ottieniMaterieStudente: (params: {
    istitutoId: string;
    classe: string;
  }) => VoceMateriaSidebar[];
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
  attivaConsigliatoDocente: (
    materialeId: string,
    docenteId?: string,
    docenteNome?: string
  ) => void;
  isMaterialeConsigliatoDaDocente: (materialeId: string, docenteId?: string) => boolean;
  ottieniMaterialiStudente: (params: {
    istitutoId: string;
    classe: string;
    materia: string;
    studenteNome: string;
  }) => MaterialeDidattico[];
  semplificaTestoConIA: (testoOriginale: string) => string;
  estraiParoleChiaveIA: (testo: string) => string[];
  applicaSemplificazioneAMateriale: (materialeId: string) => void;
  aggiungiDomandaQuiz: (dati: NuovaDomandaQuizInput) => void;
  modificaDomandaQuiz: (domandaId: string, modifiche: ModificaDomandaQuizInput) => void;
  eliminaDomandaQuiz: (domandaId: string) => void;
  pubblicaQuiz: (dati: NuovoQuizInput) => QuizDidattico | null;
  aggiornaConfigurazioneQuiz: (
    quizId: string,
    config: Partial<
      Pick<
        QuizDidattico,
        'accumuloPuntiRipetizione' | 'sogliaErroriAllerta' | 'pubblico' | 'pubblicato'
      >
    >
  ) => void;
  ottieniQuizStudente: (params: {
    istitutoId: string;
    classe: string;
    materia: string;
  }) => QuizDidattico[];
  ottieniQuizMateriaStudente: (params: {
    istitutoId: string;
    classe: string;
    materia: string;
    studenteId: string;
  }) => RiepilogoQuizStudente[];
  ottieniQuizArchivioPubblico: (params?: { materia?: string }) => QuizDidattico[];
  ottieniMaterieArchivioPubblico: () => string[];
  ottieniRipassoArchivioPubblico: (
    quizId: string,
    studenteId: string
  ) => RipassoQuizArchivioPubblico | null;
  valutaRipassoArchivioPubblico: (params: {
    quizId: string;
    studenteId: string;
    risposte: InputRispostaQuiz[];
    tolleranzaOrtograficaAttiva?: boolean;
  }) => EsitoRipassoArchivioPubblico | null;
  ottieniRiepilogoPreInvio: (params: {
    quizId: string;
    risposte: InputRispostaQuiz[];
  }) => VoceRiepilogoPreInvio[];
  ottieniConfrontoConsegna: (consegnaId: string) => VoceConfrontoConsegna[];
  inviaConsegnaQuiz: (
    dati: InputInvioConsegnaQuiz
  ) => { consegna: ConsegnaQuiz; allerteAttivate: string[] } | null;
  sbloccaSpiegazioneRisposta: (consegnaId: string, domandaId: string) => void;
  valutaConsegnaDocente: (
    consegnaId: string,
    valutazioni: ValutazioneRispostaDocenteInput[]
  ) => void;
  ottieniConsegneStudenteQuiz: (quizId: string, studenteId: string) => ConsegnaQuiz[];
  valutaRispostaQuiz: (
    domandaId: string,
    rispostaUtente: string,
    opzioni?: OpzioniValutazioneQuiz
  ) => EsitoValutazioneQuiz;
  registraTentativoQuiz: (dati: {
    studenteNome: string;
    studenteId?: string;
    classeId?: string;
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
  ottieniAllerteDocente: (docenteId?: string, istitutoId?: string) => NotificaDidattica[];
  generaDomandeDaMaterialeIA: (materialeId: string) => DomandaQuiz[];
  ottieniXpStudente: (studenteNome: string) => number;
  ottieniBadgeStudente: (studenteNome: string) => string[];
  ottieniObiettivoClasse: (istitutoId: string, classe: string) => ObiettivoClasse | null;
  ottieniProgressoIndividuale: (params: {
    studenteId: string;
    materia?: string;
  }) => ProgressoIndividualeProfilo;
  ottieniProgressoCooperativo: (params: {
    istitutoId: string;
    classe: string;
    materia?: string;
  }) => ProgressoCooperativoProfilo | null;
  ottieniBadgeProfilo: (params: {
    studenteId: string;
    istitutoId: string;
    classe: string;
    materia?: string;
    soloMateria?: boolean;
  }) => BadgeTraguardo[];
  ottieniRiepilogoPeriodico: (params: {
    studenteId: string;
    cadenza?: CadenzaRiepilogo;
  }) => RiepilogoPeriodicoStudente;
  haSuperatoDomanda: (domandaId: string, studenteNome?: string) => boolean;
  assegnaXp: (
    punti: number,
    nuovoBadge?: string,
    opzioni?: OpzioniAssegnaXp
  ) => { xpAssegnati: number; badgeSbloccato: boolean };
  ottieniContattiChatMateria: (params: {
    istitutoId: string;
    classe: string;
    materia: string;
  }) => ContattiChatMateria;
  aggiornaPartecipanteStanzaChat: (
    stanzaId: string,
    nomeStudente: string,
    azione: 'aggiungi' | 'rimuovi'
  ) => void;
  ottieniMessaggiFiltrati: (filtro: FiltroMessaggiChat) => MessaggioChat[];
  inviaMessaggioFiltrato: (dati: {
    stanzaId: string;
    tipoCanale: TipoCanaleChat;
    classeId: string;
    materiaId: string;
    materia: string;
    mittenteId: string;
    autore: string;
    ruolo: RuoloUtente;
    testo: string;
    destinatarioId?: string;
    destinatarioNome?: string;
  }) => void;
  inviaMessaggioChat: (
    stanzaId: string,
    autore: string,
    ruolo: RuoloUtente,
    testo: string,
    meta?: MetaMessaggioChat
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
    ruolo?: RuoloUtente,
    studenteRiferimento?: string,
    istitutoId?: string
  ) => void;
}

const CHIAVE_STORAGE_DIDATTICA = 'lumedu_didattica_v2';
const SOGLIA_ERRORI_CONSECUTIVI_DEFAULT = 3;
const STUDENTE_RIFERIMENTO_DEFAULT = 'Marco Rossi';
const ID_STUDENTE_DEFAULT = 'stu-marco';
const PUNTI_MAX_DOMANDA_DEFAULT = 10;

const MATERIE_LINGUISTICHE = new Set([
  'italiano',
  'inglese',
  'francese',
  'spagnolo',
  'tedesco',
  'latino',
  'greco',
  'grammatica',
  'letteratura',
  'lingua',
  'lingue',
]);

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

const ANAGRAFICA_ID_STUDENTI: Record<string, string> = {
  'marco rossi': 'stu-marco',
  'sara neri': 'stu-sara',
  'luca verdi': 'stu-luca',
  'giulia rossi': 'stu-giulia',
  'davide blu': 'stu-davide',
};

const MIGRAZIONE_NOMI_DOCENTI: Record<string, string> = {
  'Prof. Marco Ferri': 'Prof. Lorenzo Conti',
  'Prof.ssa Anna Conti': 'Prof.ssa Giulia Ferri',
};

function normalizzaNomeDocenteDemo(nome?: string): string | undefined {
  if (!nome) return nome;
  return MIGRAZIONE_NOMI_DOCENTI[nome] ?? nome;
}

function normalizzaTesto(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:!?()«»"’']/g, '')
    .replace(/\s+/g, ' ');
}

export function generaMateriaId(materia: string): string {
  return normalizzaTesto(materia).replace(/\s+/g, '-');
}

function controllaMateriaLinguistica(materia: string, gruppi?: GruppoClasse[]): boolean {
  const norm = normalizzaTesto(materia);
  if (gruppi) {
    const gruppo = gruppi.find((g) => normalizzaTesto(g.materia) === norm);
    if (typeof gruppo?.isLinguistica === 'boolean') return gruppo.isLinguistica;
  }
  if (MATERIE_LINGUISTICHE.has(norm)) return true;
  return norm.split(' ').some((parola) => MATERIE_LINGUISTICHE.has(parola));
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

function dataIsoGiorniFa(giorni: number): string {
  return new Date(Date.now() - giorni * 24 * 60 * 60 * 1000).toISOString();
}

function formattaDataBreve(data: Date): string {
  return data.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
}

function giorniPerCadenza(cadenza: CadenzaRiepilogo): number {
  if (cadenza === 'bisettimanale') return 14;
  if (cadenza === 'mensile') return 30;
  return 7;
}

function unisciStudentiDsa(studentiAbilitati: string[], studentiDsa?: string[]): string[] {
  const mappa = new Map<string, string>();
  for (const nome of [...studentiAbilitati, ...(studentiDsa ?? [])]) {
    const pulito = nome.trim();
    const norm = normalizzaTesto(pulito);
    if (norm && !mappa.has(norm)) {
      mappa.set(norm, pulito);
    }
  }
  return Array.from(mappa.values());
}

// LumEdu è riservata esclusivamente agli studenti con DSA
const GRUPPI_INIZIALI: GruppoClasse[] = [
  {
    id: 'grp-2a-scienze',
    istitutoId: 'ist-salvemini',
    nome: '2A',
    materia: 'Scienze',
    materiaId: 'scienze',
    isLinguistica: false,
    docenteId: 'doc-1',
    docenteNome: 'Prof.ssa Elena Bianchi',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
    studentiDsa: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
  },
  {
    id: 'grp-2a-mate',
    istitutoId: 'ist-salvemini',
    nome: '2A',
    materia: 'Matematica',
    materiaId: 'matematica',
    isLinguistica: false,
    docenteId: 'doc-1',
    docenteNome: 'Prof.ssa Elena Bianchi',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri'],
    studentiDsa: ['Marco Rossi', 'Sara Neri'],
  },
  {
    id: 'grp-2a-italiano',
    istitutoId: 'ist-salvemini',
    nome: '2A',
    materia: 'Italiano',
    materiaId: 'italiano',
    isLinguistica: true,
    docenteId: 'doc-2',
    docenteNome: 'Prof. Lorenzo Conti',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
    studentiDsa: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
  },
  {
    id: 'grp-2a-inglese',
    istitutoId: 'ist-salvemini',
    nome: '2A',
    materia: 'Inglese',
    materiaId: 'inglese',
    isLinguistica: true,
    docenteId: 'doc-3',
    docenteNome: 'Prof.ssa Giulia Ferri',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
    studentiDsa: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
  },
  {
    id: 'grp-1b-info',
    istitutoId: 'ist-panetti',
    nome: '1B',
    materia: 'Informatica',
    materiaId: 'informatica',
    isLinguistica: false,
    docenteId: 'doc-4',
    docenteNome: 'Prof. Paolo Nardi',
    studentiAbilitati: ['Giulia Rossi', 'Davide Blu'],
    studentiDsa: ['Giulia Rossi', 'Davide Blu'],
  },
];

const MATERIALI_INIZIALI: MaterialeDidattico[] = [
  {
    id: 'mat-fotosintesi-1',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-1',
    autoreNome: 'Prof.ssa Elena Bianchi',
    materia: 'Scienze',
    materiaId: 'scienze',
    origine: 'docente',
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
    consigliatoDaDocenteId: 'doc-1',
    consigliatoDaDocenteNome: 'Prof.ssa Elena Bianchi',
    likes: 18,
    piaciutoDaMe: false,
    piaciutiDaUtenti: [],
  },
  {
    id: 'mat-ecosistemi-archivio-consigliato',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-ext-1',
    autoreNome: 'Prof. Carlo Rinaldi (Archivio Pubblico)',
    materia: 'Scienze',
    materiaId: 'scienze',
    origine: 'archivio_pubblico',
    titolo: 'Catena Alimentare ed Ecosistemi — Mappa Visiva',
    contenuto:
      'In un ecosistema i produttori trasformano la luce solare in nutrimento, i consumatori primari si nutrono dei produttori e i decompositori restituiscono sali minerali al suolo.',
    contenutoSemplificato:
      'Le piante producono energia. Gli erbivori mangiano le piante. I carnivori mangiano gli erbivori. I decompositori riciclano tutto nel terreno.',
    paroleChiave: ['Ecosistema', 'Produttori', 'Consumatori', 'Decompositori'],
    visibilita: 'tutte_classi_materia',
    pubblico: true,
    isBozza: false,
    consigliatoDalDocente: true,
    consigliatoDaDocenteId: 'doc-1',
    consigliatoDaDocenteNome: 'Prof.ssa Elena Bianchi',
    likes: 31,
    piaciutoDaMe: false,
    piaciutiDaUtenti: [],
  },
  {
    id: 'mat-vulcani-archivio-non-consigliato',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-ext-2',
    autoreNome: 'Archivio Pubblico',
    materia: 'Scienze',
    materiaId: 'scienze',
    origine: 'archivio_pubblico',
    titolo: 'Vulcani e Tettonica (non consigliato dal docente)',
    contenuto:
      'Questo materiale pubblico non è stato consigliato dal docente della classe e non deve comparire nella vista Lezioni dello studente.',
    paroleChiave: ['Vulcani', 'Magma'],
    visibilita: 'tutte_classi_materia',
    pubblico: true,
    isBozza: false,
    consigliatoDalDocente: false,
    likes: 5,
    piaciutoDaMe: false,
    piaciutiDaUtenti: [],
  },
  {
    id: 'mat-frazioni-2',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-1',
    autoreNome: 'Prof.ssa Elena Bianchi',
    materia: 'Matematica',
    materiaId: 'matematica',
    classeId: '2A',
    origine: 'docente',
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
    consigliatoDaDocenteId: 'doc-1',
    consigliatoDaDocenteNome: 'Prof.ssa Elena Bianchi',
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
    materiaId: 'matematica',
    origine: 'docente',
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
    id: 'mat-italiano-analisi-1',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-2',
    autoreNome: 'Prof. Lorenzo Conti',
    materia: 'Italiano',
    materiaId: 'italiano',
    classeId: '2A',
    origine: 'docente',
    titolo: 'Analisi Logica — Soggetto e Predicato',
    contenuto:
      'Nella frase semplice il soggetto indica chi compie o subisce l’azione descritta dal predicato. Il predicato verbale esprime un’azione, mentre il predicato nominale unisce il soggetto a un nome o aggettivo tramite il verbo essere.',
    contenutoSemplificato:
      'Chiediti prima qual è il verbo (predicato), poi chiedi "chi fa questa azione?" per trovare subito il soggetto.',
    paroleChiave: ['Soggetto', 'Predicato verbale', 'Predicato nominale'],
    visibilita: 'singola_classe',
    destinatarioSpecifica: '2A',
    pubblico: false,
    isBozza: false,
    consigliatoDalDocente: true,
    consigliatoDaDocenteId: 'doc-2',
    consigliatoDaDocenteNome: 'Prof. Lorenzo Conti',
    likes: 9,
    piaciutoDaMe: false,
    piaciutiDaUtenti: [],
  },
  {
    id: 'mat-inglese-present-1',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-3',
    autoreNome: 'Prof.ssa Giulia Ferri',
    materia: 'Inglese',
    materiaId: 'inglese',
    classeId: '2A',
    origine: 'docente',
    titolo: 'Present Simple — Tabella Rapida',
    contenuto:
      'Il Present Simple descrive azioni abituali e fatti sempre veri. Alla terza persona singolare (he, she, it) si aggiunge -s oppure -es alla forma base del verbo.',
    contenutoSemplificato:
      'Usa il Present Simple per le abitudini. Ricorda solo la -s finale con he, she, it.',
    paroleChiave: ['Present Simple', 'Abitudini', 'Terza persona'],
    visibilita: 'singola_classe',
    destinatarioSpecifica: '2A',
    pubblico: true,
    isBozza: false,
    consigliatoDalDocente: true,
    consigliatoDaDocenteId: 'doc-3',
    consigliatoDaDocenteNome: 'Prof.ssa Giulia Ferri',
    likes: 12,
    piaciutoDaMe: false,
    piaciutiDaUtenti: [],
  },
  {
    id: 'mat-bozza-respirazione-4',
    istitutoId: 'ist-salvemini',
    autoreId: 'doc-1',
    autoreNome: 'Prof.ssa Elena Bianchi',
    materia: 'Scienze',
    materiaId: 'scienze',
    origine: 'docente',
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
    puntiMax: 10,
    spiegazione: 'La clorofilla è il pigmento verde che assorbe l’energia luminosa del sole.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-scienze-2',
    materia: 'Scienze',
    tipo: 'aperta',
    testo: 'Quale gas viene liberato dalle piante nell’aria durante la fotosintesi?',
    rispostaAttesa: 'Ossigeno',
    puntiMax: 10,
    spiegazione: 'Durante la fotosintesi la pianta produce glucosio e libera ossigeno nell’aria.',
    tolleranzaOrtografica: true,
  },
  {
    id: 'quiz-scienze-3',
    materia: 'Scienze',
    tipo: 'chiusa',
    testo: 'In una catena alimentare, quale ruolo svolgono le piante verdi?',
    opzioni: ['Produttori', 'Consumatori primari', 'Decompositori'],
    indiceCorretto: 0,
    puntiMax: 10,
    spiegazione: 'Le piante sono organismi produttori perché producono nutrimento dalla luce solare.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-scienze-4',
    materia: 'Scienze',
    tipo: 'aperta',
    testo: 'Spiega con una breve frase perché i decompositori sono utili all’ecosistema.',
    rispostaAttesa: 'restituiscono sali minerali al suolo',
    puntiMax: 10,
    spiegazione: 'I decompositori trasformano i resti organici in sostanze nutritive utili al terreno.',
    tolleranzaOrtografica: true,
  },
  {
    id: 'quiz-mate-1',
    materia: 'Matematica',
    tipo: 'numerica',
    testo: 'Quanti centimetri (cm) corrispondono a 3 metri (m)? Scrivi il numero.',
    valoreNumerico: 300,
    puntiMax: 10,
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
    puntiMax: 10,
    spiegazione: 'Moltiplicando numeratore e denominatore di 1/2 per 2 si ottiene 2/4.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-mate-3',
    materia: 'Matematica',
    tipo: 'chiusa',
    testo: 'Quale operazione serve per passare da chilometri (km) a metri (m)?',
    opzioni: ['Moltiplicare per 1000', 'Dividere per 100', 'Moltiplicare per 10'],
    indiceCorretto: 0,
    puntiMax: 10,
    spiegazione: 'Tra chilometri e metri ci sono tre gradini (hm, dam, m): si moltiplica per 10 × 10 × 10 = 1000.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-italiano-1',
    materia: 'Italiano',
    tipo: 'chiusa',
    testo: 'Nella frase "Marco legge un libro", quale parola è il soggetto?',
    opzioni: ['Marco', 'legge', 'un libro'],
    indiceCorretto: 0,
    puntiMax: 10,
    spiegazione: 'Il soggetto è chi compie l’azione indicata dal verbo "legge", quindi Marco.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-italiano-2',
    materia: 'Italiano',
    tipo: 'aperta',
    testo: 'Scrivi la parola corretta che indica il verbo unito al soggetto nella frase "Il sole è alto".',
    rispostaAttesa: 'predicato nominale',
    puntiMax: 10,
    spiegazione: 'Il verbo essere seguito da un aggettivo forma un predicato nominale.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-inglese-1',
    materia: 'Inglese',
    tipo: 'chiusa',
    testo: 'Scegli la forma corretta al Present Simple: "She ___ to school every day."',
    opzioni: ['goes', 'go', 'going'],
    indiceCorretto: 0,
    puntiMax: 10,
    spiegazione: 'Con la terza persona singolare (she) al Present Simple si aggiunge -es al verbo go.',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-inglese-2',
    materia: 'Inglese',
    tipo: 'aperta',
    testo: 'Traduci in inglese la frase "Lui legge ogni sera".',
    rispostaAttesa: 'He reads every evening',
    puntiMax: 10,
    spiegazione: 'Alla terza persona singolare il verbo "read" prende la -s: "He reads every evening".',
    tolleranzaOrtografica: false,
  },
  {
    id: 'quiz-info-1',
    materia: 'Informatica',
    tipo: 'aperta',
    testo: 'Quale componente hardware memorizza temporaneamente i dati dei programmi in esecuzione?',
    rispostaAttesa: 'RAM',
    puntiMax: 10,
    spiegazione: 'La memoria RAM è la memoria centrale volatile usata durante l’esecuzione.',
    tolleranzaOrtografica: true,
  },
];

const QUIZ_DIDATTICI_INIZIALI: QuizDidattico[] = [
  {
    id: 'qz-scienze-fotosintesi',
    istitutoId: 'ist-salvemini',
    classeId: '2A',
    materia: 'Scienze',
    materiaId: 'scienze',
    docenteId: 'doc-1',
    docenteNome: 'Prof.ssa Elena Bianchi',
    isMateriaLinguistica: false,
    titolo: 'Fotosintesi Clorofilliana',
    argomento: 'Fotosintesi Clorofilliana',
    pubblico: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(12),
    domande: DOMANDE_QUIZ_INIZIALI.filter(
      (d) => d.id === 'quiz-scienze-1' || d.id === 'quiz-scienze-2'
    ),
  },
  {
    id: 'qz-scienze-ecosistemi',
    istitutoId: 'ist-salvemini',
    classeId: '2A',
    materia: 'Scienze',
    materiaId: 'scienze',
    docenteId: 'doc-1',
    docenteNome: 'Prof.ssa Elena Bianchi',
    isMateriaLinguistica: false,
    titolo: 'Catena Alimentare ed Ecosistemi',
    argomento: 'Ecosistemi',
    pubblico: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(3),
    domande: DOMANDE_QUIZ_INIZIALI.filter(
      (d) => d.id === 'quiz-scienze-3' || d.id === 'quiz-scienze-4'
    ),
  },
  {
    id: 'qz-mate-frazioni',
    istitutoId: 'ist-salvemini',
    classeId: '2A',
    materia: 'Matematica',
    materiaId: 'matematica',
    docenteId: 'doc-1',
    docenteNome: 'Prof.ssa Elena Bianchi',
    isMateriaLinguistica: false,
    titolo: 'Frazioni Equivalenti',
    argomento: 'Frazioni',
    pubblico: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(11),
    domande: DOMANDE_QUIZ_INIZIALI.filter((d) => d.id === 'quiz-mate-2'),
  },
  {
    id: 'qz-mate-equivalenze',
    istitutoId: 'ist-salvemini',
    classeId: '2A',
    materia: 'Matematica',
    materiaId: 'matematica',
    docenteId: 'doc-1',
    docenteNome: 'Prof.ssa Elena Bianchi',
    isMateriaLinguistica: false,
    titolo: 'Equivalenze con il Metro',
    argomento: 'Equivalenze',
    pubblico: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(2),
    domande: DOMANDE_QUIZ_INIZIALI.filter(
      (d) => d.id === 'quiz-mate-1' || d.id === 'quiz-mate-3'
    ),
  },
  {
    id: 'qz-italiano-grammatica',
    istitutoId: 'ist-salvemini',
    classeId: '2A',
    materia: 'Italiano',
    materiaId: 'italiano',
    docenteId: 'doc-2',
    docenteNome: 'Prof. Lorenzo Conti',
    isMateriaLinguistica: true,
    titolo: 'Soggetto e Predicato',
    argomento: 'Analisi Logica',
    pubblico: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(10),
    domande: DOMANDE_QUIZ_INIZIALI.filter(
      (d) => d.id === 'quiz-italiano-1' || d.id === 'quiz-italiano-2'
    ),
  },
  {
    id: 'qz-inglese-vocaboli',
    istitutoId: 'ist-salvemini',
    classeId: '2A',
    materia: 'Inglese',
    materiaId: 'inglese',
    docenteId: 'doc-3',
    docenteNome: 'Prof.ssa Giulia Ferri',
    isMateriaLinguistica: true,
    titolo: 'Present Simple',
    argomento: 'Present Simple',
    pubblico: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: true,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(4),
    domande: DOMANDE_QUIZ_INIZIALI.filter(
      (d) => d.id === 'quiz-inglese-1' || d.id === 'quiz-inglese-2'
    ),
  },
  {
    id: 'qz-info-hardware',
    istitutoId: 'ist-panetti',
    classeId: '1B',
    materia: 'Informatica',
    materiaId: 'informatica',
    docenteId: 'doc-4',
    docenteNome: 'Prof. Paolo Nardi',
    isMateriaLinguistica: false,
    titolo: 'Memoria RAM e Hardware',
    argomento: 'Hardware',
    pubblico: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(5),
    domande: DOMANDE_QUIZ_INIZIALI.filter((d) => d.id === 'quiz-info-1'),
  },
];

/** Quiz condivisi pubblicamente nell'archivio piattaforma da docenti di altri istituti. */
const QUIZ_ARCHIVIO_PUBBLICO_EXT_INIZIALI: QuizDidattico[] = [
  {
    id: 'qz-pub-panetti-mate-1',
    istitutoId: 'ist-panetti',
    classeId: '2C',
    materia: 'Matematica',
    materiaId: 'matematica',
    docenteId: 'doc-4',
    docenteNome: 'Prof. Paolo Nardi',
    isMateriaLinguistica: false,
    titolo: 'Equazioni di Primo Grado — Ripasso Guidato',
    argomento: 'Equazioni lineari',
    pubblico: true,
    pubblicato: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(6),
    domande: [
      {
        id: 'q-pub-mat-1',
        materia: 'Matematica',
        tipo: 'numerica',
        testo: 'Risolvi l’equazione x + 7 = 15. Quanto vale x?',
        valoreNumerico: 8,
        puntiMax: 10,
        spiegazione: 'Sottraendo 7 da entrambi i membri si ottiene x = 15 - 7 = 8.',
        tolleranzaOrtografica: false,
      },
      {
        id: 'q-pub-mat-2',
        materia: 'Matematica',
        tipo: 'chiusa',
        sottotipoChiusa: 'scelta_multipla',
        testo: 'Qual è la soluzione dell’equazione 2x = 18?',
        opzioni: ['x = 9', 'x = 16', 'x = 36'],
        indiceCorretto: 0,
        puntiMax: 10,
        spiegazione: 'Dividendo entrambi i membri per 2 si trova x = 18 / 2 = 9.',
        tolleranzaOrtografica: false,
      },
      {
        id: 'q-pub-mat-3',
        materia: 'Matematica',
        tipo: 'aperta',
        testo: 'Spiega con parole tue cosa significa spostare un termine da un membro all’altro cambiando segno.',
        rispostaAttesa: 'Applicare il primo principio di equivalenza sommando o sottraendo la stessa quantità a entrambi i membri.',
        puntiMax: 10,
        spiegazione: 'La regola del trasporto deriva dal primo principio di equivalenza delle equazioni.',
        tolleranzaOrtografica: true,
      },
    ],
  },
  {
    id: 'qz-pub-duni-ita-1',
    istitutoId: 'ist-duni',
    classeId: '3A',
    materia: 'Italiano',
    materiaId: 'italiano',
    docenteId: 'doc-duni-1',
    docenteNome: 'Prof.ssa Chiara Greco',
    isMateriaLinguistica: true,
    titolo: 'Figure Retoriche nel Testo Poetico',
    argomento: 'Similitudine e Metafora',
    pubblico: true,
    pubblicato: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(4),
    domande: [
      {
        id: 'q-pub-ita-1',
        materia: 'Italiano',
        tipo: 'chiusa',
        sottotipoChiusa: 'scelta_multipla',
        testo: 'La frase «Sei veloce come un fulmine» quale figura retorica contiene?',
        opzioni: ['Similitudine', 'Metafora', 'Anafora'],
        indiceCorretto: 0,
        puntiMax: 10,
        spiegazione: 'La similitudine mette a confronto due elementi usando parole di collegamento come "come" o "sembra".',
        tolleranzaOrtografica: false,
      },
      {
        id: 'q-pub-ita-2',
        materia: 'Italiano',
        tipo: 'aperta',
        testo: 'Scrivi un breve esempio di metafora (senza usare la parola "come").',
        rispostaAttesa: 'Sei un fulmine / Quel ragazzo è un leone',
        puntiMax: 10,
        spiegazione: 'La metafora è una similitudine abbreviata che sostituisce direttamente un termine con un altro.',
        tolleranzaOrtografica: false,
      },
    ],
  },
  {
    id: 'qz-pub-duni-storia-1',
    istitutoId: 'ist-duni',
    classeId: '3A',
    materia: 'Storia',
    materiaId: 'storia',
    docenteId: 'doc-duni-2',
    docenteNome: 'Prof. Matteo Pellegrini',
    isMateriaLinguistica: false,
    titolo: 'La Prima Rivoluzione Industriale',
    argomento: 'Macchina a vapore e fabbriche',
    pubblico: true,
    pubblicato: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(7),
    domande: [
      {
        id: 'q-pub-sto-1',
        materia: 'Storia',
        tipo: 'chiusa',
        sottotipoChiusa: 'scelta_multipla',
        testo: 'In quale Paese ebbe inizio la Prima Rivoluzione Industriale nel XVIII secolo?',
        opzioni: ['Gran Bretagna', 'Francia', 'Spagna'],
        indiceCorretto: 0,
        puntiMax: 10,
        spiegazione: 'La Prima Rivoluzione Industriale iniziò in Gran Bretagna attorno al 1760.',
        tolleranzaOrtografica: false,
      },
      {
        id: 'q-pub-sto-2',
        materia: 'Storia',
        tipo: 'chiusa',
        sottotipoChiusa: 'risposta_breve',
        testo: 'Quale combustibile fossile alimentava principalmente la macchina a vapore?',
        rispostaAttesa: 'carbone',
        sinonimiAccettati: ['carbon fossile'],
        puntiMax: 10,
        spiegazione: 'Il carbone permetteva di generare il calore necessario per produrre vapore nelle caldaie.',
        tolleranzaOrtografica: true,
      },
    ],
  },
  {
    id: 'qz-pub-fermi-sci-1',
    istitutoId: 'ist-fermi',
    classeId: '2A',
    materia: 'Scienze',
    materiaId: 'scienze',
    docenteId: 'doc-fermi-1',
    docenteNome: 'Prof.ssa Laura Santoro',
    isMateriaLinguistica: false,
    titolo: 'Il Sistema Solare e i Pianeti',
    argomento: 'Astronomia di base',
    pubblico: true,
    pubblicato: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(3),
    domande: [
      {
        id: 'q-pub-sci-1',
        materia: 'Scienze',
        tipo: 'numerica',
        testo: 'Quanti sono i pianeti principali del Sistema Solare?',
        valoreNumerico: 8,
        puntiMax: 10,
        spiegazione: 'I pianeti principali sono 8: Mercurio, Venere, Terra, Marte, Giove, Saturno, Urano e Nettuno.',
        tolleranzaOrtografica: false,
      },
      {
        id: 'q-pub-sci-2',
        materia: 'Scienze',
        tipo: 'chiusa',
        sottotipoChiusa: 'risposta_breve',
        testo: 'Qual è il pianeta più vicino al Sole?',
        rispostaAttesa: 'Mercurio',
        puntiMax: 10,
        spiegazione: 'Mercurio orbita più vicino al Sole rispetto a tutti gli altri pianeti.',
        tolleranzaOrtografica: true,
      },
    ],
  },
  {
    id: 'qz-pub-galilei-ing-1',
    istitutoId: 'ist-galilei',
    classeId: '2B',
    materia: 'Inglese',
    materiaId: 'inglese',
    docenteId: 'doc-galilei-1',
    docenteNome: 'Prof.ssa Elena Moretti',
    isMateriaLinguistica: true,
    titolo: 'Past Simple — Verbi Regolari e Irregolari',
    argomento: 'Past Simple',
    pubblico: true,
    pubblicato: true,
    isCompitoInClasse: false,
    accumuloPuntiRipetizione: false,
    sogliaErroriAllerta: SOGLIA_ERRORI_CONSECUTIVI_DEFAULT,
    dataPubblicazione: dataIsoGiorniFa(2),
    domande: [
      {
        id: 'q-pub-ing-1',
        materia: 'Inglese',
        tipo: 'chiusa',
        sottotipoChiusa: 'scelta_multipla',
        testo: 'Scegli il Past Simple corretto del verbo «go»: «Yesterday I ___ to the cinema.»',
        opzioni: ['went', 'goed', 'going'],
        indiceCorretto: 0,
        puntiMax: 10,
        spiegazione: 'Il verbo "go" è irregolare: il suo Past Simple è "went".',
        tolleranzaOrtografica: false,
      },
      {
        id: 'q-pub-ing-2',
        materia: 'Inglese',
        tipo: 'chiusa',
        sottotipoChiusa: 'risposta_breve',
        testo: 'Scrivi il Past Simple del verbo regolare «play».',
        rispostaAttesa: 'played',
        puntiMax: 10,
        spiegazione: 'I verbi regolari aggiungono -ed alla forma base: play diventa played.',
        tolleranzaOrtografica: false,
      },
    ],
  },
];

function creaConsegneIniziali(): ConsegnaQuiz[] {
  return [
    {
      id: 'csg-marco-scienze-prev',
      quizId: 'qz-scienze-fotosintesi',
      materia: 'Scienze',
      materiaId: 'scienze',
      classeId: '2A',
      studenteId: 'stu-marco',
      studenteNome: 'Marco Rossi',
      numeroTentativo: 1,
      isRipasso: false,
      inviatoAlDocente: true,
      dataInvio: dataIsoGiorniFa(9),
      stato: 'revisionato_docente',
      risposte: [
        {
          domandaId: 'quiz-scienze-1',
          tipo: 'chiusa',
          indiceSelezionato: 0,
          esitoAutomatico: 'esatta',
          punteggioMax: 10,
          punteggioAutomatico: 10,
          punteggioFinale: 10,
          statoValutazione: 'confermata_docente',
          spiegazioneSbloccata: false,
        },
        {
          domandaId: 'quiz-scienze-2',
          tipo: 'aperta',
          testoRisposta: 'osigeno',
          esitoAutomatico: 'in_attesa_docente',
          punteggioMax: 10,
          punteggioFinale: 10,
          statoValutazione: 'revisionata_docente',
          avvisoOrtografico:
            'Risposta esatta! Punteggio pieno assegnato. Piccolo promemoria di grafia: «Ossigeno».',
          grafiaCorrettaSuggerita: 'Ossigeno',
          feedbackDocente:
            'Ottima risposta concettuale! Punteggio pieno confermato; ricorda solo la doppia s in "ossigeno".',
          spiegazioneSbloccata: false,
        },
      ],
      punteggioAutoChiuse: 10,
      punteggioDocenteTotale: 20,
      punteggioMassimoTotale: 20,
      puntiAssegnati: 20,
    },
    {
      id: 'csg-marco-mate-prev',
      quizId: 'qz-mate-frazioni',
      materia: 'Matematica',
      materiaId: 'matematica',
      classeId: '2A',
      studenteId: 'stu-marco',
      studenteNome: 'Marco Rossi',
      numeroTentativo: 1,
      isRipasso: false,
      inviatoAlDocente: true,
      dataInvio: dataIsoGiorniFa(10),
      stato: 'revisionato_docente',
      risposte: [
        {
          domandaId: 'quiz-mate-2',
          tipo: 'chiusa',
          indiceSelezionato: 1,
          esitoAutomatico: 'errata',
          punteggioMax: 10,
          punteggioAutomatico: 0,
          punteggioFinale: 6,
          statoValutazione: 'revisionata_docente',
          feedbackDocente: 'Ragionamento parziale riconosciuto, ripassa il confronto visivo.',
          spiegazioneSbloccata: false,
        },
      ],
      punteggioAutoChiuse: 0,
      punteggioDocenteTotale: 6,
      punteggioMassimoTotale: 10,
      puntiAssegnati: 6,
    },
    {
      id: 'csg-marco-mate-curr',
      quizId: 'qz-mate-equivalenze',
      materia: 'Matematica',
      materiaId: 'matematica',
      classeId: '2A',
      studenteId: 'stu-marco',
      studenteNome: 'Marco Rossi',
      numeroTentativo: 1,
      isRipasso: false,
      inviatoAlDocente: true,
      dataInvio: dataIsoGiorniFa(1),
      stato: 'revisionato_docente',
      risposte: [
        {
          domandaId: 'quiz-mate-1',
          tipo: 'numerica',
          testoRisposta: '300',
          esitoAutomatico: 'esatta',
          punteggioMax: 10,
          punteggioAutomatico: 10,
          punteggioFinale: 10,
          statoValutazione: 'confermata_docente',
          spiegazioneSbloccata: false,
        },
        {
          domandaId: 'quiz-mate-3',
          tipo: 'chiusa',
          indiceSelezionato: 0,
          esitoAutomatico: 'esatta',
          punteggioMax: 10,
          punteggioAutomatico: 10,
          punteggioFinale: 10,
          statoValutazione: 'confermata_docente',
          spiegazioneSbloccata: false,
        },
      ],
      punteggioAutoChiuse: 20,
      punteggioDocenteTotale: 20,
      punteggioMassimoTotale: 20,
      puntiAssegnati: 20,
    },
    {
      id: 'csg-marco-italiano-prev',
      quizId: 'qz-italiano-grammatica',
      materia: 'Italiano',
      materiaId: 'italiano',
      classeId: '2A',
      studenteId: 'stu-marco',
      studenteNome: 'Marco Rossi',
      numeroTentativo: 1,
      isRipasso: false,
      inviatoAlDocente: true,
      dataInvio: dataIsoGiorniFa(11),
      stato: 'revisionato_docente',
      risposte: [
        {
          domandaId: 'quiz-italiano-1',
          tipo: 'chiusa',
          indiceSelezionato: 0,
          esitoAutomatico: 'esatta',
          punteggioMax: 10,
          punteggioAutomatico: 10,
          punteggioFinale: 10,
          statoValutazione: 'confermata_docente',
          spiegazioneSbloccata: false,
        },
        {
          domandaId: 'quiz-italiano-2',
          tipo: 'aperta',
          testoRisposta: 'predicato nominale',
          esitoAutomatico: 'in_attesa_docente',
          punteggioMax: 10,
          punteggioFinale: 10,
          statoValutazione: 'revisionata_docente',
          feedbackDocente: 'Perfetto, ottima distinzione.',
          spiegazioneSbloccata: false,
        },
      ],
      punteggioAutoChiuse: 10,
      punteggioDocenteTotale: 20,
      punteggioMassimoTotale: 20,
      puntiAssegnati: 20,
    },
    {
      id: 'csg-marco-inglese-curr',
      quizId: 'qz-inglese-vocaboli',
      materia: 'Inglese',
      materiaId: 'inglese',
      classeId: '2A',
      studenteId: 'stu-marco',
      studenteNome: 'Marco Rossi',
      numeroTentativo: 1,
      isRipasso: false,
      inviatoAlDocente: true,
      dataInvio: dataIsoGiorniFa(2),
      stato: 'inviato_in_attesa',
      risposte: [
        {
          domandaId: 'quiz-inglese-1',
          tipo: 'chiusa',
          indiceSelezionato: 0,
          esitoAutomatico: 'esatta',
          punteggioMax: 10,
          punteggioAutomatico: 10,
          statoValutazione: 'provvisoria_automatica',
          spiegazioneSbloccata: false,
        },
        {
          domandaId: 'quiz-inglese-2',
          tipo: 'aperta',
          testoRisposta: 'He reads every evening',
          esitoAutomatico: 'in_attesa_docente',
          punteggioMax: 10,
          statoValutazione: 'in_attesa_docente',
          spiegazioneSbloccata: false,
        },
      ],
      punteggioAutoChiuse: 10,
      punteggioMassimoTotale: 20,
      puntiAssegnati: 10,
    },
    {
      id: 'csg-sara-scienze-curr',
      quizId: 'qz-scienze-fotosintesi',
      materia: 'Scienze',
      materiaId: 'scienze',
      classeId: '2A',
      studenteId: 'stu-sara',
      studenteNome: 'Sara Neri',
      numeroTentativo: 1,
      isRipasso: false,
      inviatoAlDocente: true,
      dataInvio: dataIsoGiorniFa(2),
      stato: 'revisionato_docente',
      risposte: [
        {
          domandaId: 'quiz-scienze-1',
          tipo: 'chiusa',
          indiceSelezionato: 0,
          esitoAutomatico: 'esatta',
          punteggioMax: 10,
          punteggioAutomatico: 10,
          punteggioFinale: 10,
          statoValutazione: 'confermata_docente',
          spiegazioneSbloccata: false,
        },
        {
          domandaId: 'quiz-scienze-2',
          tipo: 'aperta',
          testoRisposta: 'Ossigeno',
          esitoAutomatico: 'in_attesa_docente',
          punteggioMax: 10,
          punteggioFinale: 10,
          statoValutazione: 'revisionata_docente',
          spiegazioneSbloccata: false,
        },
      ],
      punteggioAutoChiuse: 10,
      punteggioDocenteTotale: 20,
      punteggioMassimoTotale: 20,
      puntiAssegnati: 20,
    },
    {
      id: 'csg-sara-mate-curr',
      quizId: 'qz-mate-equivalenze',
      materia: 'Matematica',
      materiaId: 'matematica',
      classeId: '2A',
      studenteId: 'stu-sara',
      studenteNome: 'Sara Neri',
      numeroTentativo: 1,
      isRipasso: false,
      inviatoAlDocente: true,
      dataInvio: dataIsoGiorniFa(1),
      stato: 'revisionato_docente',
      risposte: [
        {
          domandaId: 'quiz-mate-1',
          tipo: 'numerica',
          testoRisposta: '300',
          esitoAutomatico: 'esatta',
          punteggioMax: 10,
          punteggioAutomatico: 10,
          punteggioFinale: 10,
          statoValutazione: 'confermata_docente',
          spiegazioneSbloccata: false,
        },
        {
          domandaId: 'quiz-mate-3',
          tipo: 'chiusa',
          indiceSelezionato: 1,
          esitoAutomatico: 'errata',
          punteggioMax: 10,
          punteggioAutomatico: 0,
          punteggioFinale: 5,
          statoValutazione: 'revisionata_docente',
          spiegazioneSbloccata: false,
        },
      ],
      punteggioAutoChiuse: 10,
      punteggioDocenteTotale: 15,
      punteggioMassimoTotale: 20,
      puntiAssegnati: 15,
    },
  ];
}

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
    materiaId: 'scienze',
    docenteId: 'doc-1',
    docenteNome: 'Prof.ssa Elena Bianchi',
    nomeStanza: 'Classe 2A — Scienze',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
  },
  {
    id: 'stanza-mate-2a',
    istitutoId: 'ist-salvemini',
    classe: '2A',
    materia: 'Matematica',
    materiaId: 'matematica',
    docenteId: 'doc-1',
    docenteNome: 'Prof.ssa Elena Bianchi',
    nomeStanza: 'Classe 2A — Matematica',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri'],
  },
  {
    id: 'stanza-italiano-2a',
    istitutoId: 'ist-salvemini',
    classe: '2A',
    materia: 'Italiano',
    materiaId: 'italiano',
    docenteId: 'doc-2',
    docenteNome: 'Prof. Lorenzo Conti',
    nomeStanza: 'Classe 2A — Italiano',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
  },
  {
    id: 'stanza-inglese-2a',
    istitutoId: 'ist-salvemini',
    classe: '2A',
    materia: 'Inglese',
    materiaId: 'inglese',
    docenteId: 'doc-3',
    docenteNome: 'Prof.ssa Giulia Ferri',
    nomeStanza: 'Classe 2A — Inglese',
    studentiAbilitati: ['Marco Rossi', 'Sara Neri', 'Luca Verdi'],
  },
  {
    id: 'stanza-info-1b',
    istitutoId: 'ist-panetti',
    classe: '1B',
    materia: 'Informatica',
    materiaId: 'informatica',
    docenteId: 'doc-4',
    docenteNome: 'Prof. Paolo Nardi',
    nomeStanza: 'Classe 1B — Informatica',
    studentiAbilitati: ['Giulia Rossi', 'Davide Blu'],
  },
];

const MESSAGGI_CHAT_INIZIALI: MessaggioChat[] = [
  {
    id: 'msg-1',
    stanzaId: 'stanza-scienze-2a',
    tipoCanale: 'classe',
    classeId: '2A',
    materiaId: 'scienze',
    materia: 'Scienze',
    mittenteId: 'doc-1',
    autore: 'Prof.ssa Elena Bianchi',
    ruolo: 'docente',
    testo: 'Buongiorno ragazzi, ho caricato la scheda semplificata sulla fotosintesi!',
    orario: '09:15',
    timestamp: dataIsoGiorniFa(1),
  },
  {
    id: 'msg-2',
    stanzaId: 'stanza-scienze-2a',
    tipoCanale: 'classe',
    classeId: '2A',
    materiaId: 'scienze',
    materia: 'Scienze',
    mittenteId: 'stu-marco',
    autore: 'Marco Rossi',
    ruolo: 'studente',
    testo: 'Grazie prof, la sto ascoltando ora con la sintesi vocale.',
    orario: '09:18',
    timestamp: dataIsoGiorniFa(1),
  },
  {
    id: 'msg-3',
    stanzaId: 'stanza-scienze-2a',
    tipoCanale: 'privato',
    classeId: '2A',
    materiaId: 'scienze',
    materia: 'Scienze',
    mittenteId: 'stu-marco',
    destinatarioId: 'doc-1',
    destinatarioNome: 'Prof.ssa Elena Bianchi',
    autore: 'Marco Rossi',
    ruolo: 'studente',
    testo: 'Prof.ssa, nella domanda aperta sugli ecosistemi va bene una frase breve?',
    orario: '09:25',
    timestamp: dataIsoGiorniFa(0),
  },
  {
    id: 'msg-4',
    stanzaId: 'stanza-scienze-2a',
    tipoCanale: 'privato',
    classeId: '2A',
    materiaId: 'scienze',
    materia: 'Scienze',
    mittenteId: 'doc-1',
    destinatarioId: 'stu-marco',
    destinatarioNome: 'Marco Rossi',
    autore: 'Prof.ssa Elena Bianchi',
    ruolo: 'docente',
    testo: 'Sì Marco, una frase chiara va benissimo. La valuterò io personalmente.',
    orario: '09:29',
    timestamp: dataIsoGiorniFa(0),
  },
  {
    id: 'msg-5',
    stanzaId: 'stanza-mate-2a',
    tipoCanale: 'classe',
    classeId: '2A',
    materiaId: 'matematica',
    materia: 'Matematica',
    mittenteId: 'doc-1',
    autore: 'Prof.ssa Elena Bianchi',
    ruolo: 'docente',
    testo: 'Ricordate di attivare la linea dei numeri nei quiz sulle equivalenze.',
    orario: '10:05',
    timestamp: dataIsoGiorniFa(1),
  },
  {
    id: 'msg-6',
    stanzaId: 'stanza-italiano-2a',
    tipoCanale: 'classe',
    classeId: '2A',
    materiaId: 'italiano',
    materia: 'Italiano',
    mittenteId: 'doc-2',
    autore: 'Prof. Lorenzo Conti',
    ruolo: 'docente',
    testo: 'Ciao 2A, domani ripassiamo insieme soggetto e predicato nominale.',
    orario: '11:10',
    timestamp: dataIsoGiorniFa(0),
  },
  {
    id: 'msg-7',
    stanzaId: 'stanza-inglese-2a',
    tipoCanale: 'classe',
    classeId: '2A',
    materiaId: 'inglese',
    materia: 'Inglese',
    mittenteId: 'doc-3',
    autore: 'Prof.ssa Giulia Ferri',
    ruolo: 'docente',
    testo: 'Nel quiz sul Present Simple potete ripetere l’esercizio per consolidare i punti.',
    orario: '12:00',
    timestamp: dataIsoGiorniFa(0),
  },
];

const NOTIFICHE_INIZIALI: NotificaDidattica[] = [
  {
    id: 'not-1',
    destinatarioRuolo: 'famiglia',
    istitutoId: 'ist-salvemini',
    studenteRiferimento: 'Marco Rossi',
    studenteId: 'stu-marco',
    materia: 'Scienze',
    materiaId: 'scienze',
    tipo: 'traguardo_raggiunto',
    titolo: 'Nuovo badge sbloccato da Marco Rossi',
    messaggio:
      'Marco ha ottenuto il badge "Costanza Settimanale" completando le attività di Scienze.',
    dataOra: 'Oggi, 09:42',
    letta: false,
  },
  {
    id: 'not-2',
    destinatarioRuolo: 'famiglia',
    istitutoId: 'ist-salvemini',
    studenteRiferimento: 'Marco Rossi',
    studenteId: 'stu-marco',
    materia: 'Matematica',
    materiaId: 'matematica',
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
    docenteId: 'doc-1',
    studenteRiferimento: 'Marco Rossi',
    studenteId: 'stu-marco',
    classeId: '2A',
    materia: 'Scienze',
    materiaId: 'scienze',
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
  titolo: 'Sfida Cooperativa 2A: 300 XP di gruppo',
  puntiAttuali: 111,
  puntiObiettivo: 300,
};

function costruisciConsigliatiDaMateriali(
  materiali: MaterialeDidattico[]
): Record<string, string[]> {
  const mappa: Record<string, string[]> = {};
  for (const mat of materiali) {
    if (mat.consigliatoDalDocente && mat.consigliatoDaDocenteId) {
      mappa[mat.id] = [mat.consigliatoDaDocenteId];
    }
  }
  return mappa;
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
      const tuttiDsa = unisciStudentiDsa(gruppo.studentiAbilitati, gruppo.studentiDsa);
      for (const nome of tuttiDsa) {
        const norm = normalizzaTesto(nome);
        if (norm) setDsa.add(norm);
      }
    }
  }

  return setDsa.size;
}

function ottieniListaStudentiDsaUnici(
  gruppi: GruppoClasse[],
  istitutoId: string,
  classe: string
): string[] {
  const mappa = new Map<string, string>();
  const classeUpper = classe.trim().toUpperCase();

  for (const gruppo of gruppi) {
    if (gruppo.istitutoId === istitutoId && gruppo.nome.toUpperCase() === classeUpper) {
      const tuttiDsa = unisciStudentiDsa(gruppo.studentiAbilitati, gruppo.studentiDsa);
      for (const nome of tuttiDsa) {
        const norm = normalizzaTesto(nome);
        if (norm && !mappa.has(norm)) {
          mappa.set(norm, nome);
        }
      }
    }
  }

  return Array.from(mappa.values());
}

function mappaNomiToIds(nomi: string[]): Set<string> {
  const ids = new Set<string>();
  for (const nome of nomi) {
    const id = ANAGRAFICA_ID_STUDENTI[normalizzaTesto(nome)];
    if (id) ids.add(id);
  }
  return ids;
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
      titolo: `Sfida Cooperativa ${classeUpper}: 300 XP di gruppo`,
      puntiAttuali: 0,
      puntiObiettivo: 300,
    },
  ];
}

function aggiornaPuntiObiettivoClasse(
  obiettivi: ObiettivoClasse[],
  gruppi: GruppoClasse[],
  istitutoId: string,
  classe: string,
  deltaPunti: number
): ObiettivoClasse[] {
  if (deltaPunti === 0) return obiettivi;
  const classeUpper = classe.trim().toUpperCase();
  const cooperativo = contaStudentiDsaUnici(gruppi, istitutoId, classeUpper) >= 2;
  if (!cooperativo) return obiettivi;

  const sincronizzati = sincronizzaObiettivoClasse(obiettivi, gruppi, istitutoId, classeUpper);
  return sincronizzati.map((obj) =>
    (obj.istitutoId ?? 'ist-salvemini') === istitutoId &&
    obj.classe.toUpperCase() === classeUpper
      ? {
          ...obj,
          puntiAttuali: Math.max(0, Math.min(obj.puntiObiettivo, obj.puntiAttuali + deltaPunti)),
        }
      : obj
  );
}

function formattaSoluzioneDomanda(domanda: DomandaQuiz): string {
  if (domanda.tipo === 'chiusa') {
    const idx = domanda.indiceCorretto ?? 0;
    return domanda.opzioni?.[idx] ?? `Opzione ${idx + 1}`;
  }
  if (domanda.tipo === 'numerica') {
    return typeof domanda.valoreNumerico === 'number'
      ? String(domanda.valoreNumerico)
      : (domanda.rispostaAttesa ?? '');
  }
  return domanda.rispostaAttesa ?? 'Valutazione a cura del docente';
}

function creaStatoIniziale(): StatoDidattica {
  const chiaveMarco = normalizzaTesto('Marco Rossi');
  const chiaveSara = normalizzaTesto('Sara Neri');
  const chiaveLuca = normalizzaTesto('Luca Verdi');
  const chiaveGiulia = normalizzaTesto('Giulia Rossi');
  const chiaveDavide = normalizzaTesto('Davide Blu');

  return {
    gruppiClasse: GRUPPI_INIZIALI,
    materiali: MATERIALI_INIZIALI,
    consigliatiPerDocente: costruisciConsigliatiDaMateriali(MATERIALI_INIZIALI),
    domandeQuiz: DOMANDE_QUIZ_INIZIALI,
    quizDidattici: [...QUIZ_DIDATTICI_INIZIALI, ...QUIZ_ARCHIVIO_PUBBLICO_EXT_INIZIALI],
    consegneQuiz: creaConsegneIniziali(),
    ripassiArchivioPubblico: {},
    tracciamentoErroriEsercizi: {},
    storicoTentativi: TENTATIVI_INIZIALI,
    erroriConsecutiviPerStudenteMateria: {},
    nomiStudentiTracciati: {
      [chiaveMarco]: 'Marco Rossi',
      [chiaveSara]: 'Sara Neri',
      [chiaveLuca]: 'Luca Verdi',
      [chiaveGiulia]: 'Giulia Rossi',
      [chiaveDavide]: 'Davide Blu',
    },
    puntiXpPerStudente: {
      [chiaveMarco]: 76,
      [chiaveSara]: 35,
      [chiaveLuca]: 0,
      [chiaveGiulia]: 0,
      [chiaveDavide]: 0,
    },
    badgePerStudente: {
      [chiaveMarco]: ['Primo Quiz Completato', 'Costanza Settimanale'],
      [chiaveSara]: ['Primo Quiz Completato'],
    },
    domandeSuperatePerStudente: {},
    configurazioneStrumentiPerStudente: {
      [ID_STUDENTE_DEFAULT]: {
        ...CONFIGURAZIONE_STRUMENTI_DEFAULT,
        sintesiVocaleAttiva: true,
        tolleranzaOrtograficaAttiva: true,
      },
    },
    overrideStrumentiPerQuiz: {},
    esitoOnboardingPerStudente: {},
    obiettiviClasse: [
      OBIETTIVO_DEFAULT,
      {
        istitutoId: 'ist-panetti',
        classe: '1B',
        titolo: 'Sfida Cooperativa 1B: 300 XP di gruppo',
        puntiAttuali: 0,
        puntiObiettivo: 300,
      },
    ],
    stanzeChat: STANZE_CHAT_INIZIALI,
    messaggiChat: MESSAGGI_CHAT_INIZIALI,
    notifiche: NOTIFICHE_INIZIALI,
    cadenzaRiepilogo: 'settimanale',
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

    // Migrazione: ogni studente abilitato è DSA e i nomi docenti demo sono allineati ad AuthContext
    const gruppiSalvati = Array.isArray(parsed.gruppiClasse)
      ? (parsed.gruppiClasse as GruppoClasse[]).map((gruppo) => {
          const abilitati = Array.isArray(gruppo.studentiAbilitati)
            ? gruppo.studentiAbilitati
            : [];
          const dsaAllineati = unisciStudentiDsa(abilitati, gruppo.studentiDsa);
          return {
            ...gruppo,
            materiaId: gruppo.materiaId ?? generaMateriaId(gruppo.materia),
            docenteNome: normalizzaNomeDocenteDemo(gruppo.docenteNome),
            isLinguistica:
              typeof gruppo.isLinguistica === 'boolean'
                ? gruppo.isLinguistica
                : controllaMateriaLinguistica(gruppo.materia),
            studentiAbilitati: dsaAllineati,
            studentiDsa: dsaAllineati,
          };
        })
      : base.gruppiClasse;

    const stanzeSalvate = Array.isArray(parsed.stanzeChat)
      ? (parsed.stanzeChat as StanzaChatDidattica[]).map((stanza) => ({
          ...stanza,
          materiaId: stanza.materiaId ?? generaMateriaId(stanza.materia),
          docenteNome: normalizzaNomeDocenteDemo(stanza.docenteNome),
          studentiAbilitati: Array.isArray(stanza.studentiAbilitati)
            ? stanza.studentiAbilitati
            : [],
        }))
      : base.stanzeChat;

    const materialiSalvati = Array.isArray(parsed.materiali)
      ? (parsed.materiali as MaterialeDidattico[]).map((mat) => ({
          ...mat,
          autoreNome: normalizzaNomeDocenteDemo(mat.autoreNome) ?? mat.autoreNome,
          consigliatoDaDocenteNome: normalizzaNomeDocenteDemo(
            mat.consigliatoDaDocenteNome
          ),
          materiaId: mat.materiaId ?? generaMateriaId(mat.materia),
          origine: mat.origine ?? 'docente',
          paroleChiave: Array.isArray(mat.paroleChiave) ? mat.paroleChiave : [],
          piaciutiDaUtenti: Array.isArray(mat.piaciutiDaUtenti)
            ? mat.piaciutiDaUtenti
            : mat.piaciutoDaMe
              ? [ID_STUDENTE_DEFAULT]
              : [],
        }))
      : base.materiali;

    const consigliatiPerDocente: Record<string, string[]> = isRecord(
      parsed.consigliatiPerDocente
    )
      ? (parsed.consigliatiPerDocente as Record<string, string[]>)
      : costruisciConsigliatiDaMateriali(materialiSalvati);

    const quizSalvatiBase = Array.isArray(parsed.quizDidattici)
      ? (parsed.quizDidattici as QuizDidattico[]).map((quiz) => ({
          ...quiz,
          docenteNome: normalizzaNomeDocenteDemo(quiz.docenteNome) ?? quiz.docenteNome,
        }))
      : base.quizDidattici;

    const haSeedArchivioEsterno = quizSalvatiBase.some((q) => q.id.startsWith('qz-pub-'));
    const quizSalvati = haSeedArchivioEsterno
      ? quizSalvatiBase
      : [...quizSalvatiBase, ...QUIZ_ARCHIVIO_PUBBLICO_EXT_INIZIALI];

    const messaggiSalvati = Array.isArray(parsed.messaggiChat)
      ? (parsed.messaggiChat as MessaggioChat[]).map((msg) => ({
          ...msg,
          autore: normalizzaNomeDocenteDemo(msg.autore) ?? msg.autore,
          destinatarioNome: normalizzaNomeDocenteDemo(msg.destinatarioNome),
        }))
      : base.messaggiChat;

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

    const cadenzaValida: CadenzaRiepilogo =
      parsed.cadenzaRiepilogo === 'settimanale' ||
      parsed.cadenzaRiepilogo === 'bisettimanale' ||
      parsed.cadenzaRiepilogo === 'mensile'
        ? parsed.cadenzaRiepilogo
        : 'settimanale';

    return {
      gruppiClasse: gruppiSalvati,
      materiali: materialiSalvati,
      consigliatiPerDocente,
      domandeQuiz: Array.isArray(parsed.domandeQuiz)
        ? (parsed.domandeQuiz as DomandaQuiz[])
        : base.domandeQuiz,
      quizDidattici: quizSalvati,
      consegneQuiz: Array.isArray(parsed.consegneQuiz)
        ? (parsed.consegneQuiz as ConsegnaQuiz[])
        : base.consegneQuiz,
      ripassiArchivioPubblico: isRecord(parsed.ripassiArchivioPubblico)
        ? (parsed.ripassiArchivioPubblico as Record<string, RipassoQuizArchivioPubblico>)
        : base.ripassiArchivioPubblico,
      tracciamentoErroriEsercizi: isRecord(parsed.tracciamentoErroriEsercizi)
        ? (parsed.tracciamentoErroriEsercizi as Record<string, TracciamentoErroriEsercizio>)
        : base.tracciamentoErroriEsercizi,
      storicoTentativi: Array.isArray(parsed.storicoTentativi)
        ? (parsed.storicoTentativi as TentativoQuiz[])
        : base.storicoTentativi,
      erroriConsecutiviPerStudenteMateria: isRecord(
        parsed.erroriConsecutiviPerStudenteMateria
      )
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
      configurazioneStrumentiPerStudente: isRecord(
        parsed.configurazioneStrumentiPerStudente
      )
        ? (parsed.configurazioneStrumentiPerStudente as Record<
            string,
            ConfigurazioneStrumentiDsa
          >)
        : base.configurazioneStrumentiPerStudente,
      overrideStrumentiPerQuiz: isRecord(parsed.overrideStrumentiPerQuiz)
        ? (parsed.overrideStrumentiPerQuiz as Record<
            string,
            OverrideLocaleStrumentiQuiz
          >)
        : base.overrideStrumentiPerQuiz,
      esitoOnboardingPerStudente: isRecord(parsed.esitoOnboardingPerStudente)
        ? (parsed.esitoOnboardingPerStudente as Record<
            string,
            EsitoConfigurazioneOnboarding
          >)
        : base.esitoOnboardingPerStudente,
      obiettiviClasse: obiettiviSalvati,
      stanzeChat: stanzeSalvate,
      messaggiChat: messaggiSalvati,
      notifiche: Array.isArray(parsed.notifiche)
        ? (parsed.notifiche as NotificaDidattica[])
        : base.notifiche,
      cadenzaRiepilogo: cadenzaValida,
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

  const setCadenzaRiepilogo = (cadenza: CadenzaRiepilogo) => {
    setStato((prev) => ({ ...prev, cadenzaRiepilogo: cadenza }));
  };

  // --- Onboarding iniziale & strumenti compensativi globali / locali ---

  const completaOnboardingQuiz = (
    studenteId: string,
    risposte: RispostaOnboarding[]
  ): EsitoConfigurazioneOnboarding => {
    const esito = calcolaConfigurazioneDaOnboarding(risposte);
    setStato((prev) => ({
      ...prev,
      configurazioneStrumentiPerStudente: {
        ...prev.configurazioneStrumentiPerStudente,
        [studenteId]: esito.configurazione,
      },
      esitoOnboardingPerStudente: {
        ...prev.esitoOnboardingPerStudente,
        [studenteId]: esito,
      },
    }));
    return esito;
  };

  const ottieniEsitoOnboardingStudente = (
    studenteId: string
  ): EsitoConfigurazioneOnboarding | null => {
    return stato.esitoOnboardingPerStudente[studenteId] ?? null;
  };

  const ottieniStrumentiGlobaliStudente = (
    studenteId: string
  ): ConfigurazioneStrumentiDsa => {
    return (
      stato.configurazioneStrumentiPerStudente[studenteId] ?? {
        ...CONFIGURAZIONE_STRUMENTI_DEFAULT,
      }
    );
  };

  const aggiornaStrumentiGlobaliStudente = (
    studenteId: string,
    patch: Partial<ConfigurazioneStrumentiDsa>
  ) => {
    setStato((prev) => {
      const corrente =
        prev.configurazioneStrumentiPerStudente[studenteId] ??
        CONFIGURAZIONE_STRUMENTI_DEFAULT;
      return {
        ...prev,
        configurazioneStrumentiPerStudente: {
          ...prev.configurazioneStrumentiPerStudente,
          [studenteId]: { ...corrente, ...patch },
        },
      };
    });
  };

  const ottieniOverrideStrumentiQuiz = (
    studenteId: string,
    quizId: string
  ): OverrideLocaleStrumentiQuiz => {
    const chiave = `${studenteId}::${quizId}`;
    return stato.overrideStrumentiPerQuiz[chiave] ?? {};
  };

  const aggiornaOverrideStrumentiQuiz = (
    studenteId: string,
    quizId: string,
    patch: OverrideLocaleStrumentiQuiz
  ) => {
    const chiave = `${studenteId}::${quizId}`;
    setStato((prev) => ({
      ...prev,
      overrideStrumentiPerQuiz: {
        ...prev.overrideStrumentiPerQuiz,
        [chiave]: {
          ...(prev.overrideStrumentiPerQuiz[chiave] ?? {}),
          ...patch,
        },
      },
    }));
  };

  const resetOverrideStrumentiQuiz = (studenteId: string, quizId: string) => {
    const chiave = `${studenteId}::${quizId}`;
    setStato((prev) => {
      if (!(chiave in prev.overrideStrumentiPerQuiz)) return prev;
      const prossima = { ...prev.overrideStrumentiPerQuiz };
      delete prossima[chiave];
      return { ...prev, overrideStrumentiPerQuiz: prossima };
    });
  };

  const ottieniStrumentiEffettiviQuiz = (
    studenteId: string,
    quizId: string
  ): ConfigurazioneStrumentiDsa => {
    const globale = ottieniStrumentiGlobaliStudente(studenteId);
    const locale = ottieniOverrideStrumentiQuiz(studenteId, quizId);
    return risolviStrumentiEffettivi(globale, locale);
  };

  // --- Materie, gruppi classe & gestione esclusivamente studenti DSA ---

  const isMateriaLinguistica = (materia: string): boolean => {
    return controllaMateriaLinguistica(materia, stato.gruppiClasse);
  };

  const ottieniMaterieStudente = (params: {
    istitutoId: string;
    classe: string;
  }): VoceMateriaSidebar[] => {
    const classeUpper = params.classe.trim().toUpperCase();
    const gruppiClasse = stato.gruppiClasse.filter(
      (g) => g.istitutoId === params.istitutoId && g.nome.toUpperCase() === classeUpper
    );

    const mappa = new Map<string, VoceMateriaSidebar>();
    for (const gruppo of gruppiClasse) {
      const matId = gruppo.materiaId ?? generaMateriaId(gruppo.materia);
      if (mappa.has(matId)) continue;

      const stanza = stato.stanzeChat.find(
        (s) =>
          s.istitutoId === params.istitutoId &&
          s.classe.toUpperCase() === classeUpper &&
          (s.materiaId ?? generaMateriaId(s.materia)) === matId
      );

      mappa.set(matId, {
        materia: gruppo.materia,
        materiaId: matId,
        isLinguistica:
          typeof gruppo.isLinguistica === 'boolean'
            ? gruppo.isLinguistica
            : controllaMateriaLinguistica(gruppo.materia, stato.gruppiClasse),
        docenteId: gruppo.docenteId ?? stanza?.docenteId ?? null,
        docenteNome: gruppo.docenteNome ?? stanza?.docenteNome ?? null,
        numeroCompagniDsa: unisciStudentiDsa(
          gruppo.studentiAbilitati,
          gruppo.studentiDsa
        ).length,
        stanzaChatId: stanza?.id ?? null,
      });
    }

    return Array.from(mappa.values());
  };

  const haObiettivoCooperativo = (istitutoId: string, classe: string): boolean => {
    return contaStudentiDsaUnici(stato.gruppiClasse, istitutoId, classe) >= 2;
  };

  const creaGruppoClasse = (istitutoId: string, nome: string, materia: string) => {
    const nomePulito = nome.trim().toUpperCase();
    const materiaPulita = materia.trim();
    if (!nomePulito || !materiaPulita) return;

    const materiaId = generaMateriaId(materiaPulita);

    setStato((prev) => {
      const esisteGia = prev.gruppiClasse.some(
        (g) =>
          g.istitutoId === istitutoId &&
          g.nome.toUpperCase() === nomePulito &&
          generaMateriaId(g.materia) === materiaId
      );
      if (esisteGia) return prev;

      const nuovoGruppo: GruppoClasse = {
        id: generaId('grp'),
        istitutoId,
        nome: nomePulito,
        materia: materiaPulita,
        materiaId,
        isLinguistica: controllaMateriaLinguistica(materiaPulita),
        studentiAbilitati: [],
        studentiDsa: [],
      };

      const stanzaEsiste = prev.stanzeChat.some(
        (s) =>
          s.istitutoId === istitutoId &&
          s.classe.toUpperCase() === nomePulito &&
          generaMateriaId(s.materia) === materiaId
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
              materiaId,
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

      const targetMateriaId = generaMateriaId(target.materia);
      const idsStanzeRimosse = new Set(
        prev.stanzeChat
          .filter(
            (s) =>
              s.istitutoId === target.istitutoId &&
              s.classe.toUpperCase() === target.nome.toUpperCase() &&
              generaMateriaId(s.materia) === targetMateriaId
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
    _isDsa = true
  ) => {
    const studentePulito = nomeStudente.trim();
    if (!studentePulito) return;
    const studenteNorm = normalizzaTesto(studentePulito);

    setStato((prev) => {
      const target = prev.gruppiClasse.find((g) => g.id === gruppoId);
      if (!target) return prev;

      const targetMateriaNorm = normalizzaTesto(target.materia);

      // La piattaforma è riservata esclusivamente agli studenti DSA
      const gruppiAggiornati = prev.gruppiClasse.map((gruppo) => {
        if (gruppo.id !== gruppoId) return gruppo;

        const giaAbilitato = gruppo.studentiAbilitati.some(
          (nome) => normalizzaTesto(nome) === studenteNorm
        );
        const listaDsaAttuale = unisciStudentiDsa(
          gruppo.studentiAbilitati,
          gruppo.studentiDsa
        );
        const giaDsa = listaDsaAttuale.some(
          (nome) => normalizzaTesto(nome) === studenteNorm
        );

        return {
          ...gruppo,
          studentiAbilitati: giaAbilitato
            ? gruppo.studentiAbilitati
            : [...gruppo.studentiAbilitati, studentePulito],
          studentiDsa: giaDsa ? listaDsaAttuale : [...listaDsaAttuale, studentePulito],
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
    _isDsa: boolean
  ) => {
    // Mantenuto per compatibilità: tutti gli studenti presenti su LumEdu sono sempre DSA
    const studentePulito = nomeStudente.trim();
    const studenteNorm = normalizzaTesto(studentePulito);
    if (!studenteNorm) return;

    setStato((prev) => {
      const target = prev.gruppiClasse.find((g) => g.id === gruppoId);
      if (!target) return prev;

      const gruppiAggiornati = prev.gruppiClasse.map((gruppo) => {
        if (gruppo.id !== gruppoId) return gruppo;
        const listaDsaAttuale = unisciStudentiDsa(
          gruppo.studentiAbilitati,
          gruppo.studentiDsa
        );
        const giaPresente = listaDsaAttuale.some(
          (nome) => normalizzaTesto(nome) === studenteNorm
        );

        if (!giaPresente) {
          return { ...gruppo, studentiDsa: [...listaDsaAttuale, studentePulito] };
        }
        return { ...gruppo, studentiDsa: listaDsaAttuale };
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

  // --- Materiali didattici & Lezioni ---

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
      .replace(
        /si dicono equivalenti quando rappresentano/gi,
        'sono equivalenti se indicano'
      )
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
      materiaId: dati.materiaId ?? generaMateriaId(dati.materia),
      classeId: dati.classeId,
      origine: dati.origine ?? 'docente',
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

  const modificaMateriale = (
    materialeId: string,
    modifiche: ModificaMaterialeInput
  ) => {
    setStato((prev) => ({
      ...prev,
      materiali: prev.materiali.map((mat) => {
        if (mat.id !== materialeId) return mat;
        const nextBozza = modifiche.isBozza ?? mat.isBozza ?? false;
        const nextPubblico = nextBozza ? false : (modifiche.pubblico ?? mat.pubblico);
        const nextVisibilita = modifiche.visibilita ?? mat.visibilita;
        const nextMateria = modifiche.materia ?? mat.materia;
        const nextDestinatario =
          nextVisibilita === 'tutte_classi_materia'
            ? undefined
            : modifiche.destinatarioSpecifica !== undefined
              ? modifiche.destinatarioSpecifica.trim() || undefined
              : mat.destinatarioSpecifica;

        return {
          ...mat,
          ...modifiche,
          materia: nextMateria,
          materiaId: generaMateriaId(nextMateria),
          titolo:
            modifiche.titolo !== undefined
              ? modifiche.titolo.trim() || mat.titolo
              : mat.titolo,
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
    setStato((prev) => {
      const nextConsigliati = { ...prev.consigliatiPerDocente };
      delete nextConsigliati[materialeId];
      return {
        ...prev,
        materiali: prev.materiali.filter((mat) => mat.id !== materialeId),
        consigliatiPerDocente: nextConsigliati,
      };
    });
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

  const attivaConsigliatoDocente = (
    materialeId: string,
    docenteId?: string,
    docenteNome?: string
  ) => {
    setStato((prev) => {
      const matTarget = prev.materiali.find((m) => m.id === materialeId);
      if (!matTarget) return prev;

      const idDocente = docenteId?.trim();
      let prossimoConsigliato = !matTarget.consigliatoDalDocente;
      const prossimaMappa = { ...prev.consigliatiPerDocente };

      if (idDocente) {
        const listaAttuale =
          prossimaMappa[materialeId] ??
          (matTarget.consigliatoDalDocente && matTarget.consigliatoDaDocenteId
            ? [matTarget.consigliatoDaDocenteId]
            : []);
        const giaPresente = listaAttuale.includes(idDocente);
        const listaAggiornata = giaPresente
          ? listaAttuale.filter((id) => id !== idDocente)
          : [...listaAttuale, idDocente];

        prossimaMappa[materialeId] = listaAggiornata;
        prossimoConsigliato = listaAggiornata.length > 0;

        return {
          ...prev,
          consigliatiPerDocente: prossimaMappa,
          materiali: prev.materiali.map((mat) => {
            if (mat.id !== materialeId) return mat;
            return {
              ...mat,
              consigliatoDalDocente: prossimoConsigliato,
              consigliatoDaDocenteId: prossimoConsigliato
                ? listaAggiornata[listaAggiornata.length - 1]
                : undefined,
              consigliatoDaDocenteNome: prossimoConsigliato
                ? !giaPresente
                  ? (docenteNome ?? mat.consigliatoDaDocenteNome)
                  : mat.consigliatoDaDocenteNome
                : undefined,
            };
          }),
        };
      }

      return {
        ...prev,
        materiali: prev.materiali.map((mat) => {
          if (mat.id !== materialeId) return mat;
          return {
            ...mat,
            consigliatoDalDocente: prossimoConsigliato,
            consigliatoDaDocenteId: prossimoConsigliato
              ? mat.consigliatoDaDocenteId
              : undefined,
            consigliatoDaDocenteNome: prossimoConsigliato
              ? (docenteNome ?? mat.consigliatoDaDocenteNome)
              : undefined,
          };
        }),
      };
    });
  };

  const isMaterialeConsigliatoDaDocente = (
    materialeId: string,
    docenteId?: string
  ): boolean => {
    const mat = stato.materiali.find((m) => m.id === materialeId);
    if (!mat) return false;
    if (!docenteId) return mat.consigliatoDalDocente;
    const lista = stato.consigliatiPerDocente[materialeId];
    if (Array.isArray(lista)) return lista.includes(docenteId);
    return mat.consigliatoDalDocente && mat.consigliatoDaDocenteId === docenteId;
  };

  const ottieniMaterialiStudente = (params: {
    istitutoId: string;
    classe: string;
    materia: string;
    studenteNome: string;
  }): MaterialeDidattico[] => {
    const materiaIdTarget = generaMateriaId(params.materia);
    const classeUpper = params.classe.trim().toUpperCase();
    const studenteNorm = normalizzaTesto(params.studenteNome);

    const gruppo = stato.gruppiClasse.find(
      (g) =>
        g.istitutoId === params.istitutoId &&
        g.nome.toUpperCase() === classeUpper &&
        (g.materiaId ?? generaMateriaId(g.materia)) === materiaIdTarget
    );
    const docenteGruppoId = gruppo?.docenteId;

    return stato.materiali.filter((mat) => {
      if (mat.isBozza) return false;
      const matMateriaId = mat.materiaId ?? generaMateriaId(mat.materia);
      if (matMateriaId !== materiaIdTarget) return false;

      const origine = mat.origine ?? 'docente';

      // Materiali dell'archivio pubblico: visibili SOLO se consigliati dal docente della materia/classe
      if (origine === 'archivio_pubblico') {
        if (!docenteGruppoId) return mat.consigliatoDalDocente;
        const listaDocenti = stato.consigliatiPerDocente[mat.id];
        if (Array.isArray(listaDocenti)) {
          return listaDocenti.includes(docenteGruppoId);
        }
        return mat.consigliatoDalDocente && mat.consigliatoDaDocenteId === docenteGruppoId;
      }

      // Materiali propri: stesso istituto e stesso docente della materia/classe
      if (mat.istitutoId !== params.istitutoId) return false;
      if (docenteGruppoId && mat.autoreId !== docenteGruppoId) return false;

      if (mat.visibilita === 'tutte_classi_materia') return true;
      if (mat.visibilita === 'singola_classe') {
        return (mat.destinatarioSpecifica ?? mat.classeId ?? '').toUpperCase() === classeUpper;
      }
      return normalizzaTesto(mat.destinatarioSpecifica ?? '') === studenteNorm;
    });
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

  // --- Domande & Quiz ---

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
      sinonimiAccettati: dati.sinonimiAccettati,
      puntiMax: dati.puntiMax ?? PUNTI_MAX_DOMANDA_DEFAULT,
      spiegazione:
        dati.spiegazione.trim() || 'Verifica il concetto nella scheda di studio.',
      tolleranzaOrtografica: dati.tolleranzaOrtografica,
      materialeRiferimentoId: dati.materialeRiferimentoId,
    };

    setStato((prev) => ({
      ...prev,
      domandeQuiz: [...prev.domandeQuiz, nuovaDomanda],
    }));
  };

  const modificaDomandaQuiz = (
    domandaId: string,
    modifiche: ModificaDomandaQuizInput
  ) => {
    setStato((prev) => ({
      ...prev,
      domandeQuiz: prev.domandeQuiz.map((dom) => {
        if (dom.id !== domandaId) return dom;
        const tipoFinale = modifiche.tipo ?? dom.tipo;
        return {
          ...dom,
          ...modifiche,
          tipo: tipoFinale,
          testo:
            modifiche.testo !== undefined
              ? modifiche.testo.trim() || dom.testo
              : dom.testo,
          opzioni:
            tipoFinale === 'chiusa'
              ? (modifiche.opzioni ?? dom.opzioni ?? [])
              : undefined,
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
      for (const [chiaveStudente, ids] of Object.entries(
        prev.domandeSuperatePerStudente
      )) {
        superatePulite[chiaveStudente] = ids.filter((id) => id !== domandaId);
      }

      return {
        ...prev,
        domandeQuiz: prev.domandeQuiz.filter((dom) => dom.id !== domandaId),
        quizDidattici: prev.quizDidattici.map((quiz) => ({
          ...quiz,
          domande: quiz.domande.filter((dom) => dom.id !== domandaId),
        })),
        domandeSuperatePerStudente: superatePulite,
      };
    });
  };

  const pubblicaQuiz = (dati: NuovoQuizInput): QuizDidattico | null => {
    const titoloPulito = dati.titolo.trim();
    const argomentoPulito = dati.argomento.trim() || titoloPulito;
    if (!titoloPulito || dati.domande.length === 0) return null;

    const soglia =
      typeof dati.sogliaErroriAllerta === 'number' &&
      Number.isFinite(dati.sogliaErroriAllerta)
        ? Math.max(1, Math.round(dati.sogliaErroriAllerta))
        : SOGLIA_ERRORI_CONSECUTIVI_DEFAULT;

    const nuovoQuiz: QuizDidattico = {
      id: generaId('qz'),
      istitutoId: dati.istitutoId,
      classeId: dati.classeId.trim().toUpperCase(),
      materia: dati.materia.trim(),
      materiaId: generaMateriaId(dati.materia),
      docenteId: dati.docenteId,
      docenteNome: dati.docenteNome,
      isMateriaLinguistica: controllaMateriaLinguistica(dati.materia, stato.gruppiClasse),
      titolo: titoloPulito,
      argomento: argomentoPulito,
      pubblico: dati.pubblico ?? true,
      pubblicato: dati.pubblicato ?? true,
      isCompitoInClasse: Boolean(dati.isCompitoInClasse),
      accumuloPuntiRipetizione: Boolean(dati.accumuloPuntiRipetizione),
      sogliaErroriAllerta: soglia,
      dataPubblicazione: new Date().toISOString(),
      domande: dati.domande.map((d) => ({
        ...d,
        puntiMax: d.puntiMax ?? PUNTI_MAX_DOMANDA_DEFAULT,
      })),
    };

    setStato((prev) => ({
      ...prev,
      quizDidattici: [nuovoQuiz, ...prev.quizDidattici],
      notifiche: [
        {
          id: generaId('not-qz'),
          tipo: 'nuovo_materiale',
          titolo: `Nuovo quiz di ${nuovoQuiz.materia}`,
          messaggio: `${nuovoQuiz.docenteNome} ha pubblicato "${nuovoQuiz.titolo}" per la classe ${nuovoQuiz.classeId}.`,
          destinatarioRuolo: 'studente',
          letta: false,
          dataOra: formattaDataOraCorrente(),
          istitutoId: nuovoQuiz.istitutoId,
          classeId: nuovoQuiz.classeId,
          materia: nuovoQuiz.materia,
          materiaId: nuovoQuiz.materiaId,
          quizId: nuovoQuiz.id,
        },
        ...prev.notifiche,
      ],
    }));

    return nuovoQuiz;
  };

  const aggiornaConfigurazioneQuiz = (
    quizId: string,
    config: Partial<
      Pick<
        QuizDidattico,
        'accumuloPuntiRipetizione' | 'sogliaErroriAllerta' | 'pubblico' | 'pubblicato'
      >
    >
  ) => {
    setStato((prev) => ({
      ...prev,
      quizDidattici: prev.quizDidattici.map((quiz) => {
        if (quiz.id !== quizId) return quiz;
        const sogliaValida =
          typeof config.sogliaErroriAllerta === 'number' &&
          Number.isFinite(config.sogliaErroriAllerta)
            ? Math.max(1, Math.round(config.sogliaErroriAllerta))
            : quiz.sogliaErroriAllerta;

        return {
          ...quiz,
          accumuloPuntiRipetizione:
            typeof config.accumuloPuntiRipetizione === 'boolean'
              ? config.accumuloPuntiRipetizione
              : quiz.accumuloPuntiRipetizione,
          pubblico:
            typeof config.pubblico === 'boolean' ? config.pubblico : quiz.pubblico,
          pubblicato:
            typeof config.pubblicato === 'boolean'
              ? config.pubblicato
              : quiz.pubblicato,
          sogliaErroriAllerta: sogliaValida,
        };
      }),
    }));
  };

  const ottieniQuizStudente = (params: {
    istitutoId: string;
    classe: string;
    materia: string;
  }): QuizDidattico[] => {
    const materiaIdTarget = generaMateriaId(params.materia);
    const classeUpper = params.classe.trim().toUpperCase();

    const gruppo = stato.gruppiClasse.find(
      (g) =>
        g.istitutoId === params.istitutoId &&
        g.nome.toUpperCase() === classeUpper &&
        (g.materiaId ?? generaMateriaId(g.materia)) === materiaIdTarget
    );
    const docenteGruppoId = gruppo?.docenteId;

    return stato.quizDidattici.filter((quiz) => {
      if (quiz.pubblicato === false) return false;
      const quizMateriaId = quiz.materiaId ?? generaMateriaId(quiz.materia);
      if (quizMateriaId !== materiaIdTarget) return false;
      if (quiz.istitutoId && quiz.istitutoId !== params.istitutoId) return false;
      if (quiz.classeId && quiz.classeId.toUpperCase() !== classeUpper) return false;
      if (docenteGruppoId && quiz.docenteId && quiz.docenteId !== docenteGruppoId) {
        return false;
      }
      return true;
    });
  };

  const ottieniQuizArchivioPubblico = (params?: {
    materia?: string;
  }): QuizDidattico[] => {
    const materiaFiltroId = params?.materia
      ? generaMateriaId(params.materia)
      : null;

    return stato.quizDidattici.filter((quiz) => {
      if (!quiz.pubblico || quiz.pubblicato === false) return false;
      if (!materiaFiltroId) return true;
      const quizMateriaId = quiz.materiaId ?? generaMateriaId(quiz.materia);
      return quizMateriaId === materiaFiltroId;
    });
  };

  const ottieniMaterieArchivioPubblico = (): string[] => {
    const mappa = new Map<string, string>();
    for (const quiz of ottieniQuizArchivioPubblico()) {
      const matId = quiz.materiaId ?? generaMateriaId(quiz.materia);
      if (!mappa.has(matId)) {
        mappa.set(matId, quiz.materia);
      }
    }
    return Array.from(mappa.values()).sort((a, b) => a.localeCompare(b, 'it'));
  };

  const ottieniRipassoArchivioPubblico = (
    quizId: string,
    studenteId: string
  ): RipassoQuizArchivioPubblico | null => {
    return stato.ripassiArchivioPubblico[`${studenteId}::${quizId}`] ?? null;
  };

  /**
   * Valuta un quiz dell'Archivio Pubblico esclusivamente in modalità ripasso:
   * non assegna XP, non aggiorna le statistiche/badge/obiettivi e non invia notifiche o consegne al docente.
   */
  const valutaRipassoArchivioPubblico = (params: {
    quizId: string;
    studenteId: string;
    risposte: InputRispostaQuiz[];
    tolleranzaOrtograficaAttiva?: boolean;
  }): EsitoRipassoArchivioPubblico | null => {
    const quiz = stato.quizDidattici.find((q) => q.id === params.quizId);
    if (!quiz) return null;

    const linguistica =
      typeof quiz.isMateriaLinguistica === 'boolean'
        ? quiz.isMateriaLinguistica
        : controllaMateriaLinguistica(quiz.materia, stato.gruppiClasse);

    const strumentiEffettivi = ottieniStrumentiEffettiviQuiz(params.studenteId, quiz.id);
    const tolleranzaAttivaEffettiva =
      params.tolleranzaOrtograficaAttiva ?? strumentiEffettivi.tolleranzaOrtograficaAttiva;

    let punteggioAuto = 0;
    let punteggioAutoMax = 0;
    let numeroDomandeAperte = 0;
    const voci: VoceEsitoRipassoArchivio[] = [];

    quiz.domande.forEach((domanda, idx) => {
      const puntiMax = domanda.puntiMax ?? PUNTI_MAX_DOMANDA_DEFAULT;
      const input = params.risposte.find((r) => r.domandaId === domanda.id);
      const soluzioneCorretta = formattaSoluzioneDomanda(domanda);

      if (domanda.tipo === 'chiusa') {
        const isRispostaBreve =
          domanda.sottotipoChiusa === 'risposta_breve' ||
          (!domanda.opzioni?.length && Boolean(domanda.rispostaAttesa));

        if (isRispostaBreve) {
          const testoPulito = (input?.testoRisposta ?? '').trim();
          const check = valutaRispostaTestuale({
            rispostaStudente: testoPulito,
            soluzioneAttesa: domanda.rispostaAttesa ?? '',
            isMateriaLinguistica: linguistica,
            tolleranzaAttiva:
              !linguistica &&
              domanda.tolleranzaOrtografica &&
              tolleranzaAttivaEffettiva,
            sinonimiAccettati: domanda.sinonimiAccettati,
          });
          const ottenuti = check.punteggioPieno ? puntiMax : 0;
          punteggioAuto += ottenuti;
          punteggioAutoMax += puntiMax;

          voci.push({
            domandaId: domanda.id,
            numero: idx + 1,
            testo: domanda.testo,
            tipo: domanda.tipo,
            rispostaStudente: testoPulito || 'Nessuna risposta',
            soluzioneCorretta,
            esito: check.esito,
            puntiOttenutiAuto: ottenuti,
            puntiMaxAuto: puntiMax,
            avvisoOrtografico: check.avvisoNonPunitivo,
            grafiaCorrettaSuggerita: check.grafiaCorretta,
            spiegazione: domanda.spiegazione,
          });
          return;
        }

        const sel = input?.indiceSelezionato;
        const rispostaStudente =
          typeof sel === 'number'
            ? (domanda.opzioni?.[sel] ?? `Opzione ${sel + 1}`)
            : 'Nessuna risposta';
        const esatta =
          typeof sel === 'number' && sel === (domanda.indiceCorretto ?? 0);
        const ottenuti = esatta ? puntiMax : 0;
        punteggioAuto += ottenuti;
        punteggioAutoMax += puntiMax;

        voci.push({
          domandaId: domanda.id,
          numero: idx + 1,
          testo: domanda.testo,
          tipo: domanda.tipo,
          rispostaStudente,
          soluzioneCorretta,
          esito: esatta ? 'esatta' : 'errata',
          puntiOttenutiAuto: ottenuti,
          puntiMaxAuto: puntiMax,
          spiegazione: domanda.spiegazione,
        });
        return;
      }

      if (domanda.tipo === 'numerica') {
        const testoPulito = (input?.testoRisposta ?? '').trim();
        const atteso =
          typeof domanda.valoreNumerico === 'number'
            ? domanda.valoreNumerico
            : Number((domanda.rispostaAttesa ?? '').trim().replace(',', '.'));
        const inserito = Number(testoPulito.replace(',', '.'));
        const esatta =
          testoPulito.length > 0 &&
          Number.isFinite(atteso) &&
          Number.isFinite(inserito) &&
          Math.abs(atteso - inserito) < 0.0001;
        const ottenuti = esatta ? puntiMax : 0;
        punteggioAuto += ottenuti;
        punteggioAutoMax += puntiMax;

        voci.push({
          domandaId: domanda.id,
          numero: idx + 1,
          testo: domanda.testo,
          tipo: domanda.tipo,
          rispostaStudente: testoPulito || 'Nessuna risposta',
          soluzioneCorretta,
          esito: esatta ? 'esatta' : 'errata',
          puntiOttenutiAuto: ottenuti,
          puntiMaxAuto: puntiMax,
          spiegazione: domanda.spiegazione,
        });
        return;
      }

      numeroDomandeAperte += 1;
      const testoPulito = (input?.testoRisposta ?? '').trim();
      let avvisoOrtografico: string | undefined;
      let grafiaCorrettaSuggerita: string | undefined;

      if (
        testoPulito &&
        domanda.rispostaAttesa &&
        !linguistica &&
        domanda.tolleranzaOrtografica &&
        tolleranzaAttivaEffettiva
      ) {
        const checkOrt = valutaRispostaTestuale({
          rispostaStudente: testoPulito,
          soluzioneAttesa: domanda.rispostaAttesa,
          isMateriaLinguistica: linguistica,
          tolleranzaAttiva: true,
          sinonimiAccettati: domanda.sinonimiAccettati,
        });
        if (checkOrt.esito === 'esatta_con_avviso') {
          avvisoOrtografico = checkOrt.avvisoNonPunitivo;
          grafiaCorrettaSuggerita = checkOrt.grafiaCorretta;
        }
      }

      voci.push({
        domandaId: domanda.id,
        numero: idx + 1,
        testo: domanda.testo,
        tipo: domanda.tipo,
        rispostaStudente: testoPulito || 'Nessuna risposta',
        soluzioneCorretta,
        esito: 'autovalutazione',
        puntiOttenutiAuto: 0,
        puntiMaxAuto: 0,
        avvisoOrtografico,
        grafiaCorrettaSuggerita,
        spiegazione: domanda.spiegazione,
      });
    });

    const chiave = `${params.studenteId}::${quiz.id}`;
    const numeroRipassiTotali =
      (stato.ripassiArchivioPubblico[chiave]?.numeroRipassi ?? 0) + 1;

    setStato((prev) => ({
      ...prev,
      ripassiArchivioPubblico: {
        ...prev.ripassiArchivioPubblico,
        [chiave]: {
          quizId: quiz.id,
          studenteId: params.studenteId,
          numeroRipassi: numeroRipassiTotali,
          ultimoSvolgimentoIso: new Date().toISOString(),
          ultimoPunteggioAuto: punteggioAuto,
          punteggioAutoMax,
        },
      },
    }));

    return {
      quizId: quiz.id,
      punteggioAuto,
      punteggioAutoMax,
      numeroDomandeAperte,
      numeroRipassiTotali,
      voci,
    };
  };

  const ottieniConsegneStudenteQuiz = (
    quizId: string,
    studenteId: string
  ): ConsegnaQuiz[] => {
    return stato.consegneQuiz
      .filter((c) => c.quizId === quizId && c.studenteId === studenteId)
      .sort((a, b) => b.numeroTentativo - a.numeroTentativo);
  };

  const ottieniQuizMateriaStudente = (params: {
    istitutoId: string;
    classe: string;
    materia: string;
    studenteId: string;
  }): RiepilogoQuizStudente[] => {
    const quizLista = ottieniQuizStudente({
      istitutoId: params.istitutoId,
      classe: params.classe,
      materia: params.materia,
    });

    return quizLista.map((quiz) => {
      const consegne = ottieniConsegneStudenteQuiz(quiz.id, params.studenteId);
      const svolta = consegne.length > 0;
      const ultima = consegne[0] ?? null;
      const maxQuiz = quiz.domande.reduce(
        (sum, d) => sum + (d.puntiMax ?? PUNTI_MAX_DOMANDA_DEFAULT),
        0
      );
      const migliorPunteggio = consegne.reduce((max, c) => {
        const valore = c.punteggioDocenteTotale ?? c.punteggioAutoChiuse;
        return valore > max ? valore : max;
      }, 0);
      const puntiTotaliGuadagnati = consegne.reduce((sum, c) => sum + c.puntiAssegnati, 0);

      return {
        quiz,
        svoltoAlmenoUnaVolta: svolta,
        mostraPulsanteRipassa: svolta,
        ultimaConsegna: ultima,
        numeroTentativi: consegne.length,
        migliorPunteggio,
        punteggioMassimo: maxQuiz,
        puntiTotaliGuadagnati,
        inAttesaRevisioneDocente: consegne.some((c) => c.stato === 'inviato_in_attesa'),
      };
    });
  };

  const ottieniRiepilogoPreInvio = (params: {
    quizId: string;
    risposte: InputRispostaQuiz[];
  }): VoceRiepilogoPreInvio[] => {
    const quiz = stato.quizDidattici.find((q) => q.id === params.quizId);
    if (!quiz) return [];

    return quiz.domande.map((domanda, idx) => {
      const input = params.risposte.find((r) => r.domandaId === domanda.id);
      let rispostaStudente = 'Nessuna risposta inserita';
      let compilata = false;

      if (domanda.tipo === 'chiusa') {
        if (typeof input?.indiceSelezionato === 'number') {
          const testoOpzione = domanda.opzioni?.[input.indiceSelezionato];
          rispostaStudente =
            testoOpzione ?? `Opzione ${input.indiceSelezionato + 1}`;
          compilata = true;
        }
      } else {
        const pulito = (input?.testoRisposta ?? '').trim();
        if (pulito) {
          rispostaStudente = pulito;
          compilata = true;
        }
      }

      return {
        domandaId: domanda.id,
        numero: idx + 1,
        testo: domanda.testo,
        tipo: domanda.tipo,
        rispostaStudente,
        compilata,
        valutataDaDocente: domanda.tipo === 'aperta',
        puntiMax: domanda.puntiMax ?? PUNTI_MAX_DOMANDA_DEFAULT,
      };
    });
  };

  const ottieniConfrontoConsegna = (consegnaId: string): VoceConfrontoConsegna[] => {
    const consegna = stato.consegneQuiz.find((c) => c.id === consegnaId);
    if (!consegna) return [];
    const quiz = stato.quizDidattici.find((q) => q.id === consegna.quizId);
    if (!quiz) return [];

    return quiz.domande.map((domanda, idx) => {
      const risp = consegna.risposte.find((r) => r.domandaId === domanda.id);
      let rispostaStudente = 'Nessuna risposta';

      if (domanda.tipo === 'chiusa') {
        if (typeof risp?.indiceSelezionato === 'number') {
          rispostaStudente =
            domanda.opzioni?.[risp.indiceSelezionato] ??
            `Opzione ${risp.indiceSelezionato + 1}`;
        }
      } else if (risp?.testoRisposta && risp.testoRisposta.trim()) {
        rispostaStudente = risp.testoRisposta.trim();
      }

      const sbloccata = Boolean(risp?.spiegazioneSbloccata);

      return {
        domandaId: domanda.id,
        numero: idx + 1,
        testo: domanda.testo,
        tipo: domanda.tipo,
        rispostaStudente,
        soluzioneCorretta: formattaSoluzioneDomanda(domanda),
        esitoAutomatico: risp?.esitoAutomatico ?? 'in_attesa_docente',
        statoValutazione: risp?.statoValutazione ?? 'in_attesa_docente',
        punteggioMax: risp?.punteggioMax ?? domanda.puntiMax ?? PUNTI_MAX_DOMANDA_DEFAULT,
        punteggioProvvisorio: risp?.punteggioAutomatico,
        punteggioFinale: risp?.punteggioFinale,
        avvisoOrtografico: risp?.avvisoOrtografico,
        grafiaCorrettaSuggerita: risp?.grafiaCorrettaSuggerita,
        feedbackDocente: risp?.feedbackDocente,
        spiegazioneSbloccata: sbloccata,
        // La spiegazione testuale viene mostrata solo su richiesta esplicita dello studente
        spiegazione: sbloccata ? domanda.spiegazione : undefined,
      };
    });
  };

  const aggiornaContatoreErroreEsercizio = (params: {
    mappaAttuale: Record<string, TracciamentoErroriEsercizio>;
    notificheAttuali: NotificaDidattica[];
    studenteId: string;
    studenteNome: string;
    quiz: QuizDidattico;
    domandaId: string;
    numeroDomanda: number;
    errata: boolean;
    classeId: string;
    istitutoId?: string;
  }): {
    mappaAggiornata: Record<string, TracciamentoErroriEsercizio>;
    notificheAggiornate: NotificaDidattica[];
    allertaAttivata: boolean;
  } => {
    const chiave = `${params.studenteId}::${params.quiz.id}::${params.domandaId}`;
    const soglia = params.quiz.sogliaErroriAllerta ?? SOGLIA_ERRORI_CONSECUTIVI_DEFAULT;
    const precedente = params.mappaAttuale[chiave];
    const nowIso = new Date().toISOString();
    const nomeArgomento = params.quiz.argomento?.trim() || params.quiz.titolo;

    if (!params.errata) {
      return {
        mappaAggiornata: {
          ...params.mappaAttuale,
          [chiave]: {
            chiave,
            studenteId: params.studenteId,
            studenteNome: params.studenteNome,
            quizId: params.quiz.id,
            quizTitolo: params.quiz.titolo,
            domandaId: params.domandaId,
            numeroDomanda: params.numeroDomanda,
            materia: params.quiz.materia,
            materiaId: params.quiz.materiaId ?? generaMateriaId(params.quiz.materia),
            classeId: params.classeId,
            docenteId: params.quiz.docenteId,
            erroriConsecutivi: 0,
            notificaInviataPerSerie: false,
            ultimoErroreAt: nowIso,
          },
        },
        notificheAggiornate: params.notificheAttuali,
        allertaAttivata: false,
      };
    }

    const nuoviErrori = (precedente?.erroriConsecutivi ?? 0) + 1;
    const giaNotificato = Boolean(precedente?.notificaInviataPerSerie);
    const deveNotificare = nuoviErrori >= soglia && !giaNotificato;

    const recordAggiornato: TracciamentoErroriEsercizio = {
      chiave,
      studenteId: params.studenteId,
      studenteNome: params.studenteNome,
      quizId: params.quiz.id,
      quizTitolo: params.quiz.titolo,
      domandaId: params.domandaId,
      numeroDomanda: params.numeroDomanda,
      materia: params.quiz.materia,
      materiaId: params.quiz.materiaId ?? generaMateriaId(params.quiz.materia),
      classeId: params.classeId,
      docenteId: params.quiz.docenteId,
      erroriConsecutivi: nuoviErrori,
      notificaInviataPerSerie: deveNotificare ? true : giaNotificato,
      ultimoErroreAt: nowIso,
    };

    const notificheAggiornate = deveNotificare
      ? [
          {
            id: generaId('not-allerta'),
            tipo: 'allerta_errori' as const,
            titolo: `Allerta errori consecutivi (${params.quiz.materia})`,
            messaggio: `Alunno ${params.studenteNome} ha sbagliato domanda n° ${params.numeroDomanda} del quiz '${nomeArgomento}'`,
            destinatarioRuolo: 'docente' as const,
            letta: false,
            dataOra: formattaDataOraCorrente(),
            istitutoId: params.istitutoId ?? params.quiz.istitutoId,
            docenteId: params.quiz.docenteId,
            studenteId: params.studenteId,
            studenteRiferimento: params.studenteNome,
            classeId: params.classeId,
            materiaId: params.quiz.materiaId ?? generaMateriaId(params.quiz.materia),
            materia: params.quiz.materia,
            quizId: params.quiz.id,
            domandaId: params.domandaId,
            numeroDomanda: params.numeroDomanda,
          },
          ...params.notificheAttuali,
        ]
      : params.notificheAttuali;

    return {
      mappaAggiornata: {
        ...params.mappaAttuale,
        [chiave]: recordAggiornato,
      },
      notificheAggiornate,
      allertaAttivata: deveNotificare,
    };
  };

  const inviaConsegnaQuiz = (
    dati: InputInvioConsegnaQuiz
  ): { consegna: ConsegnaQuiz; allerteAttivate: string[] } | null => {
    const quiz = stato.quizDidattici.find((q) => q.id === dati.quizId);
    if (!quiz) return null;

    const precedenti = stato.consegneQuiz.filter(
      (c) => c.quizId === quiz.id && c.studenteId === dati.studenteId
    );
    const numeroTentativo = precedenti.length + 1;
    const isRipasso = precedenti.length > 0;
    const linguistica =
      typeof quiz.isMateriaLinguistica === 'boolean'
        ? quiz.isMateriaLinguistica
        : controllaMateriaLinguistica(quiz.materia, stato.gruppiClasse);

    const strumentiEffettivi = ottieniStrumentiEffettiviQuiz(dati.studenteId, quiz.id);
    const tolleranzaAttivaEffettiva =
      dati.tolleranzaOrtograficaAttiva ?? strumentiEffettivi.tolleranzaOrtograficaAttiva;

    let punteggioAutoChiuse = 0;
    let punteggioMassimoTotale = 0;
    const risposteValutate: RispostaDataStudente[] = [];

    for (const domanda of quiz.domande) {
      const puntiMax = domanda.puntiMax ?? PUNTI_MAX_DOMANDA_DEFAULT;
      punteggioMassimoTotale += puntiMax;
      const input = dati.risposte.find((r) => r.domandaId === domanda.id);

      if (domanda.tipo === 'chiusa') {
        const selezionato = input?.indiceSelezionato;
        const esatta =
          typeof selezionato === 'number' &&
          selezionato === (domanda.indiceCorretto ?? 0);
        const auto = esatta ? puntiMax : 0;
        punteggioAutoChiuse += auto;

        risposteValutate.push({
          domandaId: domanda.id,
          tipo: 'chiusa',
          indiceSelezionato: selezionato,
          esitoAutomatico: esatta ? 'esatta' : 'errata',
          punteggioMax: puntiMax,
          punteggioAutomatico: auto,
          statoValutazione: 'provvisoria_automatica',
          spiegazioneSbloccata: false,
        });
        continue;
      }

      if (domanda.tipo === 'numerica') {
        const testoPulito = (input?.testoRisposta ?? '').trim();
        const atteso =
          typeof domanda.valoreNumerico === 'number'
            ? domanda.valoreNumerico
            : Number((domanda.rispostaAttesa ?? '').trim().replace(',', '.'));
        const inserito = Number(testoPulito.replace(',', '.'));
        const esatta =
          testoPulito.length > 0 &&
          Number.isFinite(atteso) &&
          Number.isFinite(inserito) &&
          Math.abs(atteso - inserito) < 0.0001;
        const auto = esatta ? puntiMax : 0;
        punteggioAutoChiuse += auto;

        risposteValutate.push({
          domandaId: domanda.id,
          tipo: 'numerica',
          testoRisposta: testoPulito,
          esitoAutomatico: esatta ? 'esatta' : 'errata',
          punteggioMax: puntiMax,
          punteggioAutomatico: auto,
          statoValutazione: 'provvisoria_automatica',
          spiegazioneSbloccata: false,
        });
        continue;
      }

      // Risposta aperta: valutata esclusivamente dal docente.
      // Nelle materie non linguistiche generiamo un avviso ortografico non punitivo se rileviamo errori minori.
      const testoPulito = (input?.testoRisposta ?? '').trim();
      let avvisoOrtografico: string | undefined;
      let grafiaCorrettaSuggerita: string | undefined;

      if (
        testoPulito &&
        domanda.rispostaAttesa &&
        !linguistica &&
        domanda.tolleranzaOrtografica &&
        tolleranzaAttivaEffettiva
      ) {
        const checkOrtografia = valutaRispostaTestuale({
          rispostaStudente: testoPulito,
          soluzioneAttesa: domanda.rispostaAttesa,
          isMateriaLinguistica: linguistica,
          tolleranzaAttiva: true,
          sinonimiAccettati: domanda.sinonimiAccettati,
        });

        if (checkOrtografia.esito === 'esatta_con_avviso') {
          avvisoOrtografico = checkOrtografia.avvisoNonPunitivo;
          grafiaCorrettaSuggerita = checkOrtografia.grafiaCorretta;
        }
      }

      risposteValutate.push({
        domandaId: domanda.id,
        tipo: 'aperta',
        testoRisposta: testoPulito,
        usataDettatura: Boolean(input?.usataDettatura),
        esitoAutomatico: 'in_attesa_docente',
        punteggioMax: puntiMax,
        statoValutazione: 'in_attesa_docente',
        avvisoOrtografico,
        grafiaCorrettaSuggerita,
        spiegazioneSbloccata: false,
      });
    }

    const assegnaPuntiOra = !isRipasso || quiz.accumuloPuntiRipetizione;
    const puntiAssegnati = assegnaPuntiOra ? punteggioAutoChiuse : 0;

    const consegna: ConsegnaQuiz = {
      id: generaId('csg'),
      quizId: quiz.id,
      materia: quiz.materia,
      materiaId: quiz.materiaId ?? generaMateriaId(quiz.materia),
      classeId: dati.classeId,
      studenteId: dati.studenteId,
      studenteNome: dati.studenteNome,
      numeroTentativo,
      isRipasso,
      inviatoAlDocente: true,
      dataInvio: new Date().toISOString(),
      stato: 'inviato_in_attesa',
      risposte: risposteValutate,
      punteggioAutoChiuse,
      punteggioMassimoTotale,
      puntiAssegnati,
      overrideDsaUsati: dati.overrideDsaUsati,
    };

    const allerteAttivate: string[] = [];
    const nomeArgomento = quiz.argomento?.trim() || quiz.titolo;
    const istitutoFinale = dati.istitutoId ?? quiz.istitutoId;

    setStato((prev) => {
      let mappaErrori = prev.tracciamentoErroriEsercizi;
      let notificheAggiornate: NotificaDidattica[] = [
        {
          id: generaId('not-csg'),
          tipo: 'consegna_quiz',
          titolo: isRipasso
            ? `Ripasso consegnato: ${quiz.titolo}`
            : `Quiz consegnato: ${quiz.titolo}`,
          messaggio: `${dati.studenteNome} ha inviato il tentativo n° ${numeroTentativo} del quiz "${quiz.titolo}" (${quiz.materia}).`,
          destinatarioRuolo: 'docente',
          letta: false,
          dataOra: formattaDataOraCorrente(),
          istitutoId: istitutoFinale,
          docenteId: quiz.docenteId,
          studenteId: dati.studenteId,
          studenteRiferimento: dati.studenteNome,
          classeId: dati.classeId,
          materiaId: quiz.materiaId ?? generaMateriaId(quiz.materia),
          materia: quiz.materia,
          quizId: quiz.id,
        },
        ...prev.notifiche,
      ];

      quiz.domande.forEach((domanda, idx) => {
        const risp = risposteValutate[idx];
        if (!risp || risp.tipo === 'aperta') return;
        const esito = aggiornaContatoreErroreEsercizio({
          mappaAttuale: mappaErrori,
          notificheAttuali: notificheAggiornate,
          studenteId: dati.studenteId,
          studenteNome: dati.studenteNome,
          quiz,
          domandaId: domanda.id,
          numeroDomanda: idx + 1,
          errata: risp.esitoAutomatico === 'errata',
          classeId: dati.classeId,
          istitutoId: istitutoFinale,
        });
        mappaErrori = esito.mappaAggiornata;
        notificheAggiornate = esito.notificheAggiornate;
        if (esito.allertaAttivata) {
          allerteAttivate.push(
            `Alunno ${dati.studenteNome} ha sbagliato domanda n° ${idx + 1} del quiz '${nomeArgomento}'`
          );
        }
      });

      const studenteNorm = normalizzaTesto(dati.studenteNome);
      const puntiXpAggiornati =
        puntiAssegnati > 0
          ? {
              ...prev.puntiXpPerStudente,
              [studenteNorm]: (prev.puntiXpPerStudente[studenteNorm] ?? 0) + puntiAssegnati,
            }
          : prev.puntiXpPerStudente;

      const obiettiviAggiornati =
        puntiAssegnati > 0 && istitutoFinale
          ? aggiornaPuntiObiettivoClasse(
              prev.obiettiviClasse,
              prev.gruppiClasse,
              istitutoFinale,
              dati.classeId,
              puntiAssegnati
            )
          : prev.obiettiviClasse;

      return {
        ...prev,
        consegneQuiz: [consegna, ...prev.consegneQuiz],
        tracciamentoErroriEsercizi: mappaErrori,
        notifiche: notificheAggiornate,
        puntiXpPerStudente: puntiXpAggiornati,
        obiettiviClasse: obiettiviAggiornati,
        nomiStudentiTracciati: {
          ...prev.nomiStudentiTracciati,
          [studenteNorm]: dati.studenteNome,
        },
      };
    });

    return { consegna, allerteAttivate };
  };

  const sbloccaSpiegazioneRisposta = (consegnaId: string, domandaId: string) => {
    setStato((prev) => ({
      ...prev,
      consegneQuiz: prev.consegneQuiz.map((consegna) => {
        if (consegna.id !== consegnaId) return consegna;
        return {
          ...consegna,
          risposte: consegna.risposte.map((risp) =>
            risp.domandaId === domandaId
              ? { ...risp, spiegazioneSbloccata: true }
              : risp
          ),
        };
      }),
    }));
  };

  const valutaConsegnaDocente = (
    consegnaId: string,
    valutazioni: ValutazioneRispostaDocenteInput[]
  ) => {
    setStato((prev) => {
      const target = prev.consegneQuiz.find((c) => c.id === consegnaId);
      if (!target) return prev;

      const quiz = prev.quizDidattici.find((q) => q.id === target.quizId);
      let mappaErrori = prev.tracciamentoErroriEsercizi;
      let notificheAggiornate = prev.notifiche;

      const risposteAggiornate = target.risposte.map((risp) => {
        const val = valutazioni.find((v) => v.domandaId === risp.domandaId);
        if (!val) return risp;

        const punteggio = Math.min(
          risp.punteggioMax,
          Math.max(0, Number.isFinite(val.punteggioFinale) ? val.punteggioFinale : 0)
        );

        const giaValutataDocente =
          risp.statoValutazione === 'confermata_docente' ||
          risp.statoValutazione === 'revisionata_docente';

        const statoValutazione =
          risp.tipo !== 'aperta' &&
          (val.azione === 'conferma' ||
            (!val.azione && punteggio === risp.punteggioAutomatico))
            ? ('confermata_docente' as const)
            : ('revisionata_docente' as const);

        if (quiz) {
          const numeroDomanda =
            quiz.domande.findIndex((d) => d.id === risp.domandaId) + 1;
          if (numeroDomanda > 0) {
            const oraErrata = punteggio <= 0;
            let deveAggiornareContatore = false;

            if (risp.tipo === 'aperta') {
              if (!giaValutataDocente) {
                deveAggiornareContatore = true;
              } else {
                const eraErrata = (risp.punteggioFinale ?? 0) <= 0;
                deveAggiornareContatore = eraErrata !== oraErrata;
              }
            } else {
              // Evita doppi conteggi: aggiorna solo se il docente inverte l'esito automatico/precedente
              const eraErrata = giaValutataDocente
                ? (risp.punteggioFinale ?? 0) <= 0
                : risp.esitoAutomatico === 'errata';
              deveAggiornareContatore = eraErrata !== oraErrata;
            }

            if (deveAggiornareContatore) {
              const esito = aggiornaContatoreErroreEsercizio({
                mappaAttuale: mappaErrori,
                notificheAttuali: notificheAggiornate,
                studenteId: target.studenteId,
                studenteNome: target.studenteNome,
                quiz,
                domandaId: risp.domandaId,
                numeroDomanda,
                errata: oraErrata,
                classeId: target.classeId ?? '',
                istitutoId: quiz.istitutoId,
              });
              mappaErrori = esito.mappaAggiornata;
              notificheAggiornate = esito.notificheAggiornate;
            }
          }
        }

        return {
          ...risp,
          punteggioFinale: punteggio,
          feedbackDocente: val.feedbackDocente?.trim() || risp.feedbackDocente,
          statoValutazione,
        };
      });

      const tutteValidate = risposteAggiornate.every(
        (r) =>
          r.statoValutazione === 'confermata_docente' ||
          r.statoValutazione === 'revisionata_docente'
      );

      const punteggioDocenteTotale = risposteAggiornate.reduce(
        (sum, r) => sum + (r.punteggioFinale ?? r.punteggioAutomatico ?? 0),
        0
      );

      const accumula = !target.isRipasso || Boolean(quiz?.accumuloPuntiRipetizione);
      const nuoviPuntiAssegnati = accumula ? punteggioDocenteTotale : 0;
      const deltaPunti = nuoviPuntiAssegnati - target.puntiAssegnati;

      const consegnaAggiornata: ConsegnaQuiz = {
        ...target,
        risposte: risposteAggiornate,
        punteggioDocenteTotale,
        puntiAssegnati: nuoviPuntiAssegnati,
        stato: tutteValidate ? 'revisionato_docente' : 'inviato_in_attesa',
      };

      const studenteNorm = normalizzaTesto(target.studenteNome);
      const puntiXpAggiornati =
        deltaPunti !== 0
          ? {
              ...prev.puntiXpPerStudente,
              [studenteNorm]: Math.max(
                0,
                (prev.puntiXpPerStudente[studenteNorm] ?? 0) + deltaPunti
              ),
            }
          : prev.puntiXpPerStudente;

      const obiettiviAggiornati =
        deltaPunti !== 0 && quiz?.istitutoId && target.classeId
          ? aggiornaPuntiObiettivoClasse(
              prev.obiettiviClasse,
              prev.gruppiClasse,
              quiz.istitutoId,
              target.classeId,
              deltaPunti
            )
          : prev.obiettiviClasse;

      notificheAggiornate = [
        {
          id: generaId('not-rev'),
          tipo: 'revisione_quiz',
          titolo: `Quiz revisionato: ${quiz?.titolo ?? target.materia}`,
          messaggio: `Il docente ha confermato/revisionato la consegna n° ${target.numeroTentativo} di ${target.materia}. Punteggio finale: ${punteggioDocenteTotale}/${target.punteggioMassimoTotale}.`,
          destinatarioRuolo: 'studente',
          letta: false,
          dataOra: formattaDataOraCorrente(),
          istitutoId: quiz?.istitutoId,
          studenteId: target.studenteId,
          studenteRiferimento: target.studenteNome,
          classeId: target.classeId,
          materiaId: target.materiaId,
          materia: target.materia,
          quizId: target.quizId,
        },
        ...notificheAggiornate,
      ];

      return {
        ...prev,
        consegneQuiz: prev.consegneQuiz.map((c) =>
          c.id === consegnaId ? consegnaAggiornata : c
        ),
        tracciamentoErroriEsercizi: mappaErrori,
        puntiXpPerStudente: puntiXpAggiornati,
        obiettiviClasse: obiettiviAggiornati,
        notifiche: notificheAggiornate,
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

    const linguistica = controllaMateriaLinguistica(domanda.materia, stato.gruppiClasse);
    const tolleranzaAttiva =
      !linguistica &&
      domanda.tolleranzaOrtografica &&
      (opzioni?.tolleranzaOrtograficaAttiva ?? true);

    const esito = valutaRispostaTestuale({
      rispostaStudente: rispostaUtente,
      soluzioneAttesa: domanda.rispostaAttesa ?? '',
      isMateriaLinguistica: linguistica,
      tolleranzaAttiva,
      sinonimiAccettati: domanda.sinonimiAccettati,
    });

    return {
      corretta: esito.punteggioPieno,
      correttaConTolleranza: esito.esito === 'esatta_con_avviso',
      spiegazione: domanda.spiegazione,
      avvisoOrtografico: esito.avvisoNonPunitivo,
      grafiaCorrettaSuggerita: esito.grafiaCorretta,
    };
  };

  const registraTentativoQuiz = (dati: {
    studenteNome: string;
    studenteId?: string;
    classeId?: string;
    materia: string;
    domandaId: string;
    modalita: ModalitaQuiz;
    corretta: boolean;
    correttaConTolleranza: boolean;
    istitutoId?: string;
  }): { allertaAttivata: boolean } => {
    const studentePulito = dati.studenteNome.trim() || STUDENTE_RIFERIMENTO_DEFAULT;
    const studenteNorm = normalizzaTesto(studentePulito);
    const studenteIdFinale =
      dati.studenteId ?? ANAGRAFICA_ID_STUDENTI[studenteNorm] ?? studenteNorm;
    const dataOra = formattaDataOraCorrente();

    const quizRif = stato.quizDidattici.find((q) =>
      q.domande.some((d) => d.id === dati.domandaId)
    );
    const sogliaQuiz = quizRif?.sogliaErroriAllerta ?? SOGLIA_ERRORI_CONSECUTIVI_DEFAULT;
    const attuali = quizRif
      ? (stato.tracciamentoErroriEsercizi[
          `${studenteIdFinale}::${quizRif.id}::${dati.domandaId}`
        ]?.erroriConsecutivi ?? 0)
      : (stato.erroriConsecutiviPerStudenteMateria[studenteNorm]?.[dati.materia] ?? 0);

    const allertaAttivata = !dati.corretta && attuali + 1 >= sogliaQuiz;

    setStato((prev) => {
      const istitutoRilevato =
        dati.istitutoId ??
        quizRif?.istitutoId ??
        trovaIstitutoStudente(prev.gruppiClasse, studenteNorm, dati.materia);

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

      let mappaErrori = prev.tracciamentoErroriEsercizi;
      let notificheAggiornate = prev.notifiche;

      if (quizRif) {
        const numeroDomanda =
          quizRif.domande.findIndex((d) => d.id === dati.domandaId) + 1;
        const esitoAllerta = aggiornaContatoreErroreEsercizio({
          mappaAttuale: mappaErrori,
          notificheAttuali: notificheAggiornate,
          studenteId: studenteIdFinale,
          studenteNome: studentePulito,
          quiz: quizRif,
          domandaId: dati.domandaId,
          numeroDomanda: numeroDomanda > 0 ? numeroDomanda : 1,
          errata: !dati.corretta,
          classeId: dati.classeId ?? quizRif.classeId ?? '',
          istitutoId: istitutoRilevato,
        });
        mappaErrori = esitoAllerta.mappaAggiornata;
        notificheAggiornate = esitoAllerta.notificheAggiornate;
      } else if (!dati.corretta && aggiornati >= sogliaQuiz) {
        notificheAggiornate = [
          {
            id: generaId('not-err'),
            destinatarioRuolo: 'docente' as const,
            istitutoId: istitutoRilevato,
            studenteId: studenteIdFinale,
            studenteRiferimento: studentePulito,
            materia: dati.materia,
            materiaId: generaMateriaId(dati.materia),
            domandaId: dati.domandaId,
            tipo: 'allerta_errori' as const,
            titolo: `Supporto consigliato in ${dati.materia}`,
            messaggio: `Alunno ${studentePulito} ha sbagliato domanda n° 1 del quiz '${dati.materia}'`,
            dataOra,
            letta: false,
          },
          ...prev.notifiche,
        ];
      }

      return {
        ...prev,
        storicoTentativi: [nuovoTentativo, ...prev.storicoTentativi],
        tracciamentoErroriEsercizi: mappaErrori,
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
        SOGLIA_ERRORI_CONSECUTIVI_DEFAULT
      );
    }
    return (
      (erroriConsecutiviPerMateria[materia] ?? 0) >= SOGLIA_ERRORI_CONSECUTIVI_DEFAULT
    );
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
        if (erroriConsecutivi < SOGLIA_ERRORI_CONSECUTIVI_DEFAULT) continue;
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

  const ottieniAllerteDocente = (
    docenteId?: string,
    istitutoId?: string
  ): NotificaDidattica[] => {
    return stato.notifiche.filter((n) => {
      if (n.tipo !== 'allerta_errori') return false;
      if (n.destinatarioRuolo !== 'docente' && n.destinatarioRuolo !== 'tutti') {
        return false;
      }
      if (docenteId && n.docenteId && n.docenteId !== docenteId) return false;
      if (istitutoId && n.istitutoId && n.istitutoId !== istitutoId) return false;
      return true;
    });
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
        puntiMax: PUNTI_MAX_DOMANDA_DEFAULT,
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
        puntiMax: PUNTI_MAX_DOMANDA_DEFAULT,
        spiegazione: `La parola chiave attesa è "${concettoPrincipale}" (${fraseGuida}).`,
        tolleranzaOrtografica: !controllaMateriaLinguistica(materiale.materia),
        materialeRiferimentoId: materiale.id,
      });
    }

    if (daAggiungere.length === 0) return [];

    setStato((prev) => {
      const testiAttuali = new Set(
        prev.domandeQuiz
          .filter(
            (d) => !d.materialeRiferimentoId || d.materialeRiferimentoId === materiale.id
          )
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

  // --- Progressi, Badge & Riepilogo Periodico ---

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
        titolo: `Sfida Cooperativa ${classeUpper}: 300 XP di gruppo`,
        puntiAttuali: 0,
        puntiObiettivo: 300,
      }
    );
  };

  const ottieniProgressoIndividuale = (params: {
    studenteId: string;
    materia?: string;
  }): ProgressoIndividualeProfilo => {
    const materiaFiltroId = params.materia ? generaMateriaId(params.materia) : null;
    const consegne = stato.consegneQuiz.filter((c) => {
      if (c.studenteId !== params.studenteId) return false;
      if (!materiaFiltroId) return true;
      return (c.materiaId ?? generaMateriaId(c.materia)) === materiaFiltroId;
    });

    const puntiAttuali = consegne.reduce((sum, c) => sum + c.puntiAssegnati, 0);
    const puntiObiettivo = materiaFiltroId ? 60 : 150;
    const percentuale = Math.min(100, Math.round((puntiAttuali / puntiObiettivo) * 100));

    return {
      puntiAttuali,
      puntiObiettivo,
      percentuale,
      quizCompletati: new Set(consegne.map((c) => c.quizId)).size,
      materiaFiltro: params.materia,
    };
  };

  const ottieniProgressoCooperativo = (params: {
    istitutoId: string;
    classe: string;
    materia?: string;
  }): ProgressoCooperativoProfilo | null => {
    const studentiDsa = ottieniListaStudentiDsaUnici(
      stato.gruppiClasse,
      params.istitutoId,
      params.classe
    );
    if (studentiDsa.length < 2) return null;

    const classeUpper = params.classe.trim().toUpperCase();
    const idsDsa = mappaNomiToIds(studentiDsa);
    const nomiDsaNorm = new Set(studentiDsa.map((n) => normalizzaTesto(n)));
    const materiaFiltroId = params.materia ? generaMateriaId(params.materia) : null;
    const quizIstituto = new Map(
      stato.quizDidattici.map((q) => [q.id, q.istitutoId])
    );

    const consegneClasse = stato.consegneQuiz.filter((c) => {
      if ((c.classeId ?? '').toUpperCase() !== classeUpper) return false;
      const istitutoConsegna = quizIstituto.get(c.quizId);
      if (istitutoConsegna && istitutoConsegna !== params.istitutoId) return false;
      const eDsa =
        idsDsa.has(c.studenteId) || nomiDsaNorm.has(normalizzaTesto(c.studenteNome));
      if (!eDsa) return false;
      if (!materiaFiltroId) return true;
      return (c.materiaId ?? generaMateriaId(c.materia)) === materiaFiltroId;
    });

    const puntiAttuali = consegneClasse.reduce((sum, c) => sum + c.puntiAssegnati, 0);
    const puntiObiettivo = materiaFiltroId ? 100 : 300;
    const percentuale = Math.min(100, Math.round((puntiAttuali / puntiObiettivo) * 100));

    return {
      classe: classeUpper,
      titolo: params.materia
        ? `Obiettivo cooperativo ${classeUpper} — ${params.materia}`
        : `Sfida Cooperativa ${classeUpper}`,
      puntiAttuali,
      puntiObiettivo,
      percentuale,
      numeroStudentiDsa: studentiDsa.length,
      studentiDsa,
      materiaFiltro: params.materia,
    };
  };

  const ottieniBadgeProfilo = (params: {
    studenteId: string;
    istitutoId: string;
    classe: string;
    materia?: string;
    soloMateria?: boolean;
  }): BadgeTraguardo[] => {
    const progressoInd = ottieniProgressoIndividuale({
      studenteId: params.studenteId,
    });
    const puntiScienze = ottieniProgressoIndividuale({
      studenteId: params.studenteId,
      materia: 'Scienze',
    }).puntiAttuali;
    const puntiMate = ottieniProgressoIndividuale({
      studenteId: params.studenteId,
      materia: 'Matematica',
    }).puntiAttuali;
    const puntiItaliano = ottieniProgressoIndividuale({
      studenteId: params.studenteId,
      materia: 'Italiano',
    }).puntiAttuali;
    const puntiInglese = ottieniProgressoIndividuale({
      studenteId: params.studenteId,
      materia: 'Inglese',
    }).puntiAttuali;
    const puntiInfo = ottieniProgressoIndividuale({
      studenteId: params.studenteId,
      materia: 'Informatica',
    }).puntiAttuali;

    const badgeIndividuali: BadgeTraguardo[] = [
      {
        id: 'bdg-primo-quiz',
        titolo: 'Primo Quiz Completato',
        descrizione: 'Hai consegnato il tuo primo quiz sulla piattaforma.',
        icona: '★',
        ambito: 'individuale',
        sogliaPunti: 10,
        sbloccato: progressoInd.quizCompletati >= 1,
      },
      {
        id: 'bdg-costanza-60',
        titolo: 'Percorso Costante',
        descrizione: 'Raggiungi 60 punti complessivi nei quiz svolti.',
        icona: '◆',
        ambito: 'individuale',
        sogliaPunti: 60,
        sbloccato: progressoInd.puntiAttuali >= 60,
      },
      {
        id: 'bdg-scienze-18',
        titolo: 'Esploratore di Scienze',
        descrizione: 'Accumula almeno 18 punti nei quiz di Scienze.',
        icona: '✦',
        ambito: 'individuale',
        sogliaPunti: 18,
        materia: 'Scienze',
        sbloccato: puntiScienze >= 18,
      },
      {
        id: 'bdg-mate-20',
        titolo: 'Mente Logica',
        descrizione: 'Accumula almeno 20 punti nei quiz di Matematica.',
        icona: '▲',
        ambito: 'individuale',
        sogliaPunti: 20,
        materia: 'Matematica',
        sbloccato: puntiMate >= 20,
      },
      {
        id: 'bdg-italiano-15',
        titolo: 'Padronanza Linguistica',
        descrizione: 'Accumula almeno 15 punti nei quiz di Italiano.',
        icona: '●',
        ambito: 'individuale',
        sogliaPunti: 15,
        materia: 'Italiano',
        sbloccato: puntiItaliano >= 15,
      },
      {
        id: 'bdg-inglese-10',
        titolo: 'First Step English',
        descrizione: 'Accumula almeno 10 punti nei quiz di Inglese.',
        icona: '◎',
        ambito: 'individuale',
        sogliaPunti: 10,
        materia: 'Inglese',
        sbloccato: puntiInglese >= 10,
      },
      {
        id: 'bdg-info-10',
        titolo: 'Esperto Digitale',
        descrizione: 'Accumula almeno 10 punti nei quiz di Informatica.',
        icona: '▣',
        ambito: 'individuale',
        sogliaPunti: 10,
        materia: 'Informatica',
        sbloccato: puntiInfo >= 10,
      },
    ];

    const progressoCoop = ottieniProgressoCooperativo({
      istitutoId: params.istitutoId,
      classe: params.classe,
    });

    const badgeCooperativi: BadgeTraguardo[] = progressoCoop
      ? [
          {
            id: `bdg-coop-50-${progressoCoop.classe}`,
            titolo: 'Squadra Attiva',
            descrizione: `Il gruppo classe ${progressoCoop.classe} ha raggiunto 50 punti cooperativi.`,
            icona: '❖',
            ambito: 'cooperativo',
            sogliaPunti: 50,
            classeId: progressoCoop.classe,
            sbloccato: progressoCoop.puntiAttuali >= 50,
          },
          {
            id: `bdg-coop-100-${progressoCoop.classe}`,
            titolo: 'Forza di Classe',
            descrizione: `Il gruppo classe ${progressoCoop.classe} ha superato i 100 punti insieme.`,
            icona: '♛',
            ambito: 'cooperativo',
            sogliaPunti: 100,
            classeId: progressoCoop.classe,
            sbloccato: progressoCoop.puntiAttuali >= 100,
          },
          {
            id: `bdg-coop-200-${progressoCoop.classe}`,
            titolo: 'Obiettivo Condiviso',
            descrizione: `Raggiungi 200 punti cooperativi nella classe ${progressoCoop.classe}.`,
            icona: '✧',
            ambito: 'cooperativo',
            sogliaPunti: 200,
            classeId: progressoCoop.classe,
            sbloccato: progressoCoop.puntiAttuali >= 200,
          },
        ]
      : [];

    const tutti = [...badgeIndividuali, ...badgeCooperativi];
    if (!params.materia) return tutti;

    const filtroId = generaMateriaId(params.materia);
    if (params.soloMateria) {
      return tutti.filter(
        (b) => Boolean(b.materia) && generaMateriaId(b.materia as string) === filtroId
      );
    }

    return tutti.filter(
      (b) => !b.materia || generaMateriaId(b.materia) === filtroId
    );
  };

  const ottieniRiepilogoPeriodico = (params: {
    studenteId: string;
    cadenza?: CadenzaRiepilogo;
  }): RiepilogoPeriodicoStudente => {
    const cadenza = params.cadenza ?? stato.cadenzaRiepilogo;
    const durataMs = giorniPerCadenza(cadenza) * 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const inizioCorrMs = nowMs - durataMs;
    const inizioPrecMs = inizioCorrMs - durataMs;

    const mappaMaterie = new Map<string, VoceAndamentoMateria>();

    const consegneStudente = stato.consegneQuiz.filter(
      (c) => c.studenteId === params.studenteId
    );

    for (const c of consegneStudente) {
      const matId = c.materiaId ?? generaMateriaId(c.materia);
      const voce =
        mappaMaterie.get(matId) ?? {
          materia: c.materia,
          materiaId: matId,
          punteggioAssolutoTotale: 0,
          punteggioPeriodoCorrente: 0,
          punteggioPeriodoPrecedente: 0,
          incremento: 0,
          tentativiNelPeriodo: 0,
        };

      voce.punteggioAssolutoTotale += c.puntiAssegnati;
      const dataMs = Date.parse(c.dataInvio);
      if (Number.isFinite(dataMs)) {
        if (dataMs >= inizioCorrMs && dataMs <= nowMs) {
          voce.punteggioPeriodoCorrente += c.puntiAssegnati;
          voce.tentativiNelPeriodo += 1;
        } else if (dataMs >= inizioPrecMs && dataMs < inizioCorrMs) {
          voce.punteggioPeriodoPrecedente += c.puntiAssegnati;
        }
      }

      mappaMaterie.set(matId, voce);
    }

    const vociPerMateria = Array.from(mappaMaterie.values()).map((v) => ({
      ...v,
      incremento: v.punteggioPeriodoCorrente - v.punteggioPeriodoPrecedente,
    }));

    const maxAssoluto =
      vociPerMateria.length > 0
        ? Math.max(...vociPerMateria.map((v) => v.punteggioAssolutoTotale))
        : 0;
    const materiePunteggioPiuAlto =
      maxAssoluto > 0
        ? vociPerMateria.filter((v) => v.punteggioAssolutoTotale === maxAssoluto)
        : [];

    const vociConCrescita = vociPerMateria.filter((v) => v.incremento > 0);
    const maxIncremento =
      vociConCrescita.length > 0
        ? Math.max(...vociConCrescita.map((v) => v.incremento))
        : 0;
    const materieIncrementoMaggiore =
      maxIncremento > 0
        ? vociConCrescita.filter((v) => v.incremento === maxIncremento)
        : [];

    return {
      cadenza,
      inizioPeriodoCorrente: formattaDataBreve(new Date(inizioCorrMs)),
      finePeriodoCorrente: formattaDataBreve(new Date(nowMs)),
      inizioPeriodoPrecedente: formattaDataBreve(new Date(inizioPrecMs)),
      finePeriodoPrecedente: formattaDataBreve(new Date(inizioCorrMs)),
      vociPerMateria,
      materiePunteggioPiuAlto,
      materieIncrementoMaggiore,
    };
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
        obiettiviAggiornati = aggiornaPuntiObiettivoClasse(
          prev.obiettiviClasse,
          prev.gruppiClasse,
          opzioni.istitutoId,
          opzioni.classe,
          xpEffettivi
        );
      } else if (xpEffettivi > 0 && !opzioni?.istitutoId && !opzioni?.classe) {
        obiettiviAggiornati = prev.obiettiviClasse.map((obj, idx) =>
          idx === 0
            ? {
                ...obj,
                puntiAttuali: Math.min(
                  obj.puntiObiettivo,
                  obj.puntiAttuali + xpEffettivi
                ),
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

  // --- Chat di classe & chat privata con il docente della materia ---

  const ottieniContattiChatMateria = (params: {
    istitutoId: string;
    classe: string;
    materia: string;
  }): ContattiChatMateria => {
    const classeUpper = params.classe.trim().toUpperCase();
    const matId = generaMateriaId(params.materia);

    const stanza = stato.stanzeChat.find(
      (s) =>
        s.istitutoId === params.istitutoId &&
        s.classe.toUpperCase() === classeUpper &&
        (s.materiaId ?? generaMateriaId(s.materia)) === matId
    );
    const gruppo = stato.gruppiClasse.find(
      (g) =>
        g.istitutoId === params.istitutoId &&
        g.nome.toUpperCase() === classeUpper &&
        (g.materiaId ?? generaMateriaId(g.materia)) === matId
    );

    const studentiClasse = unisciStudentiDsa(
      [...(gruppo?.studentiAbilitati ?? []), ...(stanza?.studentiAbilitati ?? [])],
      gruppo?.studentiDsa
    );

    return {
      stanzaId: stanza?.id ?? null,
      docenteId: stanza?.docenteId ?? gruppo?.docenteId ?? null,
      docenteNome: stanza?.docenteNome ?? gruppo?.docenteNome ?? null,
      studentiClasse,
      chatGruppoAttiva: studentiClasse.length >= 2,
    };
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

  const ottieniMessaggiFiltrati = (filtro: FiltroMessaggiChat): MessaggioChat[] => {
    const classeTarget = filtro.classeId.trim().toUpperCase();
    const materiaTarget = generaMateriaId(filtro.materiaId);
    const istitutoPerStanza = new Map(
      stato.stanzeChat.map((s) => [s.id, s.istitutoId])
    );

    return stato.messaggiChat.filter((msg) => {
      if (filtro.istitutoId) {
        const istMsg = istitutoPerStanza.get(msg.stanzaId);
        if (istMsg && istMsg !== filtro.istitutoId) return false;
      }

      const canale = msg.tipoCanale ?? 'classe';
      if (canale !== filtro.tipoCanale) return false;

      const msgClasse = (msg.classeId ?? '').trim().toUpperCase();
      const msgMateria = msg.materiaId
        ? generaMateriaId(msg.materiaId)
        : msg.materia
          ? generaMateriaId(msg.materia)
          : '';

      if (msgClasse !== classeTarget || msgMateria !== materiaTarget) return false;

      if (filtro.tipoCanale === 'classe') return true;

      if (!filtro.interlocutoreId) return false;
      const andata =
        msg.mittenteId === filtro.utenteCorrenteId &&
        msg.destinatarioId === filtro.interlocutoreId;
      const ritorno =
        msg.mittenteId === filtro.interlocutoreId &&
        msg.destinatarioId === filtro.utenteCorrenteId;
      return andata || ritorno;
    });
  };

  const inviaMessaggioFiltrato = (dati: {
    stanzaId: string;
    tipoCanale: TipoCanaleChat;
    classeId: string;
    materiaId: string;
    materia: string;
    mittenteId: string;
    autore: string;
    ruolo: RuoloUtente;
    testo: string;
    destinatarioId?: string;
    destinatarioNome?: string;
  }) => {
    const testoPulito = dati.testo.trim();
    if (!testoPulito) return;
    if (dati.tipoCanale === 'privato' && !dati.destinatarioId) return;

    const nuovoMessaggio: MessaggioChat = {
      id: generaId('msg'),
      stanzaId: dati.stanzaId,
      tipoCanale: dati.tipoCanale,
      classeId: dati.classeId.trim().toUpperCase(),
      materiaId: generaMateriaId(dati.materiaId),
      materia: dati.materia,
      mittenteId: dati.mittenteId,
      destinatarioId: dati.tipoCanale === 'privato' ? dati.destinatarioId : undefined,
      destinatarioNome:
        dati.tipoCanale === 'privato' ? dati.destinatarioNome : undefined,
      autore: dati.autore,
      ruolo: dati.ruolo,
      testo: testoPulito,
      orario: formattaOraCorrente(),
      timestamp: new Date().toISOString(),
    };

    setStato((prev) => ({
      ...prev,
      messaggiChat: [...prev.messaggiChat, nuovoMessaggio],
    }));
  };

  const inviaMessaggioChat = (
    stanzaId: string,
    autore: string,
    ruolo: RuoloUtente,
    testo: string,
    meta?: MetaMessaggioChat
  ) => {
    const testoPulito = testo.trim();
    if (!testoPulito) return;

    const stanza = stato.stanzeChat.find((s) => s.id === stanzaId);
    const nuovoMessaggio: MessaggioChat = {
      id: generaId('msg'),
      stanzaId,
      tipoCanale: meta?.tipoCanale ?? 'classe',
      classeId: (meta?.classeId ?? stanza?.classe ?? '').toUpperCase() || undefined,
      materiaId: meta?.materiaId
        ? generaMateriaId(meta.materiaId)
        : stanza?.materiaId ?? (stanza ? generaMateriaId(stanza.materia) : undefined),
      materia: meta?.materia ?? stanza?.materia,
      mittenteId: meta?.mittenteId,
      destinatarioId: meta?.destinatarioId,
      destinatarioNome: meta?.destinatarioNome,
      autore,
      ruolo,
      testo: testoPulito,
      orario: formattaOraCorrente(),
      timestamp: new Date().toISOString(),
    };

    setStato((prev) => ({
      ...prev,
      messaggiChat: [...prev.messaggiChat, nuovoMessaggio],
    }));
  };

  // --- Notifiche & Avvisi ---

  const inviaNotifica = (dati: Omit<NotificaDidattica, 'id' | 'dataOra' | 'letta'>) => {
    const titoloPulito = dati.titolo.trim();
    const messaggioPulito = dati.messaggio.trim();
    if (!titoloPulito || !messaggioPulito) return;

    const nuovaNotifica: NotificaDidattica = {
      ...dati,
      id: generaId('not'),
      studenteRiferimento: dati.studenteRiferimento?.trim() || undefined,
      materia: dati.materia?.trim() || undefined,
      titolo: titoloPulito,
      messaggio: messaggioPulito,
      dataOra: formattaDataOraCorrente(),
      letta: false,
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
      trovaIstitutoStudente(
        stato.gruppiClasse,
        normalizzaTesto(studentePulito),
        dati.materia
      );

    inviaNotifica({
      destinatarioRuolo: 'famiglia',
      istitutoId: istitutoRilevato,
      studenteRiferimento: studentePulito,
      materia: dati.materia.trim() || undefined,
      materiaId: generaMateriaId(dati.materia),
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
    ruolo?: RuoloUtente,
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
        quizDidattici: stato.quizDidattici,
        consegneQuiz: stato.consegneQuiz,
        ripassiArchivioPubblico: stato.ripassiArchivioPubblico,
        tracciamentoErroriEsercizi: stato.tracciamentoErroriEsercizi,
        storicoTentativi: stato.storicoTentativi,
        erroriConsecutiviPerMateria,
        puntiXp,
        badgeSbloccati,
        obiettivoClasse,
        obiettiviClasse: stato.obiettiviClasse,
        stanzeChat: stato.stanzeChat,
        messaggiChat: stato.messaggiChat,
        notifiche: stato.notifiche,
        cadenzaRiepilogo: stato.cadenzaRiepilogo,
        setCadenzaRiepilogo,
        completaOnboardingQuiz,
        ottieniEsitoOnboardingStudente,
        ottieniStrumentiGlobaliStudente,
        aggiornaStrumentiGlobaliStudente,
        ottieniOverrideStrumentiQuiz,
        aggiornaOverrideStrumentiQuiz,
        resetOverrideStrumentiQuiz,
        ottieniStrumentiEffettiviQuiz,
        isMateriaLinguistica,
        ottieniMaterieStudente,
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
        isMaterialeConsigliatoDaDocente,
        ottieniMaterialiStudente,
        semplificaTestoConIA,
        estraiParoleChiaveIA,
        applicaSemplificazioneAMateriale,
        aggiungiDomandaQuiz,
        modificaDomandaQuiz,
        eliminaDomandaQuiz,
        pubblicaQuiz,
        aggiornaConfigurazioneQuiz,
        ottieniQuizStudente,
        ottieniQuizMateriaStudente,
        ottieniQuizArchivioPubblico,
        ottieniMaterieArchivioPubblico,
        ottieniRipassoArchivioPubblico,
        valutaRipassoArchivioPubblico,
        ottieniRiepilogoPreInvio,
        ottieniConfrontoConsegna,
        inviaConsegnaQuiz,
        sbloccaSpiegazioneRisposta,
        valutaConsegnaDocente,
        ottieniConsegneStudenteQuiz,
        valutaRispostaQuiz,
        registraTentativoQuiz,
        verificaAllertaErrori,
        ottieniErroriStudente,
        ottieniStudentiConAllerta,
        ottieniAllerteDocente,
        generaDomandeDaMaterialeIA,
        ottieniXpStudente,
        ottieniBadgeStudente,
        ottieniObiettivoClasse,
        ottieniProgressoIndividuale,
        ottieniProgressoCooperativo,
        ottieniBadgeProfilo,
        ottieniRiepilogoPeriodico,
        haSuperatoDomanda,
        assegnaXp,
        ottieniContattiChatMateria,
        aggiornaPartecipanteStanzaChat,
        ottieniMessaggiFiltrati,
        inviaMessaggioFiltrato,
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