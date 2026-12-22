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

/**
 * Tipi strutturalmente compatibili con DsaContext (evita import circolari).
 */
export interface OverrideDsaCompat {
  tema?: 'crema' | 'azzurro' | 'grigio';
  tipoFont?: 'sans' | 'mono';
  dimensioneTesto?: number;
  spaziaturaLettere?: number;
  spaziaturaParole?: number;
  interlinea?: number;
  righelloAttivo?: boolean;
  bordiAltoContrasto?: boolean;
  supportoNumericoAttivo?: boolean;
  tolleranzaOrtografica?: boolean;
  sintesiVocaleAutomatica?: boolean;
  dettaturaAttiva?: boolean;
}

export interface EsitoOnboardingQuizCompat {
  completatoIl: string;
  punteggioLettura: number;
  punteggioCalcolo: number;
  tempoMedioRispostaSec: number;
  erroriOrtograficiRilevati: number;
  risposteCorrette: number;
  totaleDomande: number;
  supportiSuggeriti: string[];
  risposte?: Record<string, string | number>;
  motivazioni?: string[];
  suggerisciDettatura?: boolean;
  configurazioneConsigliata?: OverrideDsaCompat;
}

export interface PreferenzeDsaCompat {
  difficoltaLettura: boolean;
  difficoltaCalcolo: boolean;
  temaPreferito: 'crema' | 'azzurro' | 'grigio';
  attivaRighello: boolean;
  difficoltaOrtografia?: boolean;
  tolleranzaOrtografica?: boolean;
  preferenzaAudio?: boolean;
  bordiAltoContrasto?: boolean;
  tipoFont?: 'sans' | 'mono';
  dettaturaAttiva?: boolean;
  dimensioneTesto?: number;
  spaziaturaLettere?: number;
  spaziaturaParole?: number;
  interlinea?: number;
  esitoQuiz?: EsitoOnboardingQuizCompat;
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
      'La chiusura totale dei confini tra continenti',
      'Scambi commerciali e incontri tra popoli',
      'La formazione di oceani glaciali',
    ],
    indiceCorretto: 1,
  },
  {
    id: 'onb-ortografia-2',
    area: 'ortografia',
    tipo: 'chiusa',
    testo: 'Quale tra queste parole di uso quotidiano è scritta correttamente?',
    opzioni: ['Scenza', 'Scenzza', 'Scienza'],
    indiceCorretto: 2,
  },
  {
    id: 'onb-calcolo-3',
    area: 'calcolo',
    tipo: 'chiusa',
    testo:
      'Se acquisti 3 quaderni da 2 euro ciascuno e paghi con una banconota da 10 euro, quanto resto ricevi?',
    opzioni: ['4 euro', '5 euro', '6 euro'],
    indiceCorretto: 0,
  },
  {
    id: 'onb-organizzazione-4',
    area: 'organizzazione',
    tipo: 'chiusa',
    testo: 'Qual è l’ordine cronologico corretto delle stagioni partendo dall’estate?',
    opzioni: [
      'Estate, inverno, autunno, primavera',
      'Estate, autunno, inverno, primavera',
      'Estate, primavera, autunno, inverno',
    ],
    indiceCorretto: 1,
  },
  {
    id: 'onb-comprensione-5',
    area: 'comprensione',
    tipo: 'chiusa',
    testo: 'Qual è il pianeta del sistema solare più vicino al Sole?',
    opzioni: ['Marte', 'Saturno', 'Mercurio'],
    indiceCorretto: 2,
  },
  {
    id: 'onb-scrittura-6',
    area: 'scrittura_aperta',
    tipo: 'aperta',
    testo: 'Scrivi il nome del gas fondamentale che respiriamo dall’aria per vivere.',
    rispostaAttesa: 'Ossigeno',
    sinonimiAccettati: ['ossigeno', 'l ossigeno', "l'ossigeno", 'o2'],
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
 * override locali del singolo quiz, ignorando chiavi undefined.
 */
export function risolviStrumentiEffettivi(
  configurazioneGlobale: ConfigurazioneStrumentiDsa,
  overrideLocale?: OverrideLocaleStrumentiQuiz
): ConfigurazioneStrumentiDsa {
  if (!overrideLocale) return configurazioneGlobale;
  const pulito: OverrideLocaleStrumentiQuiz = {};
  (Object.keys(overrideLocale) as Array<keyof ConfigurazioneStrumentiDsa>).forEach(
    (chiave) => {
      const valore = overrideLocale[chiave];
      if (typeof valore === 'boolean') {
        pulito[chiave] = valore;
      }
    }
  );
  return {
    ...configurazioneGlobale,
    ...pulito,
  };
}

/**
 * Converte una patch di strumenti didattici nella patch corrispondente per DsaContext.
 * Passa `configEffettiva` per calcolare correttamente `supportoNumericoAttivo`
 * quando solo uno tra linea dei numeri e calcolatrice viene modificato.
 */
export function mappaConfigStrumentiToOverrideDsa(
  parziale: OverrideLocaleStrumentiQuiz,
  configEffettiva?: ConfigurazioneStrumentiDsa
): OverrideDsaCompat {
  const out: OverrideDsaCompat = {};

  if (parziale.spaziaturaAumentata === true) {
    out.dimensioneTesto = 18;
    out.spaziaturaLettere = 0.08;
    out.spaziaturaParole = 0.16;
    out.interlinea = 1.8;
  } else if (parziale.spaziaturaAumentata === false) {
    out.dimensioneTesto = 16.5;
    out.spaziaturaLettere = 0.03;
    out.spaziaturaParole = 0.08;
    out.interlinea = 1.58;
  }

  if (typeof parziale.sintesiVocaleAttiva === 'boolean') {
    out.sintesiVocaleAutomatica = parziale.sintesiVocaleAttiva;
  }
  if (typeof parziale.dettaturaVocaleAttiva === 'boolean') {
    out.dettaturaAttiva = parziale.dettaturaVocaleAttiva;
  }
  if (typeof parziale.evidenziazioneRigaAttiva === 'boolean') {
    out.righelloAttivo = parziale.evidenziazioneRigaAttiva;
  }
  if (typeof parziale.tolleranzaOrtograficaAttiva === 'boolean') {
    out.tolleranzaOrtografica = parziale.tolleranzaOrtograficaAttiva;
  }
  if (
    typeof parziale.lineaDeiNumeriAttiva === 'boolean' ||
    typeof parziale.calcolatriceSupporto === 'boolean'
  ) {
    out.supportoNumericoAttivo = configEffettiva
      ? Boolean(
          configEffettiva.lineaDeiNumeriAttiva || configEffettiva.calcolatriceSupporto
        )
      : Boolean(parziale.lineaDeiNumeriAttiva || parziale.calcolatriceSupporto);
  }

  return out;
}

/**
 * Converte l'esito di `completaOnboardingQuiz` nell'oggetto richiesto da
 * `DsaContext.applicaConfigurazioneIniziale(...)`.
 */
export function mappaEsitoOnboardingToPreferenzeDsa(
  esito: EsitoConfigurazioneOnboarding,
  opzioni?: {
    temaPreferito?: 'crema' | 'azzurro' | 'grigio';
    risposte?: RispostaOnboarding[];
  }
): PreferenzeDsaCompat {
  const cfg = esito.configurazione;
  const temaPreferito = opzioni?.temaPreferito ?? 'crema';
  const configurazioneConsigliata = mappaConfigStrumentiToOverrideDsa(cfg, cfg);

  const domandaLettura = DOMANDE_ONBOARDING_CULTURA_GENERALE.find(
    (d) => d.area === 'lettura'
  );
  const domandaCalcolo = DOMANDE_ONBOARDING_CULTURA_GENERALE.find(
    (d) => d.area === 'calcolo'
  );
  const domandaOrtografia = DOMANDE_ONBOARDING_CULTURA_GENERALE.find(
    (d) => d.area === 'ortografia'
  );

  const risposte = opzioni?.risposte ?? [];
  const rLettura = domandaLettura
    ? risposte.find((r) => r.domandaId === domandaLettura.id)
    : undefined;
  const rCalcolo = domandaCalcolo
    ? risposte.find((r) => r.domandaId === domandaCalcolo.id)
    : undefined;
  const rOrto = domandaOrtografia
    ? risposte.find((r) => r.domandaId === domandaOrtografia.id)
    : undefined;

  const letturaOk = rLettura
    ? rLettura.indiceSelezionato === domandaLettura?.indiceCorretto
    : !cfg.spaziaturaAumentata;
  const calcoloOk = rCalcolo
    ? rCalcolo.indiceSelezionato === domandaCalcolo?.indiceCorretto
    : !(cfg.lineaDeiNumeriAttiva || cfg.calcolatriceSupporto);
  const erroreOrtografia = rOrto
    ? rOrto.indiceSelezionato !== domandaOrtografia?.indiceCorretto
    : cfg.dettaturaVocaleAttiva && cfg.tolleranzaOrtograficaAttiva;

  const supportiSuggeriti: string[] = [];
  if (cfg.spaziaturaAumentata) supportiSuggeriti.push('Spaziatura aumentata');
  if (cfg.evidenziazioneRigaAttiva) supportiSuggeriti.push('Righello guida riga');
  if (cfg.sintesiVocaleAttiva) supportiSuggeriti.push('Sintesi vocale');
  if (cfg.dettaturaVocaleAttiva) supportiSuggeriti.push('Dettatura vocale');
  if (cfg.mappaConcettualeRapida) supportiSuggeriti.push('Mappa concettuale rapida');
  if (cfg.lineaDeiNumeriAttiva) supportiSuggeriti.push('Linea dei numeri');
  if (cfg.calcolatriceSupporto) supportiSuggeriti.push('Calcolatrice di supporto');
  if (cfg.tolleranzaOrtograficaAttiva) supportiSuggeriti.push('Tolleranza ortografica');
  if (cfg.modalitaTestoSemplificato) supportiSuggeriti.push('Testo semplificato');

  let mappaRisposte: Record<string, string | number> | undefined;
  if (risposte.length > 0) {
    mappaRisposte = {};
    for (const r of risposte) {
      if (typeof r.indiceSelezionato === 'number') {
        mappaRisposte[r.domandaId] = r.indiceSelezionato;
      } else if (typeof r.testoRisposta === 'string') {
        mappaRisposte[r.domandaId] = r.testoRisposta;
      }
    }
  }

  return {
    difficoltaLettura: cfg.spaziaturaAumentata,
    difficoltaCalcolo: cfg.lineaDeiNumeriAttiva || cfg.calcolatriceSupporto,
    temaPreferito,
    attivaRighello: cfg.evidenziazioneRigaAttiva,
    difficoltaOrtografia: erroreOrtografia,
    tolleranzaOrtografica: cfg.tolleranzaOrtograficaAttiva,
    preferenzaAudio: cfg.sintesiVocaleAttiva,
    dettaturaAttiva: cfg.dettaturaVocaleAttiva,
    dimensioneTesto: configurazioneConsigliata.dimensioneTesto,
    spaziaturaLettere: configurazioneConsigliata.spaziaturaLettere,
    spaziaturaParole: configurazioneConsigliata.spaziaturaParole,
    interlinea: configurazioneConsigliata.interlinea,
    esitoQuiz: {
      completatoIl: esito.dataCompletamento,
      punteggioLettura: letturaOk ? 100 : 0,
      punteggioCalcolo: calcoloOk ? 100 : 0,
      tempoMedioRispostaSec: 0,
      erroriOrtograficiRilevati: erroreOrtografia ? 1 : 0,
      risposteCorrette: esito.punteggioCorrette,
      totaleDomande: esito.totaleDomande,
      supportiSuggeriti,
      ...(mappaRisposte ? { risposte: mappaRisposte } : {}),
      motivazioni: esito.motivazioni,
      suggerisciDettatura: cfg.dettaturaVocaleAttiva,
      configurazioneConsigliata,
    },
  };
}