import type { DomandaQuiz } from '../types/models';

export interface MaterialeGeneratoAI {
  titolo: string;
  contenuto: string;
  contenutoSemplificato: string;
  paroleChiave: string[];
}

export interface QuizGeneratoAI {
  titolo: string;
  argomento: string;
  domande: DomandaQuiz[];
}

const STOPWORDS_PROMPT = new Set([
  'crea',
  'genera',
  'prepara',
  'scrivi',
  'scheda',
  'lezione',
  'materiale',
  'didattico',
  'didattica',
  'quiz',
  'verifica',
  'compito',
  'classe',
  'studenti',
  'alunni',
  'dsa',
  'semplice',
  'semplificata',
  'semplificato',
  'domande',
  'domanda',
  'risposte',
  'breve',
  'livello',
  'base',
  'sulla',
  'sullo',
  'sulle',
  'sugli',
  'della',
  'dello',
  'delle',
  'degli',
  'nella',
  'nello',
  'nelle',
  'con',
  'per',
  'una',
  'uno',
  'dei',
  'del',
  'dal',
  'alla',
  'alle',
  'anche',
  'come',
  'chiuse',
  'aperte',
  'numeriche',
]);

function estraiConcettiDaPrompt(prompt: string, materia: string): string[] {
  const puliti = prompt
    .replace(/[.,;:!?()«»"’']/g, ' ')
    .split(/\s+/)
    .map((p) => p.trim())
    .filter((p) => {
      if (p.length < 4) return false;
      const norm = p.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return !STOPWORDS_PROMPT.has(norm);
    });

  const unici: string[] = [];
  const visti = new Set<string>();
  for (const parola of puliti) {
    const lower = parola.toLowerCase();
    if (!visti.has(lower)) {
      visti.add(lower);
      unici.push(parola.charAt(0).toUpperCase() + parola.slice(1));
    }
  }

  if (unici.length === 0) {
    return [materia, 'Concetto chiave', 'Esempio guidato'];
  }
  return unici.slice(0, 5);
}

function ricavaArgomentoPrincipale(prompt: string, materia: string): string {
  const pulito = prompt
    .replace(
      /^(crea|genera|prepara|scrivi)\s+(un|una|il|la|dei|delle)?\s*(scheda|lezione|materiale|quiz|compito|verifica)?\s*(dsa)?\s*(su|sul|sulla|sullo|sulle|sugli|di|per)?\s*/i,
      ''
    )
    .trim();

  if (!pulito) return `${materia} — Unità guidata`;
  const primaParte = pulito.split(/[,.;:]/)[0].trim();
  if (!primaParte) return `${materia} — Unità guidata`;
  const tronca = primaParte.length > 64 ? `${primaParte.slice(0, 61)}...` : primaParte;
  return tronca.charAt(0).toUpperCase() + tronca.slice(1);
}

/**
 * Genera in automatico titolo, testo completo, versione semplificata DSA e parole chiave
 * a partire dal prompt del docente. Struttura predisposta per l'integrazione con endpoint LLM.
 */
export function generaMaterialeDaPromptAI(params: {
  prompt: string;
  materia: string;
}): MaterialeGeneratoAI {
  const argomento = ricavaArgomentoPrincipale(params.prompt, params.materia);
  const concetti = estraiConcettiDaPrompt(params.prompt, params.materia);
  const concetto1 = concetti[0] ?? params.materia;
  const concetto2 = concetti[1] ?? 'schema visivo';
  const concetto3 = concetti[2] ?? 'esempio pratico';

  const titolo = `${argomento} — Scheda Guidata (${params.materia})`;

  const contenuto = [
    `In questa lezione di ${params.materia} affrontiamo l’argomento "${argomento}", concentrandoci sugli elementi fondamentali necessari per comprenderne la struttura e le applicazioni principali.`,
    `Il punto di partenza è il concetto di ${concetto1.toLowerCase()}, che permette di collegare in modo ordinato ${concetto2.toLowerCase()} e ${concetto3.toLowerCase()} senza sovraccaricare la memoria di lavoro.`,
    `Per consolidare lo studio, individua sempre prima la parola chiave principale del paragrafo, verifica gli esempi guidati e usa gli strumenti di lettura vocale per riascoltare i passaggi più densi.`,
  ].join(' ');

  const contenutoSemplificato = [
    `1. Idea centrale: ${argomento} riguarda il ruolo di ${concetto1.toLowerCase()} in ${params.materia}.`,
    `2. Collegamenti chiave: osserva come interagiscono ${concetto2.toLowerCase()} e ${concetto3.toLowerCase()}.`,
    `3. Metodo rapido: leggi una frase alla volta, evidenzia le parole chiave e ripeti ad alta voce con un esempio concreto.`,
  ].join('\n');

  return {
    titolo,
    contenuto,
    contenutoSemplificato,
    paroleChiave: concetti.slice(0, 4),
  };
}

/**
 * Genera automaticamente un set di domande quiz strutturato (chiuse, numeriche se pertinenti, aperte)
 * a partire dal prompt testuale del docente.
 */
export function generaQuizDaPromptAI(params: {
  prompt: string;
  materia: string;
  numeroDomande?: number;
  isMateriaLinguistica?: boolean;
}): QuizGeneratoAI {
  const argomento = ricavaArgomentoPrincipale(params.prompt, params.materia);
  const concetti = estraiConcettiDaPrompt(params.prompt, params.materia);
  const principale = concetti[0] ?? params.materia;
  const secondario = concetti[1] ?? 'esempio guidato';
  const totale = Math.max(2, Math.min(6, params.numeroDomande ?? 3));
  const ts = Date.now();
  const isStem = /matemat|fisic|chimic|inform|econom|calcol|equazion|numer|scienz/i.test(
    `${params.materia} ${params.prompt}`
  );
  const tolleranza = !params.isMateriaLinguistica;

  const candidate: DomandaQuiz[] = [
    {
      id: `q-ai-${ts}-1`,
      materia: params.materia,
      tipo: 'chiusa',
      sottotipoChiusa: 'scelta_multipla',
      testo: `Nell’argomento "${argomento}", qual è il concetto chiave principale da individuare per primo?`,
      opzioni: [
        principale,
        'Un dettaglio secondario non collegato al tema',
        'Una regola valida solo in un’altra disciplina',
      ],
      indiceCorretto: 0,
      puntiMax: 10,
      spiegazione: `Partire da "${principale}" aiuta a organizzare subito la mappa mentale di ${argomento}.`,
      tolleranzaOrtografica: false,
    },
    {
      id: `q-ai-${ts}-2`,
      materia: params.materia,
      tipo: 'chiusa',
      sottotipoChiusa: 'risposta_breve',
      testo: `Scrivi il termine chiave legato a "${argomento}" che si collega direttamente a ${secondario.toLowerCase()}:`,
      rispostaAttesa: principale,
      puntiMax: 10,
      spiegazione: `Il termine chiave atteso è "${principale}".`,
      tolleranzaOrtografica: tolleranza,
    },
    isStem
      ? {
          id: `q-ai-${ts}-3`,
          materia: params.materia,
          tipo: 'numerica',
          testo: `Esercizio di applicazione su ${argomento}: se un modello richiede 2 passaggi da 5 unità ciascuno, qual è il valore totale?`,
          valoreNumerico: 10,
          puntiMax: 10,
          spiegazione: 'Moltiplicando 2 passaggi per 5 unità si ottiene 10.',
          tolleranzaOrtografica: false,
        }
      : {
          id: `q-ai-${ts}-3`,
          materia: params.materia,
          tipo: 'chiusa',
          sottotipoChiusa: 'scelta_multipla',
          testo: `Quale strategia rende più efficace lo studio di "${argomento}"?`,
          opzioni: [
            `Collegare ${principale.toLowerCase()} a ${secondario.toLowerCase()} con parole chiave`,
            'Memorizzare frasi scollegate senza comprendere il significato',
            'Saltare la lettura degli esempi guidati',
          ],
          indiceCorretto: 0,
          puntiMax: 10,
          spiegazione: 'Collegare i concetti chiave con esempi favorisce la comprensione profonda.',
          tolleranzaOrtografica: false,
        },
    {
      id: `q-ai-${ts}-4`,
      materia: params.materia,
      tipo: 'aperta',
      testo: `Spiega con parole tue un concetto fondamentale di "${argomento}" facendo riferimento a ${principale.toLowerCase()}.`,
      rispostaAttesa: `${principale} collegato a ${secondario.toLowerCase()}`,
      puntiMax: 15,
      spiegazione: `Una buona spiegazione mette in relazione chiara ${principale.toLowerCase()} e ${secondario.toLowerCase()}.`,
      tolleranzaOrtografica: tolleranza,
    },
    {
      id: `q-ai-${ts}-5`,
      materia: params.materia,
      tipo: 'chiusa',
      sottotipoChiusa: 'scelta_multipla',
      testo: `Quale elemento completa in modo coerente lo schema di "${argomento}"?`,
      opzioni: [
        secondario,
        'Un concetto estraneo alla materia',
        'Nessuno degli elementi analizzati',
      ],
      indiceCorretto: 0,
      puntiMax: 10,
      spiegazione: `"${secondario}" fa parte dei concetti essenziali dell’argomento.`,
      tolleranzaOrtografica: false,
    },
    {
      id: `q-ai-${ts}-6`,
      materia: params.materia,
      tipo: 'aperta',
      testo: `Scrivi un breve esempio pratico in cui applichi quanto studiato su "${argomento}".`,
      rispostaAttesa: `Esempio applicativo su ${argomento}`,
      puntiMax: 15,
      spiegazione: 'Collegare la teoria a un esempio concreto consolida il ricordo.',
      tolleranzaOrtografica: tolleranza,
    },
  ];

  return {
    titolo: `Quiz su ${argomento}`,
    argomento,
    domande: candidate.slice(0, totale),
  };
}

export interface SuggerimentoRipassoPrecompilato {
  id: string;
  etichetta: string;
  testo: string;
}

/**
 * Genera automaticamente un avviso personalizzato per i componenti della famiglia
 * a partire dall'andamento e dagli eventuali errori rilevati dello studente.
 */
export function generaAvvisoFamigliaConAI(params: {
  studenteNome: string;
  materia: string;
  classeNome: string;
  erroriConsecutivi?: number;
  argomentoErrore?: string;
  xpMateria?: number;
  quizCompletati?: number;
  varianteSeed?: number;
  testoPrecedente?: string;
}): { titolo: string; messaggio: string } {
  const nomeBreve = params.studenteNome.trim() || 'lo studente';
  const materia = params.materia.trim();
  const errori = params.erroriConsecutivi ?? 0;
  const seed = params.varianteSeed ?? 0;

  let varianti: Array<{ titolo: string; messaggio: string }>;

  if (errori > 0) {
    const rifArgomento = params.argomentoErrore
      ? ` sull'argomento "${params.argomentoErrore}"`
      : '';
    varianti = [
      {
        titolo: `Supporto mirato in ${materia} per ${nomeBreve}`,
        messaggio: `Gentile Famiglia di ${nomeBreve} (Classe ${params.classeNome}), nelle attività recenti di ${materia}${rifArgomento} sono emersi ${errori} errori consecutivi sullo stesso esercizio. Consigliamo un breve ripasso guidato utilizzando la sintesi vocale TTS e la scheda semplificata.`,
      },
      {
        titolo: `Piccolo ripasso consigliato — ${materia} (${params.classeNome})`,
        messaggio: `Buongiorno, scriviamo alla famiglia di ${nomeBreve} riguardo a ${materia}${rifArgomento}. Dopo ${errori} tentativi da consolidare, suggeriamo 10 minuti di ripasso sereno senza fretta attivando il righello di lettura digitale.`,
      },
      {
        titolo: `Consolidamento guidato in ${materia}`,
        messaggio: `Cari genitori di ${nomeBreve} (${params.classeNome}), vorremmo condividere un feedback costruttivo su ${materia}${rifArgomento} (${errori} passaggi errati consecutivi). Rivedere le spiegazioni passo dopo passo aiuterà a superare subito l'incertezza.`,
      },
    ];
  } else if ((params.quizCompletati ?? 0) > 0) {
    varianti = [
      {
        titolo: `Andamento positivo in ${materia} (${nomeBreve})`,
        messaggio: `Gentile Famiglia di ${nomeBreve} (Classe ${params.classeNome}), segnaliamo con piacere la partecipazione costante alle attività di ${materia} (${params.quizCompletati} quiz svolti, ${params.xpMateria ?? 0} punti maturati).`,
      },
      {
        titolo: `Ottimi progressi in ${materia}!`,
        messaggio: `Buongiorno! Vi aggiorniamo con soddisfazione sui risultati di ${nomeBreve} in ${materia} (${params.classeNome}): ${params.xpMateria ?? 0} punti in ${params.quizCompletati} prove completate. Complimenti per l'impegno!`,
      },
      {
        titolo: `Feedback incoraggiante dal docente di ${materia}`,
        messaggio: `Cari genitori di ${nomeBreve}, in ${materia} (${params.classeNome}) si nota un ottimo ritmo di lavoro (${params.quizCompletati} quiz completati, ${params.xpMateria ?? 0} punti). Continuate così!`,
      },
    ];
  } else {
    varianti = [
      {
        titolo: `Promemoria attività di ${materia} — Classe ${params.classeNome}`,
        messaggio: `Gentile Famiglia di ${nomeBreve}, ricordiamo che nella sezione Materiale e Quiz di ${materia} sono disponibili nuove schede inclusive e attività guidate DSA da rivedere insieme a casa.`,
      },
      {
        titolo: `Nuovi contenuti pronti in ${materia}`,
        messaggio: `Buongiorno alla famiglia di ${nomeBreve} (${params.classeNome}): su LumEdu sono disponibili le nuove risorse di ${materia} ad alta leggibilità. La sintesi vocale può rendere il primo ripasso ancora più semplice.`,
      },
      {
        titolo: `Avvio percorso guidato — ${materia}`,
        messaggio: `Cari genitori di ${nomeBreve}, vi invitiamo ad accompagnare lo studente nelle prime esercitazioni di ${materia} (Classe ${params.classeNome}), pensate per un apprendimento graduale e senza ansia.`,
      },
    ];
  }

  let idx = Math.abs(seed) % varianti.length;
  if (
    params.testoPrecedente &&
    varianti[idx].messaggio.trim() === params.testoPrecedente.trim()
  ) {
    idx = (idx + 1) % varianti.length;
  }
  return varianti[idx];
}

/**
 * Propone suggerimenti di ripasso precompilati per la famiglia a fronte di una segnalazione di difficoltà.
 */
export function generaSuggerimentiRipassoPrecompilati(params: {
  studenteNome: string;
  materia: string;
  argomento?: string;
}): SuggerimentoRipassoPrecompilato[] {
  const arg = params.argomento?.trim() || params.materia;
  const nome = params.studenteNome.trim() || 'lo studente';
  return [
    {
      id: 'pre-scheda-tts',
      etichetta: 'Scheda semplificata + sintesi vocale',
      testo: `Consigliamo a ${nome} di riascoltare con la sintesi vocale (TTS) la scheda semplificata di ${params.materia} su "${arg}", soffermandosi sulle parole chiave prima di ripetere l'esercizio.`,
    },
    {
      id: 'pre-archivio-ripasso',
      etichetta: 'Allenamento guidato in Archivio Pubblico',
      testo: `Suggeriamo un breve ripasso libero di 10 minuti su "${arg}" tramite i quiz di allenamento in ${params.materia} attivando righello di lettura o mappa concettuale.`,
    },
    {
      id: 'pre-pausa-step',
      etichetta: 'Divisione in micro-passaggi senza pressione',
      testo: `Per superare la difficoltà riscontrata in "${arg}" (${params.materia}), proponiamo di svolgere un solo quesito alla volta leggendo la spiegazione guidata dopo la verifica.`,
    },
  ];
}
