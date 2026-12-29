import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { generaMateriaId, useDidattica } from '../../context/DidatticaContext';
import type {
  MaterialeDidattico,
  QuizDidattico,
  TabArchivioPrivato,
} from '../../types/models';
import {
  creaDestinatariIniziali,
  risolviClasseSingola,
  risolviIdsStudentiSelezionati,
  validaDestinatariPubblicazione,
} from '../../utils/destinatariPubblicazione';
import type { ValoreDestinatariPubblicazione } from '../../utils/destinatariPubblicazione';
import { SelettoreDestinatariPubblicazione } from './SelettoreDestinatariPubblicazione';
import { DocenteCreaMaterialeView } from './DocenteCreaMaterialeView';
import { DocenteCreaQuizView } from './DocenteCreaQuizView';

interface DocenteArchivioPrivatoViewProps {
  materieDocente: string[];
  materiaIniziale?: string;
  tabIniziale?: TabArchivioPrivato;
  materialeDaModificareId?: string;
  quizDaModificareId?: string;
}

type FiltroTipo = 'tutti' | 'materiali' | 'quiz';

export function DocenteArchivioPrivatoView({
  materieDocente,
  materiaIniziale,
  tabIniziale = 'miei',
  materialeDaModificareId,
  quizDaModificareId,
}: DocenteArchivioPrivatoViewProps) {
  const { utente, nomeUtente, istitutoAttivo } = useAuth();
  const {
    gruppiClasse,
    ottieniArchivioMaterialiDocente,
    ottieniArchivioQuizDocente,
    pubblicaDaArchivioPersonale,
    applicaSemplificazioneAMateriale,
    eliminaMateriale,
    pubblicaQuizDaBozza,
    modificaQuiz,
    eliminaQuiz,
  } = useDidattica();

  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';
  const docenteId = utente?.id ?? 'doc-1';

  const listaMaterie =
    materieDocente.length > 0 ? materieDocente : ['Scienze', 'Matematica'];

  const [tabAttivo, setTabAttivo] = useState<TabArchivioPrivato>(tabIniziale);
  const [materiaCreazione, setMateriaCreazione] = useState<string>(
    materiaIniziale && listaMaterie.includes(materiaIniziale)
      ? materiaIniziale
      : listaMaterie[0]
  );
  const [matModId, setMatModId] = useState<string | undefined>(
    materialeDaModificareId
  );
  const [quizModId, setQuizModId] = useState<string | undefined>(
    quizDaModificareId
  );

  const [filtroMateria, setFiltroMateria] = useState<string>('tutte');
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('tutti');
  const [ricerca, setRicerca] = useState('');

  const [itemInPubblicazioneKey, setItemInPubblicazioneKey] = useState<
    string | null
  >(null);
  const [destinatariMap, setDestinatariMap] = useState<
    Record<string, ValoreDestinatariPubblicazione>
  >({});
  const [consigliaMap, setConsigliaMap] = useState<Record<string, boolean>>({});
  const [confermaEliminaKey, setConfermaEliminaKey] = useState<string | null>(
    null
  );
  const [errorePubblicazione, setErrorePubblicazione] = useState('');
  const [feedback, setFeedback] = useState('');

  const tutteBozzeMateriali = ottieniArchivioMaterialiDocente({
    istitutoId,
    docenteId,
  });
  const tutteBozzeQuiz = ottieniArchivioQuizDocente({
    istitutoId,
    docenteId,
  });

  const mieiMateriali = tutteBozzeMateriali.filter(
    (m) => m.origine !== 'archivio_pubblico'
  );
  const salvatiMateriali = tutteBozzeMateriali.filter(
    (m) => m.origine === 'archivio_pubblico'
  );
  const mieiQuiz = tutteBozzeQuiz.filter(
    (q) => q.origine !== 'archivio_pubblico'
  );
  const salvatiQuiz = tutteBozzeQuiz.filter(
    (q) => q.origine === 'archivio_pubblico'
  );

  const contaMiei = mieiMateriali.length + mieiQuiz.length;
  const contaSalvati = salvatiMateriali.length + salvatiQuiz.length;

  const gruppiDocente = gruppiClasse.filter(
    (g) =>
      g.istitutoId === istitutoId && (!g.docenteId || g.docenteId === docenteId)
  );

  const ottieniGruppiMateria = (materia: string) => {
    const matId = generaMateriaId(materia);
    return gruppiDocente.filter(
      (g) => (g.materiaId ?? generaMateriaId(g.materia)) === matId
    );
  };

  const queryNorm = ricerca.trim().toLowerCase();

  const materialiCorrenti = (
    tabAttivo === 'salvati' ? salvatiMateriali : mieiMateriali
  ).filter((m) => {
    if (filtroTipo === 'quiz') return false;
    if (
      filtroMateria !== 'tutte' &&
      generaMateriaId(m.materia) !== generaMateriaId(filtroMateria)
    ) {
      return false;
    }
    if (!queryNorm) return true;
    return `${m.titolo} ${m.materia} ${m.contenuto}`
      .toLowerCase()
      .includes(queryNorm);
  });

  const quizCorrenti = (
    tabAttivo === 'salvati' ? salvatiQuiz : mieiQuiz
  ).filter((q) => {
    if (filtroTipo === 'materiali') return false;
    if (
      filtroMateria !== 'tutte' &&
      generaMateriaId(q.materia) !== generaMateriaId(filtroMateria)
    ) {
      return false;
    }
    if (!queryNorm) return true;
    return `${q.titolo} ${q.materia} ${q.argomento ?? ''}`
      .toLowerCase()
      .includes(queryNorm);
  });

  const materiePresenti = Array.from(
    new Set([
      ...listaMaterie,
      ...tutteBozzeMateriali.map((m) => m.materia),
      ...tutteBozzeQuiz.map((q) => q.materia),
    ])
  ).sort((a, b) => a.localeCompare(b, 'it'));

  const apriPannelloPubblica = (
    key: string,
    materia: string,
    isSalvato: boolean,
    isCompitoInClasse = false
  ) => {
    setErrorePubblicazione('');
    setFeedback('');
    if (itemInPubblicazioneKey === key) {
      setItemInPubblicazioneKey(null);
      return;
    }
    const gruppiMat = ottieniGruppiMateria(materia);
    setDestinatariMap((prev) => ({
      ...prev,
      [key]:
        prev[key] ??
        creaDestinatariIniziali(gruppiMat, {
          condividiArchivio: !isCompitoInClasse && !isSalvato,
        }),
    }));
    setConsigliaMap((prev) => ({
      ...prev,
      [key]: prev[key] ?? isSalvato,
    }));
    setItemInPubblicazioneKey(key);
  };

  const gestisciPubblicaMateriale = (
    mat: MaterialeDidattico,
    isSalvato: boolean
  ) => {
    const key = `mat-${mat.id}`;
    const gruppiMat = ottieniGruppiMateria(mat.materia);
    const dest = destinatariMap[key] ?? creaDestinatariIniziali(gruppiMat);
    const err = validaDestinatariPubblicazione(dest, gruppiMat);
    if (err) {
      setErrorePubblicazione(err);
      return;
    }
    const classeSingolaEff = risolviClasseSingola(dest.classeSingola, gruppiMat);
    const inviaConsigliato = isSalvato ? Boolean(consigliaMap[key] ?? true) : false;

    pubblicaDaArchivioPersonale(mat.id, {
      visibilita: dest.visibilita,
      destinatarioSpecifica:
        dest.visibilita === 'singola_classe' ? classeSingolaEff : undefined,
      classiDestinatarie:
        dest.visibilita === 'piu_classi' ? dest.classiMultiple : undefined,
      destinatariStudenti:
        dest.visibilita === 'alunni_specifici' ||
        dest.visibilita === 'singolo_studente'
          ? dest.studentiSelezionati
          : undefined,
      destinatariStudentiIds:
        dest.visibilita === 'alunni_specifici' ||
        dest.visibilita === 'singolo_studente'
          ? risolviIdsStudentiSelezionati(dest.studentiSelezionati, gruppiMat)
          : undefined,
      pubblico:
        dest.visibilita === 'solo_archivio_pubblico'
          ? true
          : dest.condividiArchivioPubblico,
      consigliatoDalDocente: inviaConsigliato,
      notificaInfo: { docenteNome: nomeUtente, istitutoId },
    });

    setItemInPubblicazioneKey(null);
    setErrorePubblicazione('');
    setFeedback(
      inviaConsigliato
        ? `Materiale "${mat.titolo}" inviato come consigliato nelle Lezioni e conservato nel tuo Archivio privato!`
        : `Materiale "${mat.titolo}" pubblicato nelle Lezioni degli studenti e conservato nel tuo Archivio privato!`
    );
  };

  const gestisciPubblicaQuiz = (quiz: QuizDidattico, isSalvato: boolean) => {
    const key = `qz-${quiz.id}`;
    const gruppiMat = ottieniGruppiMateria(quiz.materia);
    const dest =
      destinatariMap[key] ??
      creaDestinatariIniziali(gruppiMat, {
        condividiArchivio: !quiz.isCompitoInClasse && !isSalvato,
      });
    const err = validaDestinatariPubblicazione(dest, gruppiMat);
    if (err) {
      setErrorePubblicazione(err);
      return;
    }
    const classeSingolaEff = risolviClasseSingola(dest.classeSingola, gruppiMat);
    const inviaConsigliato = isSalvato ? Boolean(consigliaMap[key] ?? true) : false;

    pubblicaQuizDaBozza(quiz.id, {
      visibilita: dest.visibilita,
      classeId: dest.visibilita === 'singola_classe' ? classeSingolaEff : undefined,
      destinatarioSpecifica:
        dest.visibilita === 'singola_classe' ? classeSingolaEff : undefined,
      classiDestinatarie:
        dest.visibilita === 'piu_classi' ? dest.classiMultiple : undefined,
      destinatariStudenti:
        dest.visibilita === 'alunni_specifici' ||
        dest.visibilita === 'singolo_studente'
          ? dest.studentiSelezionati
          : undefined,
      destinatariStudentiIds:
        dest.visibilita === 'alunni_specifici' ||
        dest.visibilita === 'singolo_studente'
          ? risolviIdsStudentiSelezionati(dest.studentiSelezionati, gruppiMat)
          : undefined,
      pubblico:
        dest.visibilita === 'solo_archivio_pubblico'
          ? true
          : dest.condividiArchivioPubblico,
      consigliatoDalDocente: inviaConsigliato,
      docenteNome: nomeUtente,
    });

    setItemInPubblicazioneKey(null);
    setErrorePubblicazione('');
    setFeedback(
      inviaConsigliato
        ? `Quiz "${quiz.titolo}" inviato come consigliato e conservato nel tuo Archivio privato!`
        : `Quiz "${quiz.titolo}" pubblicato agli studenti e conservato nel tuo Archivio privato!`
    );
  };

  const barraNavigazioneArchivio = (
    <section
      className="card"
      style={{
        display: 'grid',
        gap: '14px',
        backgroundImage:
          'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
      }}
    >
      <div className="page-header" style={{ alignItems: 'flex-start' }}>
        <div style={{ display: 'grid', gap: '6px', maxWidth: '720px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              alignItems: 'center',
            }}
          >
            <span className="subject-tag">Docente · Area personale</span>
            <span className="value-pill">Tutte le materie</span>
          </div>
          <h1 className="page-title">Archivio privato</h1>
          <p
            style={{
              margin: 0,
              color: 'var(--text-secondary)',
              fontSize: '0.95rem',
            }}
          >
            Inserisci qui quiz e materiali specificando la materia. Da questo
            archivio puoi pubblicarli a un gruppo, a un singolo studente o
            nell&apos;Archivio Pubblico. Nella scheda{' '}
            <strong>Salvati dall&apos;Archivio Pubblico</strong> trovi le risorse
            salvate, pronte anche per essere inviate come consigliate.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button
            type="button"
            className={`btn btn-sm ${
              tabAttivo === 'crea_materiale' ? 'btn-primary' : 'btn-outline'
            }`}
            onClick={() => {
              setMatModId(undefined);
              setTabAttivo('crea_materiale');
            }}
          >
            + Nuovo materiale
          </button>
          <button
            type="button"
            className={`btn btn-sm ${
              tabAttivo === 'crea_quiz' ? 'btn-primary' : 'btn-outline'
            }`}
            onClick={() => {
              setQuizModId(undefined);
              setTabAttivo('crea_quiz');
            }}
          >
            + Nuovo quiz
          </button>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Sezioni archivio privato"
        style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tabAttivo === 'miei'}
          className={`btn btn-sm ${
            tabAttivo === 'miei' ? 'btn-primary' : 'btn-outline'
          }`}
          style={{ borderRadius: '999px', padding: '6px 14px' }}
          onClick={() => {
            setTabAttivo('miei');
            setItemInPubblicazioneKey(null);
          }}
        >
          I miei materiali e quiz ({contaMiei})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tabAttivo === 'salvati'}
          className={`btn btn-sm ${
            tabAttivo === 'salvati' ? 'btn-primary' : 'btn-outline'
          }`}
          style={{ borderRadius: '999px', padding: '6px 14px' }}
          onClick={() => {
            setTabAttivo('salvati');
            setItemInPubblicazioneKey(null);
          }}
        >
          Salvati dall&apos;Archivio Pubblico ({contaSalvati})
        </button>
      </div>
    </section>
  );

  // ==================== VISTA CREA / MODIFICA MATERIALE ====================
  if (tabAttivo === 'crea_materiale') {
    return (
      <div className="page-section">
        {barraNavigazioneArchivio}

        <section className="card" style={{ display: 'grid', gap: '10px' }}>
          <label
            htmlFor="arch-priv-materia-mat"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              alignItems: 'center',
            }}
          >
            <strong className="dsa-label">Materia del materiale:</strong>
            <select
              id="arch-priv-materia-mat"
              className="form-select"
              style={{ maxWidth: '280px' }}
              value={materiaCreazione}
              onChange={(e) => setMateriaCreazione(e.target.value)}
            >
              {listaMaterie.map((mat) => (
                <option key={mat} value={mat}>
                  {mat}
                </option>
              ))}
            </select>
          </label>
        </section>

        <DocenteCreaMaterialeView
          key={matModId ?? `arch-new-mat-${materiaCreazione}`}
          materia={materiaCreazione}
          materialeIdIniziale={matModId}
          onApriBozze={() => {
            setMatModId(undefined);
            setTabAttivo('miei');
          }}
        />
      </div>
    );
  }

  // ==================== VISTA CREA / MODIFICA QUIZ ====================
  if (tabAttivo === 'crea_quiz') {
    return (
      <div className="page-section">
        {barraNavigazioneArchivio}

        <section className="card" style={{ display: 'grid', gap: '10px' }}>
          <label
            htmlFor="arch-priv-materia-quiz"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              alignItems: 'center',
            }}
          >
            <strong className="dsa-label">Materia del quiz:</strong>
            <select
              id="arch-priv-materia-quiz"
              className="form-select"
              style={{ maxWidth: '280px' }}
              value={materiaCreazione}
              onChange={(e) => setMateriaCreazione(e.target.value)}
            >
              {listaMaterie.map((mat) => (
                <option key={mat} value={mat}>
                  {mat}
                </option>
              ))}
            </select>
          </label>
        </section>

        <DocenteCreaQuizView
          key={quizModId ?? `arch-new-qz-${materiaCreazione}`}
          materia={materiaCreazione}
          quizIdIniziale={quizModId}
          onApriBozze={() => {
            setQuizModId(undefined);
            setTabAttivo('miei');
          }}
        />
      </div>
    );
  }

  // ==================== LISTE: MIEI / SALVATI ====================
  const isTabSalvati = tabAttivo === 'salvati';
  const totaleVisualizzato = materialiCorrenti.length + quizCorrenti.length;

  return (
    <div className="page-section">
      {barraNavigazioneArchivio}

      <section className="card" style={{ display: 'grid', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {(
              [
                { id: 'tutti', label: 'Tutti' },
                { id: 'materiali', label: 'Materiali' },
                { id: 'quiz', label: 'Quiz' },
              ] as const
            ).map((opz) => (
              <button
                key={opz.id}
                type="button"
                aria-pressed={filtroTipo === opz.id}
                className={`btn btn-sm ${
                  filtroTipo === opz.id ? 'btn-primary' : 'btn-outline'
                }`}
                style={{ borderRadius: '999px' }}
                onClick={() => setFiltroTipo(opz.id)}
              >
                {opz.label}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              alignItems: 'center',
              flex: '1 1 320px',
              justifyContent: 'flex-end',
            }}
          >
            <select
              aria-label="Filtra per materia"
              className="form-select"
              style={{ maxWidth: '220px' }}
              value={filtroMateria}
              onChange={(e) => setFiltroMateria(e.target.value)}
            >
              <option value="tutte">Tutte le materie</option>
              {materiePresenti.map((mat) => (
                <option key={mat} value={mat}>
                  {mat}
                </option>
              ))}
            </select>

            <input
              type="search"
              className="form-input"
              style={{ maxWidth: '260px' }}
              placeholder="Cerca titolo o argomento..."
              value={ricerca}
              onChange={(e) => setRicerca(e.target.value)}
            />
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className="quiz-feedback correct"
            style={{ marginTop: 0 }}
          >
            {feedback}
          </div>
        )}
      </section>

      {totaleVisualizzato === 0 ? (
        <section className="card">
          <div className="empty-bento" style={{ textAlign: 'center' }}>
            {isTabSalvati
              ? 'Non hai ancora salvato quiz o materiali dall’Archivio Pubblico. Apri "Archivio pubblico" per salvarne alcuni.'
              : 'Nessun materiale o quiz privato trovato. Usa "+ Nuovo materiale" o "+ Nuovo quiz" per crearne uno.'}
          </div>
        </section>
      ) : (
        <div style={{ display: 'grid', gap: '14px' }}>
          {materialiCorrenti.map((mat) => {
            const key = `mat-${mat.id}`;
            const aperto = itemInPubblicazioneKey === key;
            const gruppiMat = ottieniGruppiMateria(mat.materia);
            const destVal =
              destinatariMap[key] ?? creaDestinatariIniziali(gruppiMat);
            const inviaConsigliato = Boolean(consigliaMap[key] ?? isTabSalvati);

            return (
              <article
                key={key}
                className="card"
                style={{
                  display: 'grid',
                  gap: '10px',
                  border: aperto
                    ? '2px solid var(--accent-primary)'
                    : undefined,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: '8px',
                    alignItems: 'center',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      alignItems: 'center',
                    }}
                  >
                    <span className="subject-tag">Materiale</span>
                    <span className="value-pill">{mat.materia}</span>
                    {isTabSalvati ? (
                      <span className="inline-pill-muted">
                        Salvato dall’Archivio Pubblico
                      </span>
                    ) : mat.isBozza ? (
                      <span className="inline-pill-muted">Bozza / Privato</span>
                    ) : (
                      <span className="inline-pill-ok">Pubblicato nelle Lezioni</span>
                    )}
                    {!mat.isBozza && mat.pubblico && (
                      <span className="inline-pill-ok">Archivio Pubblico</span>
                    )}
                  </div>
                  {mat.dataAggiornamento && (
                    <span className="card-meta mono-code">
                      {mat.dataAggiornamento}
                    </span>
                  )}
                </div>

                <h2 style={{ margin: 0, fontSize: '1.14rem' }}>{mat.titolo}</h2>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                  {mat.contenutoSemplificato ?? mat.contenuto}
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() =>
                      apriPannelloPubblica(key, mat.materia, isTabSalvati)
                    }
                  >
                    {aperto
                      ? 'Chiudi opzioni'
                      : isTabSalvati
                        ? 'Pubblica / Invia come consigliato...'
                        : 'Pubblica...'}
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      setMateriaCreazione(mat.materia);
                      setMatModId(mat.id);
                      setTabAttivo('crea_materiale');
                    }}
                  >
                    Modifica
                  </button>

                  {!mat.contenutoSemplificato && (
                    <button
                      type="button"
                      className="btn btn-sm btn-audio"
                      onClick={() => {
                        applicaSemplificazioneAMateriale(mat.id);
                        setFeedback(
                          `Semplificazione IA applicata a "${mat.titolo}".`
                        );
                      }}
                    >
                      Semplifica con IA
                    </button>
                  )}

                  {confermaEliminaKey === key ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => {
                          eliminaMateriale(mat.id);
                          setConfermaEliminaKey(null);
                          setFeedback(`Materiale "${mat.titolo}" rimosso.`);
                        }}
                      >
                        Conferma
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setConfermaEliminaKey(null)}
                      >
                        Annulla
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => setConfermaEliminaKey(key)}
                    >
                      Elimina
                    </button>
                  )}
                </div>

                {aperto && (
                  <div
                    style={{
                      display: 'grid',
                      gap: '10px',
                      paddingTop: '10px',
                      borderTop: '1px solid var(--border-color)',
                    }}
                  >
                    {isTabSalvati && (
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '10px 12px',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--accent-primary-soft)',
                          cursor: 'pointer',
                          fontWeight: 600,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={inviaConsigliato}
                          onChange={(e) =>
                            setConsigliaMap((prev) => ({
                              ...prev,
                              [key]: e.target.checked,
                            }))
                          }
                        />
                        <span>
                          Invia questo materiale come <strong>Consigliato</strong> ai
                          miei studenti
                        </span>
                      </label>
                    )}

                    <SelettoreDestinatariPubblicazione
                      idPrefisso={`arch-priv-${key}`}
                      materia={mat.materia}
                      gruppiMateria={gruppiMat}
                      valore={destVal}
                      onChange={(nuovo) => {
                        setErrorePubblicazione('');
                        setDestinatariMap((prev) => ({
                          ...prev,
                          [key]: nuovo,
                        }));
                      }}
                    />

                    {errorePubblicazione && (
                      <div
                        role="alert"
                        className="quiz-feedback wrong"
                        style={{ marginTop: 0 }}
                      >
                        {errorePubblicazione}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        gap: '8px',
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setItemInPubblicazioneKey(null)}
                      >
                        Annulla
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() =>
                          gestisciPubblicaMateriale(mat, isTabSalvati)
                        }
                      >
                        {isTabSalvati && inviaConsigliato
                          ? 'Invia come consigliato'
                          : 'Conferma pubblicazione'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}

          {quizCorrenti.map((quiz) => {
            const key = `qz-${quiz.id}`;
            const aperto = itemInPubblicazioneKey === key;
            const gruppiMat = ottieniGruppiMateria(quiz.materia);
            const destVal =
              destinatariMap[key] ??
              creaDestinatariIniziali(gruppiMat, {
                condividiArchivio: !quiz.isCompitoInClasse && !isTabSalvati,
              });
            const inviaConsigliato = Boolean(consigliaMap[key] ?? isTabSalvati);

            return (
              <article
                key={key}
                className="card"
                style={{
                  display: 'grid',
                  gap: '10px',
                  border: aperto
                    ? '2px solid var(--accent-primary)'
                    : undefined,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '8px',
                    alignItems: 'center',
                  }}
                >
                  <span className="subject-tag">Quiz</span>
                  <span className="value-pill">{quiz.materia}</span>
                  {isTabSalvati ? (
                    <span className="inline-pill-muted">
                      Salvato dall’Archivio Pubblico
                    </span>
                  ) : quiz.isBozza ? (
                    <span className="inline-pill-muted">Bozza / Privato</span>
                  ) : (
                    <span className="inline-pill-ok">Pubblicato in classe</span>
                  )}
                  {!quiz.isBozza && quiz.pubblico && (
                    <span className="inline-pill-ok">Archivio Pubblico</span>
                  )}
                  {quiz.isCompitoInClasse && (
                    <span className="inline-pill-warn">Compito in classe</span>
                  )}
                  <span className="value-pill mono-num">
                    {quiz.domande.length} domande
                  </span>
                </div>

                <h2 style={{ margin: 0, fontSize: '1.14rem' }}>{quiz.titolo}</h2>
                <span className="card-meta">
                  Argomento: {quiz.argomento ?? quiz.titolo}
                </span>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() =>
                      apriPannelloPubblica(
                        key,
                        quiz.materia,
                        isTabSalvati,
                        quiz.isCompitoInClasse
                      )
                    }
                  >
                    {aperto
                      ? 'Chiudi opzioni'
                      : isTabSalvati
                        ? 'Pubblica / Invia come consigliato...'
                        : 'Pubblica...'}
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      setMateriaCreazione(quiz.materia);
                      setQuizModId(quiz.id);
                      setTabAttivo('crea_quiz');
                    }}
                  >
                    Revisiona / Modifica
                  </button>

                  {!isTabSalvati && !quiz.isCompitoInClasse && (
                    <button
                      type="button"
                      className={`btn btn-sm ${quiz.pubblico ? 'btn-soft' : 'btn-outline'}`}
                      onClick={() => {
                        const prossimoPub = !quiz.pubblico;
                        modificaQuiz(quiz.id, {
                          isBozza: prossimoPub ? false : quiz.isBozza,
                          pubblicato: prossimoPub ? true : quiz.pubblicato,
                          pubblico: prossimoPub,
                          visibilita: prossimoPub
                            ? 'solo_archivio_pubblico'
                            : quiz.visibilita,
                        });
                        setFeedback(
                          prossimoPub
                            ? `Quiz "${quiz.titolo}" reso pubblico nell'Archivio Pubblico!`
                            : `Quiz "${quiz.titolo}" impostato come privato.`
                        );
                      }}
                    >
                      {quiz.pubblico ? 'Rendi privato' : 'Rendi pubblico'}
                    </button>
                  )}

                  {confermaEliminaKey === key ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => {
                          eliminaQuiz(quiz.id);
                          setConfermaEliminaKey(null);
                          setFeedback(`Quiz "${quiz.titolo}" rimosso.`);
                        }}
                      >
                        Conferma
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setConfermaEliminaKey(null)}
                      >
                        Annulla
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => setConfermaEliminaKey(key)}
                    >
                      Elimina
                    </button>
                  )}
                </div>

                {aperto && (
                  <div
                    style={{
                      display: 'grid',
                      gap: '10px',
                      paddingTop: '10px',
                      borderTop: '1px solid var(--border-color)',
                    }}
                  >
                    {isTabSalvati && (
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '10px 12px',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--accent-primary-soft)',
                          cursor: 'pointer',
                          fontWeight: 600,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={inviaConsigliato}
                          onChange={(e) =>
                            setConsigliaMap((prev) => ({
                              ...prev,
                              [key]: e.target.checked,
                            }))
                          }
                        />
                        <span>
                          Invia questo quiz come <strong>Consigliato</strong> ai
                          miei studenti
                        </span>
                      </label>
                    )}

                    <SelettoreDestinatariPubblicazione
                      idPrefisso={`arch-priv-${key}`}
                      materia={quiz.materia}
                      gruppiMateria={gruppiMat}
                      valore={destVal}
                      nascondiArchivioPubblicoSeCompito={quiz.isCompitoInClasse}
                      onChange={(nuovo) => {
                        setErrorePubblicazione('');
                        setDestinatariMap((prev) => ({
                          ...prev,
                          [key]: nuovo,
                        }));
                      }}
                    />

                    {errorePubblicazione && (
                      <div
                        role="alert"
                        className="quiz-feedback wrong"
                        style={{ marginTop: 0 }}
                      >
                        {errorePubblicazione}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        gap: '8px',
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setItemInPubblicazioneKey(null)}
                      >
                        Annulla
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => gestisciPubblicaQuiz(quiz, isTabSalvati)}
                      >
                        {isTabSalvati && inviaConsigliato
                          ? 'Invia come consigliato'
                          : 'Conferma pubblicazione'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
