import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent, ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDsa } from '../../context/DsaContext';
import type { EsitoOnboardingQuiz } from '../../context/DsaContext';
import {
  CONFIGURAZIONE_STRUMENTI_DEFAULT,
  DOMANDE_ONBOARDING_CULTURA_GENERALE,
  calcolaConfigurazioneDaOnboarding,
} from '../../data/quizOnboarding';
import type {
  AreaOnboarding,
  ConfigurazioneStrumentiDsa,
  DomandaOnboarding,
  EsitoConfigurazioneOnboarding,
  RispostaOnboarding,
} from '../../data/quizOnboarding';
import { valutaRispostaTestuale } from '../../utils/ortografia';
import type { TemaDsa } from '../../types/models';

export interface OnboardingDsaModalProps {
  /** Callback opzionale per persistere l'esito completo e i 10 flag in DidatticaContext. */
  onSalvaStrumenti?: (
    esito: EsitoConfigurazioneOnboarding,
    strumentiFinali: ConfigurazioneStrumentiDsa
  ) => void;
}

const OPZIONI_TEMA: {
  id: TemaDsa;
  etichetta: string;
  sfondo: string;
  testo: string;
  accento: string;
}[] = [
  {
    id: 'crema',
    etichetta: 'Crema Caldo',
    sfondo: '#f6f1e6',
    testo: '#1a2332',
    accento: '#2563eb',
  },
  {
    id: 'azzurro',
    etichetta: 'Azzurro Tenue',
    sfondo: '#e7f1fb',
    testo: '#142233',
    accento: '#1d4ed8',
  },
  {
    id: 'grigio',
    etichetta: 'Grigio Neutro',
    sfondo: '#eaedf2',
    testo: '#18202c',
    accento: '#2f4f8f',
  },
];

const ETICHETTA_AREA: Record<AreaOnboarding, string> = {
  lettura: 'Lettura e Comprensione',
  ortografia: 'Ortografia',
  calcolo: 'Calcolo Quotidiano',
  organizzazione: 'Ordine e Sequenze',
  comprensione: 'Cultura Generale',
  scrittura_aperta: 'Scrittura Aperta',
};

type FaseOnboarding = 'intro' | 'quiz' | 'riepilogo';

interface AvvisoOrtograficoOnboarding {
  domandaId: string;
  inserita: string;
  corretta: string;
}

interface AnalisiOnboarding {
  esitoConfig: EsitoConfigurazioneOnboarding;
  strumentiConsigliati: Partial<Record<keyof ConfigurazioneStrumentiDsa, boolean>>;
  punteggioLettura: number;
  punteggioCalcolo: number;
  tempoMedioRispostaSec: number;
  erroriOrtograficiRilevati: number;
  rispostaOrtografiaErrata: boolean;
  avvisiOrtografici: AvvisoOrtograficoOnboarding[];
}

const CONFIG_TOGGLE_STRUMENTI: {
  chiave: keyof ConfigurazioneStrumentiDsa;
  titolo: string;
  descrizione: string;
}[] = [
  {
    chiave: 'fontAltaLeggibilita',
    titolo: 'Font ad alta leggibilità',
    descrizione: 'Caratteri più distinti per ridurre la confusione visiva tra lettere simili.',
  },
  {
    chiave: 'spaziaturaAumentata',
    titolo: 'Lettura facilitata (spaziatura e testo ampio)',
    descrizione: 'Testo leggermente più grande (18px), spaziatura ampliata e interlinea 1.8.',
  },
  {
    chiave: 'evidenziazioneRigaAttiva',
    titolo: 'Righello guida di lettura',
    descrizione: 'Evidenzia la riga che stai leggendo per non perdere il segno nei testi lunghi.',
  },
  {
    chiave: 'sintesiVocaleAttiva',
    titolo: 'Sintesi vocale automatica',
    descrizione: 'Legge ad alta voce le consegne e i testi di studio quando apri un esercizio.',
  },
  {
    chiave: 'dettaturaVocaleAttiva',
    titolo: 'Dettatura vocale',
    descrizione: 'Consente di rispondere a voce nelle domande aperte dei quiz.',
  },
  {
    chiave: 'tolleranzaOrtograficaAttiva',
    titolo: 'Tolleranza ortografica non punitiva',
    descrizione:
      'Valorizza il significato delle risposte nelle materie non linguistiche senza penalizzare piccoli refusi.',
  },
  {
    chiave: 'lineaDeiNumeriAttiva',
    titolo: 'Linea dei numeri',
    descrizione: 'Mostra il supporto visivo numerico negli esercizi di calcolo.',
  },
  {
    chiave: 'calcolatriceSupporto',
    titolo: 'Calcolatrice di supporto',
    descrizione: 'Affianca una calcolatrice essenziale per velocizzare i passaggi aritmetici.',
  },
  {
    chiave: 'mappaConcettualeRapida',
    titolo: 'Mappa concettuale rapida',
    descrizione: 'Schema sintetico per visualizzare ordine, sequenze e collegamenti chiave.',
  },
  {
    chiave: 'modalitaTestoSemplificato',
    titolo: 'Modalità testo semplificato',
    descrizione: 'Rende disponibili frasi più brevi e dirette nelle schede di studio.',
  },
];

function isDomandaChiusaCorretta(
  domanda: DomandaOnboarding,
  risposta?: RispostaOnboarding
): boolean {
  return (
    domanda.tipo === 'chiusa' &&
    typeof risposta?.indiceSelezionato === 'number' &&
    risposta.indiceSelezionato === domanda.indiceCorretto
  );
}

function costruisciTestoLettura(domanda: DomandaOnboarding): string {
  const parti: string[] = [];
  if (domanda.branoSupporto) {
    parti.push(domanda.branoSupporto);
  }
  parti.push(domanda.testo);
  if (domanda.tipo === 'chiusa') {
    const elencoOpzioni = (domanda.opzioni ?? [])
      .map((opzione, idx) => `Opzione ${idx + 1}: ${opzione}.`)
      .join(' ');
    if (elencoOpzioni) {
      parti.push(elencoOpzioni);
    }
  } else {
    parti.push(
      'Scrivi una breve risposta nello spazio qui sotto: non preoccuparti di maiuscole o accenti.'
    );
  }
  return parti.join(' ');
}

function costruisciElencoSupportiAttivi(
  strumenti: ConfigurazioneStrumentiDsa,
  bordiAltoContrasto: boolean
): string[] {
  const elenco: string[] = [];
  for (const voce of CONFIG_TOGGLE_STRUMENTI) {
    if (strumenti[voce.chiave]) {
      elenco.push(voce.titolo);
    }
  }
  if (bordiAltoContrasto) {
    elenco.push('Bordi ad alto contrasto');
  }
  return elenco.length > 0 ? elenco : ['Profilo standard (personalizzabile)'];
}

function calcolaAnalisiOnboarding(
  mappaRisposte: Record<string, RispostaOnboarding>,
  tempiPerDomanda: Record<string, number>,
  preferisceAudioIntro: boolean
): AnalisiOnboarding {
  const listaRisposte: RispostaOnboarding[] = DOMANDE_ONBOARDING_CULTURA_GENERALE.map(
    (domanda) =>
      mappaRisposte[domanda.id] ?? {
        domandaId: domanda.id,
      }
  );

  const esitoBase = calcolaConfigurazioneDaOnboarding(listaRisposte);
  const configurazione: ConfigurazioneStrumentiDsa = {
    ...CONFIGURAZIONE_STRUMENTI_DEFAULT,
    ...esitoBase.configurazione,
    ...(preferisceAudioIntro ? { sintesiVocaleAttiva: true } : {}),
  };

  const motivazioni = [...esitoBase.motivazioni];
  if (preferisceAudioIntro && !esitoBase.configurazione.sintesiVocaleAttiva) {
    motivazioni.push(
      'Sintesi vocale attivata in base alla tua preferenza iniziale.'
    );
  }

  const esitoConfig: EsitoConfigurazioneOnboarding = {
    ...esitoBase,
    configurazione,
    motivazioni,
  };

  const domandeLettura = DOMANDE_ONBOARDING_CULTURA_GENERALE.filter(
    (d) => d.area === 'lettura'
  );
  const corretteLettura = domandeLettura.filter((d) =>
    isDomandaChiusaCorretta(d, mappaRisposte[d.id])
  ).length;
  const punteggioLettura = Math.round(
    (corretteLettura / Math.max(1, domandeLettura.length)) * 100
  );

  const domandeCalcolo = DOMANDE_ONBOARDING_CULTURA_GENERALE.filter(
    (d) => d.area === 'calcolo'
  );
  const corretteCalcolo = domandeCalcolo.filter((d) =>
    isDomandaChiusaCorretta(d, mappaRisposte[d.id])
  ).length;
  const punteggioCalcolo = Math.round(
    (corretteCalcolo / Math.max(1, domandeCalcolo.length)) * 100
  );

  const domandeOrtografia = DOMANDE_ONBOARDING_CULTURA_GENERALE.filter(
    (d) => d.area === 'ortografia'
  );
  const rispostaOrtografiaErrata = domandeOrtografia.some(
    (d) => !isDomandaChiusaCorretta(d, mappaRisposte[d.id])
  );

  const avvisiOrtografici: AvvisoOrtograficoOnboarding[] = [];
  let erroriOrtograficiRilevati = 0;

  for (const domanda of DOMANDE_ONBOARDING_CULTURA_GENERALE) {
    if (domanda.tipo !== 'aperta') continue;
    const testo = (mappaRisposte[domanda.id]?.testoRisposta ?? '').trim();
    if (!testo) continue;

    const esitoTesto = valutaRispostaTestuale({
      rispostaStudente: testo,
      soluzioneAttesa: domanda.rispostaAttesa ?? '',
      isMateriaLinguistica: false,
      tolleranzaAttiva: true,
      sinonimiAccettati: domanda.sinonimiAccettati,
    });

    if (esitoTesto.esito === 'esatta_con_avviso') {
      erroriOrtograficiRilevati += 1;
      if (domanda.rispostaAttesa) {
        avvisiOrtografici.push({
          domandaId: domanda.id,
          inserita: testo,
          corretta: domanda.rispostaAttesa,
        });
      }
    }
  }

  const totaleDomande = Math.max(1, DOMANDE_ONBOARDING_CULTURA_GENERALE.length);
  const tempoTotale = DOMANDE_ONBOARDING_CULTURA_GENERALE.reduce(
    (acc, d) => acc + (tempiPerDomanda[d.id] ?? 0),
    0
  );
  const tempoMedioRispostaSec = Math.min(
    3600,
    Math.max(0, Math.round((tempoTotale / totaleDomande) * 10) / 10)
  );

  const scrittaVuota = DOMANDE_ONBOARDING_CULTURA_GENERALE.some(
    (d) => d.tipo === 'aperta' && !(mappaRisposte[d.id]?.testoRisposta ?? '').trim()
  );

  const strumentiConsigliati: Partial<Record<keyof ConfigurazioneStrumentiDsa, boolean>> = {
    fontAltaLeggibilita: punteggioLettura < 100,
    spaziaturaAumentata: configurazione.spaziaturaAumentata,
    evidenziazioneRigaAttiva: configurazione.evidenziazioneRigaAttiva,
    sintesiVocaleAttiva: configurazione.sintesiVocaleAttiva,
    dettaturaVocaleAttiva: configurazione.dettaturaVocaleAttiva,
    tolleranzaOrtograficaAttiva:
      rispostaOrtografiaErrata || erroriOrtograficiRilevati > 0 || scrittaVuota,
    lineaDeiNumeriAttiva: configurazione.lineaDeiNumeriAttiva,
    calcolatriceSupporto: configurazione.calcolatriceSupporto,
    mappaConcettualeRapida: configurazione.mappaConcettualeRapida,
    modalitaTestoSemplificato: configurazione.modalitaTestoSemplificato,
  };

  return {
    esitoConfig,
    strumentiConsigliati,
    punteggioLettura,
    punteggioCalcolo,
    tempoMedioRispostaSec,
    erroriOrtograficiRilevati,
    rispostaOrtografiaErrata,
    avvisiOrtografici,
  };
}

interface OptionCardProps {
  attiva: boolean;
  titolo: string;
  descrizione?: string;
  onClick: () => void;
}

function OptionCard({ attiva, titolo, descrizione, onClick }: OptionCardProps) {
  return (
    <button
      type="button"
      aria-pressed={attiva}
      onClick={onClick}
      style={{
        width: '100%',
        minHeight: '54px',
        padding: '12px 14px',
        borderRadius: 'var(--radius-md)',
        border: attiva
          ? '2px solid var(--accent-primary)'
          : '1px solid var(--border-strong)',
        backgroundColor: attiva
          ? 'var(--accent-primary-soft)'
          : 'var(--bg-card)',
        color: attiva ? 'var(--accent-primary-text)' : 'var(--text-primary)',
        fontFamily: 'inherit',
        fontSize: '0.94rem',
        fontWeight: attiva ? 700 : 600,
        letterSpacing: 'inherit',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        cursor: 'pointer',
        boxShadow: attiva ? 'var(--shadow-xs)' : 'none',
        transition:
          'border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: '22px',
          height: '22px',
          borderRadius: '50%',
          flexShrink: 0,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: attiva
            ? '2px solid var(--accent-primary)'
            : '2px solid var(--border-input)',
          backgroundColor: attiva ? 'var(--accent-primary)' : 'transparent',
          color: '#ffffff',
        }}
      >
        {attiva && (
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </span>
      <span style={{ display: 'grid', gap: '2px' }}>
        <span>{titolo}</span>
        {descrizione && (
          <span
            style={{
              fontSize: '0.82rem',
              fontWeight: 400,
              color: 'var(--text-secondary)',
              lineHeight: 1.35,
            }}
          >
            {descrizione}
          </span>
        )}
      </span>
    </button>
  );
}

interface QuestionBlockProps {
  numero: number;
  labelId: string;
  domanda: string;
  children: ReactNode;
}

function QuestionBlock({ numero, labelId, domanda, children }: QuestionBlockProps) {
  return (
    <div
      style={{
        padding: '16px',
        borderRadius: 'var(--radius-lg)',
        backgroundColor: 'var(--bg-primary)',
        border: '1px solid var(--border-color)',
        display: 'grid',
        gap: '12px',
      }}
    >
      <div
        id={labelId}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '10px',
        }}
      >
        <span
          aria-hidden="true"
          className="mono-code"
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '9px',
            backgroundColor: 'var(--accent-primary-soft)',
            color: 'var(--accent-primary-text)',
            border: '1px solid var(--border-color)',
            fontSize: '0.84rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            marginTop: '1px',
          }}
        >
          {numero}
        </span>
        <span
          className="dsa-label"
          style={{
            fontSize: '0.96rem',
            lineHeight: 1.45,
            color: 'var(--text-primary)',
          }}
        >
          {domanda}
        </span>
      </div>
      {children}
    </div>
  );
}

interface ToggleSupportoCardProps {
  attiva: boolean;
  titolo: string;
  descrizione: string;
  badgeConsigliato?: boolean;
  onToggle: () => void;
}

function ToggleSupportoCard({
  attiva,
  titolo,
  descrizione,
  badgeConsigliato = false,
  onToggle,
}: ToggleSupportoCardProps) {
  return (
    <button
      type="button"
      aria-pressed={attiva}
      onClick={onToggle}
      style={{
        width: '100%',
        minHeight: '66px',
        padding: '12px 14px',
        borderRadius: 'var(--radius-md)',
        border: attiva
          ? '2px solid var(--accent-primary)'
          : '1px solid var(--border-strong)',
        backgroundColor: attiva
          ? 'var(--accent-primary-soft)'
          : 'var(--bg-card)',
        color: 'var(--text-primary)',
        fontFamily: 'inherit',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        cursor: 'pointer',
        boxShadow: attiva ? 'var(--shadow-xs)' : 'none',
        transition:
          'border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease',
      }}
    >
      <span style={{ display: 'grid', gap: '3px' }}>
        <span
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.94rem',
            fontWeight: 700,
            color: attiva ? 'var(--accent-primary-text)' : 'var(--text-primary)',
          }}
        >
          <span>{titolo}</span>
          {badgeConsigliato && (
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: '999px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--accent-primary)',
                color: 'var(--accent-primary-text)',
              }}
            >
              Consigliato
            </span>
          )}
        </span>
        <span
          style={{
            fontSize: '0.82rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.38,
          }}
        >
          {descrizione}
        </span>
      </span>

      <span
        aria-hidden="true"
        style={{
          width: '44px',
          height: '26px',
          borderRadius: '999px',
          flexShrink: 0,
          padding: '3px',
          backgroundColor: attiva ? 'var(--accent-primary)' : 'var(--border-input)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: attiva ? 'flex-end' : 'flex-start',
          transition: 'background-color 0.15s ease',
        }}
      >
        <span
          style={{
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            backgroundColor: '#ffffff',
            boxShadow: 'var(--shadow-xs)',
          }}
        />
      </span>
    </button>
  );
}

const stilePulsanteSecondario: CSSProperties = {
  minHeight: '44px',
  padding: '10px 16px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border-strong)',
  backgroundColor: 'var(--bg-card)',
  color: 'var(--text-primary)',
  fontFamily: 'inherit',
  fontSize: '0.92rem',
  fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
};

export function OnboardingDsaModal({ onSalvaStrumenti }: OnboardingDsaModalProps = {}) {
  const { nomeUtente, completaOnboardingStudente } = useAuth();
  const {
    configGlobale,
    testoInLetturaId,
    leggiTesto,
    fermaLettura,
    aggiornaOverrideLocale,
    azzeraOverrideLocale,
    applicaConfigurazioneIniziale,
  } = useDsa();

  const totaleDomande = DOMANDE_ONBOARDING_CULTURA_GENERALE.length;

  const [fase, setFase] = useState<FaseOnboarding>('intro');
  const [indiceDomanda, setIndiceDomanda] = useState<number>(0);
  const [risposte, setRisposte] = useState<Record<string, RispostaOnboarding>>({});
  const [tempiPerDomanda, setTempiPerDomanda] = useState<Record<string, number>>({});
  const [indiceSelezionato, setIndiceSelezionato] = useState<number | null>(null);
  const [testoInput, setTestoInput] = useState<string>('');
  const [preferisceAudioIntro, setPreferisceAudioIntro] = useState<boolean>(
    configGlobale.sintesiVocaleAutomatica
  );
  const [audioUsatoNellaDomanda, setAudioUsatoNellaDomanda] = useState<boolean>(false);
  const [analisi, setAnalisi] = useState<AnalisiOnboarding | null>(null);

  const [temaPreferito, setTemaPreferito] = useState<TemaDsa>(configGlobale.tema);
  const [strumenti, setStrumenti] = useState<ConfigurazioneStrumentiDsa>({
    ...CONFIGURAZIONE_STRUMENTI_DEFAULT,
    sintesiVocaleAttiva: configGlobale.sintesiVocaleAutomatica,
  });
  const [bordiAltoContrasto, setBordiAltoContrasto] = useState<boolean>(
    configGlobale.bordiAltoContrasto
  );

  const inizioDomandaRef = useRef<number>(0);
  const fermaLetturaRef = useRef(fermaLettura);
  const azzeraOverrideRef = useRef(azzeraOverrideLocale);

  useEffect(() => {
    fermaLetturaRef.current = fermaLettura;
    azzeraOverrideRef.current = azzeraOverrideLocale;
  }, [fermaLettura, azzeraOverrideLocale]);

  useEffect(() => {
    return () => {
      fermaLetturaRef.current();
      azzeraOverrideRef.current();
    };
  }, []);

  const domandaCorrente = DOMANDE_ONBOARDING_CULTURA_GENERALE[indiceDomanda];
  const idLetturaCorrente = `onboarding-${domandaCorrente.id}`;
  const staLeggendoDomanda = testoInLetturaId === idLetturaCorrente;
  const percentualeAvanzamento = Math.round(((indiceDomanda + 1) / totaleDomande) * 100);

  const scegliTema = (nuovoTema: TemaDsa) => {
    setTemaPreferito(nuovoTema);
    aggiornaOverrideLocale({ tema: nuovoTema });
  };

  const applicaAnteprimaLettura = (attiva: boolean) => {
    aggiornaOverrideLocale({
      dimensioneTesto: attiva ? 18 : 16.5,
      spaziaturaLettere: attiva ? 0.08 : 0.03,
      spaziaturaParole: attiva ? 0.16 : 0.08,
      interlinea: attiva ? 1.8 : 1.58,
    });
  };

  const attivaToggleStrumento = (chiave: keyof ConfigurazioneStrumentiDsa) => {
    setStrumenti((prev) => {
      const prossimoValore = !prev[chiave];
      if (chiave === 'spaziaturaAumentata') {
        applicaAnteprimaLettura(prossimoValore);
      }
      return {
        ...prev,
        [chiave]: prossimoValore,
      };
    });
  };

  const avviaQuiz = () => {
    fermaLettura();
    setRisposte({});
    setTempiPerDomanda({});
    setAnalisi(null);
    setIndiceDomanda(0);
    setIndiceSelezionato(null);
    setTestoInput('');
    setAudioUsatoNellaDomanda(preferisceAudioIntro);
    setFase('quiz');
    inizioDomandaRef.current = Date.now();

    if (preferisceAudioIntro) {
      const primaDomanda = DOMANDE_ONBOARDING_CULTURA_GENERALE[0];
      leggiTesto(costruisciTestoLettura(primaDomanda), `onboarding-${primaDomanda.id}`);
    }
  };

  const saltaAlRiepilogoManuale = () => {
    fermaLettura();
    setAnalisi(null);
    const defaultManuali: ConfigurazioneStrumentiDsa = {
      ...CONFIGURAZIONE_STRUMENTI_DEFAULT,
      sintesiVocaleAttiva: preferisceAudioIntro,
    };
    setStrumenti(defaultManuali);
    setBordiAltoContrasto(configGlobale.bordiAltoContrasto);
    applicaAnteprimaLettura(defaultManuali.spaziaturaAumentata);
    setFase('riepilogo');
  };

  const ripetiQuiz = () => {
    fermaLettura();
    azzeraOverrideLocale();
    aggiornaOverrideLocale({ tema: temaPreferito });
    avviaQuiz();
  };

  const vaiADomanda = (
    nuovoIndice: number,
    mappaRisposte: Record<string, RispostaOnboarding>,
    leggiSeAutomatico: boolean
  ) => {
    fermaLettura();
    const target = DOMANDE_ONBOARDING_CULTURA_GENERALE[nuovoIndice];
    const salvata = mappaRisposte[target.id];
    setIndiceDomanda(nuovoIndice);
    setIndiceSelezionato(
      target.tipo === 'chiusa' && typeof salvata?.indiceSelezionato === 'number'
        ? salvata.indiceSelezionato
        : null
    );
    setTestoInput(target.tipo === 'aperta' ? (salvata?.testoRisposta ?? '') : '');
    setAudioUsatoNellaDomanda(Boolean(salvata?.usataSintesiVocale));
    inizioDomandaRef.current = Date.now();

    if (leggiSeAutomatico && preferisceAudioIntro) {
      leggiTesto(costruisciTestoLettura(target), `onboarding-${target.id}`);
    }
  };

  const attivaDisattivaAudioDomanda = () => {
    if (staLeggendoDomanda) {
      fermaLettura();
      return;
    }
    setAudioUsatoNellaDomanda(true);
    leggiTesto(costruisciTestoLettura(domandaCorrente), idLetturaCorrente);
  };

  const registraEAvanza = (saltata: boolean) => {
    const precedente = risposte[domandaCorrente.id];
    const inizio = inizioDomandaRef.current || Date.now();
    const secondiPassati = Math.min(
      180,
      Math.max(1, Math.round((Date.now() - inizio) / 1000))
    );
    const tempiAggiornati: Record<string, number> = {
      ...tempiPerDomanda,
      [domandaCorrente.id]: Math.min(
        180,
        (tempiPerDomanda[domandaCorrente.id] ?? 0) + secondiPassati
      ),
    };

    const usataSintesiVocale = Boolean(
      precedente?.usataSintesiVocale || audioUsatoNellaDomanda
    );

    let rispostaNuova: RispostaOnboarding;

    if (saltata) {
      rispostaNuova = {
        domandaId: domandaCorrente.id,
        testoRisposta: domandaCorrente.tipo === 'aperta' ? '' : undefined,
        usataSintesiVocale,
      };
    } else if (domandaCorrente.tipo === 'chiusa') {
      if (indiceSelezionato === null) return;
      rispostaNuova = {
        domandaId: domandaCorrente.id,
        indiceSelezionato,
        usataSintesiVocale,
      };
    } else {
      const valorePulito = testoInput.trim();
      if (!valorePulito) return;
      rispostaNuova = {
        domandaId: domandaCorrente.id,
        testoRisposta: valorePulito,
        usataSintesiVocale,
      };
    }

    const risposteAggiornate: Record<string, RispostaOnboarding> = {
      ...risposte,
      [domandaCorrente.id]: rispostaNuova,
    };

    setTempiPerDomanda(tempiAggiornati);
    setRisposte(risposteAggiornate);

    if (indiceDomanda < totaleDomande - 1) {
      vaiADomanda(indiceDomanda + 1, risposteAggiornate, true);
      return;
    }

    fermaLettura();
    const esitoAnalisi = calcolaAnalisiOnboarding(
      risposteAggiornate,
      tempiAggiornati,
      preferisceAudioIntro
    );
    setAnalisi(esitoAnalisi);
    setStrumenti(esitoAnalisi.esitoConfig.configurazione);
    applicaAnteprimaLettura(esitoAnalisi.esitoConfig.configurazione.spaziaturaAumentata);
    setFase('riepilogo');
  };

  const gestisciSubmitDomanda = (evento: FormEvent) => {
    evento.preventDefault();
    registraEAvanza(false);
  };

  const salvaPreferenzeIniziali = (evento: FormEvent) => {
    evento.preventDefault();
    fermaLettura();

    const supportiAttivi = costruisciElencoSupportiAttivi(strumenti, bordiAltoContrasto);
    const esitoQuizDsa: EsitoOnboardingQuiz | undefined = analisi
      ? {
          completatoIl: analisi.esitoConfig.dataCompletamento,
          punteggioLettura: analisi.punteggioLettura,
          punteggioCalcolo: analisi.punteggioCalcolo,
          tempoMedioRispostaSec: analisi.tempoMedioRispostaSec,
          erroriOrtograficiRilevati: analisi.erroriOrtograficiRilevati,
          risposteCorrette: analisi.esitoConfig.punteggioCorrette,
          totaleDomande: analisi.esitoConfig.totaleDomande,
          supportiSuggeriti: supportiAttivi,
        }
      : undefined;

    applicaConfigurazioneIniziale({
      difficoltaLettura: strumenti.spaziaturaAumentata,
      difficoltaCalcolo:
        strumenti.lineaDeiNumeriAttiva || strumenti.calcolatriceSupporto,
      temaPreferito,
      attivaRighello: strumenti.evidenziazioneRigaAttiva,
      difficoltaOrtografia:
        (analisi?.erroriOrtograficiRilevati ?? 0) > 0 ||
        Boolean(analisi?.rispostaOrtografiaErrata),
      tolleranzaOrtografica: strumenti.tolleranzaOrtograficaAttiva,
      preferenzaAudio: strumenti.sintesiVocaleAttiva,
      bordiAltoContrasto,
      dimensioneTesto: strumenti.spaziaturaAumentata ? 18 : 16.5,
      spaziaturaLettere: strumenti.spaziaturaAumentata ? 0.08 : 0.03,
      spaziaturaParole: strumenti.spaziaturaAumentata ? 0.16 : 0.08,
      interlinea: strumenti.spaziaturaAumentata ? 1.8 : 1.58,
      ...(esitoQuizDsa ? { esitoQuiz: esitoQuizDsa } : {}),
    });

    if (onSalvaStrumenti) {
      const esitoDaSalvare: EsitoConfigurazioneOnboarding = analisi
        ? {
            ...analisi.esitoConfig,
            configurazione: strumenti,
          }
        : {
            configurazione: strumenti,
            punteggioCorrette: 0,
            totaleDomande,
            motivazioni: ['Configurazione iniziale scelta manualmente dal profilo.'],
            dataCompletamento: new Date().toISOString(),
          };
      onSalvaStrumenti(esitoDaSalvare, strumenti);
    }

    azzeraOverrideLocale();
    completaOnboardingStudente();
  };

  const temaSelezionato =
    OPZIONI_TEMA.find((opzione) => opzione.id === temaPreferito) ?? OPZIONI_TEMA[0];

  const rispostaPronta =
    domandaCorrente.tipo === 'chiusa'
      ? indiceSelezionato !== null
      : testoInput.trim().length > 0;

  const badgeHeader =
    fase === 'intro'
      ? 'Mini quiz iniziale'
      : fase === 'quiz'
        ? `Domanda ${indiceDomanda + 1} di ${totaleDomande}`
        : 'Riepilogo profilo';

  return (
    <section
      aria-labelledby="titolo-onboarding-dsa"
      style={{
        width: '100%',
        maxWidth: '780px',
        margin: '0 auto',
        display: 'grid',
        gap: '16px',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
          <span className="brand-mark" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
          </span>
          <div>
            <span
              className="brand-title"
              style={{
                display: 'block',
                fontSize: '1.18rem',
                color: 'var(--text-primary)',
                lineHeight: 1.1,
              }}
            >
              LumEdu
            </span>
            <span className="brand-subtitle">Didattica inclusiva</span>
          </div>
        </div>

        <span className="score-badge" aria-live="polite">
          {badgeHeader}
        </span>
      </div>

      {fase === 'intro' && (
        <div
          className="card"
          style={{
            display: 'grid',
            gap: '20px',
            boxShadow: 'var(--shadow-md)',
            backgroundImage:
              'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 55%)',
          }}
        >
          <div style={{ display: 'grid', gap: '8px' }}>
            <div>
              <span className="subject-tag">Configurazione Adattiva</span>
            </div>
            <h1
              id="titolo-onboarding-dsa"
              className="page-title"
              style={{ lineHeight: 1.2 }}
            >
              Benvenuto su LumEdu, {nomeUtente}
            </h1>
            <p
              style={{
                margin: 0,
                color: 'var(--text-secondary)',
                fontSize: '0.96rem',
                lineHeight: 1.55,
              }}
            >
              Fai un breve mini quiz di cultura generale di{' '}
              <strong>{totaleDomande} domande</strong> (circa 1–2 minuti): ci aiuta a
              suggerirti spaziatura, aiuti visivi, mappe e lettura vocale più comodi
              per te. Non è un test con voto e non è una diagnosi: potrai cambiare
              ogni impostazione in qualsiasi momento, sia dalle impostazioni del
              profilo sia localmente mentre svolgi un singolo quiz.
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            {DOMANDE_ONBOARDING_CULTURA_GENERALE.map((domanda) => (
              <span key={domanda.id} className="value-pill">
                {ETICHETTA_AREA[domanda.area]}
              </span>
            ))}
          </div>

          <QuestionBlock
            numero={1}
            labelId="onboarding-intro-tema"
            domanda="Prima di iniziare, scegli lo sfondo più riposante per i tuoi occhi:"
          >
            <div className="form-row-3" role="group" aria-labelledby="onboarding-intro-tema">
              {OPZIONI_TEMA.map((opzione) => {
                const attivo = temaPreferito === opzione.id;
                return (
                  <button
                    key={opzione.id}
                    type="button"
                    aria-pressed={attivo}
                    onClick={() => scegliTema(opzione.id)}
                    style={{
                      width: '100%',
                      minHeight: '84px',
                      padding: '10px',
                      borderRadius: 'var(--radius-md)',
                      border: attivo
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-strong)',
                      backgroundColor: attivo
                        ? 'var(--accent-primary-soft)'
                        : 'var(--bg-card)',
                      color: attivo
                        ? 'var(--accent-primary-text)'
                        : 'var(--text-primary)',
                      fontFamily: 'inherit',
                      fontSize: '0.88rem',
                      fontWeight: attivo ? 700 : 600,
                      display: 'grid',
                      gap: '8px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      boxShadow: attivo ? 'var(--shadow-xs)' : 'none',
                      transition:
                        'border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        backgroundColor: opzione.sfondo,
                        color: opzione.testo,
                        border: '1px solid rgba(15, 23, 42, 0.14)',
                        fontSize: '0.92rem',
                        fontWeight: 700,
                      }}
                    >
                      <span>Aa</span>
                      <span
                        style={{
                          width: '12px',
                          height: '12px',
                          borderRadius: '50%',
                          backgroundColor: opzione.accento,
                          flexShrink: 0,
                        }}
                      />
                    </span>

                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '6px',
                      }}
                    >
                      <span>{opzione.etichetta}</span>
                      {attivo && (
                        <span
                          aria-hidden="true"
                          style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            backgroundColor: 'var(--accent-primary)',
                            color: '#ffffff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <svg
                            width="11"
                            height="11"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </QuestionBlock>

          <QuestionBlock
            numero={2}
            labelId="onboarding-intro-audio"
            domanda="Preferisci che le domande del mini quiz vengano lette anche ad alta voce?"
          >
            <div className="form-row-2" role="group" aria-labelledby="onboarding-intro-audio">
              <OptionCard
                attiva={preferisceAudioIntro}
                titolo="Sì, leggi automaticamente"
                descrizione="Potrai fermare la voce in ogni momento."
                onClick={() => setPreferisceAudioIntro(true)}
              />
              <OptionCard
                attiva={!preferisceAudioIntro}
                titolo="No, preferisco leggere io"
                descrizione="Potrai comunque premere Ascolta su singole domande."
                onClick={() => setPreferisceAudioIntro(false)}
              />
            </div>
          </QuestionBlock>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              paddingTop: '14px',
              borderTop: '1px solid var(--border-color)',
            }}
          >
            <button
              type="button"
              onClick={saltaAlRiepilogoManuale}
              style={stilePulsanteSecondario}
            >
              Salta e configura manualmente
            </button>

            <button type="button" className="btn btn-primary" onClick={avviaQuiz}>
              <span>Inizia il mini quiz</span>
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {fase === 'quiz' && (
        <form
          className="card"
          onSubmit={gestisciSubmitDomanda}
          style={{
            display: 'grid',
            gap: '20px',
            boxShadow: 'var(--shadow-md)',
            backgroundImage:
              'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 55%)',
          }}
        >
          <div style={{ display: 'grid', gap: '12px' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <span className="subject-tag">{ETICHETTA_AREA[domandaCorrente.area]}</span>

              <button
                type="button"
                onClick={attivaDisattivaAudioDomanda}
                aria-pressed={staLeggendoDomanda}
                style={{
                  ...stilePulsanteSecondario,
                  minHeight: '38px',
                  padding: '6px 12px',
                  fontSize: '0.86rem',
                  borderColor: staLeggendoDomanda
                    ? 'var(--accent-primary)'
                    : 'var(--border-strong)',
                  backgroundColor: staLeggendoDomanda
                    ? 'var(--accent-primary-soft)'
                    : 'var(--bg-card)',
                  color: staLeggendoDomanda
                    ? 'var(--accent-primary-text)'
                    : 'var(--text-primary)',
                }}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
                <span>{staLeggendoDomanda ? 'Ferma lettura' : 'Ascolta domanda'}</span>
              </button>
            </div>

            <div
              aria-label={`Avanzamento: domanda ${indiceDomanda + 1} di ${totaleDomande}`}
              style={{
                width: '100%',
                height: '8px',
                borderRadius: '999px',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${percentualeAvanzamento}%`,
                  height: '100%',
                  borderRadius: '999px',
                  backgroundColor: 'var(--accent-primary)',
                  transition: 'width 0.2s ease',
                }}
              />
            </div>

            <h1
              id="titolo-onboarding-dsa"
              className="page-title"
              style={{ fontSize: '1.35rem', lineHeight: 1.3 }}
            >
              Mini quiz di benvenuto
            </h1>
          </div>

          {domandaCorrente.branoSupporto && (
            <div
              style={{
                padding: '16px 18px',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                borderLeft: '4px solid var(--accent-primary)',
                fontSize: '1rem',
                lineHeight: 1.65,
                color: 'var(--text-primary)',
              }}
            >
              {domandaCorrente.branoSupporto}
            </div>
          )}

          <QuestionBlock
            numero={indiceDomanda + 1}
            labelId={`onboarding-domanda-${domandaCorrente.id}`}
            domanda={domandaCorrente.testo}
          >
            {domandaCorrente.tipo === 'chiusa' ? (
              <div
                className="form-row-2"
                role="group"
                aria-labelledby={`onboarding-domanda-${domandaCorrente.id}`}
              >
                {(domandaCorrente.opzioni ?? []).map((opzione, idx) => (
                  <OptionCard
                    key={`${domandaCorrente.id}-opt-${idx}`}
                    attiva={indiceSelezionato === idx}
                    titolo={opzione}
                    onClick={() => setIndiceSelezionato(idx)}
                  />
                ))}
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '8px' }}>
                <label
                  htmlFor={`input-${domandaCorrente.id}`}
                  style={{
                    fontSize: '0.88rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.45,
                  }}
                >
                  Scrivi una breve parola come la ricordi: non preoccuparti di maiuscole o accenti.
                </label>
                <input
                  id={`input-${domandaCorrente.id}`}
                  type="text"
                  value={testoInput}
                  onChange={(evento) => setTestoInput(evento.target.value)}
                  placeholder="Scrivi qui la risposta..."
                  autoComplete="off"
                  spellCheck={false}
                  style={{
                    width: '100%',
                    minHeight: '50px',
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1.5px solid var(--border-input)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    fontFamily: 'inherit',
                    fontSize: '1rem',
                    letterSpacing: 'inherit',
                  }}
                />
              </div>
            )}
          </QuestionBlock>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              paddingTop: '14px',
              borderTop: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {indiceDomanda > 0 && (
                <button
                  type="button"
                  onClick={() => vaiADomanda(indiceDomanda - 1, risposte, false)}
                  style={stilePulsanteSecondario}
                >
                  Indietro
                </button>
              )}
              <button
                type="button"
                onClick={() => registraEAvanza(true)}
                style={stilePulsanteSecondario}
              >
                Non la ricordo, salta
              </button>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={!rispostaPronta}
              style={{
                opacity: rispostaPronta ? 1 : 0.55,
                cursor: rispostaPronta ? 'pointer' : 'not-allowed',
              }}
            >
              <span>
                {indiceDomanda < totaleDomande - 1
                  ? 'Prossima domanda'
                  : 'Vedi configurazione consigliata'}
              </span>
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </button>
          </div>
        </form>
      )}

      {fase === 'riepilogo' && (
        <form
          className="card"
          onSubmit={salvaPreferenzeIniziali}
          style={{
            display: 'grid',
            gap: '20px',
            boxShadow: 'var(--shadow-md)',
            backgroundImage:
              'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 55%)',
          }}
        >
          <div style={{ display: 'grid', gap: '8px' }}>
            <div>
              <span className="subject-tag">Profilo Personalizzato</span>
            </div>
            <h1
              id="titolo-onboarding-dsa"
              className="page-title"
              style={{ lineHeight: 1.2 }}
            >
              {analisi
                ? `Ottimo lavoro, ${nomeUtente}!`
                : `Personalizza LumEdu, ${nomeUtente}`}
            </h1>
            <p
              style={{
                margin: 0,
                color: 'var(--text-secondary)',
                fontSize: '0.96rem',
                lineHeight: 1.55,
              }}
            >
              {analisi
                ? 'In base alle tue risposte abbiamo preselezionato gli strumenti più comodi per il tuo stile di studio. Non è una diagnosi: puoi attivare o disattivare ogni voce prima di salvare e modificarla in seguito, sia a livello globale sia localmente durante un quiz.'
                : 'Scegli gli strumenti con cui ti senti più a tuo agio per iniziare subito. Potrai aggiornarli in ogni momento dalle impostazioni globali o localmente durante un quiz.'}
            </p>
          </div>

          {analisi && (
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                display: 'grid',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <span className="value-pill">
                  Risposte: {analisi.esitoConfig.punteggioCorrette}/
                  {analisi.esitoConfig.totaleDomande}
                </span>
                <span className="value-pill">
                  Lettura: {analisi.punteggioLettura}%
                </span>
                <span className="value-pill">
                  Calcolo: {analisi.punteggioCalcolo}%
                </span>
                <span className="value-pill">
                  Tempo medio: {analisi.tempoMedioRispostaSec}s
                </span>
                {analisi.erroriOrtograficiRilevati > 0 && (
                  <span className="value-pill">
                    Refusi tollerati: {analisi.erroriOrtograficiRilevati} (senza penalità)
                  </span>
                )}
              </div>

              {analisi.avvisiOrtografici.length > 0 && (
                <div
                  role="note"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    fontSize: '0.86rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.45,
                    display: 'grid',
                    gap: '4px',
                  }}
                >
                  <strong style={{ color: 'var(--text-primary)' }}>
                    Nota gentile sulla grafia (nessuna penalità):
                  </strong>
                  {analisi.avvisiOrtografici.map((avviso) => (
                    <span key={avviso.domandaId}>
                      Hai scritto &ldquo;{avviso.inserita}&rdquo; — la risposta è stata
                      considerata corretta. Grafia standard:{' '}
                      <strong style={{ color: 'var(--text-primary)' }}>
                        {avviso.corretta}
                      </strong>
                      .
                    </span>
                  ))}
                </div>
              )}

              <div
                style={{
                  fontSize: '0.88rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.45,
                  display: 'grid',
                  gap: '4px',
                }}
              >
                <strong style={{ color: 'var(--text-primary)' }}>
                  Motivazioni della configurazione suggerita:
                </strong>
                {analisi.esitoConfig.motivazioni.map((motivazione, idx) => (
                  <span key={`${idx}-${motivazione.slice(0, 12)}`}>{motivazione}</span>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gap: '10px' }}>
            {CONFIG_TOGGLE_STRUMENTI.map((voce) => (
              <ToggleSupportoCard
                key={voce.chiave}
                attiva={strumenti[voce.chiave]}
                titolo={voce.titolo}
                descrizione={voce.descrizione}
                badgeConsigliato={Boolean(analisi?.strumentiConsigliati[voce.chiave])}
                onToggle={() => attivaToggleStrumento(voce.chiave)}
              />
            ))}

            <ToggleSupportoCard
              attiva={bordiAltoContrasto}
              titolo="Bordi ad alto contrasto"
              descrizione="Rende più marcati i contorni di pulsanti, input e riquadri."
              onToggle={() => {
                const prossimo = !bordiAltoContrasto;
                setBordiAltoContrasto(prossimo);
                aggiornaOverrideLocale({ bordiAltoContrasto: prossimo });
              }}
            />
          </div>

          <QuestionBlock
            numero={analisi ? totaleDomande + 1 : 1}
            labelId="onboarding-riepilogo-tema"
            domanda="Conferma lo sfondo a basso contrasto:"
          >
            <div className="form-row-3" role="group" aria-labelledby="onboarding-riepilogo-tema">
              {OPZIONI_TEMA.map((opzione) => {
                const attivo = temaPreferito === opzione.id;
                return (
                  <button
                    key={opzione.id}
                    type="button"
                    aria-pressed={attivo}
                    onClick={() => scegliTema(opzione.id)}
                    style={{
                      width: '100%',
                      minHeight: '64px',
                      padding: '10px',
                      borderRadius: 'var(--radius-md)',
                      border: attivo
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-strong)',
                      backgroundColor: attivo
                        ? 'var(--accent-primary-soft)'
                        : 'var(--bg-card)',
                      color: attivo
                        ? 'var(--accent-primary-text)'
                        : 'var(--text-primary)',
                      fontFamily: 'inherit',
                      fontSize: '0.88rem',
                      fontWeight: attivo ? 700 : 600,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '6px',
                          backgroundColor: opzione.sfondo,
                          border: '1px solid rgba(15, 23, 42, 0.2)',
                          flexShrink: 0,
                        }}
                      />
                      <span>{opzione.etichetta}</span>
                    </span>
                    {attivo && (
                      <span
                        aria-hidden="true"
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--accent-primary)',
                          color: '#ffffff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <svg
                          width="11"
                          height="11"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </QuestionBlock>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '14px',
              paddingTop: '14px',
              borderTop: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
              <button
                type="button"
                onClick={ripetiQuiz}
                style={{ ...stilePulsanteSecondario, minHeight: '38px', fontSize: '0.86rem' }}
              >
                Rifai il mini quiz
              </button>
              <span className="value-pill">Tema: {temaSelezionato.etichetta}</span>
            </div>

            <button type="submit" className="btn btn-primary">
              <span>Salva configurazione e inizia a studiare</span>
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}