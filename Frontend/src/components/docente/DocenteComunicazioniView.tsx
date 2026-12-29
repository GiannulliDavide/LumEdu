import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { generaMateriaId, useDidattica } from '../../context/DidatticaContext';
import { didatticaApi } from '../../services/didatticaApi';
import { trovaContattoStudentePerNome } from '../../services/istitutiService';
import {
  generaAvvisoFamigliaConAI,
  generaSuggerimentiRipassoPrecompilati,
} from '../../utils/aiDidatticaGenerator';

export interface DocenteComunicazioniViewProps {
  materia: string;
}

function normalizza(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function DocenteComunicazioniView({ materia }: DocenteComunicazioniViewProps) {
  const {
    utente,
    istitutoAttivo,
    materieAttive,
    ottieniFamiliariStudente,
  } = useAuth();
  const {
    gruppiClasse,
    notifiche,
    tracciamentoErroriEsercizi,
    ottieniProgressoIndividuale,
    ottieniErroriStudente,
    inviaNotifica,
    inviaSuggerimentoRipasso,
  } = useDidattica();

  const docenteId = utente?.id ?? 'doc-1';
  const docenteNome = utente?.nome ?? 'Docente';
  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';

  const classiDocente = gruppiClasse.filter(
    (g) => g.istitutoId === istitutoId && (!g.docenteId || g.docenteId === docenteId)
  );
  const classePredefinita =
    classiDocente.find(
      (g) => (g.materiaId ?? generaMateriaId(g.materia)) === generaMateriaId(materia)
    ) ?? classiDocente[0];

  const [gruppoSelezionatoId, setGruppoSelezionatoId] = useState<string>(
    classePredefinita?.id ?? ''
  );
  const gruppoAttivo =
    classiDocente.find((g) => g.id === gruppoSelezionatoId) ?? classePredefinita ?? null;

  const materieDisponibili = Array.from(
    new Set([
      ...(materieAttive.length > 0 ? materieAttive : [materia]),
      ...classiDocente.map((g) => g.materia),
    ])
  );
  const [materiaComunicazione, setMateriaComunicazione] = useState<string>(
    gruppoAttivo?.materia ?? materia ?? materieDisponibili[0] ?? 'Scienze'
  );

  const studentiClasse =
    gruppoAttivo?.partecipanti && gruppoAttivo.partecipanti.length > 0
      ? gruppoAttivo.partecipanti
      : (gruppoAttivo?.studentiAbilitati ?? []).map((nome) => ({
          id: trovaContattoStudentePerNome(nome)?.id,
          nome,
          email: trovaContattoStudentePerNome(nome)?.email ?? '',
        }));

  const [studenteSelezionatoNome, setStudenteSelezionatoNome] = useState<string>(
    studentiClasse[0]?.nome ?? ''
  );

  const studenteAttivo =
    studentiClasse.find(
      (s) => normalizza(s.nome) === normalizza(studenteSelezionatoNome)
    ) ??
    studentiClasse[0] ??
    null;

  const contattoStudente = studenteAttivo
    ? trovaContattoStudentePerNome(studenteAttivo.nome)
    : undefined;
  const studenteIdEffettivo =
    studenteAttivo?.id ??
    contattoStudente?.id ??
    `stu-${normalizza(studenteAttivo?.nome ?? 'alunno').replace(/\s+/g, '-')}`;
  const studenteEmailEffettiva =
    studenteAttivo?.email || contattoStudente?.email || undefined;

  const familiariRegistrati = studenteAttivo
    ? ottieniFamiliariStudente(studenteIdEffettivo, studenteAttivo.nome)
    : [];

  const [familiareSelezionatoEmail, setFamiliareSelezionatoEmail] = useState<string>('');
  const [modalitaMessaggio, setModalitaMessaggio] = useState<'ai' | 'manuale'>('ai');
  const [titoloAvviso, setTitoloAvviso] = useState('');
  const [testoAvviso, setTestoAvviso] = useState('');
  const [varianteAvvisoAi, setVarianteAvvisoAi] = useState(0);
  const [generazioneAiInCorso, setGenerazioneAiInCorso] = useState(false);
  const [feedbackInvio, setFeedbackInvio] = useState<{
    testo: string;
    ok: boolean;
  } | null>(null);

  // Stato suggerimenti ripasso a fronte di segnalazione difficoltà
  const segnalazioniDifficolta = Object.values(tracciamentoErroriEsercizi)
    .filter((t) => {
      if (t.erroriConsecutivi <= 0) return false;
      if (t.docenteId && t.docenteId !== docenteId) return false;
      return true;
    })
    .sort((a, b) => b.erroriConsecutivi - a.erroriConsecutivi);

  const allertaNotifiche = notifiche.filter(
    (n) =>
      n.tipo === 'allerta_errori' &&
      n.destinatarioRuolo === 'docente' &&
      (!n.istitutoId || n.istitutoId === istitutoId)
  );

  const [chiaveSegnalazioneScelta, setChiaveSegnalazioneScelta] = useState<string>(
    segnalazioniDifficolta[0]?.chiave ?? ''
  );
  const segnalazioneAttiva =
    segnalazioniDifficolta.find((s) => s.chiave === chiaveSegnalazioneScelta) ??
    segnalazioniDifficolta[0] ??
    null;

  const [tipoSuggerimento, setTipoSuggerimento] = useState<'precompilato' | 'personalizzato'>(
    'precompilato'
  );
  const targetRipassoNome =
    segnalazioneAttiva?.studenteNome ?? studenteAttivo?.nome ?? 'Marco Rossi';
  const targetRipassoMateria =
    segnalazioneAttiva?.materia ?? gruppoAttivo?.materia ?? materia;
  const targetRipassoArgomento =
    segnalazioneAttiva?.quizTitolo ?? targetRipassoMateria;

  const opzioniPrecompilate = generaSuggerimentiRipassoPrecompilati({
    studenteNome: targetRipassoNome,
    materia: targetRipassoMateria,
    argomento: targetRipassoArgomento,
  });

  const [idPrecompilatoScelto, setIdPrecompilatoScelto] = useState<string>(
    opzioniPrecompilate[0]?.id ?? ''
  );
  const [notaPersonalizzata, setNotaPersonalizzata] = useState('');
  const [feedbackRipasso, setFeedbackRipasso] = useState<{
    testo: string;
    ok: boolean;
  } | null>(null);

  const handleSelezionaClasse = (gruppoId: string) => {
    setGruppoSelezionatoId(gruppoId);
    const nuovoGruppo = classiDocente.find((g) => g.id === gruppoId);
    if (nuovoGruppo?.materia) {
      setMateriaComunicazione(nuovoGruppo.materia);
    }
    const primoNome =
      nuovoGruppo?.partecipanti?.[0]?.nome ??
      nuovoGruppo?.studentiAbilitati[0] ??
      '';
    setStudenteSelezionatoNome(primoNome);
    setFamiliareSelezionatoEmail('');
    setFeedbackInvio(null);
  };

  const gestisciGeneraConAI = async () => {
    if (!studenteAttivo || !gruppoAttivo) return;
    const matClasse = materiaComunicazione || gruppoAttivo.materia;
    const prog = ottieniProgressoIndividuale({
      studenteId: studenteIdEffettivo,
      materia: matClasse,
    });
    const erroriStudente = ottieniErroriStudente(studenteAttivo.nome);
    const allertaSpecifica = segnalazioniDifficolta.find(
      (s) =>
        normalizza(s.studenteNome) === normalizza(studenteAttivo.nome) &&
        generaMateriaId(s.materia) === generaMateriaId(matClasse)
    );
    const erroriCount =
      allertaSpecifica?.erroriConsecutivi ?? erroriStudente[matClasse] ?? 0;
    const prossimoSeed = varianteAvvisoAi + 1;
    const precedente = testoAvviso;
    setVarianteAvvisoAi(prossimoSeed);
    setModalitaMessaggio('ai');
    setFeedbackInvio(null);
    setGenerazioneAiInCorso(true);

    try {
      const bozzaApi = await didatticaApi.generaAvvisoFamigliaAI({
        studente_nome: studenteAttivo.nome,
        materia: matClasse,
        classe_nome: gruppoAttivo.nome,
        errori_consecutivi: erroriCount,
        argomento_errore: allertaSpecifica?.quizTitolo,
        xp_materia: prog.puntiAttuali,
        quiz_completati: prog.quizCompletati,
        variante_seed: prossimoSeed,
        testo_precedente: precedente || undefined,
      });
      setTitoloAvviso(bozzaApi.titolo);
      setTestoAvviso(bozzaApi.messaggio);
    } catch {
      const bozzaAI = generaAvvisoFamigliaConAI({
        studenteNome: studenteAttivo.nome,
        materia: matClasse,
        classeNome: gruppoAttivo.nome,
        erroriConsecutivi: erroriCount,
        argomentoErrore: allertaSpecifica?.quizTitolo,
        xpMateria: prog.puntiAttuali,
        quizCompletati: prog.quizCompletati,
        varianteSeed: prossimoSeed,
        testoPrecedente: precedente || undefined,
      });
      setTitoloAvviso(bozzaAI.titolo);
      setTestoAvviso(bozzaAI.messaggio);
    } finally {
      setGenerazioneAiInCorso(false);
    }
  };

  const gestisciInviaComunicazione = (e: FormEvent) => {
    e.preventDefault();
    if (!studenteAttivo || !gruppoAttivo) {
      setFeedbackInvio({
        testo: 'Seleziona una classe e un alunno prima di inviare.',
        ok: false,
      });
      return;
    }

    const titolo = titoloAvviso.trim();
    const testo = testoAvviso.trim();
    const matInvio = materiaComunicazione.trim() || gruppoAttivo.materia;
    if (!matInvio) {
      setFeedbackInvio({
        testo: 'Seleziona la materia della comunicazione prima di inviare.',
        ok: false,
      });
      return;
    }
    if (!titolo || !testo) {
      setFeedbackInvio({
        testo: 'Compila titolo e messaggio (oppure premi "Genera avviso con AI").',
        ok: false,
      });
      return;
    }

    const destinatariEtichette =
      familiariRegistrati.length > 0
        ? familiariRegistrati.map((f) => `${f.nome} (${f.email})`)
        : undefined;

    inviaNotifica({
      tipo: 'comunicazione',
      titolo,
      messaggio: testo,
      destinatarioRuolo: 'famiglia',
      istitutoId,
      docenteId,
      docenteNome,
      studenteId: studenteIdEffettivo,
      studenteEmail: studenteEmailEffettiva,
      studenteRiferimento: studenteAttivo.nome,
      destinatariFamiglia: destinatariEtichette,
      classeId: gruppoAttivo.nome,
      materia: matInvio,
      materiaId: generaMateriaId(matInvio),
    });

    setTitoloAvviso('');
    setTestoAvviso('');
    setFeedbackInvio({
      testo:
        familiariRegistrati.length > 0
          ? `Comunicazione (${matInvio}) inviata e inoltrata a tutti i componenti famiglia registrati di ${studenteAttivo.nome} (${familiariRegistrati.length}/2).`
          : `Comunicazione (${matInvio}) registrata per la famiglia di ${studenteAttivo.nome} (sarà visibile non appena i familiari completeranno la registrazione).`,
      ok: true,
    });
  };

  const gestisciInviaSuggerimento = (e: FormEvent) => {
    e.preventDefault();
    setFeedbackRipasso(null);

    const nomeTarget = targetRipassoNome.trim();
    if (!nomeTarget) {
      setFeedbackRipasso({
        testo: 'Seleziona uno studente destinatario per il suggerimento di ripasso.',
        ok: false,
      });
      return;
    }

    const messaggioFinale =
      tipoSuggerimento === 'precompilato'
        ? (opzioniPrecompilate.find((o) => o.id === idPrecompilatoScelto)?.testo ??
          opzioniPrecompilate[0]?.testo ??
          '')
        : notaPersonalizzata.trim();

    if (!messaggioFinale) {
      setFeedbackRipasso({
        testo: 'Seleziona un suggerimento precompilato oppure scrivi una nota personalizzata.',
        ok: false,
      });
      return;
    }

    const contattoTarget = trovaContattoStudentePerNome(nomeTarget);
    const idTarget =
      segnalazioneAttiva?.studenteId ??
      contattoTarget?.id ??
      studenteIdEffettivo;
    const familiariTarget = ottieniFamiliariStudente(idTarget, nomeTarget);

    inviaSuggerimentoRipasso({
      studenteNome: nomeTarget,
      studenteId: idTarget,
      studenteEmail: contattoTarget?.email,
      classeId: segnalazioneAttiva?.classeId ?? gruppoAttivo?.nome,
      docenteId,
      docenteNome,
      destinatariFamiglia:
        familiariTarget.length > 0
          ? familiariTarget.map((f) => `${f.nome} (${f.email})`)
          : undefined,
      materia: targetRipassoMateria,
      titolo: `Suggerimento di ripasso in ${targetRipassoMateria}`,
      messaggio: messaggioFinale,
      istitutoId,
    });

    if (tipoSuggerimento === 'personalizzato') {
      setNotaPersonalizzata('');
    }
    setFeedbackRipasso({
      testo: `Suggerimento di ripasso inviato alla famiglia di ${nomeTarget} (inoltrato a ${
        familiariTarget.length > 0
          ? `tutti i ${familiariTarget.length} componenti registrati`
          : 'i profili associati allo studente'
      }).`,
      ok: true,
    });
  };

  const comunicazioniInviate = notifiche.filter(
    (n) =>
      n.destinatarioRuolo === 'famiglia' &&
      (n.tipo === 'comunicazione' ||
        n.tipo === 'suggerimento_ripasso' ||
        n.tipo === 'nuovo_materiale') &&
      (!n.istitutoId || n.istitutoId === istitutoId)
  );

  return (
    <div className="page-section">
      {/* 1. SELEZIONE CLASSE, ALUNNO, FAMILIARI (MAX 2) E INVIO AI / MANUALE */}
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '16px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
        }}
      >
        <div className="page-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'grid', gap: '6px', maxWidth: '700px' }}>
            <div>
              <span className="subject-tag">Docente · Comunicazioni Famiglie</span>
            </div>
            <h1 className="page-title">Comunicazioni con le Famiglie</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Seleziona una delle tue classi, scegli l&apos;alunno e visualizza i componenti
              della famiglia registrati (massimo <strong>2 componenti</strong> per alunno).
              Ogni comunicazione viene inoltrata a tutti i familiari collegati con richiesta di
              presa visione.
            </p>
          </div>
        </div>

        <div className="form-row-2" style={{ alignItems: 'start' }}>
          {/* LISTA GRUPPI DEL DOCENTE */}
          <div style={{ display: 'grid', gap: '8px' }}>
            <span className="dsa-label">1. I tuoi gruppi ({classiDocente.length})</span>
            {classiDocente.length === 0 ? (
              <div className="empty-bento">Nessun gruppo creato in questo istituto.</div>
            ) : (
              <div style={{ display: 'grid', gap: '6px' }}>
                {classiDocente.map((g) => {
                  const selezionata = gruppoAttivo?.id === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`btn btn-sm ${
                        selezionata ? 'btn-primary' : 'btn-outline'
                      }`}
                      onClick={() => handleSelezionaClasse(g.id)}
                      style={{
                        justifyContent: 'space-between',
                        width: '100%',
                        padding: '10px 12px',
                      }}
                    >
                      <span>
                        Gruppo <strong>{g.nome}</strong> · {g.materia}
                      </span>
                      <span className="mono-num">
                        {g.studentiAbilitati.length} alunni
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* LISTA ALUNNI DEL GRUPPO SELEZIONATO */}
          <div style={{ display: 'grid', gap: '8px' }}>
            <span className="dsa-label">
              2. Alunni del gruppo {gruppoAttivo?.nome ?? '—'}
            </span>
            {studentiClasse.length === 0 ? (
              <div className="empty-bento">Nessun alunno iscritto in questa classe.</div>
            ) : (
              <div style={{ display: 'grid', gap: '6px' }}>
                {studentiClasse.map((stud) => {
                  const attivo =
                    studenteAttivo &&
                    normalizza(stud.nome) === normalizza(studenteAttivo.nome);
                  const idCheck =
                    stud.id ??
                    trovaContattoStudentePerNome(stud.nome)?.id ??
                    `stu-${normalizza(stud.nome).replace(/\s+/g, '-')}`;
                  const famCount = ottieniFamiliariStudente(idCheck, stud.nome).length;
                  return (
                    <button
                      key={stud.email || stud.nome}
                      type="button"
                      className={`btn btn-sm ${attivo ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => {
                        setStudenteSelezionatoNome(stud.nome);
                        setFamiliareSelezionatoEmail('');
                        setFeedbackInvio(null);
                      }}
                      style={{
                        justifyContent: 'space-between',
                        width: '100%',
                        padding: '10px 12px',
                      }}
                    >
                      <span>{stud.nome}</span>
                      <span className="mono-num" style={{ fontSize: '0.78rem' }}>
                        {famCount}/2 familiari
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* COMPONENTI FAMIGLIA DELL'ALUNNO (MAX 2) */}
        {studenteAttivo && (
          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              display: 'grid',
              gap: '10px',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span className="dsa-label">
                3. Componenti famiglia registrati per {studenteAttivo.nome} (
                {familiariRegistrati.length}/2 max)
              </span>
            </div>

            {familiariRegistrati.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                Nessun familiare ancora registrato. Puoi comunque inviare l&apos;avviso:
                resterà visibile appena un genitore completerà la registrazione.
              </p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {familiariRegistrati.map((fam, idx) => {
                  const selezionato =
                    familiareSelezionatoEmail === fam.email ||
                    (!familiareSelezionatoEmail && idx === 0);
                  return (
                    <button
                      key={fam.email}
                      type="button"
                      className={`btn btn-sm ${
                        selezionato ? 'btn-primary' : 'btn-outline'
                      }`}
                      aria-pressed={selezionato}
                      onClick={() => setFamiliareSelezionatoEmail(fam.email)}
                    >
                      {fam.nome} ({fam.email})
                    </button>
                  );
                })}
              </div>
            )}

            <span className="card-meta">
              Nota: ogni avviso inviato per <strong>{studenteAttivo.nome}</strong> viene
              inoltrato automaticamente a <strong>tutti</strong> i componenti della famiglia
              registrati (massimo 2).
            </span>
          </div>
        )}

        {/* SCELTA AI VS MANUALE E FORM INVIO */}
        <form onSubmit={gestisciInviaComunicazione} style={{ display: 'grid', gap: '12px' }}>
          <label style={{ display: 'grid', gap: '6px', maxWidth: '320px' }}>
            <span className="card-meta" style={{ fontWeight: 700 }}>
              Materia della comunicazione *
            </span>
            <select
              className="form-select"
              required
              value={materiaComunicazione}
              onChange={(e) => setMateriaComunicazione(e.target.value)}
            >
              {materieDisponibili.map((mat) => (
                <option key={mat} value={mat}>
                  {mat}
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <span className="dsa-label">4. Modalità avviso:</span>
            <button
              type="button"
              className={`btn btn-sm ${
                modalitaMessaggio === 'ai' ? 'btn-primary' : 'btn-outline'
              }`}
              onClick={() => setModalitaMessaggio('ai')}
            >
              Generato automaticamente dall&apos;AI
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                modalitaMessaggio === 'manuale' ? 'btn-primary' : 'btn-outline'
              }`}
              onClick={() => setModalitaMessaggio('manuale')}
            >
              Scrivi manualmente
            </button>
            {modalitaMessaggio === 'ai' && (
              <button
                type="button"
                className="btn btn-sm btn-audio"
                disabled={generazioneAiInCorso}
                onClick={() => void gestisciGeneraConAI()}
              >
                {generazioneAiInCorso
                  ? 'Generazione in corso...'
                  : varianteAvvisoAi > 0
                    ? `Genera un altro avviso AI (${studenteAttivo?.nome ?? 'alunno'})`
                    : `Genera avviso AI per ${studenteAttivo?.nome ?? 'alunno'}`}
              </button>
            )}
          </div>

          <label style={{ display: 'grid', gap: '6px' }}>
            <span className="card-meta" style={{ fontWeight: 700 }}>
              Oggetto della comunicazione
            </span>
            <input
              type="text"
              className="form-input"
              placeholder="Es. Aggiornamento percorso di Scienze / Richiesta colloquio"
              value={titoloAvviso}
              onChange={(e) => setTitoloAvviso(e.target.value)}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px' }}>
            <span className="card-meta" style={{ fontWeight: 700 }}>
              Testo dell&apos;avviso per la famiglia
            </span>
            <textarea
              rows={3}
              className="form-input"
              style={{ resize: 'vertical' }}
              placeholder={
                modalitaMessaggio === 'ai'
                  ? 'Premi "Genera avviso AI" sopra per precompilare il testo, poi modificalo se necessario.'
                  : 'Scrivi qui il messaggio manuale rivolto ai componenti della famiglia...'
              }
              value={testoAvviso}
              onChange={(e) => setTestoAvviso(e.target.value)}
            />
          </label>

          <div>
            <button type="submit" className="btn btn-primary">
              Invia avviso a tutti i componenti famiglia registrati
            </button>
          </div>

          {feedbackInvio && (
            <div
              role={feedbackInvio.ok ? 'status' : 'alert'}
              className={`quiz-feedback ${feedbackInvio.ok ? 'correct' : 'wrong'}`}
              style={{ marginTop: 0 }}
            >
              {feedbackInvio.testo}
            </div>
          )}
        </form>
      </section>

      {/* 2. SEGNALAZIONI DI DIFFICOLTÀ & SUGGERIMENTO RIPASSO (PRECOMPILATO O PERSONALIZZATO) */}
      <section className="card" style={{ display: 'grid', gap: '16px' }}>
        <div style={{ display: 'grid', gap: '4px' }}>
          <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
            Segnalazioni di difficoltà &amp; Suggerimenti di ripasso alla Famiglia
          </h2>
          <p className="card-meta" style={{ margin: 0 }}>
            A fronte di una segnalazione di difficoltà (N errori consecutivi senza
            superamento), invia alla famiglia un suggerimento di ripasso precompilato oppure una
            nota testuale personalizzata.
          </p>
        </div>

        {(segnalazioniDifficolta.length > 0 || allertaNotifiche.length > 0) && (
          <div style={{ display: 'grid', gap: '8px' }}>
            <span className="dsa-label">
              Segnalazioni attive ({Math.max(segnalazioniDifficolta.length, allertaNotifiche.length)})
            </span>
            <div style={{ display: 'grid', gap: '8px' }}>
              {segnalazioniDifficolta.map((seg) => {
                const scelta = segnalazioneAttiva?.chiave === seg.chiave;
                return (
                  <button
                    key={seg.chiave}
                    type="button"
                    className={`btn btn-sm ${scelta ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setChiaveSegnalazioneScelta(seg.chiave)}
                    style={{
                      justifyContent: 'space-between',
                      width: '100%',
                      padding: '10px 12px',
                      textAlign: 'left',
                    }}
                  >
                    <span>
                      <strong>{seg.studenteNome}</strong> · {seg.materia} · Quiz &laquo;
                      {seg.quizTitolo}&raquo; (Domanda n° {seg.numeroDomanda})
                    </span>
                    <span className="mono-num">
                      {seg.erroriConsecutivi} errori consecutivi
                      {seg.notificaInviataPerSerie ? ' · Allerta' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={gestisciInviaSuggerimento} style={{ display: 'grid', gap: '12px' }}>
          <div className="inline-pill-muted" style={{ justifySelf: 'start' }}>
            Destinatario suggerimento: <strong>{targetRipassoNome}</strong> ({targetRipassoMateria})
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className={`btn btn-sm ${
                tipoSuggerimento === 'precompilato' ? 'btn-primary' : 'btn-outline'
              }`}
              onClick={() => setTipoSuggerimento('precompilato')}
            >
              Suggerimento precompilato
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                tipoSuggerimento === 'personalizzato' ? 'btn-primary' : 'btn-outline'
              }`}
              onClick={() => setTipoSuggerimento('personalizzato')}
            >
              Nota testuale personalizzata
            </button>
          </div>

          {tipoSuggerimento === 'precompilato' ? (
            <div style={{ display: 'grid', gap: '8px' }}>
              {opzioniPrecompilate.map((opz) => {
                const attivo =
                  (idPrecompilatoScelto || opzioniPrecompilate[0]?.id) === opz.id;
                return (
                  <label
                    key={opz.id}
                    style={{
                      display: 'grid',
                      gap: '4px',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: attivo
                        ? 'var(--accent-primary-soft)'
                        : 'var(--bg-primary)',
                      border: attivo
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-color)',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                      <input
                        type="radio"
                        name="suggerimento-precompilato"
                        checked={attivo}
                        onChange={() => setIdPrecompilatoScelto(opz.id)}
                      />
                      <span>{opz.etichetta}</span>
                    </span>
                    <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', paddingLeft: '22px' }}>
                      {opz.testo}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <textarea
              rows={3}
              className="form-input"
              style={{ resize: 'vertical' }}
              placeholder={`Scrivi una nota personalizzata di ripasso per la famiglia di ${targetRipassoNome}...`}
              value={notaPersonalizzata}
              onChange={(e) => setNotaPersonalizzata(e.target.value)}
            />
          )}

          <div>
            <button type="submit" className="btn btn-primary">
              Invia suggerimento di ripasso alla famiglia
            </button>
          </div>

          {feedbackRipasso && (
            <div
              role={feedbackRipasso.ok ? 'status' : 'alert'}
              className={`quiz-feedback ${feedbackRipasso.ok ? 'correct' : 'wrong'}`}
              style={{ marginTop: 0 }}
            >
              {feedbackRipasso.testo}
            </div>
          )}
        </form>
      </section>

      {/* 3. STORICO COMUNICAZIONI E PRESA VISIONE FAMIGLIA */}
      <section className="card" style={{ display: 'grid', gap: '12px' }}>
        <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
          Registro comunicazioni inviate e Presa Visione ({comunicazioniInviate.length})
        </h2>

        {comunicazioniInviate.length === 0 ? (
          <div className="empty-bento">Nessuna comunicazione inviata alle famiglie.</div>
        ) : (
          <div style={{ display: 'grid', gap: '8px' }}>
            {comunicazioniInviate.map((notifica) => (
              <article
                key={notifica.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-primary)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'grid', gap: '4px', flex: '1 1 280px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                    <span className="subject-tag">
                      {notifica.tipo === 'suggerimento_ripasso'
                        ? 'Suggerimento ripasso'
                        : 'Comunicazione'}
                    </span>
                    {notifica.studenteRiferimento && (
                      <span className="value-pill">{notifica.studenteRiferimento}</span>
                    )}
                    {notifica.materia && (
                      <span className="inline-pill-muted">{notifica.materia}</span>
                    )}
                  </div>
                  <strong>{notifica.titolo}</strong>
                  <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    {notifica.messaggio}
                  </span>
                  <span className="card-meta mono-num">Inviata: {notifica.dataOra}</span>
                </div>

                <div>
                  {notifica.presaVisioneDataOra ? (
                    <span className="inline-pill-ok mono-num">
                      Presa visione: {notifica.presaVisioneDataOra}
                    </span>
                  ) : (
                    <span className="inline-pill-warn">In attesa di presa visione</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
