import { valutaRispostaTestuale } from '../utils/ortografia';
import type { EsitoValutazioneTestuale } from '../utils/ortografia';
import type { GradoScolastico } from '../utils/scuolaDaEmail';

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
  grado: GradoScolastico;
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

export const QUIZ_ONBOARDING_PER_GRADO: Record<
  GradoScolastico,
  DomandaOnboarding[]
> = {
  elementari: [
    {
      id: 'el-lettura',
      grado: 'elementari',
      target: 'lettura',
      tipo: 'scelta_multipla',
      titoloBreve: 'Comprensione di lettura',
      brano:
        'Quando il sole scalda l’acqua del mare e dei fiumi, una parte si trasforma in vapore leggero e sale verso il cielo. Lassù si raffredda, forma le nuvole e poi ritorna giù sotto forma di pioggia.',
      prompt:
        'Secondo il breve testo, che cosa fa trasformare l’acqua in vapore verso il cielo?',
      etichettaAiuto: 'Ho faticato a leggere questo testo',
      opzioni: [
        { id: 'sole', testo: 'Il calore del sole' },
        { id: 'vento', testo: 'Il rumore del vento' },
        { id: 'neve', testo: 'La neve sulle strade' },
      ],
      rispostaCorretta: 'sole',
    },
    {
      id: 'el-righello',
      grado: 'elementari',
      target: 'righello',
      tipo: 'scelta_multipla',
      titoloBreve: 'Seguire le righe di testo',
      brano:
        'Roma si trova nel Lazio e ospita il Colosseo. Milano si trova in Lombardia e ospita il Duomo. Torino si trova in Piemonte e ospita la Mole Antonelliana. Napoli si trova in Campania vicino al Vesuvio.',
      prompt:
        'Rileggendo le righe sopra, in quale città si trova la Mole Antonelliana?',
      etichettaAiuto: 'Ho perso il segno mentre leggevo',
      opzioni: [
        { id: 'milano', testo: 'Milano' },
        { id: 'torino', testo: 'Torino' },
        { id: 'napoli', testo: 'Napoli' },
      ],
      rispostaCorretta: 'torino',
    },
    {
      id: 'el-calcolo',
      grado: 'elementari',
      target: 'calcolo',
      tipo: 'scelta_multipla',
      titoloBreve: 'Ragionamento numerico',
      prompt:
        'Hai 12 figurine. Ne regali 4 a un amico e poi ne trovi altre 2 nello zaino. Quante figurine hai adesso?',
      etichettaAiuto: 'Preferisco avere aiuti visivi per contare',
      opzioni: [
        { id: '8', testo: '8 figurine' },
        { id: '10', testo: '10 figurine' },
        { id: '14', testo: '14 figurine' },
      ],
      rispostaCorretta: '10',
    },
    {
      id: 'el-ortografia',
      grado: 'elementari',
      target: 'ortografia',
      tipo: 'testo_breve',
      titoloBreve: 'Scrittura rapida',
      prompt:
        'Scrivi una sola parola: come si chiama il liquido trasparente che beviamo ogni giorno e che cade quando piove?',
      etichettaAiuto: 'Preferisco usare il microfono o essere aiutato con le doppie',
      placeholderInput: 'Scrivi la risposta...',
      rispostaCorretta: 'acqua',
    },
  ],

  medie: [
    {
      id: 'me-lettura',
      grado: 'medie',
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
      id: 'me-righello',
      grado: 'medie',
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
      id: 'me-calcolo',
      grado: 'medie',
      target: 'calcolo',
      tipo: 'scelta_multipla',
      titoloBreve: 'Ragionamento numerico',
      prompt:
        'Un libro costa 20 euro ed è scontato del 25%. Quanto paghi alla cassa?',
      etichettaAiuto: 'Preferisco avere aiuti visivi per il calcolo',
      opzioni: [
        { id: '12', testo: '12 euro' },
        { id: '15', testo: '15 euro' },
        { id: '17.5', testo: '17,50 euro' },
      ],
      rispostaCorretta: '15',
    },
    {
      id: 'me-ortografia',
      grado: 'medie',
      target: 'ortografia',
      tipo: 'testo_breve',
      titoloBreve: 'Scrittura rapida',
      prompt:
        'Come si chiama il processo con cui le piante trasformano luce solare, acqua e anidride carbonica in nutrimento e ossigeno?',
      etichettaAiuto: 'Preferisco usare il microfono o essere aiutato con la grafia',
      placeholderInput: 'Scrivi il nome del processo...',
      rispostaCorretta: 'fotosintesi',
      sinonimiAccettati: ['fotosintesi clorofilliana'],
    },
  ],

  superiori: [
    {
      id: 'su-lettura',
      grado: 'superiori',
      target: 'lettura',
      tipo: 'scelta_multipla',
      titoloBreve: 'Comprensione di lettura',
      brano:
        'L’articolo 3 della Costituzione italiana riconosce pari dignità sociale e uguaglianza davanti alla legge a tutti i cittadini. Nel secondo comma precisa inoltre che è compito della Repubblica rimuovere gli ostacoli di ordine economico e sociale che limitano libertà e partecipazione.',
      prompt:
        'Secondo il testo, quale compito ha la Repubblica per rendere concreta l’uguaglianza?',
      etichettaAiuto: 'Ho faticato a leggere questo testo',
      opzioni: [
        {
          id: 'ostacoli',
          testo: 'Rimuovere gli ostacoli economici e sociali che limitano la partecipazione',
        },
        {
          id: 'tasse',
          testo: 'Abolire ogni differenza di opinione tra i cittadini',
        },
        {
          id: 'leggi',
          testo: 'Scrivere leggi diverse per ogni singola regione',
        },
      ],
      rispostaCorretta: 'ostacoli',
    },
    {
      id: 'su-righello',
      grado: 'superiori',
      target: 'righello',
      tipo: 'scelta_multipla',
      titoloBreve: 'Seguire le righe di testo',
      brano:
        '1492 — Viaggio di Cristoforo Colombo nelle Americhe. 1789 — Inizio della Rivoluzione francese. 1861 — Proclamazione dell’Unità d’Italia. 1946 — Referendum istituzionale e nascita della Repubblica italiana.',
      prompt:
        'Guardando l’elenco sopra, quale anno corrisponde all’inizio della Rivoluzione francese?',
      etichettaAiuto: 'Ho perso il segno tra le righe',
      opzioni: [
        { id: '1492', testo: '1492' },
        { id: '1789', testo: '1789' },
        { id: '1861', testo: '1861' },
      ],
      rispostaCorretta: '1789',
    },
    {
      id: 'su-calcolo',
      grado: 'superiori',
      target: 'calcolo',
      tipo: 'scelta_multipla',
      titoloBreve: 'Ragionamento numerico',
      prompt:
        'Un treno viaggia alla velocità costante di 80 km/h per 2 ore e mezza. Quanti chilometri percorre in totale?',
      etichettaAiuto: 'Preferisco avere aiuti visivi per il calcolo',
      opzioni: [
        { id: '160', testo: '160 km' },
        { id: '200', testo: '200 km' },
        { id: '220', testo: '220 km' },
      ],
      rispostaCorretta: '200',
    },
    {
      id: 'su-ortografia',
      grado: 'superiori',
      target: 'ortografia',
      tipo: 'testo_breve',
      titoloBreve: 'Scrittura rapida',
      prompt:
        'In fisica, come si chiama la grandezza che misura quanto varia la velocità di un corpo nel tempo?',
      etichettaAiuto: 'Preferisco usare il microfono o essere aiutato con doppie e grafia',
      placeholderInput: 'Scrivi la grandezza fisica...',
      rispostaCorretta: 'accelerazione',
      sinonimiAccettati: ['accelerazione media'],
    },
  ],
};

export function ottieniDomandeOnboarding(
  grado: GradoScolastico
): DomandaOnboarding[] {
  return QUIZ_ONBOARDING_PER_GRADO[grado];
}

export function calcolaPresetDaOnboardingQuiz(params: {
  grado: GradoScolastico;
  risposte: Record<string, RispostaOnboardingUtente>;
  temaScelto?: TemaDsaLocale;
  bordiAltoContrastoScelti?: boolean;
}): PresetDsaCalcolato {
  const {
    grado,
    risposte,
    temaScelto = 'crema',
    bordiAltoContrastoScelti = false,
  } = params;

  const domande = ottieniDomandeOnboarding(grado);
  const dettaglio: EsitoSingolaDomandaOnboarding[] = [];
  const motivazioni: string[] = [];

  let letturaFacilitata = false;
  let righelloAttivo = false;
  let supportoNumericoAttivo = false;
  let tolleranzaOrtografica = false;
  let sintesiVocaleAutomatica = false;
  let suggerisciDettatura = false;

  for (const domanda of domande) {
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

    // Target: ortografia / scrittura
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