import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { generaMateriaId, useDidattica } from '../../context/DidatticaContext';
import { SelettoreDestinatariPubblicazione } from './SelettoreDestinatariPubblicazione';
import {
  creaDestinatariIniziali,
  risolviClasseSingola,
  risolviIdsStudentiSelezionati,
  validaDestinatariPubblicazione,
} from '../../utils/destinatariPubblicazione';
import type { ValoreDestinatariPubblicazione } from '../../utils/destinatariPubblicazione';

interface DocenteBozzeViewProps {
  materia: string;
  tipo: 'materiali' | 'quiz';
  onModificaMateriale?: (materialeId: string) => void;
  onModificaQuiz?: (quizId: string) => void;
  onApriCrea?: () => void;
}

export function DocenteBozzeView({
  materia,
  tipo,
  onModificaMateriale,
  onModificaQuiz,
  onApriCrea,
}: DocenteBozzeViewProps) {
  const { utente, nomeUtente, istitutoAttivo } = useAuth();
  const {
    gruppiClasse,
    ottieniBozzeMaterialiDocente,
    ottieniBozzeQuizDocente,
    pubblicaDaArchivioPersonale,
    applicaSemplificazioneAMateriale,
    eliminaMateriale,
    pubblicaQuizDaBozza,
    eliminaQuiz,
  } = useDidattica();

  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';
  const docenteId = utente?.id ?? 'doc-1';
  const matIdTarget = generaMateriaId(materia);

  const gruppiMateria = gruppiClasse.filter(
    (g) =>
      g.istitutoId === istitutoId &&
      (g.materiaId ?? generaMateriaId(g.materia)) === matIdTarget &&
      (!g.docenteId || g.docenteId === docenteId)
  );

  const bozzeMateriali = ottieniBozzeMaterialiDocente({
    istitutoId,
    materia,
    docenteId,
  });
  const bozzeQuiz = ottieniBozzeQuizDocente({
    istitutoId,
    materia,
    docenteId,
  });

  const [itemInPubblicazioneId, setItemInPubblicazioneId] = useState<string | null>(null);
  const [destinatariMap, setDestinatariMap] = useState<
    Record<string, ValoreDestinatariPubblicazione>
  >({});
  const [confermaEliminaId, setConfermaEliminaId] = useState<string | null>(null);
  const [errorePubblicazione, setErrorePubblicazione] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');

  const apriPannelloPubblica = (id: string, isCompitoInClasse = false) => {
    setErrorePubblicazione('');
    setFeedback('');
    if (itemInPubblicazioneId === id) {
      setItemInPubblicazioneId(null);
      return;
    }
    setDestinatariMap((prev) => ({
      ...prev,
      [id]:
        prev[id] ??
        creaDestinatariIniziali(gruppiMateria, {
          condividiArchivio: !isCompitoInClasse,
        }),
    }));
    setItemInPubblicazioneId(id);
  };

  const gestisciPubblicaMateriale = (materialeId: string, titolo: string) => {
    const dest =
      destinatariMap[materialeId] ?? creaDestinatariIniziali(gruppiMateria);
    const err = validaDestinatariPubblicazione(dest, gruppiMateria);
    if (err) {
      setErrorePubblicazione(err);
      return;
    }
    const classeSingolaEff = risolviClasseSingola(dest.classeSingola, gruppiMateria);

    pubblicaDaArchivioPersonale(materialeId, {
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
          ? risolviIdsStudentiSelezionati(dest.studentiSelezionati, gruppiMateria)
          : undefined,
      pubblico:
        dest.visibilita === 'solo_archivio_pubblico'
          ? true
          : dest.condividiArchivioPubblico,
      notificaInfo: { docenteNome: nomeUtente, istitutoId },
    });

    setItemInPubblicazioneId(null);
    setErrorePubblicazione('');
    setFeedback(`Materiale "${titolo}" pubblicato correttamente.`);
  };

  const gestisciPubblicaQuiz = (quizId: string, titolo: string) => {
    const dest = destinatariMap[quizId] ?? creaDestinatariIniziali(gruppiMateria);
    const err = validaDestinatariPubblicazione(dest, gruppiMateria);
    if (err) {
      setErrorePubblicazione(err);
      return;
    }
    const classeSingolaEff = risolviClasseSingola(dest.classeSingola, gruppiMateria);

    pubblicaQuizDaBozza(quizId, {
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
          ? risolviIdsStudentiSelezionati(dest.studentiSelezionati, gruppiMateria)
          : undefined,
      pubblico:
        dest.visibilita === 'solo_archivio_pubblico'
          ? true
          : dest.condividiArchivioPubblico,
      docenteNome: nomeUtente,
    });

    setItemInPubblicazioneId(null);
    setErrorePubblicazione('');
    setFeedback(`Quiz "${titolo}" pubblicato correttamente.`);
  };

  const listaCount =
    tipo === 'materiali' ? bozzeMateriali.length : bozzeQuiz.length;

  return (
    <div className="page-section">
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '12px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
        }}
      >
        <div className="page-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'grid', gap: '6px', maxWidth: '680px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="subject-tag">{materia}</span>
              <span className="value-pill">Pubblica</span>
            </div>
            <h1 className="page-title">
              {tipo === 'materiali'
                ? `Bozze Materiali — ${materia}`
                : `Bozze Quiz — ${materia}`}
            </h1>
            <p className="card-meta" style={{ margin: 0 }}>
              {tipo === 'materiali'
                ? 'Materiali creati ma non ancora pubblicati né online né in una classe, insieme a quelli presi dall’Archivio Pubblico da pubblicare.'
                : 'Quiz creati ma non ancora pubblicati né online né in una classe, insieme a quelli presi dall’Archivio Pubblico da assegnare.'}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <span className="score-badge mono-num">{listaCount} bozze</span>
            {onApriCrea && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={onApriCrea}
              >
                {tipo === 'materiali' ? '+ Crea materiale' : '+ Crea quiz'}
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div role="status" className="quiz-feedback correct" style={{ marginTop: 0 }}>
            {feedback}
          </div>
        )}
      </section>

      {tipo === 'materiali' ? (
        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          {bozzeMateriali.length === 0 ? (
            <div className="empty-bento">
              Nessuna bozza materiale salvata per {materia}.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '14px' }}>
              {bozzeMateriali.map((mat) => {
                const aperto = itemInPubblicazioneId === mat.id;
                const destVal =
                  destinatariMap[mat.id] ?? creaDestinatariIniziali(gruppiMateria);

                return (
                  <article
                    key={mat.id}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-lg)',
                      border: aperto
                        ? '2px solid var(--accent-primary)'
                        : '1px dashed var(--border-strong)',
                      backgroundColor: 'var(--bg-subtle)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                        <span className="subject-tag">{mat.materia}</span>
                        <span className="inline-pill-muted">
                          {mat.origine === 'archivio_pubblico'
                            ? 'Preso dall’Archivio Pubblico (non ancora pubblicato)'
                            : 'Bozza creata privatamente'}
                        </span>
                      </div>
                      {mat.dataAggiornamento && (
                        <span className="card-meta mono-code">
                          {mat.dataAggiornamento}
                        </span>
                      )}
                    </div>

                    <h2 style={{ margin: 0, fontSize: '1.12rem' }}>{mat.titolo}</h2>
                    <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                      {mat.contenutoSemplificato ?? mat.contenuto}
                    </p>

                    {mat.paroleChiave.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {mat.paroleChiave.map((kw) => (
                          <span key={kw} className="keyword-pill">
                            {kw}
                          </span>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => apriPannelloPubblica(mat.id)}
                      >
                        {aperto ? 'Chiudi opzioni pubblicazione' : 'Pubblica...'}
                      </button>

                      {onModificaMateriale && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => onModificaMateriale(mat.id)}
                        >
                          Modifica
                        </button>
                      )}

                      {!mat.contenutoSemplificato && (
                        <button
                          type="button"
                          className="btn btn-sm btn-audio"
                          onClick={() => {
                            applicaSemplificazioneAMateriale(mat.id);
                            setFeedback(`Semplificazione IA applicata a "${mat.titolo}".`);
                          }}
                        >
                          Semplifica con IA
                        </button>
                      )}

                      {confermaEliminaId === mat.id ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => {
                              eliminaMateriale(mat.id);
                              setConfermaEliminaId(null);
                              setFeedback(`Bozza "${mat.titolo}" eliminata.`);
                            }}
                          >
                            Conferma
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => setConfermaEliminaId(null)}
                          >
                            Annulla
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => setConfermaEliminaId(mat.id)}
                        >
                          Elimina
                        </button>
                      )}
                    </div>

                    {aperto && (
                      <div style={{ display: 'grid', gap: '10px', paddingTop: '8px' }}>
                        <SelettoreDestinatariPubblicazione
                          idPrefisso={`bozza-mat-${mat.id}`}
                          materia={materia}
                          gruppiMateria={gruppiMateria}
                          valore={destVal}
                          onChange={(nuovo) => {
                            setErrorePubblicazione('');
                            setDestinatariMap((prev) => ({
                              ...prev,
                              [mat.id]: nuovo,
                            }));
                          }}
                        />

                        {errorePubblicazione && (
                          <div role="alert" className="quiz-feedback wrong" style={{ marginTop: 0 }}>
                            {errorePubblicazione}
                          </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => setItemInPubblicazioneId(null)}
                          >
                            Annulla
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() =>
                              gestisciPubblicaMateriale(mat.id, mat.titolo)
                            }
                          >
                            Conferma pubblicazione
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          {bozzeQuiz.length === 0 ? (
            <div className="empty-bento">
              Nessuna bozza quiz salvata per {materia}.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '14px' }}>
              {bozzeQuiz.map((quiz) => {
                const aperto = itemInPubblicazioneId === quiz.id;
                const destVal =
                  destinatariMap[quiz.id] ??
                  creaDestinatariIniziali(gruppiMateria, {
                    condividiArchivio: !quiz.isCompitoInClasse,
                  });

                return (
                  <article
                    key={quiz.id}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-lg)',
                      border: aperto
                        ? '2px solid var(--accent-primary)'
                        : '1px dashed var(--border-strong)',
                      backgroundColor: 'var(--bg-subtle)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      <span className="subject-tag">{quiz.materia}</span>
                      <span className="inline-pill-muted">
                        {quiz.origine === 'archivio_pubblico'
                          ? 'Preso dall’Archivio Pubblico (non ancora pubblicato)'
                          : 'Bozza creata privatamente'}
                      </span>
                      {quiz.isCompitoInClasse && (
                        <span className="inline-pill-warn">Compito in classe</span>
                      )}
                      <span className="value-pill mono-num">
                        {quiz.domande.length} domande
                      </span>
                    </div>

                    <h2 style={{ margin: 0, fontSize: '1.12rem' }}>{quiz.titolo}</h2>
                    <span className="card-meta">
                      Argomento: {quiz.argomento ?? quiz.titolo}
                    </span>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() =>
                          apriPannelloPubblica(quiz.id, quiz.isCompitoInClasse)
                        }
                      >
                        {aperto ? 'Chiudi opzioni pubblicazione' : 'Pubblica...'}
                      </button>

                      {onModificaQuiz && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => onModificaQuiz(quiz.id)}
                        >
                          Modifica
                        </button>
                      )}

                      {confermaEliminaId === quiz.id ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => {
                              eliminaQuiz(quiz.id);
                              setConfermaEliminaId(null);
                              setFeedback(`Bozza quiz "${quiz.titolo}" eliminata.`);
                            }}
                          >
                            Conferma
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => setConfermaEliminaId(null)}
                          >
                            Annulla
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => setConfermaEliminaId(quiz.id)}
                        >
                          Elimina
                        </button>
                      )}
                    </div>

                    {aperto && (
                      <div style={{ display: 'grid', gap: '10px', paddingTop: '8px' }}>
                        <SelettoreDestinatariPubblicazione
                          idPrefisso={`bozza-qz-${quiz.id}`}
                          materia={materia}
                          gruppiMateria={gruppiMateria}
                          valore={destVal}
                          nascondiArchivioPubblicoSeCompito={quiz.isCompitoInClasse}
                          onChange={(nuovo) => {
                            setErrorePubblicazione('');
                            setDestinatariMap((prev) => ({
                              ...prev,
                              [quiz.id]: nuovo,
                            }));
                          }}
                        />

                        {errorePubblicazione && (
                          <div role="alert" className="quiz-feedback wrong" style={{ marginTop: 0 }}>
                            {errorePubblicazione}
                          </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => setItemInPubblicazioneId(null)}
                          >
                            Annulla
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => gestisciPubblicaQuiz(quiz.id, quiz.titolo)}
                          >
                            Conferma pubblicazione
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
