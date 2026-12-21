import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent, ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDsa } from '../../context/DsaContext';
import type { EsitoOnboardingQuiz } from '../../context/DsaContext';
import type { TemaDsa } from '../../types/models';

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

type CategoriaDomanda = 'lettura' | 'calcolo' | 'ortografia';
type FaseOnboarding = 'intro' | 'quiz' | 'riepilogo';

interface DomandaBase {
  id: string;
  categoria: CategoriaDomanda;
  etichettaArea: string;
  domanda: string;
  brano?: string;
}

interface DomandaMultipla extends DomandaBase {
  tipo: 'multipla';
  opzioni: string[];
  rispostaCorretta: string;
}

interface DomandaScritta extends DomandaBase {
  tipo: 'scritta';
  suggerimento: string;
  placeholder: string;
  risposteAttese: string[];
}

type DomandaOnboarding = DomandaMultipla | DomandaScritta;

interface RispostaRegistrata {
  valore: string;
  corretta: boolean;
  erroreOrtografico: boolean;
  saltata: boolean;
  tempoSec: number;
  haUsatoAudio: boolean;
}

interface AnalisiQuizOnboarding {
  esito: EsitoOnboardingQuiz;
  consigliaLettura: boolean;
  consigliaCalcolo: boolean;
  consigliaRighello: boolean;
  consigliaAudio: boolean;
  consigliaTolleranza: boolean;
}

const DOMANDE_ONBOARDING: DomandaOnboarding[] = [
  {
    id: 'q1-lettura-api',
    categoria: 'lettura',
    tipo: 'multipla',
    etichettaArea: 'Lettura e Scienze',
    brano:
      "Le api comunicano alle compagne dove trovare i fiori ricchi di nettare eseguendo una speciale danza all'interno dell'alveare. La direzione della danza indica la posizione rispetto al sole, mentre la durata segnala la distanza dei fiori.",
    domanda: 'Secondo il brano, cosa indica la durata della danza delle api?',
    opzioni: [
      'La distanza dei fiori',
      'Il colore dei fiori',
      'La direzione rispetto al sole',
      'La quantità di miele prodotta',
    ],
    rispostaCorretta: 'La distanza dei fiori',
  },
  {
    id: 'q2-calcolo-treno',
    categoria: 'calcolo',
    tipo: 'multipla',
    etichettaArea: 'Calcolo Quotidiano',
    domanda:
      'Un treno parte alle 14:20 e il viaggio dura 1 ora e 50 minuti. A che ora arriva?',
    opzioni: ['15:50', '16:00', '16:10', '16:30'],
    rispostaCorretta: '16:10',
  },
  {
    id: 'q3-ortografia-roma',
    categoria: 'ortografia',
    tipo: 'scritta',
    etichettaArea: 'Scrittura e Storia',
    domanda:
      'Come si chiama il famoso anfiteatro antico di Roma in cui combattevano i gladiatori?',
    suggerimento:
      'Scrivi una sola parola come la ricordi: non preoccuparti di maiuscole o accenti.',
    placeholder: 'Scrivi qui la parola...',
    risposteAttese: ['colosseo'],
  },
  {
    id: 'q4-lettura-nilo',
    categoria: 'lettura',
    tipo: 'multipla',
    etichettaArea: 'Lettura e Geografia',
    brano:
      "Il fiume Nilo attraversa l'Africa nord-orientale scorrendo da sud verso nord, fino a sfociare nel Mar Mediterraneo formando un ampio delta. Le sue piene regolari hanno reso fertili le terre dell'antico Egitto per millenni.",
    domanda: 'Secondo il brano, in quale direzione scorre il fiume Nilo?',
    opzioni: [
      'Da est verso ovest',
      'Da nord verso sud',
      'Da sud verso nord',
      'Dal Mediterraneo verso il deserto',
    ],
    rispostaCorretta: 'Da sud verso nord',
  },
  {
    id: 'q5-calcolo-cinema',
    categoria: 'calcolo',
    tipo: 'multipla',
    etichettaArea: 'Calcolo Quotidiano',
    domanda:
      'Al cinema il biglietto costa 7 euro e i popcorn costano 4 euro. Quanto spendono in totale 3 amici se ciascuno prende sia il biglietto sia i popcorn?',
    opzioni: ['25 euro', '30 euro', '33 euro', '36 euro'],
    rispostaCorretta: '33 euro',
  },
  {
    id: 'q6-ortografia-studio',
    categoria: 'ortografia',
    tipo: 'scritta',
    etichettaArea: 'Scrittura e Parole',
    domanda:
      'Come si chiama il libro che raccoglie le parole in ordine alfabetico con il loro significato?',
    suggerimento:
      'Scrivi una sola parola (vanno bene anche i sinonimi più comuni).',
    placeholder: 'Scrivi qui la parola...',
    risposteAttese: ['dizionario', 'vocabolario'],
  },
];

function normalizzaTestoOrtografia(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(il|lo|la|gli|le|un|uno|una)\s+/, '')
    .replace(/^l['’]\s*/, '')
    .replace(/[.,!?;:"'’()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function distanzaDamerauLevenshtein(a: string, b: string): number {
  const righe = a.length + 1;
  const colonne = b.length + 1;
  const matrice: number[][] = Array.from({ length: righe }, (_, i) =>
    Array.from({ length: colonne }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );

  for (let i = 1; i < righe; i += 1) {
    for (let j = 1; j < colonne; j += 1) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      matrice[i][j] = Math.min(
        matrice[i - 1][j] + 1,
        matrice[i][j - 1] + 1,
        matrice[i - 1][j - 1] + costo
      );

      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        matrice[i][j] = Math.min(matrice[i][j], matrice[i - 2][j - 2] + 1);
      }
    }
  }

  return matrice[a.length][b.length];
}

function valutaRispostaScritta(
  input: string,
  risposteAttese: string[]
): { corretta: boolean; erroreOrtografico: boolean } {
  const normalizzato = normalizzaTestoOrtografia(input);
  if (!normalizzato) {
    return { corretta: false, erroreOrtografico: false };
  }

  for (const attesa of risposteAttese) {
    const target = normalizzaTestoOrtografia(attesa);
    if (normalizzato === target) {
      return { corretta: true, erroreOrtografico: false };
    }
  }

  for (const attesa of risposteAttese) {
    const target = normalizzaTestoOrtografia(attesa);
    const soglia = target.length >= 10 ? 3 : 2;
    if (distanzaDamerauLevenshtein(normalizzato, target) <= soglia) {
      return { corretta: true, erroreOrtografico: true };
    }
  }

  return { corretta: false, erroreOrtografico: false };
}

function costruisciTestoLettura(domanda: DomandaOnboarding): string {
  const parti: string[] = [];
  if (domanda.brano) {
    parti.push(domanda.brano);
  }
  parti.push(domanda.domanda);
  if (domanda.tipo === 'multipla') {
    const elencoOpzioni = domanda.opzioni
      .map((opzione, idx) => `Opzione ${idx + 1}: ${opzione}.`)
      .join(' ');
    parti.push(elencoOpzioni);
  } else {
    parti.push(domanda.suggerimento);
  }
  return parti.join(' ');
}

function calcolaAnalisiQuiz(
  risposte: Record<string, RispostaRegistrata>,
  preferisceAudioIntro: boolean
): AnalisiQuizOnboarding {
  const domandeLettura = DOMANDE_ONBOARDING.filter((d) => d.categoria === 'lettura');
  const domandeCalcolo = DOMANDE_ONBOARDING.filter((d) => d.categoria === 'calcolo');
  const domandeOrtografia = DOMANDE_ONBOARDING.filter(
    (d) => d.categoria === 'ortografia'
  );

  const corretteLettura = domandeLettura.filter(
    (d) => risposte[d.id]?.corretta
  ).length;
  const corretteCalcolo = domandeCalcolo.filter(
    (d) => risposte[d.id]?.corretta
  ).length;
  const erroriOrtograficiRilevati = domandeOrtografia.filter(
    (d) => risposte[d.id]?.erroreOrtografico
  ).length;

  const punteggioLettura = Math.round(
    (corretteLettura / Math.max(1, domandeLettura.length)) * 100
  );
  const punteggioCalcolo = Math.round(
    (corretteCalcolo / Math.max(1, domandeCalcolo.length)) * 100
  );

  const tempoTotaleLettura = domandeLettura.reduce(
    (acc, d) => acc + (risposte[d.id]?.tempoSec ?? 0),
    0
  );
  const tempoMedioLettura = tempoTotaleLettura / Math.max(1, domandeLettura.length);

  const tempoTotaleCalcolo = domandeCalcolo.reduce(
    (acc, d) => acc + (risposte[d.id]?.tempoSec ?? 0),
    0
  );
  const tempoMedioCalcolo = tempoTotaleCalcolo / Math.max(1, domandeCalcolo.length);

  const totaleDomande = DOMANDE_ONBOARDING.length;
  const tempoTotale = DOMANDE_ONBOARDING.reduce(
    (acc, d) => acc + (risposte[d.id]?.tempoSec ?? 0),
    0
  );
  const tempoMedioRispostaSec = Math.min(
    3600,
    Math.max(0, Math.round((tempoTotale / totaleDomande) * 10) / 10)
  );

  const risposteCorrette = DOMANDE_ONBOARDING.filter(
    (d) => risposte[d.id]?.corretta
  ).length;
  const conteggioAudioUsato = DOMANDE_ONBOARDING.filter(
    (d) => risposte[d.id]?.haUsatoAudio
  ).length;

  const consigliaAudio = preferisceAudioIntro || conteggioAudioUsato >= 2;
  const consigliaLettura =
    punteggioLettura < 100 || tempoMedioLettura >= 18 || conteggioAudioUsato >= 1;
  const consigliaRighello = punteggioLettura < 100 || tempoMedioLettura >= 22;
  const consigliaCalcolo = punteggioCalcolo < 100 || tempoMedioCalcolo >= 20;
  const consigliaTolleranza = true;

  const supportiSuggeriti: string[] = [];
  if (consigliaLettura) supportiSuggeriti.push('Spaziatura e lettura facilitata');
  if (consigliaRighello) supportiSuggeriti.push('Righello digitale');
  if (consigliaCalcolo) supportiSuggeriti.push('Aiuti visivi per il calcolo');
  if (erroriOrtograficiRilevati > 0) {
    supportiSuggeriti.push('Tolleranza ortografica potenziata');
  }
  if (consigliaAudio) supportiSuggeriti.push('Sintesi vocale automatica');
  if (supportiSuggeriti.length === 0) {
    supportiSuggeriti.push('Profilo standard (personalizzabile)');
  }

  return {
    esito: {
      completatoIl: new Date().toISOString(),
      punteggioLettura,
      punteggioCalcolo,
      tempoMedioRispostaSec,
      erroriOrtograficiRilevati,
      risposteCorrette,
      totaleDomande,
      supportiSuggeriti,
    },
    consigliaLettura,
    consigliaCalcolo,
    consigliaRighello,
    consigliaAudio,
    consigliaTolleranza,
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

export function OnboardingDsaModal() {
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

  const [fase, setFase] = useState<FaseOnboarding>('intro');
  const [indiceDomanda, setIndiceDomanda] = useState<number>(0);
  const [risposte, setRisposte] = useState<Record<string, RispostaRegistrata>>({});
  const [opzioneSelezionata, setOpzioneSelezionata] = useState<string>('');
  const [testoInput, setTestoInput] = useState<string>('');
  const [preferisceAudioIntro, setPreferisceAudioIntro] = useState<boolean>(
    configGlobale.sintesiVocaleAutomatica
  );
  const [audioUsatoNellaDomanda, setAudioUsatoNellaDomanda] = useState<boolean>(false);
  const [analisi, setAnalisi] = useState<AnalisiQuizOnboarding | null>(null);

  const [temaPreferito, setTemaPreferito] = useState<TemaDsa>(configGlobale.tema);
  const [difficoltaLettura, setDifficoltaLettura] = useState<boolean>(true);
  const [difficoltaCalcolo, setDifficoltaCalcolo] = useState<boolean>(true);
  const [attivaRighello, setAttivaRighello] = useState<boolean>(false);
  const [tolleranzaOrtografica, setTolleranzaOrtografica] = useState<boolean>(true);
  const [preferenzaAudio, setPreferenzaAudio] = useState<boolean>(
    configGlobale.sintesiVocaleAutomatica
  );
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

  const domandaCorrente = DOMANDE_ONBOARDING[indiceDomanda];
  const idLetturaCorrente = `onboarding-${domandaCorrente.id}`;
  const staLeggendoDomanda = testoInLetturaId === idLetturaCorrente;
  const percentualeAvanzamento = Math.round(
    ((indiceDomanda + 1) / DOMANDE_ONBOARDING.length) * 100
  );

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

  const avviaQuiz = () => {
    fermaLettura();
    setRisposte({});
    setAnalisi(null);
    setIndiceDomanda(0);
    setOpzioneSelezionata('');
    setTestoInput('');
    setAudioUsatoNellaDomanda(preferisceAudioIntro);
    setFase('quiz');
    inizioDomandaRef.current = Date.now();

    if (preferisceAudioIntro) {
      const primaDomanda = DOMANDE_ONBOARDING[0];
      leggiTesto(costruisciTestoLettura(primaDomanda), `onboarding-${primaDomanda.id}`);
    }
  };

  const saltaAlRiepilogoManuale = () => {
    fermaLettura();
    setAnalisi(null);
    setDifficoltaLettura(true);
    setDifficoltaCalcolo(true);
    setAttivaRighello(false);
    setTolleranzaOrtografica(true);
    setPreferenzaAudio(preferisceAudioIntro);
    setBordiAltoContrasto(configGlobale.bordiAltoContrasto);
    applicaAnteprimaLettura(true);
    setFase('riepilogo');
  };

  const ripetiQuiz = () => {
    fermaLettura();
    aggiornaOverrideLocale({
      dimensioneTesto: undefined,
      spaziaturaLettere: undefined,
      spaziaturaParole: undefined,
      interlinea: undefined,
      bordiAltoContrasto: undefined,
    });
    avviaQuiz();
  };

  const vaiADomanda = (
    nuovoIndice: number,
    mappaRisposte: Record<string, RispostaRegistrata>,
    leggiSeAutomatico: boolean
  ) => {
    fermaLettura();
    const target = DOMANDE_ONBOARDING[nuovoIndice];
    const salvata = mappaRisposte[target.id];
    setIndiceDomanda(nuovoIndice);
    setOpzioneSelezionata(target.tipo === 'multipla' ? (salvata?.valore ?? '') : '');
    setTestoInput(target.tipo === 'scritta' ? (salvata?.valore ?? '') : '');
    setAudioUsatoNellaDomanda(salvata?.haUsatoAudio ?? false);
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
    const tempoSec = Math.min(180, (precedente?.tempoSec ?? 0) + secondiPassati);

    let rispostaNuova: RispostaRegistrata;

    if (saltata) {
      rispostaNuova = {
        valore: '',
        corretta: false,
        erroreOrtografico: false,
        saltata: true,
        tempoSec,
        haUsatoAudio: Boolean(precedente?.haUsatoAudio || audioUsatoNellaDomanda),
      };
    } else if (domandaCorrente.tipo === 'multipla') {
      if (!opzioneSelezionata) return;
      rispostaNuova = {
        valore: opzioneSelezionata,
        corretta: opzioneSelezionata === domandaCorrente.rispostaCorretta,
        erroreOrtografico: false,
        saltata: false,
        tempoSec,
        haUsatoAudio: Boolean(precedente?.haUsatoAudio || audioUsatoNellaDomanda),
      };
    } else {
      const valorePulito = testoInput.trim();
      if (!valorePulito) return;
      const esitoScritto = valutaRispostaScritta(
        valorePulito,
        domandaCorrente.risposteAttese
      );
      rispostaNuova = {
        valore: valorePulito,
        corretta: esitoScritto.corretta,
        erroreOrtografico: esitoScritto.erroreOrtografico,
        saltata: false,
        tempoSec,
        haUsatoAudio: Boolean(precedente?.haUsatoAudio || audioUsatoNellaDomanda),
      };
    }

    const aggiornate: Record<string, RispostaRegistrata> = {
      ...risposte,
      [domandaCorrente.id]: rispostaNuova,
    };
    setRisposte(aggiornate);

    if (indiceDomanda < DOMANDE_ONBOARDING.length - 1) {
      vaiADomanda(indiceDomanda + 1, aggiornate, true);
      return;
    }

    fermaLettura();
    const esitoAnalisi = calcolaAnalisiQuiz(aggiornate, preferisceAudioIntro);
    setAnalisi(esitoAnalisi);
    setDifficoltaLettura(esitoAnalisi.consigliaLettura);
    setDifficoltaCalcolo(esitoAnalisi.consigliaCalcolo);
    setAttivaRighello(esitoAnalisi.consigliaRighello);
    setTolleranzaOrtografica(esitoAnalisi.consigliaTolleranza);
    setPreferenzaAudio(esitoAnalisi.consigliaAudio);
    applicaAnteprimaLettura(esitoAnalisi.consigliaLettura);
    setFase('riepilogo');
  };

  const gestisciSubmitDomanda = (evento: FormEvent) => {
    evento.preventDefault();
    registraEAvanza(false);
  };

  const salvaPreferenzeIniziali = (evento: FormEvent) => {
    evento.preventDefault();
    fermaLettura();
    applicaConfigurazioneIniziale({
      difficoltaLettura,
      difficoltaCalcolo,
      temaPreferito,
      attivaRighello,
      difficoltaOrtografia: (analisi?.esito.erroriOrtograficiRilevati ?? 0) > 0,
      tolleranzaOrtografica,
      preferenzaAudio,
      bordiAltoContrasto,
      dimensioneTesto: difficoltaLettura ? 18 : 16.5,
      spaziaturaLettere: difficoltaLettura ? 0.08 : 0.03,
      spaziaturaParole: difficoltaLettura ? 0.16 : 0.08,
      interlinea: difficoltaLettura ? 1.8 : 1.58,
      ...(analisi ? { esitoQuiz: analisi.esito } : {}),
    });
    completaOnboardingStudente();
  };

  const temaSelezionato =
    OPZIONI_TEMA.find((opzione) => opzione.id === temaPreferito) ?? OPZIONI_TEMA[0];

  const rispostaPronta =
    domandaCorrente.tipo === 'multipla'
      ? opzioneSelezionata.length > 0
      : testoInput.trim().length > 0;

  const badgeHeader =
    fase === 'intro'
      ? 'Mini quiz iniziale'
      : fase === 'quiz'
        ? `Domanda ${indiceDomanda + 1} di ${DOMANDE_ONBOARDING.length}`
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
              <strong>6 domande</strong> (circa 1–2 minuti): ci aiuta a suggerirti
              spaziatura, aiuti visivi e lettura vocale più comodi per te. Non è un
              test con voto e non è una diagnosi: potrai cambiare ogni impostazione
              in qualsiasi momento, sia dalle impostazioni del profilo sia localmente
              mentre svolgi un singolo quiz.
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <span className="value-pill">2 brevi letture</span>
            <span className="value-pill">2 calcoli quotidiani</span>
            <span className="value-pill">2 parole da scrivere</span>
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
              <span className="subject-tag">{domandaCorrente.etichettaArea}</span>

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
              aria-label={`Avanzamento: domanda ${indiceDomanda + 1} di ${DOMANDE_ONBOARDING.length}`}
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

          {domandaCorrente.brano && (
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
              {domandaCorrente.brano}
            </div>
          )}

          <QuestionBlock
            numero={indiceDomanda + 1}
            labelId={`onboarding-domanda-${domandaCorrente.id}`}
            domanda={domandaCorrente.domanda}
          >
            {domandaCorrente.tipo === 'multipla' ? (
              <div
                className="form-row-2"
                role="group"
                aria-labelledby={`onboarding-domanda-${domandaCorrente.id}`}
              >
                {domandaCorrente.opzioni.map((opzione) => (
                  <OptionCard
                    key={opzione}
                    attiva={opzioneSelezionata === opzione}
                    titolo={opzione}
                    onClick={() => setOpzioneSelezionata(opzione)}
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
                  {domandaCorrente.suggerimento}
                </label>
                <input
                  id={`input-${domandaCorrente.id}`}
                  type="text"
                  value={testoInput}
                  onChange={(evento) => setTestoInput(evento.target.value)}
                  placeholder={domandaCorrente.placeholder}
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
                {indiceDomanda < DOMANDE_ONBOARDING.length - 1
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
                  Risposte: {analisi.esito.risposteCorrette}/{analisi.esito.totaleDomande}
                </span>
                <span className="value-pill">
                  Lettura: {analisi.esito.punteggioLettura}%
                </span>
                <span className="value-pill">
                  Calcolo: {analisi.esito.punteggioCalcolo}%
                </span>
                <span className="value-pill">
                  Tempo medio: {analisi.esito.tempoMedioRispostaSec}s
                </span>
              </div>

              <div
                style={{
                  fontSize: '0.88rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.45,
                }}
              >
                <strong style={{ color: 'var(--text-primary)' }}>
                  Supporti suggeriti:{' '}
                </strong>
                {analisi.esito.supportiSuggeriti.join(' · ')}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gap: '10px' }}>
            <ToggleSupportoCard
              attiva={difficoltaLettura}
              titolo="Lettura facilitata"
              descrizione="Testo leggermente più grande (18px), spaziatura ampliata tra lettere e parole e interlinea 1.8."
              badgeConsigliato={Boolean(analisi?.consigliaLettura)}
              onToggle={() => {
                const prossimo = !difficoltaLettura;
                setDifficoltaLettura(prossimo);
                applicaAnteprimaLettura(prossimo);
              }}
            />
            <ToggleSupportoCard
              attiva={difficoltaCalcolo}
              titolo="Aiuti visivi di calcolo"
              descrizione="Mostra la linea dei numeri e i blocchi visivi negli esercizi matematici."
              badgeConsigliato={Boolean(analisi?.consigliaCalcolo)}
              onToggle={() => setDifficoltaCalcolo((prev) => !prev)}
            />
            <ToggleSupportoCard
              attiva={attivaRighello}
              titolo="Righello digitale"
              descrizione="Evidenzia la riga che stai leggendo per non perdere il segno nei testi lunghi."
              badgeConsigliato={Boolean(analisi?.consigliaRighello)}
              onToggle={() => setAttivaRighello((prev) => !prev)}
            />
            <ToggleSupportoCard
              attiva={tolleranzaOrtografica}
              titolo="Tolleranza ortografica"
              descrizione="Valorizza il significato delle risposte scritte senza penalizzare doppie o piccoli refusi."
              badgeConsigliato={(analisi?.esito.erroriOrtograficiRilevati ?? 0) > 0}
              onToggle={() => setTolleranzaOrtografica((prev) => !prev)}
            />
            <ToggleSupportoCard
              attiva={preferenzaAudio}
              titolo="Sintesi vocale automatica"
              descrizione="Legge ad alta voce le consegne e i testi di studio quando apri un esercizio."
              badgeConsigliato={Boolean(analisi?.consigliaAudio)}
              onToggle={() => setPreferenzaAudio((prev) => !prev)}
            />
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
            numero={7}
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