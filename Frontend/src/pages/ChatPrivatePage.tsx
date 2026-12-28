import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { generaMateriaId, useDidattica } from '../context/DidatticaContext';
import {
  generaIdStudenteDaEmail,
  trovaContattoStudentePerNome,
} from '../services/istitutiService';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import { VoiceDictationButton } from '../components/dsa-tools/VoiceDictationButton';
import type { RuoloUtente } from '../types/models';

interface ContattoPrivato {
  chiave: string;
  interlocutoreId: string;
  nome: string;
  ruoloLabel: string;
  email?: string;
  gruppoNome: string;
  materia: string;
  materiaId: string;
  stanzaId: string;
  ultimoMessaggio?: string;
  ultimoOrario?: string;
  numeroMessaggi: number;
}

function normalizzaNome(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function ottieniIniziali(nome: string): string {
  const parti = nome.trim().split(/\s+/).filter(Boolean);
  if (parti.length === 0) return 'LE';
  if (parti.length === 1) return parti[0].slice(0, 2).toUpperCase();
  return `${parti[0][0]}${parti[parti.length - 1][0]}`.toUpperCase();
}

export function ChatPrivatePage() {
  const { utente, ruolo, nomeUtente, istitutoAttivo, classeAttiva } = useAuth();
  const {
    gruppiClasse,
    stanzeChat,
    messaggiChat,
    ottieniMaterieStudente,
    inviaMessaggioFiltrato,
    inviaNotifica,
  } = useDidattica();

  const utenteId = utente?.id ?? (ruolo === 'docente' ? 'doc-1' : 'stu-marco');
  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';

  const [filtroRicerca, setFiltroRicerca] = useState('');
  const [chiaveSelezionata, setChiaveSelezionata] = useState<string>('');
  const [testoMessaggio, setTestoMessaggio] = useState('');
  const [confermaInvio, setConfermaInvio] = useState('');
  const chatLogRef = useRef<HTMLDivElement>(null);

  const contatti: ContattoPrivato[] = (() => {
    const mappa = new Map<string, ContattoPrivato>();

    const aggiungiContatto = (item: Omit<ContattoPrivato, 'ultimoMessaggio' | 'ultimoOrario' | 'numeroMessaggi'>) => {
      if (mappa.has(item.chiave)) return;
      mappa.set(item.chiave, { ...item, numeroMessaggi: 0 });
    };

    if (ruolo === 'studente') {
      const voci = ottieniMaterieStudente({
        istitutoId,
        classe: classeAttiva ?? utente?.classe ?? '2A',
        studenteId: utenteId,
        studenteNome: nomeUtente,
        studenteEmail: utente?.email,
      });

      for (const voce of voci) {
        for (const g of voce.gruppi) {
          const docId = g.docenteId ?? voce.docenteId;
          const docNome = g.docenteNome ?? voce.docenteNome ?? 'Docente';
          if (!docId) continue;
          const matId = g.materiaId ?? generaMateriaId(g.materia);
          const stanza = stanzeChat.find(
            (s) =>
              s.istitutoId === istitutoId &&
              s.classe.toUpperCase() === g.nome.toUpperCase() &&
              (s.materiaId ?? generaMateriaId(s.materia)) === matId
          );
          const chiave = `${docId}::${matId}`;
          aggiungiContatto({
            chiave,
            interlocutoreId: docId,
            nome: docNome,
            ruoloLabel: `Docente · ${g.materia}`,
            gruppoNome: g.nome,
            materia: g.materia,
            materiaId: matId,
            stanzaId:
              stanza?.id ?? `stanza-${matId}-${g.nome.trim().toLowerCase()}`,
          });
        }
      }
    } else if (ruolo === 'docente') {
      const gruppiDocente = gruppiClasse.filter(
        (g) =>
          g.istitutoId === istitutoId &&
          (!g.docenteId || g.docenteId === utenteId)
      );

      for (const g of gruppiDocente) {
        const matId = g.materiaId ?? generaMateriaId(g.materia);
        const stanza = stanzeChat.find(
          (s) =>
            s.istitutoId === istitutoId &&
            s.classe.toUpperCase() === g.nome.toUpperCase() &&
            (s.materiaId ?? generaMateriaId(s.materia)) === matId
        );
        const elenco =
          g.partecipanti && g.partecipanti.length > 0
            ? g.partecipanti
            : g.studentiAbilitati.map((nome) => ({
                id: trovaContattoStudentePerNome(nome)?.id,
                nome,
                email: trovaContattoStudentePerNome(nome)?.email ?? '',
              }));

        for (const stud of elenco) {
          const idStud =
            stud.id ??
            (stud.email
              ? generaIdStudenteDaEmail(stud.email)
              : trovaContattoStudentePerNome(stud.nome)?.id ??
                `stu-${normalizzaNome(stud.nome).replace(/\s+/g, '-')}`);
          const chiave = `${idStud}::${matId}`;
          aggiungiContatto({
            chiave,
            interlocutoreId: idStud,
            nome: stud.nome,
            ruoloLabel: `Studente · Gruppo ${g.nome} (${g.materia})`,
            email: stud.email || undefined,
            gruppoNome: g.nome,
            materia: g.materia,
            materiaId: matId,
            stanzaId:
              stanza?.id ?? `stanza-${matId}-${g.nome.trim().toLowerCase()}`,
          });
        }
      }
    }

    // Include eventuali conversazioni private già esistenti
    const istitutoPerStanza = new Map(stanzeChat.map((s) => [s.id, s.istitutoId]));
    for (const msg of messaggiChat) {
      if ((msg.tipoCanale ?? 'classe') !== 'privato') continue;
      const istMsg = istitutoPerStanza.get(msg.stanzaId);
      if (istMsg && istMsg !== istitutoId) continue;

      const coinvolto =
        msg.mittenteId === utenteId || msg.destinatarioId === utenteId;
      if (!coinvolto) continue;

      const altroId =
        msg.mittenteId === utenteId ? msg.destinatarioId : msg.mittenteId;
      const altroNome =
        msg.mittenteId === utenteId
          ? (msg.destinatarioNome ?? 'Utente')
          : msg.autore;
      if (!altroId) continue;

      const matId = msg.materiaId
        ? generaMateriaId(msg.materiaId)
        : msg.materia
          ? generaMateriaId(msg.materia)
          : 'generale';
      const chiave = `${altroId}::${matId}`;
      const esistente = mappa.get(chiave);
      if (esistente) {
        esistente.numeroMessaggi += 1;
        esistente.ultimoMessaggio = msg.testo;
        esistente.ultimoOrario = msg.orario;
      } else {
        mappa.set(chiave, {
          chiave,
          interlocutoreId: altroId,
          nome: altroNome,
          ruoloLabel:
            ruolo === 'docente'
              ? `Studente · ${msg.materia ?? 'Privata'}`
              : `Docente · ${msg.materia ?? 'Privata'}`,
          gruppoNome: msg.classeId ?? '',
          materia: msg.materia ?? 'Materia',
          materiaId: matId,
          stanzaId: msg.stanzaId,
          numeroMessaggi: 1,
          ultimoMessaggio: msg.testo,
          ultimoOrario: msg.orario,
        });
      }
    }

    return Array.from(mappa.values()).sort((a, b) => {
      if (a.numeroMessaggi > 0 && b.numeroMessaggi === 0) return -1;
      if (a.numeroMessaggi === 0 && b.numeroMessaggi > 0) return 1;
      return a.nome.localeCompare(b.nome, 'it');
    });
  })();

  const queryNorm = filtroRicerca.trim().toLowerCase();
  const contattiFiltrati = contatti.filter((c) => {
    if (!queryNorm) return true;
    return `${c.nome} ${c.materia} ${c.gruppoNome} ${c.email ?? ''}`
      .toLowerCase()
      .includes(queryNorm);
  });

  const contattoAttivo =
    contattiFiltrati.find((c) => c.chiave === chiaveSelezionata) ??
    contatti.find((c) => c.chiave === chiaveSelezionata) ??
    contattiFiltrati[0] ??
    null;

  const messaggiConversazione = contattoAttivo
    ? messaggiChat.filter((msg) => {
        if ((msg.tipoCanale ?? 'classe') !== 'privato') return false;
        const msgMatId = msg.materiaId
          ? generaMateriaId(msg.materiaId)
          : msg.materia
            ? generaMateriaId(msg.materia)
            : 'generale';
        if (msgMatId !== contattoAttivo.materiaId) return false;
        const andata =
          msg.mittenteId === utenteId &&
          msg.destinatarioId === contattoAttivo.interlocutoreId;
        const ritorno =
          msg.mittenteId === contattoAttivo.interlocutoreId &&
          msg.destinatarioId === utenteId;
        return andata || ritorno;
      })
    : [];

  useEffect(() => {
    if (!chatLogRef.current) return;
    chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
  }, [contattoAttivo?.chiave, messaggiConversazione.length]);

  const gestisciInvio = (e: FormEvent) => {
    e.preventDefault();
    if (!contattoAttivo) return;
    const testoPulito = testoMessaggio.trim();
    if (!testoPulito) return;

    inviaMessaggioFiltrato({
      stanzaId: contattoAttivo.stanzaId,
      tipoCanale: 'privato',
      classeId: contattoAttivo.gruppoNome || '2A',
      materiaId: contattoAttivo.materiaId,
      materia: contattoAttivo.materia,
      mittenteId: utenteId,
      autore: nomeUtente,
      ruolo: ruolo as RuoloUtente,
      testo: testoPulito,
      destinatarioId: contattoAttivo.interlocutoreId,
      destinatarioNome: contattoAttivo.nome,
    });

    if (ruolo === 'studente') {
      inviaNotifica({
        destinatarioRuolo: 'docente',
        istitutoId,
        docenteId: contattoAttivo.interlocutoreId,
        studenteId: utenteId,
        studenteRiferimento: nomeUtente,
        classeId: contattoAttivo.gruppoNome || undefined,
        materiaId: contattoAttivo.materiaId,
        materia: contattoAttivo.materia,
        tipo: 'comunicazione',
        titolo: `Messaggio privato in ${contattoAttivo.materia}`,
        messaggio: `${nomeUtente} ti ha scritto in privato.`,
      });
    } else if (ruolo === 'docente') {
      inviaNotifica({
        destinatarioRuolo: 'studente',
        istitutoId,
        docenteId: utenteId,
        studenteId: contattoAttivo.interlocutoreId,
        studenteEmail: contattoAttivo.email,
        studenteRiferimento: contattoAttivo.nome,
        classeId: contattoAttivo.gruppoNome || undefined,
        materiaId: contattoAttivo.materiaId,
        materia: contattoAttivo.materia,
        tipo: 'comunicazione',
        titolo: `Messaggio privato da ${nomeUtente}`,
        messaggio: `${nomeUtente} ti ha scritto nella chat privata (${contattoAttivo.materia}).`,
      });
    }

    setTestoMessaggio('');
    setConfermaInvio(`Messaggio privato inviato a ${contattoAttivo.nome}.`);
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
            <span className="subject-tag">Solo conversazioni individuali</span>
            <h1 className="page-title">Chat private</h1>
            <p
              style={{
                margin: 0,
                color: 'var(--text-secondary)',
                fontSize: '0.95rem',
              }}
            >
              {ruolo === 'studente'
                ? 'Qui trovi esclusivamente le tue chat private con i docenti dei tuoi gruppi (nessuna chat di gruppo).'
                : 'Qui trovi esclusivamente le chat individuali con i singoli studenti dei tuoi gruppi (nessuna chat di gruppo).'}
            </p>
          </div>
          <span className="score-badge mono-num">
            {contatti.length} {contatti.length === 1 ? 'contatto' : 'contatti'}
          </span>
        </div>
      </section>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          gap: '20px',
        }}
      >
        {/* ELENCO CONVERSAZIONI 1-A-1 */}
        <aside
          className="card"
          aria-label="Elenco chat private"
          style={{
            flex: '1 1 300px',
            minWidth: 0,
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
                ? 'Cerca studente, gruppo o materia...'
                : 'Cerca docente o materia...'
            }
            value={filtroRicerca}
            onChange={(e) => setFiltroRicerca(e.target.value)}
          />

          {contattiFiltrati.length === 0 ? (
            <div className="empty-bento">
              Nessuna chat privata disponibile per questa ricerca.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '6px' }}>
              {contattiFiltrati.map((c) => {
                const attivo = contattoAttivo?.chiave === c.chiave;
                return (
                  <button
                    key={c.chiave}
                    type="button"
                    aria-pressed={attivo}
                    onClick={() => {
                      setChiaveSelezionata(c.chiave);
                      setConfermaInvio('');
                    }}
                    style={{
                      width: '100%',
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
                    <span className="avatar-circle sm" aria-hidden="true">
                      {ottieniIniziali(c.nome)}
                    </span>
                    <div style={{ display: 'grid', gap: '2px', minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '6px',
                          alignItems: 'center',
                        }}
                      >
                        <strong
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {c.nome}
                        </strong>
                        {c.ultimoOrario && (
                          <span className="card-meta mono-code" style={{ fontSize: '0.72rem' }}>
                            {c.ultimoOrario}
                          </span>
                        )}
                      </div>
                      <span className="card-meta" style={{ fontSize: '0.78rem' }}>
                        {c.ruoloLabel}
                      </span>
                      {c.ultimoMessaggio && (
                        <span
                          className="card-meta"
                          style={{
                            fontSize: '0.78rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {c.ultimoMessaggio}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* AREA CONVERSAZIONE SINGOLA */}
        <section
          className="card"
          style={{
            flex: '999 1 480px',
            minWidth: 0,
            display: 'grid',
            gap: '16px',
          }}
        >
          {!contattoAttivo ? (
            <div className="empty-bento">
              Seleziona una persona a sinistra per aprire la chat privata.
            </div>
          ) : (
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
                    {ottieniIniziali(contattoAttivo.nome)}
                  </span>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
                      {contattoAttivo.nome}
                    </h2>
                    <span className="card-meta">
                      {contattoAttivo.ruoloLabel}
                      {contattoAttivo.email ? ` · ${contattoAttivo.email}` : ''}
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
                {messaggiConversazione.length === 0 ? (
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
                    Nessun messaggio privato ancora con {contattoAttivo.nome}.
                  </div>
                ) : (
                  messaggiConversazione.map((msg) => {
                    const isMio =
                      msg.mittenteId === utenteId || msg.autore === nomeUtente;
                    return (
                      <article
                        key={msg.id}
                        className={`chat-bubble ${
                          msg.ruolo === 'docente' ? 'docente' : ''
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
                          <strong>{msg.autore}</strong>
                          <span className="mono-code card-meta">
                            {msg.orario}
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
                  placeholder={`Scrivi un messaggio privato a ${contattoAttivo.nome}...`}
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
                    disabled={!testoMessaggio.trim()}
                  >
                    Invia messaggio privato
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
          )}
        </section>
      </div>
    </div>
  );
}
