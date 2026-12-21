import { valutaRispostaTestuale } from '../utils/ortografia';
import type { EsitoValutazioneTestuale } from '../utils/ortografia';

export type TemaDsaLocale = 'crema' | 'azzurro' | 'grigio';

export type StrumentoTargetOnboarding =
  | 'lettura'
  | 'righello'
  | 'calcolo'
  | 'ortografia';

export type TipoDomandaOnboarding = 'scelta_multipla' | 'testo_breve';

export interface OpzioneDomandaOnboarding {
  id: string;
  testo: string;
}

export interface DomandaOnboarding {
  id: string;
  target: StrumentoTargetOnboarding;
  tipo: TipoDomandaOnboarding;
  titoloBreve: string;
  brano?: string;
  prompt: string;
  etichettaAiuto: string;
  opzioni?: OpzioneDomandaOnboarding[];
  rispostaCorretta: string;
  sinonimiAccettati?: string[];
  placeholderInput?: string;
}

export interface RispostaOnboardingUtente {
  risposta: string;
  usatoTts?: boolean;
  usataDettatura?: boolean;
  segnalataDifficolta?: boolean;
}

export interface EsitoSingolaDomandaOnboarding {
  domandaId: string;
  target: StrumentoTargetOnboarding;
  esito: EsitoValutazioneTestuale;
  attivaStrumento: boolean;
  nota?: string;
}

export interface PresetDsaCalcolato {
  tema: TemaDsaLocale;
  dimensioneTesto: number;
  spaziaturaLettere: number;
  spaziaturaParole: number;
  interlinea: number;
  righelloAttivo: boolean;
  bordiAltoContrasto: boolean;
  supportoNumericoAttivo: boolean;
  tolleranzaOrtografica: boolean;
  sintesiVocaleAutomatica: boolean;
  suggerisciDettatura: boolean;
  motivazioni: string[];
  dettaglio: EsitoSingolaDomandaOnboarding[];
}

export const DOMANDE_ONBOARDING_DSA: DomandaOnboarding[] = [
  {
    id: 'ob-lettura',
    target: 'lettura',
    tipo: 'scelta_multipla',
    titoloBreve: 'Comprensione di lettura',
    brano:
      'Gli antichi Romani costruivano lunghi acquedotti in pietra per portare l’acqua pulita dalle sorgenti fino alle città. Non usavano pompe elettriche: sfruttavano con precisione una leggera pendenza del terreno lungo tutto il percorso.',
    prompt:
      'In base al testo, come facevano gli acquedotti romani a far scorrere l’acqua fino alle città?',
    etichettaAiuto: 'Ho faticato a leggere questo testo',
    opzioni: [
      { id: 'pompe', testo: 'Con grandi pompe a vapore' },
      { id: 'pendenza', testo: 'Sfruttando la leggera pendenza del terreno' },
      { id: 'venti', testo: 'Spingendo l’acqua con la forza del vento' },
    ],
    rispostaCorretta: 'pendenza',
  },
  {
    id: 'ob-righello',
    target: 'righello',
    tipo: 'scelta_multipla',
    titoloBreve: 'Seguire le righe di testo',
    brano:
      '1° pianeta dal Sole: Mercurio (piccolo e roccioso). 2° pianeta dal Sole: Venere (molto caldo e nuvoloso). 3° pianeta dal Sole: Terra (ricca di acqua liquida). 4° pianeta dal Sole: Marte (detto il pianeta rosso).',
    prompt:
      'Controllando le righe sopra, quale pianeta è indicato come il quarto dal Sole?',
    etichettaAiuto: 'Ho perso il segno tra le righe',
    opzioni: [
      { id: 'venere', testo: 'Venere' },
      { id: 'terra', testo: 'Terra' },
      { id: 'marte', testo: 'Marte' },
    ],
    rispostaCorretta: 'marte',
  },
  {
    id: 'ob-calcolo',
    target: 'calcolo',
    tipo: 'scelta_multipla',
    titoloBreve: 'Ragionamento numerico',
    prompt:
      'Un quaderno costa 3 euro. Se ne compri 4 e paghi con una banconota da 20 euro, quanto resto ricevi?',
    etichettaAiuto: 'Preferisco avere aiuti visivi per il calcolo',
    opzioni: [
      { id: '6', testo: '6 euro' },
      { id: '8', testo: '8 euro' },
      { id: '12', testo: '12 euro' },
    ],
    rispostaCorretta: '8',
  },
  {
    id: 'ob-ortografia',
    target: 'ortografia',
    tipo: 'testo_breve',
    titoloBreve: 'Scrittura rapida',
    prompt:
      'Scrivi una sola parola: come si chiama il liquido trasparente che beviamo ogni giorno e che cade quando piove?',
    etichettaAiuto: 'Preferisco usare il microfono o essere aiutato con la grafia',
    placeholderInput: 'Scrivi la risposta...',
    rispostaCorretta: 'acqua',
  },
];

export function ottieniDomandeOnboarding(): DomandaOnboarding[] {
  return DOMANDE_ONBOARDING_DSA;
}

export function calcolaPresetDaOnboardingQuiz(params: {
  risposte: Record<string, RispostaOnboardingUtente>;
  temaScelto?: TemaDsaLocale;
  bordiAltoContrastoScelti?: boolean;
}): PresetDsaCalcolato {
  const {
    risposte,
    temaScelto = 'crema',
    bordiAltoContrastoScelti = false,
  } = params;

  const dettaglio: EsitoSingolaDomandaOnboarding[] = [];
  const motivazioni: string[] = [];

  let letturaFacilitata = false;
  let righelloAttivo = false;
  let supportoNumericoAttivo = false;
  let tolleranzaOrtografica = false;
  let sintesiVocaleAutomatica = false;
  let suggerisciDettatura = false;

  for (const domanda of DOMANDE_ONBOARDING_DSA) {
    const dato = risposte[domanda.id] ?? { risposta: '' };

    if (domanda.target === 'lettura') {
      const esatta = dato.risposta === domanda.rispostaCorretta;
      const attiva =
        !esatta || Boolean(dato.usatoTts) || Boolean(dato.segnalataDifficolta);

      if (attiva) {
        letturaFacilitata = true;
        sintesiVocaleAutomatica = true;
        motivazioni.push(
          'Lettura facilitata (spaziatura ampliata, testo 18px) e sintesi vocale automatica attivate.'
        );
      }

      dettaglio.push({
        domandaId: domanda.id,
        target: domanda.target,
        esito: esatta ? 'esatta' : 'errata',
        attivaStrumento: attiva,
      });
      continue;
    }

    if (domanda.target === 'righello') {
      const esatta = dato.risposta === domanda.rispostaCorretta;
      const attiva = !esatta || Boolean(dato.segnalataDifficolta);

      if (attiva) {
        righelloAttivo = true;
        motivazioni.push(
          'Righello guida di lettura attivato per aiutarti a mantenere il segno.'
        );
      }

      dettaglio.push({
        domandaId: domanda.id,
        target: domanda.target,
        esito: esatta ? 'esatta' : 'errata',
        attivaStrumento: attiva,
      });
      continue;
    }

    if (domanda.target === 'calcolo') {
      const esatta = dato.risposta === domanda.rispostaCorretta;
      const attiva = !esatta || Boolean(dato.segnalataDifficolta);

      if (attiva) {
        supportoNumericoAttivo = true;
        motivazioni.push(
          'Aiuti visivi per il calcolo attivati (linea dei numeri e blocchi).'
        );
      }

      dettaglio.push({
        domandaId: domanda.id,
        target: domanda.target,
        esito: esatta ? 'esatta' : 'errata',
        attivaStrumento: attiva,
      });
      continue;
    }

    const valutazione = valutaRispostaTestuale({
      rispostaStudente: dato.risposta,
      soluzioneAttesa: domanda.rispostaCorretta,
      isMateriaLinguistica: false,
      tolleranzaAttiva: true,
      sinonimiAccettati: domanda.sinonimiAccettati,
    });

    const attiva =
      valutazione.esito !== 'esatta' ||
      Boolean(dato.usataDettatura) ||
      Boolean(dato.segnalataDifficolta);

    if (attiva) {
      tolleranzaOrtografica = true;
      suggerisciDettatura = true;
      motivazioni.push(
        'Tolleranza ortografica attivata nei quiz non linguistici (con supporto alla dettatura vocale).'
      );
    }

    dettaglio.push({
      domandaId: domanda.id,
      target: domanda.target,
      esito: valutazione.esito,
      attivaStrumento: attiva,
      nota: valutazione.avvisoNonPunitivo,
    });
  }

  return {
    tema: temaScelto,
    dimensioneTesto: letturaFacilitata ? 18 : 16.5,
    spaziaturaLettere: letturaFacilitata ? 0.08 : 0.03,
    spaziaturaParole: letturaFacilitata ? 0.16 : 0.08,
    interlinea: letturaFacilitata ? 1.8 : 1.58,
    righelloAttivo,
    bordiAltoContrasto: bordiAltoContrastoScelti,
    supportoNumericoAttivo,
    tolleranzaOrtografica,
    sintesiVocaleAutomatica,
    suggerisciDettatura,
    motivazioni,
    dettaglio,
  };
}