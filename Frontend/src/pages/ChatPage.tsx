import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ISTITUTI_REGISTRATI, useAuth } from '../context/AuthContext';
import { useDidattica } from '../context/DidatticaContext';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import { VoiceDictationButton } from '../components/dsa-tools/VoiceDictationButton';
import type { RuoloUtente } from '../types/models';

function normalizzaNome(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function ottieniIniziali(nome: string): string {
  const parti = nome.trim().split(/\s+/).filter(Boolean);
  if (parti.length === 0) return 'LE';
  if (parti.length === 1) return parti[0].slice(0, 2).toUpperCase();
  return `${parti[0][0]}${parti[parti.length - 1][0]}`.toUpperCase();
}

export function ChatPage() {
  const { ruolo, nomeUtente, istitutoAttivo, classeAttiva, figlioAttivo } = useAuth();
  const {
    gruppiClasse,
    stanzeChat,
    messaggiChat,
    inviaMessaggioChat,
    inviaNotifica,
  } = useDidattica();

  const [stanzaSelezionataId, setStanzaSelezionataId] = useState<string>('');
  const [testoMessaggio, setTestoMessaggio] = useState<string>('');
  const [confermaInvio, setConfermaInvio] = useState<string>('');
  const chatLogRef = useRef<HTMLDivElement>(null);

  const istitutoCorrenteId =
    ruolo === 'famiglia' && figlioAttivo
      ? figlioAttivo.istitutoId
      : (istitutoAttivo?.id ?? 'ist-salvemini');

  const nomeIstitutoCorrente =
    ISTITUTI_REGISTRATI.find((ist) => ist.id === istitutoCorrenteId)?.nome ??
    istitutoAttivo?.nome ??
    'LumEdu';

  const classeRiferimento = classeAttiva ?? figlioAttivo?.classe ?? '2A';
  const nomeStudenteRiferimento =
    ruolo === 'famiglia' ? (figlioAttivo?.nome ?? 'Marco Rossi') : nomeUtente;

  const stanzeDisponibili = stanzeChat.filter((stanza) => {
    if (stanza.istitutoId !== istitutoCorrenteId) return false;

    if (ruolo === 'studente' || ruolo === 'famiglia') {
      if (stanza.classe.trim().toUpperCase() !== classeRiferimento.trim().toUpperCase()) {
        return false;
      }

      const gruppoCorrispondente = gruppiClasse.find(
        (g) =>
          g.istitutoId === stanza.istitutoId &&
          g.nome.trim().toUpperCase() === stanza.classe.trim().toUpperCase() &&
          normalizzaNome(g.materia) === normalizzaNome(stanza.materia)
      );

      if (!gruppoCorrispondente) {
        return true;
      }

      return gruppoCorrispondente.studentiAbilitati.some(
        (abilitato) => normalizzaNome(abilitato) === normalizzaNome(nomeStudenteRiferimento)
      );
    }

    return true;
  });

  const stanzaAttiva =
    stanzeDisponibili.find((s) => s.id === stanzaSelezionataId) ??
    stanzeDisponibili[0] ??
    null;

  const messaggiStanza = stanzaAttiva
    ? messaggiChat.filter((msg) => msg.stanzaId === stanzaAttiva.id)
    : [];

  useEffect(() => {
    const el = chatLogRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [stanzaAttiva?.id, messaggiStanza.length]);

  const etichettaRuolo = (ruoloMsg: RuoloUtente): string => {
    if (ruoloMsg === 'docente') return 'Docente';
    if (ruoloMsg === 'famiglia') return 'Famiglia';
    return 'Studente';
  };

  const gestisciInvioMessaggio = (evento: FormEvent) => {
    evento.preventDefault();
    const testoPulito = testoMessaggio.trim();
    if (!stanzaAttiva || !testoPulito) return;

    inviaMessaggioChat(stanzaAttiva.id, nomeUtente, ruolo, testoPulito);

    if (ruolo === 'famiglia') {
      inviaNotifica({
        destinatarioRuolo: 'docente',
        istitutoId: istitutoCorrenteId,
        studenteRiferimento: figlioAttivo?.nome,
        materia: stanzaAttiva.materia,
        tipo: 'comunicazione',
        titolo: `Nuovo messaggio famiglia in ${stanzaAttiva.materia}`,
        messaggio: `${nomeUtente} ha scritto nella stanza ${stanzaAttiva.nomeStanza}.`,
      });
    }

    setTestoMessaggio('');
    setConfermaInvio(`Messaggio inviato in ${stanzaAttiva.nomeStanza}.`);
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
          <div style={{ display: 'grid', gap: '6px', maxWidth: '640px' }}>
            <div>
              <span className="subject-tag">
                Comunicazione Didattica · {nomeIstitutoCorrente}
              </span>
            </div>
            <h1 className="page-title">Chat di Materia e Classe</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
              Canali separati per disciplina e classe per chiarimenti sulle lezioni, compiti e
              coordinamento scuola-famiglia.
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              alignItems: 'center',
            }}
          >
            <span className="score-badge mono-code">
              {stanzeDisponibili.length}{' '}
              {stanzeDisponibili.length === 1 ? 'canale' : 'canali'}
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                minHeight: '38px',
                padding: '5px 14px',
                borderRadius: '999px',
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-primary)',
                fontFamily: 'Lexend, sans-serif',
                fontSize: '0.82rem',
                fontWeight: 700,
              }}
            >
              {ruolo === 'docente' ? 'Tutti i canali' : `Classe ${classeRiferimento}`}
            </span>
          </div>
        </div>
      </section>

      {!stanzaAttiva ? (
        <section
          className="card"
          style={{
            display: 'grid',
            gap: '8px',
            justifyItems: 'start',
          }}
        >
          <span className="subject-tag">Nessun canale attivo</span>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            {ruolo === 'docente'
              ? 'Nessuna stanza chat attiva per questo istituto. Crea un gruppo classe dalla sezione Lezioni per aprire un nuovo canale.'
              : 'Nessuna stanza chat disponibile al momento per la tua classe o il tuo profilo.'}
          </p>
        </section>
      ) : (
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
            aria-label="Elenco stanze chat"
            style={{
              flex: '1 1 280px',
              minWidth: 0,
              padding: '16px',
              display: 'grid',
              gap: '12px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                padding: '0 4px',
              }}
            >
              <strong
                style={{
                  fontFamily: 'Lexend, sans-serif',
                  fontSize: '0.82rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: 'var(--text-muted)',
                }}
              >
                Canali attivi
              </strong>
              <span className="value-pill mono-code">{stanzeDisponibili.length}</span>
            </div>

            <div
              role="tablist"
              aria-orientation="vertical"
              aria-label="Seleziona stanza chat di materia"
              style={{
                display: 'grid',
                gap: '8px',
              }}
            >
              {stanzeDisponibili.map((stanza) => {
                const attiva = stanzaAttiva.id === stanza.id;
                const messaggiCanale = messaggiChat.filter(
                  (msg) => msg.stanzaId === stanza.id
                );
                const ultimoMessaggio = messaggiCanale[messaggiCanale.length - 1];

                return (
                  <button
                    key={stanza.id}
                    id={`chat-tab-${stanza.id}`}
                    type="button"
                    role="tab"
                    aria-selected={attiva}
                    aria-controls={`chat-panel-${stanza.id}`}
                    onClick={() => {
                      setStanzaSelezionataId(stanza.id);
                      setConfermaInvio('');
                    }}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-lg)',
                      border: attiva
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-color)',
                      backgroundColor: attiva
                        ? 'var(--accent-primary-soft)'
                        : 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      textAlign: 'left',
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      display: 'grid',
                      gap: '6px',
                      boxShadow: attiva ? 'var(--shadow-xs)' : 'none',
                      transition:
                        'border-color 0.15s ease, background-color 0.15s ease, transform 0.12s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                      }}
                    >
                      <span
                        className="subject-tag"
                        style={{
                          fontSize: '0.68rem',
                          padding: '3px 8px',
                          backgroundColor: attiva
                            ? 'var(--bg-card)'
                            : 'var(--accent-primary-soft)',
                        }}
                      >
                        {stanza.materia}
                      </span>
                      <span
                        className="value-pill mono-code"
                        style={{
                          backgroundColor: attiva
                            ? 'var(--accent-primary)'
                            : 'var(--bg-surface-2)',
                          color: attiva ? '#ffffff' : 'var(--text-primary)',
                        }}
                      >
                        {messaggiCanale.length}
                      </span>
                    </div>

                    <span
                      style={{
                        fontFamily: 'Lexend, sans-serif',
                        fontSize: '0.96rem',
                        fontWeight: 700,
                        color: attiva
                          ? 'var(--accent-primary-text)'
                          : 'var(--text-primary)',
                      }}
                    >
                      {stanza.nomeStanza}
                    </span>

                    <span
                      style={{
                        fontSize: '0.82rem',
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {ultimoMessaggio
                        ? `${ultimoMessaggio.autore}: ${ultimoMessaggio.testo}`
                        : `Classe ${stanza.classe} · Nessun messaggio`}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <section
            id={`chat-panel-${stanzaAttiva.id}`}
            role="tabpanel"
            aria-labelledby={`chat-tab-${stanzaAttiva.id}`}
            className="card"
            style={{
              flex: '999 1 480px',
              minWidth: 0,
              display: 'grid',
              gap: '18px',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                paddingBottom: '14px',
                borderBottom: '1px solid var(--border-color)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '14px',
                    backgroundColor: 'var(--accent-primary-soft)',
                    color: 'var(--accent-primary-text)',
                    border: '1px solid var(--border-color)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                </span>
                <div style={{ minWidth: 0 }}>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: '1.22rem',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                    }}
                  >
                    {stanzaAttiva.nomeStanza}
                  </h2>
                  <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    Classe {stanzaAttiva.classe} · {messaggiStanza.length}{' '}
                    {messaggiStanza.length === 1
                      ? 'messaggio nella discussione'
                      : 'messaggi nella discussione'}
                  </span>
                </div>
              </div>

              <span className="subject-tag">{stanzaAttiva.materia}</span>
            </div>

            <div
              ref={chatLogRef}
              className="chat-log"
              role="log"
              aria-live="polite"
              aria-label={`Messaggi nella stanza ${stanzaAttiva.nomeStanza}`}
              style={{
                padding: '4px 4px 4px 0',
                border: 'none',
                boxShadow: 'none',
                backgroundColor: 'transparent',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                maxHeight: '540px',
                overflowY: 'auto',
              }}
            >
              {messaggiStanza.length === 0 ? (
                <div
                  style={{
                    padding: '24px 16px',
                    borderRadius: 'var(--radius-lg)',
                    border: '1px dashed var(--border-strong)',
                    backgroundColor: 'var(--bg-primary)',
                    textAlign: 'center',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nessun messaggio in questa stanza. Scrivi tu il primo messaggio!
                </div>
              ) : (
                messaggiStanza.map((msg) => {
                  const isMioMessaggio = msg.autore === nomeUtente && msg.ruolo === ruolo;
                  const isDocente = msg.ruolo === 'docente';

                  return (
                    <article
                      key={msg.id}
                      className={`chat-bubble ${isDocente ? 'docente' : ''}`.trim()}
                      style={{
                        width: 'fit-content',
                        maxWidth: 'min(92%, 620px)',
                        alignSelf: isMioMessaggio ? 'flex-end' : 'flex-start',
                        borderRadius: '18px',
                        borderBottomRightRadius: isMioMessaggio ? '6px' : '18px',
                        borderBottomLeftRadius: isMioMessaggio ? '18px' : '6px',
                        boxShadow: 'var(--shadow-xs)',
                        ...(isMioMessaggio
                          ? {
                              backgroundColor: 'var(--accent-audio-soft)',
                              borderColor: 'var(--accent-audio)',
                            }
                          : undefined),
                      }}
                    >
                      <div
                        className="chat-meta"
                        style={{ gap: '12px', marginBottom: '8px' }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '8px',
                            alignItems: 'center',
                          }}
                        >
                          <span
                            className="avatar-circle sm"
                            aria-hidden="true"
                            style={{
                              backgroundColor: 'var(--bg-card)',
                              color: isMioMessaggio
                                ? 'var(--accent-audio-text)'
                                : 'var(--accent-primary-text)',
                              borderColor: isMioMessaggio
                                ? 'var(--accent-audio)'
                                : 'var(--border-color)',
                            }}
                          >
                            {ottieniIniziali(msg.autore)}
                          </span>
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {msg.autore}
                          </strong>
                          <span
                            className="user-badge"
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--bg-card)',
                              border: `1px solid ${
                                isMioMessaggio
                                  ? 'var(--accent-audio)'
                                  : isDocente
                                    ? 'var(--accent-primary)'
                                    : 'var(--border-color)'
                              }`,
                              color: isMioMessaggio
                                ? 'var(--accent-audio-text)'
                                : isDocente
                                  ? 'var(--accent-primary-text)'
                                  : 'var(--text-secondary)',
                            }}
                          >
                            {etichettaRuolo(msg.ruolo)}
                          </span>
                        </div>
                        <span
                          className="mono-code"
                          style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}
                        >
                          {msg.orario}
                        </span>
                      </div>

                      <TtsTextReader
                        idSorgente={`chat-msg-${msg.id}`}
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
              onSubmit={gestisciInvioMessaggio}
              style={{
                display: 'grid',
                gap: '12px',
                padding: '14px',
                borderRadius: 'var(--radius-lg)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-primary)',
              }}
            >
              <label htmlFor="chat-nuovo-messaggio" className="dsa-label">
                Scrivi oppure detta un messaggio in {stanzaAttiva.nomeStanza}:
              </label>

              <textarea
                id="chat-nuovo-messaggio"
                rows={2}
                value={testoMessaggio}
                onChange={(e) => {
                  setTestoMessaggio(e.target.value);
                  if (confermaInvio) setConfermaInvio('');
                }}
                placeholder="Scrivi qui la tua domanda o usa il microfono..."
                className="form-textarea"
                style={{
                  minHeight: '80px',
                  backgroundColor: 'var(--bg-card)',
                }}
              />

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '10px',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <VoiceDictationButton
                  etichetta="Detta messaggio"
                  onTrascrizione={(testoVocale) => {
                    setTestoMessaggio((prev) =>
                      prev.trim() ? `${prev.trim()} ${testoVocale}` : testoVocale
                    );
                    if (confermaInvio) setConfermaInvio('');
                  }}
                />

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!testoMessaggio.trim()}
                >
                  <span>Invia messaggio</span>
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m22 2-7 20-4-9-9-4Z" />
                    <path d="M22 2 11 13" />
                  </svg>
                </button>
              </div>

              {confermaInvio && (
                <div
                  role="status"
                  aria-live="polite"
                  className="quiz-feedback correct"
                  style={{ marginTop: 0, fontWeight: 600 }}
                >
                  {confermaInvio}
                </div>
              )}
            </form>
          </section>
        </div>
      )}
    </div>
  );
}