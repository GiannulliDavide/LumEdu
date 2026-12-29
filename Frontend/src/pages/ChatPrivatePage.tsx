import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { didatticaApi } from '../services/didatticaApi';
import type { ConversazioneApi, MessaggioApi } from '../services/didatticaApi';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import { VoiceDictationButton } from '../components/dsa-tools/VoiceDictationButton';

function ottieniIniziali(nome: string): string {
  const parti = nome.trim().split(/\s+/).filter(Boolean);
  if (parti.length === 0) return 'LE';
  if (parti.length === 1) return parti[0].slice(0, 2).toUpperCase();
  return `${parti[0][0]}${parti[parti.length - 1][0]}`.toUpperCase();
}

function formattaOrario(iso: string | null): string {
  if (!iso) return '';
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

export function ChatPrivatePage() {
  const { utente, ruolo } = useAuth();
  const utenteIdNum = utente ? Number(utente.id) : null;

  const [conversazioni, setConversazioni] = useState<ConversazioneApi[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState('');
  const [filtroRicerca, setFiltroRicerca] = useState('');
  const [conversazioneSelezionataId, setConversazioneSelezionataId] = useState<number | null>(null);
  const [messaggi, setMessaggi] = useState<MessaggioApi[]>([]);
  const [testoMessaggio, setTestoMessaggio] = useState('');
  const [invioInCorso, setInvioInCorso] = useState(false);
  const [confermaInvio, setConfermaInvio] = useState('');
  const chatLogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let annullato = false;
    setCaricamento(true);
    setErrore('');

    didatticaApi
      .elencoChatPrivate()
      .then((lista) => {
        if (annullato) return;
        setConversazioni(lista);
        if (lista.length > 0) {
          setConversazioneSelezionataId((prev) =>
            prev !== null && lista.some((c) => c.id === prev) ? prev : lista[0].id
          );
        } else {
          setConversazioneSelezionataId(null);
        }
      })
      .catch(() => {
        if (!annullato) {
          setErrore('Impossibile caricare le chat private dal server.');
        }
      })
      .finally(() => {
        if (!annullato) setCaricamento(false);
      });

    return () => {
      annullato = true;
    };
  }, [utente?.id, utente?.istitutoAttivoId]);

  const queryNorm = filtroRicerca.trim().toLowerCase();
  const conversazioniFiltrate = conversazioni.filter((c) => {
    if (!queryNorm) return true;
    const targetNome = ruolo === 'docente' ? (c.studente_nome ?? '') : c.docente_nome;
    return `${targetNome} ${c.materia_nome} ${c.gruppo_nome}`
      .toLowerCase()
      .includes(queryNorm);
  });

  const convAttiva =
    conversazioniFiltrate.find((c) => c.id === conversazioneSelezionataId) ??
    conversazioniFiltrate[0] ??
    null;

  useEffect(() => {
    if (!convAttiva) {
      setMessaggi([]);
      return;
    }
    let annullato = false;
    didatticaApi
      .elencoMessaggi(convAttiva.id)
      .then((lista) => {
        if (!annullato) setMessaggi(lista);
      })
      .catch(() => {
        if (!annullato) setMessaggi([]);
      });
    return () => {
      annullato = true;
    };
  }, [convAttiva?.id]);

  useEffect(() => {
    if (!chatLogRef.current) return;
    chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
  }, [convAttiva?.id, messaggi.length]);

  const gestisciInvio = async (e: FormEvent) => {
    e.preventDefault();
    if (!convAttiva) return;
    const testoPulito = testoMessaggio.trim();
    if (!testoPulito) return;

    setInvioInCorso(true);
    setErrore('');
    try {
      const creato = await didatticaApi.inviaMessaggio(convAttiva.id, testoPulito);
      setMessaggi((prev) => [...prev, creato]);
      setConversazioni((prev) =>
        prev.map((c) =>
          c.id === convAttiva.id
            ? {
                ...c,
                num_messaggi: c.num_messaggi + 1,
                ultimo_messaggio: creato.testo,
                ultimo_orario: creato.orario,
              }
            : c
        )
      );
      setTestoMessaggio('');
      const nomeDest =
        ruolo === 'docente' ? (convAttiva.studente_nome ?? 'Studente') : convAttiva.docente_nome;
      setConfermaInvio(`Messaggio privato inviato a ${nomeDest}.`);
    } catch {
      setErrore('Errore durante l\'invio del messaggio.');
    } finally {
      setInvioInCorso(false);
    }
  };

  return (
    <div className="page-section">
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '8px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
        }}
      >
        <div className="page-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'grid', gap: '6px' }}>
            <span className="subject-tag">Gruppi privati mono-studente</span>
            <h1 className="page-title">Chat private</h1>
            <p
              style={{
                margin: 0,
                color: 'var(--text-secondary)',
                fontSize: '0.95rem',
              }}
            >
              {ruolo === 'studente'
                ? 'Ogni chat privata è collegata a un gruppo individuale creato automaticamente quando un docente viene associato alla tua classe.'
                : 'Ogni chat privata è collegata a un gruppo individuale con un solo studente, creato automaticamente dal database.'}
            </p>
          </div>
          <span className="score-badge mono-num">
            {conversazioni.length} {conversazioni.length === 1 ? 'gruppo privato' : 'gruppi privati'}
          </span>
        </div>
      </section>

      {errore && (
        <div role="alert" className="quiz-feedback wrong">
          {errore}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          gap: '20px',
        }}
      >
        <aside
          className="card"
          aria-label="Elenco chat private"
          style={{
            flex: '1 1 300px',
            minWidth: 0,
            maxWidth: '100%',
            boxSizing: 'border-box',
            overflow: 'hidden',
            padding: '16px',
            display: 'grid',
            gap: '10px',
          }}
        >
          <input
            type="search"
            className="form-input"
            placeholder={
              ruolo === 'docente'
                ? 'Cerca studente o materia...'
                : 'Cerca docente o materia...'
            }
            value={filtroRicerca}
            onChange={(e) => setFiltroRicerca(e.target.value)}
          />

          {caricamento ? (
            <div className="empty-bento">Caricamento chat private...</div>
          ) : conversazioniFiltrate.length === 0 ? (
            <div className="empty-bento">
              Nessuna chat privata disponibile nel database.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '8px', minWidth: 0, width: '100%' }}>
              {conversazioniFiltrate.map((c) => {
                const attivo = convAttiva?.id === c.id;
                const nomeInterlocutore =
                  ruolo === 'docente' ? (c.studente_nome ?? 'Studente') : c.docente_nome;
                const ruoloLabel =
                  ruolo === 'docente'
                    ? `Studente · ${c.materia_nome}`
                    : `Docente · ${c.materia_nome}`;

                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={attivo}
                    onClick={() => {
                      setConversazioneSelezionataId(c.id);
                      setConfermaInvio('');
                    }}
                    style={{
                      width: '100%',
                      maxWidth: '100%',
                      minWidth: 0,
                      boxSizing: 'border-box',
                      overflow: 'hidden',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: attivo
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-color)',
                      backgroundColor: attivo
                        ? 'var(--accent-primary-soft)'
                        : 'var(--bg-primary)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      gap: '10px',
                      alignItems: 'center',
                    }}
                  >
                    <span className="avatar-circle sm" aria-hidden="true" style={{ flexShrink: 0 }}>
                      {ottieniIniziali(nomeInterlocutore)}
                    </span>
                    <div
                      style={{
                        display: 'grid',
                        gap: '2px',
                        minWidth: 0,
                        flex: 1,
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '8px',
                          alignItems: 'center',
                          minWidth: 0,
                        }}
                      >
                        <strong
                          style={{
                            minWidth: 0,
                            flex: 1,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {nomeInterlocutore}
                        </strong>
                        {c.ultimo_orario && (
                          <span
                            className="card-meta mono-code"
                            style={{ fontSize: '0.72rem', flexShrink: 0, whiteSpace: 'nowrap' }}
                          >
                            {formattaOrario(c.ultimo_orario)}
                          </span>
                        )}
                      </div>
                      <span
                        className="card-meta"
                        style={{
                          fontSize: '0.78rem',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {ruoloLabel}
                      </span>
                      {c.ultimo_messaggio && (
                        <span
                          className="card-meta"
                          style={{
                            fontSize: '0.78rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {c.ultimo_messaggio}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <section
          className="card"
          style={{
            flex: '999 1 480px',
            minWidth: 0,
            display: 'grid',
            gap: '16px',
          }}
        >
          {!convAttiva ? (
            <div className="empty-bento">
              Seleziona una conversazione a sinistra per aprire la chat privata.
            </div>
          ) : (
            <>
              {(() => {
                const nomeInterlocutore =
                  ruolo === 'docente'
                    ? (convAttiva.studente_nome ?? 'Studente')
                    : convAttiva.docente_nome;
                return (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                        paddingBottom: '12px',
                        borderBottom: '1px solid var(--border-color)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span className="avatar-circle sm" aria-hidden="true">
                          {ottieniIniziali(nomeInterlocutore)}
                        </span>
                        <div>
                          <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
                            {nomeInterlocutore}
                          </h2>
                          <span className="card-meta">
                            {convAttiva.materia_nome} · {convAttiva.gruppo_nome}
                          </span>
                        </div>
                      </div>
                      <span className="subject-tag">Privato 1-a-1</span>
                    </div>

                    <div
                      ref={chatLogRef}
                      className="chat-log"
                      role="log"
                      aria-live="polite"
                      style={{
                        padding: '4px 4px 4px 0',
                        border: 'none',
                        boxShadow: 'none',
                        backgroundColor: 'transparent',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        maxHeight: '480px',
                        overflowY: 'auto',
                      }}
                    >
                      {messaggi.length === 0 ? (
                        <div
                          style={{
                            padding: '22px 16px',
                            borderRadius: 'var(--radius-lg)',
                            border: '1px dashed var(--border-strong)',
                            backgroundColor: 'var(--bg-primary)',
                            textAlign: 'center',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          Nessun messaggio privato ancora con {nomeInterlocutore}.
                        </div>
                      ) : (
                        messaggi.map((msg) => {
                          const isMio = utenteIdNum !== null && msg.id_utente === utenteIdNum;
                          return (
                            <article
                              key={msg.id}
                              className={`chat-bubble ${
                                msg.mittente_ruolo === 'docente' ? 'docente' : ''
                              }`.trim()}
                              style={{
                                width: 'fit-content',
                                maxWidth: 'min(92%, 620px)',
                                alignSelf: isMio ? 'flex-end' : 'flex-start',
                                borderRadius: '18px',
                                borderBottomRightRadius: isMio ? '6px' : '18px',
                                borderBottomLeftRadius: isMio ? '18px' : '6px',
                                ...(isMio
                                  ? {
                                      backgroundColor: 'var(--accent-audio-soft)',
                                      borderColor: 'var(--accent-audio)',
                                    }
                                  : undefined),
                              }}
                            >
                              <div
                                className="chat-meta"
                                style={{ gap: '10px', marginBottom: '6px' }}
                              >
                                <strong>{msg.mittente_nome}</strong>
                                <span className="mono-code card-meta">
                                  {formattaOrario(msg.orario)}
                                </span>
                              </div>
                              <TtsTextReader
                                idSorgente={`chat-priv-${msg.id}`}
                                testo={msg.testo}
                                mostraControllo={true}
                                etichettaAscolta="Ascolta messaggio"
                              />
                            </article>
                          );
                        })
                      )}
                    </div>

                    <form
                      onSubmit={gestisciInvio}
                      style={{
                        display: 'grid',
                        gap: '12px',
                        padding: '14px',
                        borderRadius: 'var(--radius-lg)',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-primary)',
                      }}
                    >
                      <textarea
                        rows={2}
                        value={testoMessaggio}
                        onChange={(e) => {
                          setTestoMessaggio(e.target.value);
                          if (confermaInvio) setConfermaInvio('');
                        }}
                        placeholder={`Scrivi un messaggio privato a ${nomeInterlocutore}...`}
                        className="form-textarea"
                        style={{ minHeight: '78px', backgroundColor: 'var(--bg-card)' }}
                      />
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '10px',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <VoiceDictationButton
                          etichetta="Detta messaggio"
                          onTrascrizione={(testoVocale) =>
                            setTestoMessaggio((prev) =>
                              prev.trim()
                                ? `${prev.trim()} ${testoVocale}`
                                : testoVocale
                            )
                          }
                        />
                        <button
                          type="submit"
                          className="btn btn-primary"
                          disabled={!testoMessaggio.trim() || invioInCorso}
                        >
                          {invioInCorso ? 'Invio...' : 'Invia messaggio privato'}
                        </button>
                      </div>
                      {confermaInvio && (
                        <div
                          role="status"
                          className="quiz-feedback correct"
                          style={{ marginTop: 0 }}
                        >
                          {confermaInvio}
                        </div>
                      )}
                    </form>
                  </>
                );
              })()}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
