import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { didatticaApi } from '../services/didatticaApi';
import { ottieniIstitutoPerId } from '../services/istitutiService';
import { generaMateriaId, useDidattica } from '../context/DidatticaContext';
import {
  generaIdStudenteDaEmail,
  trovaContattoStudentePerNome,
} from '../services/istitutiService';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import { VoiceDictationButton } from '../components/dsa-tools/VoiceDictationButton';
import type { RuoloUtente, TipoCanaleChat } from '../types/models';

export interface ChatPageProps {
  materiaAttiva?: string;
  gruppoStudenteAttivo?: string;
  classeDocenteAttiva?: string;
  studenteChatIniziale?: string;
  onGruppoEliminato?: () => void;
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

export function ChatPage({
  materiaAttiva,
  gruppoStudenteAttivo,
  classeDocenteAttiva,
  studenteChatIniziale,
  onGruppoEliminato,
}: ChatPageProps = {}) {
  const { utente, ruolo, nomeUtente, istitutoAttivo, classeAttiva, materieAttive, figlioAttivo } =
    useAuth();
  const {
    gruppiClasse,
    stanzeChat,
    ottieniContattiChatMateria,
    ottieniMessaggiFiltrati,
    inviaMessaggioFiltrato,
    aggiungiPartecipanteEmailAClasse,
    rimuoviStudenteDaClasse,
    eliminaGruppoClasse,
    inviaNotifica,
  } = useDidattica();

  const [tipoCanale, setTipoCanale] = useState<TipoCanaleChat>(
    studenteChatIniziale ? 'privato' : 'classe'
  );
  const [stanzaDocenteId, setStanzaDocenteId] = useState<string>('');
  const [studentePrivatoSelezionato, setStudentePrivatoSelezionato] = useState<string>(
    studenteChatIniziale ?? ''
  );
  const [emailNuovoPartecipante, setEmailNuovoPartecipante] = useState('');
  const [errorePartecipante, setErrorePartecipante] = useState('');
  const [studenteInConfermaRimozione, setStudenteInConfermaRimozione] = useState<string | null>(null);
  const [feedbackRimozione, setFeedbackRimozione] = useState('');
  const [confermaEliminaGruppo, setConfermaEliminaGruppo] = useState(false);
  const [studentiInsegnati, setStudentiInsegnati] = useState<
    Array<{ id: number; nome: string; email: string; classe: string }>
  >([]);
  const [testoMessaggio, setTestoMessaggio] = useState<string>('');
  const [confermaInvio, setConfermaInvio] = useState<string>('');
  const chatLogRef = useRef<HTMLDivElement>(null);

  const [chiaveContestoDoc, setChiaveContestoDoc] = useState(
    `${materiaAttiva ?? ''}::${classeDocenteAttiva ?? ''}::${studenteChatIniziale ?? ''}`
  );
  const nuovaChiaveContestoDoc = `${materiaAttiva ?? ''}::${classeDocenteAttiva ?? ''}::${studenteChatIniziale ?? ''}`;
  if (ruolo === 'docente' && chiaveContestoDoc !== nuovaChiaveContestoDoc) {
    setChiaveContestoDoc(nuovaChiaveContestoDoc);
    setTipoCanale(studenteChatIniziale ? 'privato' : 'classe');
    setStudentePrivatoSelezionato(studenteChatIniziale ?? '');
    setConfermaInvio('');
    setErrorePartecipante('');
  }

  const utenteId = utente?.id ?? 'stu-marco';
  const istitutoCorrenteId =
    ruolo === 'famiglia' && figlioAttivo
      ? figlioAttivo.istitutoId
      : (istitutoAttivo?.id ?? 'ist-salvemini');

  const nomeIstitutoCorrente =
    ottieniIstitutoPerId(istitutoCorrenteId)?.nome ??
    istitutoAttivo?.nome ??
    'LumEdu';

  const classeBase = (
    gruppoStudenteAttivo ??
    classeAttiva ??
    figlioAttivo?.classe ??
    '2A'
  )
    .trim()
    .toUpperCase();
  const materiaStudente = materiaAttiva ?? materieAttive[0] ?? 'Scienze';

  const gruppoStudenteIscritto =
    ruolo === 'studente'
      ? gruppoStudenteAttivo
        ? gruppiClasse.find(
            (g) =>
              g.istitutoId === istitutoCorrenteId &&
              g.nome.trim().toUpperCase() === classeBase &&
              (g.materiaId ?? generaMateriaId(g.materia)) ===
                generaMateriaId(materiaStudente)
          )
        : gruppiClasse.find(
            (g) =>
              g.istitutoId === istitutoCorrenteId &&
              (g.materiaId ?? generaMateriaId(g.materia)) ===
                generaMateriaId(materiaStudente) &&
              (g.nome.toUpperCase() === classeBase ||
                g.partecipanti?.some(
                  (p) =>
                    p.id === utenteId ||
                    (utente?.email &&
                      p.email.toLowerCase() === utente.email.toLowerCase()) ||
                    normalizzaNome(p.nome) === normalizzaNome(nomeUtente)
                ) ||
                g.studentiAbilitati.some(
                  (n) => normalizzaNome(n) === normalizzaNome(nomeUtente)
                ))
          )
      : undefined;

  const classeRiferimento =
    gruppoStudenteIscritto?.nome.trim().toUpperCase() ?? classeBase;

  // Reset del canale quando si cambia materia (lato studente)
  const [materiaPrecedente, setMateriaPrecedente] = useState(materiaStudente);
  if (ruolo === 'studente' && materiaPrecedente !== materiaStudente) {
    setMateriaPrecedente(materiaStudente);
    setTipoCanale('classe');
    setConfermaInvio('');
  }

  const etichettaRuolo = (ruoloMsg: RuoloUtente): string => {
    if (ruoloMsg === 'docente') return 'Docente';
    if (ruoloMsg === 'famiglia') return 'Famiglia';
    return 'Studente DSA';
  };

  // =========================================================================
  // DETERMINAZIONE STANZA E CANALE ATTIVO
  // =========================================================================
  const stanzeIstituto = stanzeChat.filter((s) => s.istitutoId === istitutoCorrenteId);
  const stanzeDocente = stanzeIstituto.filter(
    (s) => !s.docenteId || s.docenteId === utenteId
  );
  const stanzeDisponibiliDocente =
    stanzeDocente.length > 0 ? stanzeDocente : stanzeIstituto;

  const stanzaDocenteAttiva =
    stanzeDisponibiliDocente.find((s) => s.id === stanzaDocenteId) ??
    stanzeDisponibiliDocente[0] ??
    null;

  const docenteClasseFissata = Boolean(
    ruolo === 'docente' && classeDocenteAttiva && materiaAttiva
  );

  const materiaCorrente =
    ruolo === 'docente'
      ? docenteClasseFissata
        ? (materiaAttiva as string)
        : (stanzaDocenteAttiva?.materia ?? 'Scienze')
      : materiaStudente;

  const classeCorrente =
    ruolo === 'docente'
      ? docenteClasseFissata
        ? (classeDocenteAttiva as string).trim().toUpperCase()
        : (stanzaDocenteAttiva?.classe ?? '2A')
      : classeRiferimento;

  const gruppoAttivoCorrente = gruppiClasse.find(
    (g) =>
      g.istitutoId === istitutoCorrenteId &&
      g.nome.trim().toUpperCase() === classeCorrente.trim().toUpperCase() &&
      (g.materiaId ?? generaMateriaId(g.materia)) === generaMateriaId(materiaCorrente)
  );

  const ottieniIdStudenteDaNome = (nome: string): string => {
    const norm = normalizzaNome(nome);
    const partMatch = gruppoAttivoCorrente?.partecipanti?.find(
      (p) => normalizzaNome(p.nome) === norm
    );
    if (partMatch) {
      return partMatch.id ?? generaIdStudenteDaEmail(partMatch.email);
    }
    const contatto = trovaContattoStudentePerNome(nome);
    if (contatto) return contatto.id;
    return `stu-${norm.replace(/\s+/g, '-')}`;
  };

  const contatti = ottieniContattiChatMateria({
    istitutoId: istitutoCorrenteId,
    classe: classeCorrente,
    materia: materiaCorrente,
  });

  const canaleEffettivo: TipoCanaleChat =
    ruolo === 'studente' && !contatti.chatGruppoAttiva ? 'privato' : tipoCanale;

  const docenteId = contatti.docenteId ?? 'doc-1';
  const docenteNome = contatti.docenteNome ?? 'Docente della materia';

  const studentiClasseDsa = contatti.studentiClasse.filter((nome) => {
    if (ruolo === 'studente') return true;
    return normalizzaNome(nome) !== normalizzaNome(nomeUtente);
  });

  const nomeStudenteTarget =
    ruolo === 'docente'
      ? studentiClasseDsa.includes(studentePrivatoSelezionato)
        ? studentePrivatoSelezionato
        : (studentiClasseDsa[0] ?? '')
      : '';

  const stanzaGruppoMatch = stanzeIstituto.find(
    (s) =>
      s.studentiAbilitati.length === 0 &&
      (s.materiaId ?? generaMateriaId(s.materia)) === generaMateriaId(materiaCorrente) &&
      (s.classe.trim().toUpperCase() === classeCorrente.trim().toUpperCase() ||
        s.nomeStanza.trim().toUpperCase() === classeCorrente.trim().toUpperCase())
  );

  const nomeStudentePrivatoMatch =
    ruolo === 'studente' ? nomeUtente : nomeStudenteTarget;
  const stanzaPrivataMatch =
    canaleEffettivo === 'privato'
      ? stanzeIstituto.find(
          (s) =>
            s.studentiAbilitati.length > 0 &&
            (s.materiaId ?? generaMateriaId(s.materia)) === generaMateriaId(materiaCorrente) &&
            s.studentiAbilitati.some(
              (n) => normalizzaNome(n) === normalizzaNome(nomeStudentePrivatoMatch)
            ) &&
            (!docenteId || !s.docenteId || s.docenteId === docenteId)
        )
      : undefined;

  const stanzaIdAttiva =
    (canaleEffettivo === 'privato' ? stanzaPrivataMatch?.id : stanzaGruppoMatch?.id) ??
    contatti.stanzaId ??
    stanzaDocenteAttiva?.id ??
    `stanza-${generaMateriaId(materiaCorrente)}-${classeCorrente.toLowerCase()}`;

  const interlocutoreId =
    canaleEffettivo === 'privato'
      ? ruolo === 'studente'
        ? docenteId
        : nomeStudenteTarget
          ? ottieniIdStudenteDaNome(nomeStudenteTarget)
          : undefined
      : undefined;

  const interlocutoreEmail =
    ruolo === 'docente' && nomeStudenteTarget
      ? (gruppoAttivoCorrente?.partecipanti?.find(
          (p) => normalizzaNome(p.nome) === normalizzaNome(nomeStudenteTarget)
        )?.email ?? trovaContattoStudentePerNome(nomeStudenteTarget)?.email)
      : undefined;

  const interlocutoreNome =
    canaleEffettivo === 'privato'
      ? ruolo === 'studente'
        ? docenteNome
        : nomeStudenteTarget
      : undefined;

  const messaggiVisualizzati = ottieniMessaggiFiltrati({
    tipoCanale: ruolo === 'famiglia' ? 'classe' : canaleEffettivo,
    istitutoId: istitutoCorrenteId,
    classeId: classeCorrente,
    materiaId: generaMateriaId(materiaCorrente),
    utenteCorrenteId: utenteId,
    interlocutoreId,
  });

  useEffect(() => {
    const el = chatLogRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [stanzaIdAttiva, canaleEffettivo, interlocutoreId, messaggiVisualizzati.length]);

  useEffect(() => {
    if (ruolo !== 'docente') {
      setStudentiInsegnati([]);
      return;
    }
    let annullato = false;
    didatticaApi
      .elencoStudentiMateria({
        materia: materiaCorrente,
        solo_miei_studenti: true,
      })
      .then((lista) => {
        if (!annullato) {
          setStudentiInsegnati(
            lista.map((s) => ({
              id: s.id,
              nome: s.nome,
              email: s.email,
              classe: s.classe,
            }))
          );
        }
      })
      .catch(() => {
        if (!annullato) setStudentiInsegnati([]);
      });
    return () => {
      annullato = true;
    };
  }, [ruolo, materiaCorrente, istitutoCorrenteId]);

  const gestisciInvioMessaggio = (evento: FormEvent) => {
    evento.preventDefault();
    const testoPulito = testoMessaggio.trim();
    if (!testoPulito) return;

    const canaleInvio: TipoCanaleChat =
      ruolo === 'famiglia' ? 'classe' : canaleEffettivo;

    if (canaleInvio === 'privato' && !interlocutoreId) return;

    inviaMessaggioFiltrato({
      stanzaId: stanzaIdAttiva,
      tipoCanale: canaleInvio,
      classeId: classeCorrente,
      materiaId: generaMateriaId(materiaCorrente),
      materia: materiaCorrente,
      mittenteId: utenteId,
      autore: nomeUtente,
      ruolo,
      testo: testoPulito,
      destinatarioId: canaleInvio === 'privato' ? interlocutoreId : undefined,
      destinatarioNome: canaleInvio === 'privato' ? interlocutoreNome : undefined,
    });

    if (canaleInvio === 'privato' && ruolo === 'studente') {
      inviaNotifica({
        destinatarioRuolo: 'docente',
        istitutoId: istitutoCorrenteId,
        docenteId: docenteId,
        studenteId: utenteId,
        studenteRiferimento: nomeUtente,
        classeId: classeCorrente,
        materiaId: generaMateriaId(materiaCorrente),
        materia: materiaCorrente,
        tipo: 'comunicazione',
        titolo: `Messaggio privato in ${materiaCorrente}`,
        messaggio: `${nomeUtente} ti ha scritto in privato su ${materiaCorrente}.`,
      });
    } else if (canaleInvio === 'privato' && ruolo === 'docente' && interlocutoreNome) {
      inviaNotifica({
        destinatarioRuolo: 'studente',
        istitutoId: istitutoCorrenteId,
        docenteId: utenteId,
        studenteId: interlocutoreId,
        studenteEmail: interlocutoreEmail,
        studenteRiferimento: interlocutoreNome,
        classeId: classeCorrente,
        materiaId: generaMateriaId(materiaCorrente),
        materia: materiaCorrente,
        tipo: 'comunicazione',
        titolo: `Messaggio dal docente di ${materiaCorrente}`,
        messaggio: `${nomeUtente} ti ha scritto nella chat individuale (${classeCorrente} — ${materiaCorrente}).`,
      });
    } else if (ruolo === 'famiglia') {
      inviaNotifica({
        destinatarioRuolo: 'docente',
        istitutoId: istitutoCorrenteId,
        docenteId: docenteId,
        studenteRiferimento: figlioAttivo?.nome,
        classeId: classeCorrente,
        materia: materiaCorrente,
        tipo: 'comunicazione',
        titolo: `Nuovo messaggio famiglia in ${materiaCorrente}`,
        messaggio: `${nomeUtente} ha scritto nel canale classe ${classeCorrente} — ${materiaCorrente}.`,
      });
    }

    setTestoMessaggio('');
    setConfermaInvio(
      canaleInvio === 'privato'
        ? `Messaggio privato inviato a ${interlocutoreNome}.`
        : `Messaggio inviato al gruppo classe ${classeCorrente} (${materiaCorrente}).`
    );
  };

  // =========================================================================
  // VISTA STUDENTE: GRUPPO CLASSE DSA + CHAT PRIVATA CLICCANDO SUL DOCENTE
  // =========================================================================
  if (ruolo === 'studente') {
    const apreChatDocente = () => {
      setTipoCanale('privato');
      setConfermaInvio('');
    };

    const apreChatGruppo = () => {
      if (!contatti.chatGruppoAttiva) return;
      setTipoCanale('classe');
      setConfermaInvio('');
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
                  {materiaCorrente} · Classe {classeCorrente} · {nomeIstitutoCorrente}
                </span>
              </div>
              <h1 className="page-title">Chat di {materiaCorrente}</h1>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                {contatti.chatGruppoAttiva
                  ? 'Scrivi nel gruppo classe (riservato esclusivamente agli studenti DSA della classe) oppure clicca sul nome del docente per aprire la chat individuale.'
                  : 'Clicca sul nome del docente qui sotto per scrivere direttamente in privato.'}
              </p>
            </div>

            <button
              type="button"
              className={`btn ${canaleEffettivo === 'privato' ? 'btn-primary' : 'btn-outline'}`}
              onClick={apreChatDocente}
              title={`Apri la chat privata con ${docenteNome}`}
              style={{
                borderRadius: '999px',
                padding: '8px 14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span
                className="avatar-circle sm"
                aria-hidden="true"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--accent-primary-text)',
                }}
              >
                {ottieniIniziali(docenteNome)}
              </span>
              <span>{docenteNome}</span>
              <span className="card-meta" style={{ fontSize: '0.76rem', color: 'inherit' }}>
                (Chat privata)
              </span>
            </button>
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
          {/* COLONNA LATERALE CANALI */}
          <aside
            className="card"
            aria-label="Canali chat della materia"
            style={{
              flex: '1 1 280px',
              minWidth: 0,
              padding: '16px',
              display: 'grid',
              gap: '12px',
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
              Canali {materiaCorrente}
            </strong>

            {contatti.chatGruppoAttiva ? (
              <button
                type="button"
                aria-pressed={canaleEffettivo === 'classe'}
                onClick={apreChatGruppo}
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-lg)',
                  border:
                    canaleEffettivo === 'classe'
                      ? '2px solid var(--accent-primary)'
                      : '1px solid var(--border-color)',
                  backgroundColor:
                    canaleEffettivo === 'classe'
                      ? 'var(--accent-primary-soft)'
                      : 'var(--bg-primary)',
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'grid',
                  gap: '4px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                    Gruppo Classe {classeCorrente}
                  </strong>
                  <span className="value-pill mono-num" style={{ fontSize: '0.72rem' }}>
                    {contatti.studentiClasse.length} DSA
                  </span>
                </div>
                <span className="card-meta" style={{ fontSize: '0.82rem' }}>
                  Visibile a tutti gli studenti DSA della classe e al docente.
                </span>
              </button>
            ) : (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px dashed var(--border-strong)',
                  fontSize: '0.82rem',
                  color: 'var(--text-secondary)',
                }}
              >
                Il gruppo classe si attiva quando nella classe sono presenti almeno 2 studenti
                DSA.
              </div>
            )}

            <button
              type="button"
              aria-pressed={canaleEffettivo === 'privato'}
              onClick={apreChatDocente}
              style={{
                width: '100%',
                padding: '12px 14px',
                borderRadius: 'var(--radius-lg)',
                border:
                  canaleEffettivo === 'privato'
                    ? '2px solid var(--accent-primary)'
                    : '1px solid var(--border-color)',
                backgroundColor:
                  canaleEffettivo === 'privato'
                    ? 'var(--accent-primary-soft)'
                    : 'var(--bg-primary)',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'grid',
                gap: '4px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="avatar-circle sm" aria-hidden="true">
                  {ottieniIniziali(docenteNome)}
                </span>
                <div style={{ display: 'grid', gap: '2px' }}>
                  <strong style={{ fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                    {docenteNome}
                  </strong>
                  <span className="card-meta" style={{ fontSize: '0.8rem' }}>
                    Chat privata individuale
                  </span>
                </div>
              </div>
            </button>

            {contatti.chatGruppoAttiva && (
              <div
                style={{
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border-color)',
                  display: 'grid',
                  gap: '6px',
                }}
              >
                <span className="card-meta" style={{ fontWeight: 700, fontSize: '0.8rem' }}>
                  Studenti DSA nella classe ({contatti.studentiClasse.length})
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {contatti.studentiClasse.map((studente) => (
                    <span key={studente} className="value-pill" style={{ fontSize: '0.78rem' }}>
                      {studente}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* CONVERSAZIONE ATTIVA */}
          <section
            className="card"
            aria-label={
              canaleEffettivo === 'privato'
                ? `Chat privata con ${docenteNome}`
                : `Chat gruppo classe ${classeCorrente} ${materiaCorrente}`
            }
            style={{
              flex: '999 1 480px',
              minWidth: 0,
              display: 'grid',
              gap: '16px',
              boxShadow: 'var(--shadow-md)',
            }}
          >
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
              <div>
                <h2 style={{ margin: 0, fontSize: '1.18rem' }}>
                  {canaleEffettivo === 'privato'
                    ? `Chat privata con ${docenteNome}`
                    : `Gruppo Classe ${classeCorrente} — ${materiaCorrente}`}
                </h2>
                <span className="card-meta" style={{ fontSize: '0.85rem' }}>
                  {canaleEffettivo === 'privato' ? (
                    'Solo tu e il docente potete leggere questi messaggi.'
                  ) : (
                    <>
                      Docente:{' '}
                      <button
                        type="button"
                        onClick={apreChatDocente}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: 'var(--accent-primary-text)',
                          fontWeight: 700,
                          textDecoration: 'underline',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          fontSize: 'inherit',
                        }}
                      >
                        {docenteNome}
                      </button>{' '}
                      (clicca sul nome per scrivergli in privato)
                    </>
                  )}
                </span>
              </div>

              <span className="subject-tag">
                {canaleEffettivo === 'privato' ? 'Privato' : 'Gruppo DSA'}
              </span>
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
                maxHeight: '500px',
                overflowY: 'auto',
              }}
            >
              {messaggiVisualizzati.length === 0 ? (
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
                  {canaleEffettivo === 'privato'
                    ? `Nessun messaggio privato ancora con ${docenteNome}. Scrivi pure qui sotto!`
                    : 'Nessun messaggio ancora nel gruppo classe. Inizia la conversazione!'}
                </div>
              ) : (
                messaggiVisualizzati.map((msg) => {
                  const isMio = msg.mittenteId === utenteId || msg.autore === nomeUtente;
                  const isDocente = msg.ruolo === 'docente';

                  return (
                    <article
                      key={msg.id}
                      className={`chat-bubble ${isDocente ? 'docente' : ''}`.trim()}
                      style={{
                        width: 'fit-content',
                        maxWidth: 'min(92%, 620px)',
                        alignSelf: isMio ? 'flex-end' : 'flex-start',
                        borderRadius: '18px',
                        borderBottomRightRadius: isMio ? '6px' : '18px',
                        borderBottomLeftRadius: isMio ? '18px' : '6px',
                        boxShadow: 'var(--shadow-xs)',
                        ...(isMio
                          ? {
                              backgroundColor: 'var(--accent-audio-soft)',
                              borderColor: 'var(--accent-audio)',
                            }
                          : undefined),
                      }}
                    >
                      <div className="chat-meta" style={{ gap: '12px', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                          <span className="avatar-circle sm" aria-hidden="true">
                            {ottieniIniziali(msg.autore)}
                          </span>
                          {isDocente && canaleEffettivo === 'classe' ? (
                            <button
                              type="button"
                              onClick={apreChatDocente}
                              title={`Apri chat privata con ${msg.autore}`}
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                fontWeight: 700,
                                color: 'var(--accent-primary-text)',
                                textDecoration: 'underline',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                                fontSize: 'inherit',
                              }}
                            >
                              {msg.autore}
                            </button>
                          ) : (
                            <strong style={{ color: 'var(--text-primary)' }}>{msg.autore}</strong>
                          )}
                          <span
                            className="user-badge"
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--bg-card)',
                              border: '1px solid var(--border-color)',
                            }}
                          >
                            {etichettaRuolo(msg.ruolo)}
                          </span>
                        </div>
                        <span className="mono-code" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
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
                {canaleEffettivo === 'privato'
                  ? `Scrivi o detta un messaggio privato a ${docenteNome}:`
                  : `Scrivi o detta nel gruppo classe ${classeCorrente} (${materiaCorrente}):`}
              </label>

              <textarea
                id="chat-nuovo-messaggio"
                rows={2}
                value={testoMessaggio}
                onChange={(e) => {
                  setTestoMessaggio(e.target.value);
                  if (confermaInvio) setConfermaInvio('');
                }}
                placeholder="Scrivi qui oppure usa il microfono..."
                className="form-textarea"
                style={{ minHeight: '80px', backgroundColor: 'var(--bg-card)' }}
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
                  <span>
                    {canaleEffettivo === 'privato' ? 'Invia al docente' : 'Invia al gruppo'}
                  </span>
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
      </div>
    );
  }

  // =========================================================================
  // VISTA DOCENTE / FAMIGLIA: GRUPPI CLASSE DSA + CHAT PRIVATE (DOCENTE)
  // =========================================================================
  const stanzeVistaNonStudente =
    ruolo === 'docente'
      ? stanzeDisponibiliDocente
      : stanzeIstituto.filter((s) => {
          if (s.classe.trim().toUpperCase() !== classeRiferimento) return false;
          const gruppo = gruppiClasse.find(
            (g) =>
              g.istitutoId === s.istitutoId &&
              g.nome.trim().toUpperCase() === s.classe.trim().toUpperCase() &&
              normalizzaNome(g.materia) === normalizzaNome(s.materia)
          );
          if (!gruppo) return true;
          const refNome = figlioAttivo?.nome ?? nomeUtente;
          return gruppo.studentiAbilitati.some(
            (n) => normalizzaNome(n) === normalizzaNome(refNome)
          );
        });

  const gestisciAggiungiAlunnoViaEmail = (e: FormEvent) => {
    e.preventDefault();
    setErrorePartecipante('');
    if (!gruppoAttivoCorrente) return;
    const emailPulita = emailNuovoPartecipante.trim().toLowerCase();
    const stuAbilitato = studentiInsegnati.find(
      (s) => s.email.trim().toLowerCase() === emailPulita
    );
    if (!stuAbilitato) {
      setErrorePartecipante(
        `Puoi aggiungere al gruppo solo gli studenti a cui insegni ${materiaCorrente}.`
      );
      return;
    }
    const res = aggiungiPartecipanteEmailAClasse({
      gruppoId: gruppoAttivoCorrente.id,
      email: stuAbilitato.email,
      nome: stuAbilitato.nome,
      docenteId: utenteId,
      docenteNome: nomeUtente,
    });
    if (!res.ok) {
      setErrorePartecipante(res.errore ?? 'Errore durante aggiunta partecipante.');
      return;
    }
    setEmailNuovoPartecipante('');
    setConfermaInvio(
      `Studente ${res.partecipante?.nome ?? ''} aggiunto a ${classeCorrente} e notificato.`
    );
  };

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
          <div style={{ display: 'grid', gap: '6px' }}>
            <span className="subject-tag">
              {docenteClasseFissata
                ? `${materiaCorrente} · Classe ${classeCorrente} · ${nomeIstitutoCorrente}`
                : `Comunicazione Didattica · ${nomeIstitutoCorrente}`}
            </span>
            <h1 className="page-title">
              {docenteClasseFissata
                ? `Chat Classe ${classeCorrente} — ${materiaCorrente}`
                : ruolo === 'docente'
                  ? 'Chat Classi DSA e Messaggi Privati'
                  : 'Chat di Materia e Classe'}
            </h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              {ruolo === 'docente'
                ? 'Scrivi nel gruppo della classe oppure clicca su un alunno della classe per aprire la chat individuale con lui.'
                : 'Segui gli aggiornamenti del docente per la classe di tuo figlio.'}
            </p>
          </div>
          <span className="score-badge mono-code">
            {docenteClasseFissata
              ? `${contatti.studentiClasse.length} alunni DSA`
              : `${stanzeVistaNonStudente.length} ${
                  stanzeVistaNonStudente.length === 1 ? 'classe/materia' : 'classi/materie'
                }`}
          </span>
        </div>
      </section>

      {!docenteClasseFissata && stanzeVistaNonStudente.length === 0 ? (
        <section className="card">
          <p className="card-meta" style={{ margin: 0 }}>
            Nessuna stanza chat disponibile al momento.
          </p>
        </section>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '20px' }}>
          <aside
            className="card"
            style={{
              flex: '1 1 290px',
              minWidth: 0,
              maxWidth: '100%',
              boxSizing: 'border-box',
              overflow: 'hidden',
              padding: '16px',
              display: 'grid',
              gap: '12px',
            }}
          >
            {!docenteClasseFissata && (
              <>
                <strong
                  style={{
                    fontFamily: 'Lexend, sans-serif',
                    fontSize: '0.82rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.07em',
                    color: 'var(--text-muted)',
                  }}
                >
                  Classi e materie
                </strong>
                {stanzeVistaNonStudente.map((stanza) => {
                  const attiva = stanza.id === stanzaIdAttiva;
                  return (
                    <button
                      key={stanza.id}
                      type="button"
                      aria-pressed={attiva}
                      onClick={() => {
                        setStanzaDocenteId(stanza.id);
                        setTipoCanale('classe');
                        setConfermaInvio('');
                      }}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-md)',
                        border: attiva
                          ? '2px solid var(--accent-primary)'
                          : '1px solid var(--border-color)',
                        backgroundColor: attiva
                          ? 'var(--accent-primary-soft)'
                          : 'var(--bg-primary)',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'grid',
                        gap: '4px',
                      }}
                    >
                      <span className="subject-tag" style={{ fontSize: '0.68rem', width: 'fit-content' }}>
                        {stanza.materia}
                      </span>
                      <strong>{stanza.nomeStanza}</strong>
                    </button>
                  );
                })}
              </>
            )}

            {ruolo === 'docente' && (
              <div
                style={{
                  paddingTop: docenteClasseFissata ? 0 : '10px',
                  borderTop: docenteClasseFissata ? 'none' : '1px solid var(--border-color)',
                  display: 'grid',
                  gap: '8px',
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
                  Canali Classe {classeCorrente}
                </strong>
                <button
                  type="button"
                  className={`btn btn-sm ${canaleEffettivo === 'classe' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setTipoCanale('classe');
                    setConfermaInvio('');
                  }}
                  style={{ justifyContent: 'flex-start' }}
                >
                  Gruppo Classe {classeCorrente} ({contatti.studentiClasse.length} DSA)
                </button>

                <strong
                  style={{
                    fontSize: '0.82rem',
                    color: 'var(--text-secondary)',
                    marginTop: '6px',
                  }}
                >
                  Alunni della classe (clicca per chat privata)
                </strong>

                {feedbackRimozione && (
                  <div
                    role="status"
                    className="quiz-feedback correct"
                    style={{ marginTop: 0, padding: '8px 10px', fontSize: '0.84rem' }}
                  >
                    {feedbackRimozione}
                  </div>
                )}

                {studentiClasseDsa.length === 0 ? (
                  <span className="card-meta">
                    Nessun alunno iscritto in questa classe. Aggiungilo qui sotto tramite
                    e-mail istituzionale.
                  </span>
                ) : (
                  studentiClasseDsa.map((stud) => {
                    const attivo =
                      canaleEffettivo === 'privato' && nomeStudenteTarget === stud;
                    const emailStu = gruppoAttivoCorrente?.partecipanti?.find(
                      (p) => normalizzaNome(p.nome) === normalizzaNome(stud)
                    )?.email;
                    const inConferma = studenteInConfermaRimozione === stud;
                    return (
                      <div
                        key={stud}
                        style={{
                          display: 'grid',
                          gap: '6px',
                        }}
                      >
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'stretch' }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${attivo ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => {
                              setStudentePrivatoSelezionato(stud);
                              setTipoCanale('privato');
                              setConfermaInvio('');
                            }}
                            style={{
                              flex: 1,
                              justifyContent: 'flex-start',
                              textAlign: 'left',
                              height: 'auto',
                              padding: '8px 12px',
                              minWidth: 0,
                            }}
                          >
                            <span className="avatar-circle sm" aria-hidden="true">
                              {ottieniIniziali(stud)}
                            </span>
                            <span style={{ display: 'grid', gap: '1px', minWidth: 0 }}>
                              <span style={{ overflowWrap: 'anywhere' }}>{stud}</span>
                              {emailStu && (
                                <span style={{ fontSize: '0.72rem', opacity: 0.85, overflowWrap: 'anywhere' }}>
                                  {emailStu}
                                </span>
                              )}
                            </span>
                          </button>

                          {gruppoAttivoCorrente && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              aria-label={`Rimuovi ${stud} dal gruppo`}
                              title={`Rimuovi ${stud} dal gruppo`}
                              onClick={() => {
                                setFeedbackRimozione('');
                                setStudenteInConfermaRimozione(inConferma ? null : stud);
                              }}
                              style={{
                                minWidth: '44px',
                                padding: '0 10px',
                                flexShrink: 0,
                              }}
                            >
                              ×
                            </button>
                          )}
                        </div>

                        {inConferma && gruppoAttivoCorrente && (
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '6px',
                              padding: '8px 10px',
                              borderRadius: 'var(--radius-md)',
                              backgroundColor: 'var(--accent-warning-soft)',
                              border: '1px solid var(--accent-warning-border)',
                              fontSize: '0.82rem',
                            }}
                          >
                            <span>Rimuovere <strong>{stud}</strong>?</span>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger"
                                style={{ minHeight: '34px', padding: '4px 10px' }}
                                onClick={() => {
                                  rimuoviStudenteDaClasse(gruppoAttivoCorrente.id, stud);
                                  if (studentePrivatoSelezionato === stud) {
                                    setStudentePrivatoSelezionato('');
                                    setTipoCanale('classe');
                                  }
                                  setStudenteInConfermaRimozione(null);
                                  setFeedbackRimozione(
                                    `${stud} rimosso dal gruppo ${gruppoAttivoCorrente.nome}.`
                                  );
                                }}
                              >
                                Conferma
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                style={{ minHeight: '34px', padding: '4px 10px' }}
                                onClick={() => setStudenteInConfermaRimozione(null)}
                              >
                                Annulla
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {gruppoAttivoCorrente && (() => {
                  const emailGiaNelGruppo = new Set(
                    (gruppoAttivoCorrente.partecipanti ?? []).map((p) =>
                      p.email.trim().toLowerCase()
                    )
                  );
                  const nomiGiaNelGruppo = new Set(
                    gruppoAttivoCorrente.studentiAbilitati.map((n) => normalizzaNome(n))
                  );
                  const candidatiDisponibili = studentiInsegnati.filter(
                    (s) =>
                      !emailGiaNelGruppo.has(s.email.trim().toLowerCase()) &&
                      !nomiGiaNelGruppo.has(normalizzaNome(s.nome))
                  );
                  return (
                    <div
                      style={{
                        display: 'grid',
                        gap: '10px',
                        marginTop: '8px',
                        paddingTop: '10px',
                        borderTop: '1px solid var(--border-color)',
                      }}
                    >
                      <form
                        onSubmit={gestisciAggiungiAlunnoViaEmail}
                        style={{ display: 'grid', gap: '6px' }}
                      >
                        <label
                          htmlFor="chat-aggiungi-email"
                          className="card-meta"
                          style={{ fontWeight: 700 }}
                        >
                          Aggiungi un tuo studente ({materiaCorrente})
                        </label>
                        {candidatiDisponibili.length > 0 ? (
                          <select
                            id="chat-aggiungi-email"
                            className="form-select"
                            style={{ minHeight: '38px', fontSize: '0.84rem' }}
                            value={emailNuovoPartecipante}
                            onChange={(e) => {
                              setEmailNuovoPartecipante(e.target.value);
                              if (errorePartecipante) setErrorePartecipante('');
                            }}
                          >
                            <option value="">Seleziona uno studente...</option>
                            {candidatiDisponibili.map((s) => (
                              <option key={s.id} value={s.email}>
                                {s.nome} ({s.classe || 'Classe'}) — {s.email}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="card-meta" style={{ fontSize: '0.8rem' }}>
                            Tutti gli studenti a cui insegni {materiaCorrente} sono già nel gruppo.
                          </span>
                        )}
                        <button
                          type="submit"
                          className="btn btn-sm btn-outline"
                          disabled={candidatiDisponibili.length === 0 || !emailNuovoPartecipante}
                        >
                          + Aggiungi al gruppo
                        </button>
                        {errorePartecipante && (
                          <span style={{ fontSize: '0.8rem', color: 'var(--accent-danger-text)' }}>
                            {errorePartecipante}
                          </span>
                        )}
                      </form>

                      <div
                        style={{
                          display: 'grid',
                          gap: '6px',
                          paddingTop: '8px',
                          borderTop: '1px solid var(--border-color)',
                        }}
                      >
                        {confermaEliminaGruppo ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              style={{ flex: 1 }}
                              onClick={() => {
                                eliminaGruppoClasse(gruppoAttivoCorrente.id);
                                setConfermaEliminaGruppo(false);
                                onGruppoEliminato?.();
                              }}
                            >
                              Conferma elimina gruppo
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              onClick={() => setConfermaEliminaGruppo(false)}
                            >
                              Annulla
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setConfermaEliminaGruppo(true)}
                          >
                            Elimina intero gruppo {gruppoAttivoCorrente.nome}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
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
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                paddingBottom: '10px',
                borderBottom: '1px solid var(--border-color)',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
                  {ruolo === 'docente' && canaleEffettivo === 'privato'
                    ? `Chat privata con ${nomeStudenteTarget}`
                    : `Gruppo Classe ${classeCorrente} — ${materiaCorrente}`}
                </h2>
                <span className="card-meta">
                  {ruolo === 'docente' && canaleEffettivo === 'privato'
                    ? 'Conversazione individuale tra te e lo studente.'
                    : `Visibile agli studenti DSA della classe ${classeCorrente}.`}
                </span>
              </div>
              <span className="subject-tag">{materiaCorrente}</span>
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
                maxHeight: '500px',
                overflowY: 'auto',
              }}
            >
              {messaggiVisualizzati.length === 0 ? (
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
                  Nessun messaggio in questo canale.
                </div>
              ) : (
                messaggiVisualizzati.map((msg) => {
                  const isMio = msg.mittenteId === utenteId || msg.autore === nomeUtente;
                  return (
                    <article
                      key={msg.id}
                      className={`chat-bubble ${msg.ruolo === 'docente' ? 'docente' : ''}`.trim()}
                      style={{
                        width: 'fit-content',
                        maxWidth: 'min(92%, 620px)',
                        alignSelf: isMio ? 'flex-end' : 'flex-start',
                        borderRadius: '18px',
                        boxShadow: 'var(--shadow-xs)',
                      }}
                    >
                      <div className="chat-meta" style={{ gap: '10px', marginBottom: '6px' }}>
                        <strong>{msg.autore}</strong>
                        <span className="card-meta">{etichettaRuolo(msg.ruolo)}</span>
                        <span className="mono-code card-meta">{msg.orario}</span>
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
              <textarea
                rows={2}
                value={testoMessaggio}
                onChange={(e) => {
                  setTestoMessaggio(e.target.value);
                  if (confermaInvio) setConfermaInvio('');
                }}
                placeholder="Scrivi un messaggio..."
                className="form-textarea"
                style={{ minHeight: '78px', backgroundColor: 'var(--bg-card)' }}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between' }}>
                <VoiceDictationButton
                  etichetta="Detta messaggio"
                  onTrascrizione={(testoVocale) =>
                    setTestoMessaggio((prev) =>
                      prev.trim() ? `${prev.trim()} ${testoVocale}` : testoVocale
                    )
                  }
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!testoMessaggio.trim()}
                >
                  Invia messaggio
                </button>
              </div>
              {confermaInvio && (
                <div role="status" className="quiz-feedback correct" style={{ marginTop: 0 }}>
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
