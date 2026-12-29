import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { generaMateriaId, useDidattica } from '../../context/DidatticaContext';
import { didatticaApi } from '../../services/didatticaApi';
import { ottieniNomeIstituto } from '../../services/istitutiService';
import type { MaterialeDidattico } from '../../types/models';

interface DocenteClasseMaterialiViewProps {
  materia: string;
  classeId: string;
  onModificaMateriale?: (materialeId: string) => void;
  onApriCreaMateriale?: () => void;
  onGruppoEliminato?: () => void;
}

function etichettaDestinatariMateriale(
  mat: MaterialeDidattico,
  classeId: string,
  docenteId: string,
  istitutoId: string
): string {
  const adozione = mat.adottatoPerClassi?.find(
    (a) =>
      !a.isBozza &&
      a.docenteId === docenteId &&
      a.istitutoId === istitutoId &&
      a.classeId.toUpperCase() === classeId.toUpperCase()
  );
  if (adozione) {
    return adozione.destinatariStudenti?.length
      ? `Archivio Pubblico · Alunni: ${adozione.destinatariStudenti.join(', ')}`
      : `Archivio Pubblico · Adottato per ${classeId}`;
  }
  if (mat.origine === 'archivio_pubblico') {
    return 'Preso dall’Archivio Pubblico';
  }
  if (mat.visibilita === 'tutte_classi_materia') {
    return `Tutte le tue classi (${mat.materia})`;
  }
  if (mat.visibilita === 'piu_classi') {
    return `Classi: ${mat.classiDestinatarie?.join(', ') || classeId}`;
  }
  if (
    mat.visibilita === 'alunni_specifici' ||
    mat.visibilita === 'singolo_studente'
  ) {
    const nomi = mat.destinatariStudenti?.length
      ? mat.destinatariStudenti.join(', ')
      : mat.destinatarioSpecifica || 'Studente';
    return `Solo alunni specifici: ${nomi}`;
  }
  return `Classe ${mat.destinatarioSpecifica ?? mat.classeId ?? classeId}`;
}

export function DocenteClasseMaterialiView({
  materia,
  classeId,
  onModificaMateriale,
  onApriCreaMateriale,
  onGruppoEliminato,
}: DocenteClasseMaterialiViewProps) {
  const { utente, nomeUtente, istitutoAttivo } = useAuth();
  const {
    gruppiClasse,
    materiali,
    ottieniMaterialiClasseDocente,
    adottaMaterialeArchivioPerClasse,
    salvaMaterialeArchivioInBozza,
    applicaSemplificazioneAMateriale,
    generaDomandeDaMaterialeIA,
    modificaMateriale,
    eliminaMateriale,
    rimuoviStudenteDaClasse,
    eliminaGruppoClasse,
  } = useDidattica();

  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';
  const docenteId = utente?.id ?? 'doc-1';
  const classeUpper = classeId.trim().toUpperCase();
  const matIdTarget = generaMateriaId(materia);

  const [mostraArchivioPubblico, setMostraArchivioPubblico] = useState(false);
  const [mostraGestioneGruppo, setMostraGestioneGruppo] = useState(false);
  const [confermaEliminaGruppo, setConfermaEliminaGruppo] = useState(false);
  const [confermaEliminaClasse, setConfermaEliminaClasse] = useState(false);
  const [confermaRimuoviStudente, setConfermaRimuoviStudente] = useState<string | null>(null);
  const [classiDb, setClassiDb] = useState<Array<{ id: number; nome: string; anno_scolastico: string }>>([]);
  const [studentiTargetArchivio, setStudentiTargetArchivio] = useState<
    Record<string, string[]>
  >({});
  const [confermaEliminaId, setConfermaEliminaId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string>('');

  useEffect(() => {
    let annullato = false;
    didatticaApi
      .elencoClassiDettaglio()
      .then((lista) => {
        if (!annullato) setClassiDb(lista);
      })
      .catch(() => {
        if (!annullato) setClassiDb([]);
      });
    return () => {
      annullato = true;
    };
  }, [istitutoId]);

  const gruppo = gruppiClasse.find(
    (g) =>
      g.istitutoId === istitutoId &&
      g.nome.toUpperCase() === classeUpper &&
      (g.materiaId ?? generaMateriaId(g.materia)) === matIdTarget
  );
  const studentiClasse = gruppo?.studentiAbilitati ?? [];

  const materialiClasse = ottieniMaterialiClasseDocente({
    istitutoId,
    classeId: classeUpper,
    materia,
    docenteId,
  });

  const materialiPubbliciPiattaforma = materiali.filter(
    (m) =>
      !m.isBozza &&
      m.pubblico &&
      (m.materiaId ?? generaMateriaId(m.materia)) === matIdTarget
  );

  const toggleStudenteArchivio = (matId: string, nomeStudente: string) => {
    setStudentiTargetArchivio((prev) => {
      const attuali = prev[matId] ?? [];
      const esiste = attuali.includes(nomeStudente);
      return {
        ...prev,
        [matId]: esiste
          ? attuali.filter((s) => s !== nomeStudente)
          : [...attuali, nomeStudente],
      };
    });
  };

  return (
    <div className="page-section">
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
          <div style={{ display: 'grid', gap: '6px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="subject-tag">{materia}</span>
              <span className="value-pill">Classe {classeUpper}</span>
              <span className="card-meta">{studentiClasse.length} studenti DSA</span>
            </div>
            <h1 className="page-title">
              Materiali — Classe {classeUpper} ({materia})
            </h1>
            <p className="card-meta" style={{ margin: 0 }}>
              Materiali pubblicati per la classe {classeUpper}, condivisi privatamente con
              uno o più alunni della classe, o presi dall&apos;Archivio Pubblico.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className={`btn btn-sm ${
                mostraGestioneGruppo ? 'btn-primary' : 'btn-outline'
              }`}
              onClick={() => setMostraGestioneGruppo((prev) => !prev)}
            >
              Gestisci gruppo / classe
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                mostraArchivioPubblico ? 'btn-primary' : 'btn-outline'
              }`}
              onClick={() => setMostraArchivioPubblico((prev) => !prev)}
            >
              {mostraArchivioPubblico
                ? 'Chiudi Archivio Pubblico'
                : `Prendi dall’Archivio Pubblico (${materialiPubbliciPiattaforma.length})`}
            </button>
            {onApriCreaMateriale && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={onApriCreaMateriale}
              >
                + Crea nuovo materiale
              </button>
            )}
          </div>
        </div>

        {mostraGestioneGruppo && gruppo && (() => {
          const nomeBaseClasse = classeUpper.split(' - ')[0]?.trim() || classeUpper;
          const classeDbMatch = classiDb.find(
            (c) => c.nome.trim().toUpperCase() === nomeBaseClasse
          );
          return (
            <div
              style={{
                padding: '14px',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                display: 'grid',
                gap: '12px',
              }}
            >
              <strong style={{ fontSize: '0.98rem' }}>
                Gestione gruppo {gruppo.nome} — {materia}
              </strong>

              <div style={{ display: 'grid', gap: '6px' }}>
                <span className="card-meta" style={{ fontWeight: 700 }}>
                  Studenti iscritti ({studentiClasse.length}):
                </span>
                {studentiClasse.length === 0 ? (
                  <span className="card-meta">Nessuno studente iscritto in questo gruppo.</span>
                ) : (
                  <div style={{ display: 'grid', gap: '6px' }}>
                    {studentiClasse.map((stu) => (
                      <div
                        key={stu}
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '8px 12px',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <strong>{stu}</strong>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          {confermaRimuoviStudente === stu ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger"
                                onClick={() => {
                                  rimuoviStudenteDaClasse(gruppo.id, stu);
                                  setConfermaRimuoviStudente(null);
                                  setFeedback(`Studente ${stu} rimosso dal gruppo ${gruppo.nome}.`);
                                }}
                              >
                                Conferma rimozione
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                onClick={() => setConfermaRimuoviStudente(null)}
                              >
                                Annulla
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              onClick={() => setConfermaRimuoviStudente(stu)}
                            >
                              Rimuovi studente
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '10px',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border-color)',
                }}
              >
                {confermaEliminaGruppo ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => {
                        eliminaGruppoClasse(gruppo.id);
                        setConfermaEliminaGruppo(false);
                        setFeedback(`Gruppo ${gruppo.nome} eliminato.`);
                        onGruppoEliminato?.();
                      }}
                    >
                      Conferma eliminazione gruppo
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => setConfermaEliminaGruppo(false)}
                    >
                      Annulla
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => setConfermaEliminaGruppo(true)}
                  >
                    Elimina gruppo {gruppo.nome}
                  </button>
                )}

                {classeDbMatch &&
                  (confermaEliminaClasse ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => {
                          void didatticaApi
                            .eliminaClasse(classeDbMatch.id)
                            .then(() => {
                              setClassiDb((prev) =>
                                prev.filter((c) => c.id !== classeDbMatch.id)
                              );
                              setConfermaEliminaClasse(false);
                              setFeedback(
                                `Classe ${classeDbMatch.nome} (${classeDbMatch.anno_scolastico}) eliminata.`
                              );
                              onGruppoEliminato?.();
                            })
                            .catch(() => {
                              setFeedback('Impossibile eliminare la classe selezionata.');
                            });
                        }}
                      >
                        Conferma eliminazione classe {classeDbMatch.nome}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setConfermaEliminaClasse(false)}
                      >
                        Annulla
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => setConfermaEliminaClasse(true)}
                    >
                      Elimina classe {classeDbMatch.nome}
                    </button>
                  ))}
              </div>
            </div>
          );
        })()}

        {feedback && (
          <div role="status" className="quiz-feedback correct" style={{ marginTop: 0 }}>
            {feedback}
          </div>
        )}
      </section>

      {mostraArchivioPubblico && (
        <section
          className="card"
          style={{
            display: 'grid',
            gap: '12px',
            borderColor: 'var(--accent-primary)',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
              Archivio Pubblico — Materiali di {materia}
            </h2>
            <p className="card-meta" style={{ margin: '4px 0 0' }}>
              Seleziona un materiale condiviso sulla piattaforma per pubblicarlo subito in{' '}
              <strong>{classeUpper}</strong> (tutta la classe o alunni specifici) oppure
              salvarlo nelle tue bozze per adattarlo.
            </p>
          </div>

          {materialiPubbliciPiattaforma.length === 0 ? (
            <div className="empty-bento">
              Nessun materiale pubblico disponibile per {materia} al momento.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {materialiPubbliciPiattaforma.map((mat) => {
                const targetStudenti = studentiTargetArchivio[mat.id] ?? [];
                return (
                  <article
                    key={mat.id}
                    style={{
                      padding: '14px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      <span className="subject-tag">{mat.materia}</span>
                      <span className="card-meta">
                        {mat.autoreNome} · {ottieniNomeIstituto(mat.istitutoId)}
                      </span>
                    </div>
                    <strong>{mat.titolo}</strong>
                    <p className="card-meta" style={{ margin: 0 }}>
                      {mat.contenutoSemplificato ?? mat.contenuto}
                    </p>

                    {studentiClasse.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                        <span className="card-meta" style={{ fontWeight: 700 }}>
                          Destinatari opzionali in {classeUpper} (vuoto = tutta la classe):
                        </span>
                        {studentiClasse.map((stu) => {
                          const sel = targetStudenti.includes(stu);
                          return (
                            <label
                              key={stu}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '4px 10px',
                                borderRadius: '999px',
                                border: sel
                                  ? '2px solid var(--accent-primary)'
                                  : '1px solid var(--border-color)',
                                backgroundColor: sel
                                  ? 'var(--accent-primary-soft)'
                                  : 'var(--bg-card)',
                                fontSize: '0.8rem',
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={sel}
                                onChange={() => toggleStudenteArchivio(mat.id, stu)}
                              />
                              <span>{stu}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          adottaMaterialeArchivioPerClasse({
                            materialeId: mat.id,
                            docenteId,
                            docenteNome: nomeUtente,
                            istitutoId,
                            classeId: classeUpper,
                            destinatariStudenti: targetStudenti,
                          });
                          setFeedback(
                            targetStudenti.length > 0
                              ? `Materiale "${mat.titolo}" assegnato privatamente a ${targetStudenti.join(', ')}.`
                              : `Materiale "${mat.titolo}" pubblicato dall’Archivio Pubblico per la classe ${classeUpper}.`
                          );
                        }}
                      >
                        {targetStudenti.length > 0
                          ? `Pubblica per ${targetStudenti.length} alunni`
                          : `Pubblica in classe ${classeUpper}`}
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => {
                          salvaMaterialeArchivioInBozza({
                            materialeId: mat.id,
                            docenteId,
                            docenteNome: nomeUtente,
                            istitutoId,
                          });
                          setFeedback(
                            `Materiale "${mat.titolo}" salvato in Pubblica → Bozze materiali.`
                          );
                        }}
                      >
                        Salva in Bozze
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="card" style={{ display: 'grid', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
            Materiali attivi in {classeUpper} ({materialiClasse.length})
          </h2>
        </div>

        {materialiClasse.length === 0 ? (
          <div className="empty-bento">
            Nessun materiale pubblicato o adottato dall&apos;Archivio Pubblico per la classe{' '}
            {classeUpper} ({materia}).
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {materialiClasse.map((mat) => {
              const badgeOrigine = etichettaDestinatariMateriale(
                mat,
                classeUpper,
                docenteId,
                istitutoId
              );
              const isProprio = mat.autoreId === docenteId && mat.istitutoId === istitutoId;

              return (
                <article
                  key={mat.id}
                  style={{
                    padding: '16px',
                    borderRadius: 'var(--radius-lg)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                    display: 'grid',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      <span className="subject-tag">{mat.materia}</span>
                      <span className="score-badge">{badgeOrigine}</span>
                      {mat.pubblico && (
                        <span className="inline-pill-muted">Anche in Archivio Pubblico</span>
                      )}
                    </div>
                    <span className="card-meta mono-num">
                      {mat.likes} Like
                      {mat.dataAggiornamento ? ` · ${mat.dataAggiornamento}` : ''}
                    </span>
                  </div>

                  <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{mat.titolo}</h3>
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

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      paddingTop: '8px',
                      borderTop: '1px solid var(--border-color)',
                    }}
                  >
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

                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => {
                        const create = generaDomandeDaMaterialeIA(mat.id);
                        setFeedback(
                          create.length > 0
                            ? `Generate ${create.length} domande quiz dalla scheda "${mat.titolo}".`
                            : `Le domande IA per "${mat.titolo}" sono già presenti nella Banca Quesiti.`
                        );
                      }}
                    >
                      Genera domande IA
                    </button>

                    {isProprio && onModificaMateriale && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => onModificaMateriale(mat.id)}
                      >
                        Modifica
                      </button>
                    )}

                    {isProprio && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => {
                          modificaMateriale(mat.id, { isBozza: true, pubblico: false });
                          setFeedback(`Scheda "${mat.titolo}" spostata in Bozze materiali.`);
                        }}
                      >
                        Sposta in Bozze
                      </button>
                    )}

                    {isProprio &&
                      (confermaEliminaId === mat.id ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => {
                              eliminaMateriale(mat.id);
                              setConfermaEliminaId(null);
                              setFeedback(`Scheda "${mat.titolo}" eliminata.`);
                            }}
                          >
                            Conferma eliminazione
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
                      ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
