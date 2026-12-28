import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';
import type { TipoNotifica } from '../../context/DidatticaContext';

import type { NavigazioneDocente, NavigazioneFamiglia } from '../../types/models';

export type SezioneAttiva =
  | 'lezioni'
  | 'quiz'
  | 'chat'
  | 'chat_private'
  | 'archivio_pubblico'
  | 'badge';

interface TopbarProps {
  sezioneAttiva: SezioneAttiva;
  sidebarAperta: boolean;
  onToggleSidebar: () => void;
  onApriImpostazioni: () => void;
  materiaAttiva?: string | null;
  gruppoStudenteAttivo?: string | null;
  badgeStudenteAttivi?: boolean;
  archivioPubblicoAttivo?: boolean;
  profiloStudenteAttivo?: boolean;
  onApriProfiloStudente?: () => void;
  avvisiDocenteAttivi?: boolean;
  onApriAvvisiDocente?: () => void;
  navigazioneDocente?: NavigazioneDocente;
  navigazioneFamiglia?: NavigazioneFamiglia;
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

function etichettaTipoNotifica(tipo: TipoNotifica): string {
  switch (tipo) {
    case 'allerta_errori':
      return 'Allerta difficoltà';
    case 'suggerimento_ripasso':
      return 'Suggerimento ripasso';
    case 'traguardo_raggiunto':
      return 'Traguardo';
    case 'nuovo_materiale':
      return 'Nuovo materiale';
    case 'consegna_quiz':
      return 'Quiz consegnato';
    case 'revisione_quiz':
      return 'Quiz revisionato';
    default:
      return 'Comunicazione';
  }
}

export function Topbar({
  sezioneAttiva,
  sidebarAperta,
  onToggleSidebar,
  onApriImpostazioni,
  materiaAttiva,
  gruppoStudenteAttivo,
  badgeStudenteAttivi = false,
  archivioPubblicoAttivo = false,
  profiloStudenteAttivo = false,
  onApriProfiloStudente,
  avvisiDocenteAttivi = false,
  onApriAvvisiDocente,
  navigazioneDocente,
  navigazioneFamiglia,
}: TopbarProps) {
  const { utente, ruolo, nomeUtente, istitutoAttivo, figlioAttivo } = useAuth();

  const {
    ottieniXpStudente,
    ottieniProgressoIndividuale,
    notifiche,
    segnaNotificaLetta,
    confermaPresaVisione,
    segnaTutteNotificheLette,
  } = useDidattica();

  const [pannelloNotificheAperto, setPannelloNotificheAperto] = useState(false);
  const [xpBump, setXpBump] = useState(false);
  const notificheWrapRef = useRef<HTMLDivElement>(null);

  const progressoGlobale =
    ruolo === 'studente' && utente?.id
      ? ottieniProgressoIndividuale({ studenteId: utente.id })
      : null;

  const xpFallback = ruolo === 'studente' ? ottieniXpStudente(nomeUtente) : 0;
  const xpStudente =
    ruolo === 'studente'
      ? progressoGlobale && progressoGlobale.quizCompletati > 0
        ? progressoGlobale.puntiAttuali
        : xpFallback
      : 0;

  const prevXpRef = useRef<number>(xpStudente);

  useEffect(() => {
    if (ruolo === 'studente' && xpStudente !== prevXpRef.current) {
      prevXpRef.current = xpStudente;
      const startTimer = window.setTimeout(() => setXpBump(true), 0);
      const endTimer = window.setTimeout(() => setXpBump(false), 260);
      return () => {
        window.clearTimeout(startTimer);
        window.clearTimeout(endTimer);
      };
    }
    prevXpRef.current = xpStudente;
  }, [ruolo, xpStudente]);

  useEffect(() => {
    if (!pannelloNotificheAperto) return;

    const gestisciKeyDown = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        setPannelloNotificheAperto(false);
      }
    };

    const gestisciClickEsterno = (evento: MouseEvent) => {
      if (
        notificheWrapRef.current &&
        !notificheWrapRef.current.contains(evento.target as Node)
      ) {
        setPannelloNotificheAperto(false);
      }
    };

    window.addEventListener('keydown', gestisciKeyDown);
    document.addEventListener('mousedown', gestisciClickEsterno);
    return () => {
      window.removeEventListener('keydown', gestisciKeyDown);
      document.removeEventListener('mousedown', gestisciClickEsterno);
    };
  }, [pannelloNotificheAperto]);

  const isBadgeAttivo = badgeStudenteAttivi || sezioneAttiva === 'badge';
  const isArchivioPubblicoAttivo =
    archivioPubblicoAttivo || sezioneAttiva === 'archivio_pubblico';

  const etichettaSezioneBase =
    sezioneAttiva === 'lezioni'
      ? ruolo === 'famiglia'
        ? 'Progressi'
        : 'Lezioni'
      : sezioneAttiva === 'quiz'
        ? 'Quiz'
        : sezioneAttiva === 'chat_private'
          ? 'Chat private'
          : sezioneAttiva === 'archivio_pubblico'
            ? 'Archivio Pubblico'
            : sezioneAttiva === 'badge'
              ? 'Badge'
              : 'Chat';

  const etichettaVistaDocente = (() => {
    if (!navigazioneDocente) return null;
    const { materia, vista, classeId } = navigazioneDocente;
    if (vista === 'avvisi') return 'Avvisi';
    if (vista === 'crea_classe') return `${materia} · Crea nuovo gruppo`;
    if (vista === 'classe_chat') return `${materia} · Gruppo ${classeId ?? ''} · Chat`;
    if (vista === 'classe_materiale') {
      return `${materia} · Gruppo ${classeId ?? ''} · Materiale`;
    }
    if (vista === 'classe_quiz') return `${materia} · Gruppo ${classeId ?? ''} · Quiz`;
    if (vista === 'archivio_privato') return 'Archivio privato';
    if (vista === 'archivio_pubblico') return 'Archivio Pubblico · Docenti';
    if (vista === 'i_miei_post') return 'I miei post pubblicati';
    if (vista === 'chat_private') return 'Chat private';
    if (vista === 'comunicazioni') return 'Comunicazioni Famiglie';
    if (vista === 'bozze_materiali') return 'Archivio privato · Bozze materiali';
    if (vista === 'bozze_quiz') return 'Archivio privato · Bozze quiz';
    if (vista === 'crea_materiale') return 'Archivio privato · Crea materiale';
    if (vista === 'crea_quiz') return 'Archivio privato · Crea quiz';
    return null;
  })();

  const etichettaVistaFamiglia = (() => {
    if (!navigazioneFamiglia) return null;
    if (navigazioneFamiglia.vista === 'aggiungi_studente') {
      return 'Aggiungi Studente';
    }
    if (navigazioneFamiglia.vista === 'andamento') {
      return 'Andamento e Badge';
    }
    if (navigazioneFamiglia.vista === 'comunicazioni') {
      return 'Comunicazioni Docenti';
    }
    return 'Dashboard Famiglia';
  })();

  const titoloSezione =
    ruolo === 'studente' && profiloStudenteAttivo
      ? 'Il mio profilo'
      : ruolo === 'studente' && sezioneAttiva === 'chat_private'
        ? 'Chat private'
        : ruolo === 'studente' && isArchivioPubblicoAttivo
          ? 'Archivio Pubblico'
          : ruolo === 'studente' && isBadgeAttivo
            ? 'Badge'
            : ruolo === 'docente' && avvisiDocenteAttivi
              ? 'Avvisi'
              : ruolo === 'docente' && etichettaVistaDocente
                ? etichettaVistaDocente
                : ruolo === 'famiglia' && etichettaVistaFamiglia
                  ? etichettaVistaFamiglia
                  : ruolo === 'studente' && materiaAttiva
                    ? gruppoStudenteAttivo
                      ? `${materiaAttiva} · Gruppo ${gruppoStudenteAttivo} · ${etichettaSezioneBase}`
                      : `${materiaAttiva} · ${etichettaSezioneBase}`
                    : etichettaSezioneBase;

  const classeStudente = utente?.classe || figlioAttivo?.classe;

  const sottotitoloContesto =
    ruolo === 'famiglia' && figlioAttivo
      ? `${figlioAttivo.nome} · Classe ${figlioAttivo.classe}`
      : ruolo === 'studente' && istitutoAttivo && classeStudente
        ? `${istitutoAttivo.nome} · Classe ${classeStudente}`
        : (istitutoAttivo?.nome ?? 'LumEdu');

  const nomeFiglioNorm = figlioAttivo ? normalizzaNome(figlioAttivo.nome) : '';
  const nomeStudenteNorm = normalizzaNome(nomeUtente);
  const classeStudenteUpper = utente?.classe?.trim().toUpperCase() ?? '';

  const notifichePertinenti =
    ruolo === 'docente'
      ? notifiche.filter((n) => {
          const matchRuolo =
            n.destinatarioRuolo === 'docente' || n.destinatarioRuolo === 'tutti';
          if (!matchRuolo) return false;
          if (n.istitutoId && istitutoAttivo?.id && n.istitutoId !== istitutoAttivo.id) {
            return false;
          }
          if (n.docenteId && utente?.id && n.docenteId !== utente.id) {
            return false;
          }
          return true;
        })
      : ruolo === 'famiglia'
        ? notifiche.filter((n) => {
            const matchRuolo =
              n.destinatarioRuolo === 'famiglia' || n.destinatarioRuolo === 'tutti';
            if (!matchRuolo) return false;
            if (n.istitutoId && istitutoAttivo?.id && n.istitutoId !== istitutoAttivo.id) {
              return false;
            }
            if (n.studenteId && figlioAttivo?.id) {
              return n.studenteId === figlioAttivo.id;
            }
            if (!n.studenteRiferimento || !nomeFiglioNorm) return true;
            return normalizzaNome(n.studenteRiferimento) === nomeFiglioNorm;
          })
        : ruolo === 'studente'
          ? notifiche.filter((n) => {
              const matchRuolo =
                n.destinatarioRuolo === 'studente' || n.destinatarioRuolo === 'tutti';
              if (!matchRuolo) return false;
              if (n.istitutoId && istitutoAttivo?.id && n.istitutoId !== istitutoAttivo.id) {
                return false;
              }
              const haDestinatarioSpecifico = Boolean(
                n.studenteEmail || n.studenteId || n.studenteRiferimento
              );
              if (
                !haDestinatarioSpecifico &&
                n.classeId &&
                classeStudenteUpper &&
                n.classeId.trim().toUpperCase() !== classeStudenteUpper
              ) {
                return false;
              }
              if (n.studenteEmail && utente?.email) {
                return (
                  n.studenteEmail.trim().toLowerCase() ===
                  utente.email.trim().toLowerCase()
                );
              }
              if (n.studenteId && utente?.id) {
                return n.studenteId === utente.id;
              }
              if (n.studenteRiferimento) {
                return normalizzaNome(n.studenteRiferimento) === nomeStudenteNorm;
              }
              return true;
            })
          : [];

  const nonLette = notifichePertinenti.filter((n) => !n.letta).length;
  const allerteNonLette =
    ruolo === 'docente'
      ? notifichePertinenti.filter((n) => n.tipo === 'allerta_errori' && !n.letta).length
      : 0;
  const daConfermare =
    ruolo === 'famiglia'
      ? notifichePertinenti.filter((n) => !n.presaVisioneDataOra).length
      : 0;

  const mostraCampanella =
    ruolo === 'docente' || ruolo === 'famiglia' || ruolo === 'studente';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-btn"
          aria-expanded={sidebarAperta}
          aria-controls="sidebar-principale"
          aria-label={
            sidebarAperta
              ? 'Comprimi o chiudi barra laterale'
              : 'Apri o espandi barra laterale'
          }
          onClick={onToggleSidebar}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <div className="breadcrumb">
          <span className="breadcrumb-title">{titoloSezione}</span>
          <span className="breadcrumb-sub" title={istitutoAttivo?.dominio}>
            {sottotitoloContesto}
          </span>
        </div>
      </div>

      <div className="topbar-right">
        {ruolo === 'studente' &&
          (onApriProfiloStudente ? (
            <button
              type="button"
              className={`xp-pill ${xpBump ? 'bump' : ''}`}
              aria-current={profiloStudenteAttivo ? 'page' : undefined}
              aria-label={`Punti esperienza: ${xpStudente} XP. Apri il tuo profilo e il riepilogo`}
              title="Vedi percorso individuale, cooperativo e riepilogo"
              onClick={onApriProfiloStudente}
              style={{
                cursor: 'pointer',
                border: 'none',
                boxShadow: profiloStudenteAttivo
                  ? '0 0 0 2px var(--accent-primary)'
                  : undefined,
              }}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              <span className="mono-num">{xpStudente}</span> XP
            </button>
          ) : (
            <span
              className={`xp-pill ${xpBump ? 'bump' : ''}`}
              aria-label={`Punti esperienza: ${xpStudente} XP`}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              <span className="mono-num">{xpStudente}</span> XP
            </span>
          ))}

        {mostraCampanella && (
          <div className="topbar-notif-wrap" ref={notificheWrapRef}>
            <button
              type="button"
              className="bell-btn"
              aria-expanded={pannelloNotificheAperto}
              aria-controls="pannello-notifiche-topbar"
              aria-label={`Apri notifiche: ${nonLette} non lette${
                ruolo === 'docente' && allerteNonLette > 0
                  ? `, ${allerteNonLette} allerte errori`
                  : ''
              }${
                ruolo === 'famiglia' && daConfermare > 0
                  ? `, ${daConfermare} da confermare`
                  : ''
              }`}
              onClick={() => setPannelloNotificheAperto((prev) => !prev)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {nonLette > 0 && (
                <span
                  className="bell-badge mono-num"
                  style={
                    allerteNonLette > 0
                      ? { backgroundColor: 'var(--warn-color)' }
                      : undefined
                  }
                >
                  {nonLette}
                </span>
              )}
              {ruolo === 'famiglia' && daConfermare > 0 && nonLette === 0 && (
                <span
                  className="bell-badge mono-num"
                  style={{ backgroundColor: 'var(--warn-color)' }}
                >
                  {daConfermare}
                </span>
              )}
            </button>

            {pannelloNotificheAperto && (
              <section
                id="pannello-notifiche-topbar"
                role="region"
                aria-label="Centro notifiche"
                className="notif-popover"
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <strong style={{ fontSize: '0.95em' }}>
                    Notifiche ({nonLette} non lette)
                  </strong>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Chiudi notifiche"
                    style={{
                      width: '36px',
                      height: '36px',
                      minWidth: '36px',
                      minHeight: '36px',
                    }}
                    onClick={() => setPannelloNotificheAperto(false)}
                  >
                    ✕
                  </button>
                </div>

                {ruolo === 'docente' && onApriAvvisiDocente && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    style={{ width: '100%', minHeight: '38px', fontSize: '0.8em' }}
                    onClick={() => {
                      setPannelloNotificheAperto(false);
                      onApriAvvisiDocente();
                    }}
                  >
                    {allerteNonLette > 0
                      ? `Apri sezione Avvisi (${allerteNonLette} allerte)`
                      : 'Apri sezione Avvisi completa'}
                  </button>
                )}

                {nonLette > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-soft"
                    style={{ width: '100%', minHeight: '38px', fontSize: '0.8em' }}
                    onClick={() =>
                      segnaTutteNotificheLette(
                        ruolo,
                        ruolo === 'famiglia'
                          ? figlioAttivo?.nome
                          : ruolo === 'studente'
                            ? nomeUtente
                            : undefined,
                        ruolo === 'docente' || ruolo === 'studente'
                          ? istitutoAttivo?.id
                          : undefined
                      )
                    }
                  >
                    Segna tutte come lette
                  </button>
                )}

                {notifichePertinenti.length === 0 ? (
                  <p className="card-meta" style={{ marginTop: '6px' }}>
                    Nessuna notifica per questa vista.
                  </p>
                ) : (
                  <div className="notifications-list">
                    {notifichePertinenti.map((notifica) => {
                      const isAllerta = notifica.tipo === 'allerta_errori';
                      return (
                        <article
                          key={notifica.id}
                          className={`notif-item ${notifica.letta ? '' : 'unread'}`}
                          style={
                            isAllerta
                              ? { borderLeft: '3px solid var(--warn-color)' }
                              : undefined
                          }
                        >
                          <div className="tags-row">
                            <span
                              className="tag tag-neutral"
                              style={
                                isAllerta
                                  ? {
                                      backgroundColor: 'var(--warn-color)',
                                      color: '#fff',
                                    }
                                  : undefined
                              }
                            >
                              {etichettaTipoNotifica(notifica.tipo)}
                            </span>
                            {notifica.materia && (
                              <span className="tag tag-mate">{notifica.materia}</span>
                            )}
                            {ruolo === 'docente' && notifica.studenteRiferimento && (
                              <span className="card-meta">{notifica.studenteRiferimento}</span>
                            )}
                          </div>
                          <strong style={{ fontSize: '0.86em' }}>{notifica.titolo}</strong>
                          <span style={{ fontSize: '0.82em' }}>{notifica.messaggio}</span>
                          <span className="card-meta">
                            {notifica.dataOra}
                            {notifica.presaVisioneDataOra
                              ? ` · Presa visione confermata (${notifica.presaVisioneDataOra})`
                              : ''}
                          </span>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {ruolo === 'famiglia' && !notifica.presaVisioneDataOra && (
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                style={{ minHeight: '36px', fontSize: '0.78em' }}
                                onClick={() => confermaPresaVisione(notifica.id)}
                              >
                                Conferma presa visione
                              </button>
                            )}

                            {(ruolo === 'docente' || ruolo === 'studente') &&
                              !notifica.letta && (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  style={{ minHeight: '36px', fontSize: '0.78em' }}
                                  onClick={() => segnaNotificaLetta(notifica.id)}
                                >
                                  Segna come letta
                                </button>
                              )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        <button
          type="button"
          className="mini-avatar-btn"
          aria-label={`Apri impostazioni profilo di ${nomeUtente}`}
          title={`${nomeUtente} — Impostazioni`}
          onClick={onApriImpostazioni}
        >
          <span className="avatar">{ottieniIniziali(nomeUtente)}</span>
        </button>
      </div>
    </header>
  );
}