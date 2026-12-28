import type {
  ConversazioneApi,
  DomandaApi,
  GruppoApi,
  MaterialeApi,
  MessaggioApi,
  NotificaApi,
  QuizApi,
  TentativoApi,
} from './didatticaApi';
import type {
  DomandaQuiz,
  GruppoClasse,
  MaterialeDidattico,
  MessaggioChat,
  NotificaDidattica,
  QuizDidattico,
  RuoloUtente,
  TentativoQuiz,
  TipoDomanda,
  TipoNotifica,
} from '../types/models';
import type { StanzaChatDidattica } from '../context/DidatticaContext';

function generaSlugMateria(nome: string): string {
  return nome
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-');
}

export function mapGruppoApi(g: GruppoApi): GruppoClasse {
  const nomi = g.studenti.map((s) => s.nome);
  return {
    id: String(g.id),
    istitutoId: String(g.istituto_id),
    nome: g.nome,
    materia: g.materia_nome,
    materiaId: generaSlugMateria(g.materia_nome),
    isLinguistica: g.is_linguistica,
    docenteId: String(g.docente_id),
    docenteNome: g.docente_nome,
    studentiAbilitati: nomi,
    studentiDsa: nomi,
    partecipanti: g.studenti.map((s) => ({
      id: String(s.id),
      nome: s.nome,
      email: s.email,
    })),
    sogliaPuntiCooperativa: g.soglia_punti_cooperativa,
  };
}

export function formattaOrarioMessaggio(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  const oggi = new Date();
  const stessoGiorno =
    data.getFullYear() === oggi.getFullYear() &&
    data.getMonth() === oggi.getMonth() &&
    data.getDate() === oggi.getDate();
  const ora = data.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  if (stessoGiorno) return ora;
  const giorno = data.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
  return `${giorno} ${ora}`;
}

export function mapMaterialeApi(
  m: MaterialeApi,
  istitutoFallback: string,
  utenteCorrenteId?: string
): MaterialeDidattico {
  const visibilita =
    m.studenti_ids.length > 0
      ? 'singolo_studente'
      : m.gruppi_ids.length > 0
        ? 'singola_classe'
        : m.is_pubblico
          ? 'solo_archivio_pubblico'
          : 'tutte_classi_materia';

  return {
    id: String(m.id),
    istitutoId: istitutoFallback,
    autoreId: String(m.autore_id),
    autoreNome: m.autore_nome,
    materia: m.materia_nome,
    materiaId: generaSlugMateria(m.materia_nome),
    classeId: m.gruppi_nomi[0],
    origine: 'docente',
    titolo: m.titolo,
    contenuto: m.contenuto,
    contenutoSemplificato: m.contenuto_semplificato ?? undefined,
    paroleChiave: m.parole_chiave ?? [],
    visibilita,
    destinatarioSpecifica: m.gruppi_nomi[0] ?? m.studenti_nomi[0],
    classiDestinatarie: m.gruppi_nomi,
    destinatariStudenti: m.studenti_nomi,
    destinatariStudentiIds: m.studenti_ids.map(String),
    pubblico: m.is_pubblico,
    isBozza: m.is_bozza,
    dataAggiornamento: m.aggiornato_il,
    consigliatoDalDocente: m.consigliato,
    consigliatoDaDocenteId: m.consigliato ? String(m.autore_id) : undefined,
    consigliatoDaDocenteNome: m.consigliato ? m.autore_nome : undefined,
    likes: m.num_like,
    piaciutoDaMe: m.piaciuto_da_me,
    piaciutiDaUtenti: m.piaciuto_da_me && utenteCorrenteId ? [utenteCorrenteId] : [],
  };
}

export function mapDomandaApi(d: DomandaApi, materiaNome: string): DomandaQuiz {
  const tipo: TipoDomanda =
    d.tipo === 'numerica'
      ? 'numerica'
      : d.tipo === 'risposta_multipla'
        ? 'chiusa'
        : 'aperta';
  const indiceCorretto =
    tipo === 'chiusa' && d.opzioni && d.soluzione
      ? Math.max(
          0,
          d.opzioni.findIndex(
            (opt) => opt.trim().toLowerCase() === d.soluzione!.trim().toLowerCase()
          )
        )
      : undefined;

  return {
    id: String(d.id),
    materia: materiaNome,
    tipo,
    sottotipoChiusa: tipo === 'chiusa' ? 'scelta_multipla' : undefined,
    testo: d.domanda,
    opzioni: d.opzioni ?? undefined,
    indiceCorretto,
    rispostaAttesa: d.soluzione ?? undefined,
    valoreNumerico:
      tipo === 'numerica' && d.soluzione !== null && d.soluzione !== undefined
        ? Number(String(d.soluzione).replace(',', '.'))
        : undefined,
    puntiMax: d.punti_max,
    spiegazione: d.spiegazione ?? '',
    tolleranzaOrtografica: d.tolleranza_ortografica,
  };
}

export function mapQuizApi(
  q: QuizApi,
  istitutoFallback: string,
  utenteCorrenteId?: string
): QuizDidattico {
  return {
    id: String(q.id),
    istitutoId: istitutoFallback,
    classeId: q.gruppi_nomi[0],
    materia: q.materia_nome,
    materiaId: generaSlugMateria(q.materia_nome),
    docenteId: String(q.id_docente),
    docenteNome: q.docente_nome,
    isMateriaLinguistica: q.is_materia_linguistica,
    titolo: q.titolo,
    argomento: q.argomento ?? undefined,
    origine: 'docente',
    isBozza: q.is_bozza,
    visibilita: q.gruppi_nomi.length > 0 ? 'singola_classe' : 'solo_archivio_pubblico',
    classiDestinatarie: q.gruppi_nomi,
    pubblico: q.is_pubblico,
    pubblicato: !q.is_bozza,
    consigliatoDalDocente: Boolean(q.is_consigliato),
    isConsigliato: Boolean(q.is_consigliato),
    isAssegnatoClasse: Boolean(q.is_assegnato_classe),
    gruppiAssegnatiIds: (q.gruppi_assegnati_ids ?? []).map(String),
    statoStudente: q.stato_studente ?? undefined,
    isCompitoInClasse: q.is_compito_in_classe,
    accumuloPuntiRipetizione: q.accumulo_punti_ripetizione,
    sogliaErroriAllerta: q.soglia_errori_allerta,
    dataPubblicazione: q.aggiornato_il,
    likes: q.num_like,
    piaciutoDaMe: q.piaciuto_da_me,
    piaciutiDaUtenti: q.piaciuto_da_me && utenteCorrenteId ? [utenteCorrenteId] : [],
    domande: q.domande.map((d) => mapDomandaApi(d, q.materia_nome)),
  };
}

export function mapTentativoApi(t: TentativoApi): TentativoQuiz {
  const statoMapped: TentativoQuiz['stato'] =
    t.stato === 'revisionato_docente' ? 'revisionato_docente' : 'inviato_in_attesa';

  const risposteMapped = (t.dettaglio_risposte ?? []).map((det) => {
    const tipoMapped: TipoDomanda =
      det.tipo === 'numerica'
        ? 'numerica'
        : det.tipo === 'risposta_multipla'
          ? 'chiusa'
          : 'aperta';
    return {
      domandaId: String(det.domanda_id),
      tipo: tipoMapped,
      testoRisposta: det.risposta_studente,
      esitoAutomatico: det.esito,
      punteggioMax: det.punti_max,
      punteggioAutomatico: det.punteggio_auto ?? undefined,
      punteggioFinale:
        t.stato === 'revisionato_docente' && det.punteggio_auto !== null
          ? det.punteggio_auto
          : undefined,
      statoValutazione:
        t.stato === 'revisionato_docente'
          ? ('revisionata_docente' as const)
          : tipoMapped === 'aperta'
            ? ('in_attesa_docente' as const)
            : ('provvisoria_automatica' as const),
      avvisoOrtografico: det.avviso_ortografico ?? undefined,
      grafiaCorrettaSuggerita: det.grafia_corretta ?? undefined,
      soluzioneCorretta: det.soluzione_corretta ?? undefined,
      spiegazioneBase: det.spiegazione ?? undefined,
      spiegazioneSbloccata: false,
    };
  });

  return {
    id: String(t.id),
    quizId: String(t.id_quiz),
    materia: t.materia_nome,
    materiaId: generaSlugMateria(t.materia_nome),
    studenteId: String(t.id_studente),
    studenteNome: t.studente_nome,
    numeroTentativo: t.numero_tentativo,
    isRipasso: t.numero_tentativo > 1,
    conteggiaNelPercorso: t.conteggia_nel_percorso,
    inviatoAlDocente: true,
    dataInvio: t.data_invio,
    stato: statoMapped,
    risposte: risposteMapped,
    punteggioAutoChiuse: t.punteggio_auto ?? 0,
    punteggioDocenteTotale: t.punteggio_finale ?? undefined,
    punteggioMassimoTotale: t.punteggio_massimo,
    puntiAssegnati: t.punti_xp,
    dataRevisioneDocente: t.data_revisione_docente ?? undefined,
  };
}

export function mapConversazioneToStanza(
  c: ConversazioneApi,
  istitutoFallback: string
): StanzaChatDidattica {
  return {
    id: String(c.id),
    istitutoId: istitutoFallback,
    classe: c.gruppo_nome,
    materia: c.materia_nome,
    materiaId: generaSlugMateria(c.materia_nome),
    docenteId: String(c.id_docente),
    docenteNome: c.docente_nome,
    nomeStanza: c.gruppo_nome,
    studentiAbilitati: c.studente_nome ? [c.studente_nome] : [],
  };
}

export function mapMessaggioApi(
  m: MessaggioApi,
  conv: ConversazioneApi,
  istitutoFallback: string
): MessaggioChat {
  const orario = formattaOrarioMessaggio(m.orario);
  const ruolo: RuoloUtente =
    m.mittente_ruolo === 'docente' ? 'docente' : 'studente';
  return {
    id: String(m.id),
    stanzaId: String(m.id_conversazione),
    istitutoId: istitutoFallback,
    tipoCanale: conv.tipo === 'privata' ? 'privato' : 'classe',
    classeId: conv.gruppo_nome,
    materiaId: generaSlugMateria(conv.materia_nome),
    materia: conv.materia_nome,
    mittenteId: String(m.id_utente),
    destinatarioId:
      conv.tipo === 'privata'
        ? String(
            m.id_utente === conv.id_docente
              ? (conv.id_studente ?? '')
              : conv.id_docente
          )
        : undefined,
    destinatarioNome:
      conv.tipo === 'privata'
        ? m.id_utente === conv.id_docente
          ? (conv.studente_nome ?? undefined)
          : conv.docente_nome
        : undefined,
    autore: m.mittente_nome,
    ruolo,
    testo: m.testo,
    orario,
    timestamp: m.orario,
  };
}

export function mapNotificaApi(n: NotificaApi, istitutoFallback: string): NotificaDidattica {
  let tipo: TipoNotifica = 'comunicazione';
  if (n.tipo === 'allerta_errori') tipo = 'allerta_errori';
  else if (n.tipo === 'suggerimento_ripasso') tipo = 'suggerimento_ripasso';
  else if (
    n.tipo === 'nuovo_badge' ||
    n.tipo === 'percorso_quiz' ||
    n.tipo === 'strumenti_compensativi'
  ) {
    tipo = 'traguardo_raggiunto';
  }

  return {
    id: String(n.id),
    tipo,
    eventoFamiglia:
      n.tipo === 'nuovo_badge' ||
      n.tipo === 'percorso_quiz' ||
      n.tipo === 'strumenti_compensativi'
        ? n.tipo
        : undefined,
    titolo: n.titolo ?? 'Comunicazione',
    messaggio: n.testo,
    destinatarioRuolo: n.id_famiglia ? 'famiglia' : n.tipo === 'allerta_errori' ? 'docente' : 'studente',
    letta: n.letta,
    dataOra: n.orario,
    presaVisioneDataOra: n.presa_visione_at ?? undefined,
    istitutoId: istitutoFallback,
    studenteRiferimento: n.studente_nome,
    docenteId: n.id_docente !== null ? String(n.id_docente) : undefined,
    docenteNome: n.docente_nome ?? undefined,
    studenteId: String(n.id_studente),
    materia: n.materia_nome ?? undefined,
    materiaId: n.materia_nome ? generaSlugMateria(n.materia_nome) : undefined,
  };
}
