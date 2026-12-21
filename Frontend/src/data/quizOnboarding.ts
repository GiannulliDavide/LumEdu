import { valutaRispostaTestuale } from '../utils/ortografia';

export interface ConfigurazioneStrumentiDsa {
  fontAltaLeggibilita: boolean;
  spaziaturaAumentata: boolean;
  sintesiVocaleAttiva: boolean;
  dettaturaVocaleAttiva: boolean;
  evidenziazioneRigaAttiva: boolean;
  mappaConcettualeRapida: boolean;
  lineaDeiNumeriAttiva: boolean;
  calcolatriceSupporto: boolean;
  tolleranzaOrtograficaAttiva: boolean;
  modalitaTestoSemplificato: boolean;
}

export type OverrideLocaleStrumentiQuiz = Partial<ConfigurazioneStrumentiDsa>;

export type AreaOnboarding =
  | 'lettura'
  | 'ortografia'
  | 'calcolo'
  | 'organizzazione'
  | 'comprensione'
  | 'scrittura_aperta';

export interface DomandaOnboarding {
  id: string;
  area: AreaOnboarding;
  tipo: 'chiusa' | 'aperta';
  testo: string;
  branoSupporto?: string;
  opzioni?: string[];
  indiceCorretto?: number;
  rispostaAttesa?: string;
  sinonimiAccettati?: string[];
}

export interface RispostaOnboarding {
  domandaId: string;
  indiceSelezionato?: number;
  testoRisposta?: string;
  usataSintesiVocale?: boolean;
  usataDettatura?: boolean;
}

export interface EsitoConfigurazioneOnboarding {
  configurazione: ConfigurazioneStrumentiDsa;
  punteggioCorrette: number;
  totaleDomande: number;
  motivazioni: string[];
  dataCompletamento: string;
}

export const CONFIGURAZIONE_STRUMENTI_DEFAULT: ConfigurazioneStrumentiDsa = {
  fontAltaLeggibilita: true,
  spaziaturaAumentata: false,
  sintesiVocaleAttiva: false,
  dettaturaVocaleAttiva: false,
  evidenziazioneRigaAttiva: false,
  mappaConcettualeRapida: false,
  lineaDeiNumeriAttiva: false,
  calcolatriceSupporto: false,
  tolleranzaOrtograficaAttiva: true,
  modalitaTestoSemplificato: false,
};

export const DOMANDE_ONBOARDING_CULTURA_GENERALE: DomandaOnboarding[] = [
  {
    id: 'onb-lettura-1',
    area: 'lettura',
    tipo: 'chiusa',
    branoSupporto:
      'Il Mediterraneo è un mare quasi completamente chiuso che collega Europa, Africa e Asia. Nel corso dei secoli ha favorito scambi commerciali, incontri tra popoli e la diffusione della scrittura.',
    testo: 'Secondo il breve brano, cosa ha favorito il Mar Mediterraneo?',
    opzioni: [
      'Scambi commerciali e incontri tra popoli',
      'La chiusura totale dei confini tra continenti',
      'La formazione di oceani glaciali',
    ],
    indiceCorretto: 0,
  },
  {
    id: 'onb-ortografia-2',
    area: 'ortografia',
    tipo: 'chiusa',
    testo: 'Quale tra queste parole di uso quotidiano è scritta correttamente?',
    opzioni: ['Scienza', 'Scenza', 'Scenzza'],
    indiceCorretto: 0,
  },
  {
    id: 'onb-calcolo-3',
    area: 'calcolo',
    tipo: 'chiusa',
    testo: 'Se acquisti 3 quaderni da 2 euro ciascuno e paghi con una banconota da 10 euro, quanto resto ricevi?',
    opzioni: ['4 euro', '5 euro', '6 euro'],
    indiceCorretto: 0,
  },
  {
    id: 'onb-organizzazione-4',
    area: 'organizzazione',
    tipo: 'chiusa',
    testo: 'Qual è l’ordine cronologico corretto delle stagioni partendo dall’estate?',
    opzioni: [
      'Estate, autunno, inverno, primavera',
      'Estate, inverno, autunno, primavera',
      'Estate, primavera, autunno, inverno',
    ],
    indiceCorretto: 0,
  },
  {
    id: 'onb-comprensione-5',
    area: 'comprensione',
    tipo: 'chiusa',
    testo: 'Qual è il pianeta del sistema solare più vicino al Sole?',
    opzioni: ['Mercurio', 'Marte', 'Saturno'],
    indiceCorretto: 0,
  },
  {
    id: 'onb-scrittura-6',
    area: 'scrittura_aperta',
    tipo: 'aperta',
    testo: 'Scrivi il nome del gas fondamentale che respiriamo dall’aria per vivere.',
    rispostaAttesa: 'Ossigeno',
    sinonimiAccettati: ['ossigeno', 'l ossigeno'],
  },
];

export function calcolaConfigurazioneDaOnboarding(
  risposte: RispostaOnboarding[]
): EsitoConfigurazioneOnboarding {
  const config: ConfigurazioneStrumentiDsa = { ...CONFIGURAZIONE_STRUMENTI_DEFAULT };
  const motivazioni = new Set<string>();
  let punteggioCorrette = 0;

  const trovaRisposta = (id: string) => risposte.find((r) => r.domandaId === id);

  let haUsatoSintesi = false;
  let haUsatoDettatura = false;
  for (const risp of risposte) {
    if (risp.usataSintesiVocale) haUsatoSintesi = true;
    if (risp.usataDettatura) haUsatoDettatura = true;
  }

  for (const domanda of DOMANDE_ONBOARDING_CULTURA_GENERALE) {
    const risp = trovaRisposta(domanda.id);

    if (domanda.tipo === 'chiusa') {
      const corretta =
        typeof risp?.indiceSelezionato === 'number' &&
        risp.indiceSelezionato === domanda.indiceCorretto;

      if (corretta) {
        punteggioCorrette += 1;
        continue;
      }

      if (domanda.area === 'lettura') {
        config.fontAltaLeggibilita = true;
        config.spaziaturaAumentata = true;
        config.evidenziazioneRigaAttiva = true;
        config.modalitaTestoSemplificato = true;
        config.sintesiVocaleAttiva = true;
        motivazioni.add(
          'Attivati lettura guidata, spaziatura aumentata, testo semplificato e sintesi vocale per alleggerire la lettura dei brani.'
        );
      }

      if (domanda.area === 'ortografia') {
        config.tolleranzaOrtograficaAttiva = true;
        config.dettaturaVocaleAttiva = true;
        config.sintesiVocaleAttiva = true;
        motivazioni.add(
          'Attivati tolleranza ortografica non punitiva, sintesi vocale e dettatura per concentrarti sui concetti invece che sulla grafia.'
        );
      }

      if (domanda.area === 'calcolo') {
        config.lineaDeiNumeriAttiva = true;
        config.calcolatriceSupporto = true;
        motivazioni.add(
          'Attivati linea dei numeri e calcolatrice di supporto per velocizzare i passaggi aritmetici.'
        );
      }

      if (domanda.area === 'organizzazione') {
        config.mappaConcettualeRapida = true;
        config.evidenziazioneRigaAttiva = true;
        motivazioni.add(
          'Attivate mappa concettuale rapida e guida di riga per visualizzare subito ordine e sequenze.'
        );
      }

      if (domanda.area === 'comprensione') {
        config.mappaConcettualeRapida = true;
        config.modalitaTestoSemplificato = true;
        motivazioni.add(
          'Attivate mappe rapide e schede semplificate per fissare meglio i concetti chiave.'
        );
      }

      continue;
    }

    // Domanda aperta: sfrutta direttamente il motore ortografico
    const testo = (risp?.testoRisposta ?? '').trim();
    if (!testo) {
      config.dettaturaVocaleAttiva = true;
      config.tolleranzaOrtograficaAttiva = true;
      motivazioni.add(
        'Attivata dettatura vocale per rispondere a voce nelle domande aperte.'
      );
      continue;
    }

    const esitoTesto = valutaRispostaTestuale({
      rispostaStudente: testo,
      soluzioneAttesa: domanda.rispostaAttesa ?? '',
      isMateriaLinguistica: false,
      tolleranzaAttiva: true,
      sinonimiAccettati: domanda.sinonimiAccettati,
    });

    if (esitoTesto.esito === 'esatta') {
      punteggioCorrette += 1;
    } else if (esitoTesto.esito === 'esatta_con_avviso') {
      punteggioCorrette += 1;
      config.tolleranzaOrtograficaAttiva = true;
      config.dettaturaVocaleAttiva = true;
      motivazioni.add(
        'Attivati tolleranza ortografica non punitiva e dettatura vocale in base al tuo stile di scrittura.'
      );
    } else {
      config.mappaConcettualeRapida = true;
      config.dettaturaVocaleAttiva = true;
      motivazioni.add(
        'Attivati mappa concettuale e dettatura vocale per aiutarti a formulare le risposte aperte.'
      );
    }
  }

  if (haUsatoSintesi) {
    config.sintesiVocaleAttiva = true;
    motivazioni.add('Sintesi vocale mantenuta attiva perché l’hai usata durante il quiz.');
  }

  if (haUsatoDettatura) {
    config.dettaturaVocaleAttiva = true;
    motivazioni.add('Dettatura vocale mantenuta attiva perché l’hai usata durante il quiz.');
  }

  if (motivazioni.size === 0) {
    motivazioni.add(
      'Profilo base attivato con font ad alta leggibilità e tolleranza ortografica nelle materie non linguistiche. Puoi personalizzare ogni strumento dalle Impostazioni o dentro ogni quiz.'
    );
  }

  return {
    configurazione: config,
    punteggioCorrette,
    totaleDomande: DOMANDE_ONBOARDING_CULTURA_GENERALE.length,
    motivazioni: Array.from(motivazioni),
    dataCompletamento: new Date().toISOString(),
  };
}

/**
 * Unisce le impostazioni globali del profilo studente con gli eventuali
 * override attivati localmente mentre svolge un singolo quiz.
 */
export function risolviStrumentiEffettivi(
  configurazioneGlobale: ConfigurazioneStrumentiDsa,
  overrideLocale?: OverrideLocaleStrumentiQuiz
): ConfigurazioneStrumentiDsa {
  if (!overrideLocale) return configurazioneGlobale;
  return {
    ...configurazioneGlobale,
    ...overrideLocale,
  };
}