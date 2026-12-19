import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';
import type { TipoNotifica } from '../../context/DidatticaContext';

export type SezioneAttiva = 'lezioni' | 'quiz' | 'chat';

interface TopbarProps {
  sezioneAttiva: SezioneAttiva;
  sidebarAperta: boolean;
  onToggleSidebar: () => void;
  onApriImpostazioni: () => void;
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
    default:
      return 'Comunicazione';
  }
}

export function Topbar({
  sezioneAttiva,
  sidebarAperta,
  onToggleSidebar,
  onApriImpostazioni,
}: TopbarProps) {
  const { ruolo, nomeUtente, istitutoAttivo, figlioAttivo } = useAuth();

  const {
    ottieniXpStudente,
    notifiche,
    segnaNotificaLetta,
    confermaPresaVisione,
    segnaTutteNotificheLette,
  } = useDidattica();

  const [pannelloNotificheAperto, setPannelloNotificheAperto] = useState(false);
  const notificheWrapRef = useRef<HTMLDivElement>(null);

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

  const etichettaRuolo =
    ruolo === 'docente' ? 'Docente' : ruolo === 'famiglia' ? 'Famiglia' : 'Studente';

  const titoloSezione =
    sezioneAttiva === 'lezioni'
      ? ruolo === 'famiglia'
        ? 'Progressi'
        : 'Lezioni'
      : sezioneAttiva === 'quiz'
        ? 'Quiz'
        : 'Chat';

  const contestoTesto =
    ruolo === 'famiglia' && figlioAttivo
      ? `${figlioAttivo.nome} (${figlioAttivo.classe})`
      : istitutoAttivo?.nome;

  const xpStudente = ruolo === 'studente' ? ottieniXpStudente(nomeUtente) : 0;
  const nomeFiglioNorm = figlioAttivo ? normalizzaNome(figlioAttivo.nome) : '';

  const notifichePertinenti =
    ruolo === 'docente'
      ? notifiche.filter((n) => {
          const matchRuolo =
            n.destinatarioRuolo === 'docente' || n.destinatarioRuolo === 'tutti';
          if (!matchRuolo) return false;
          if (n.istitutoId && istitutoAttivo?.id) {
            return n.istitutoId === istitutoAttivo.id;
          }
          return true;
        })
      : ruolo === 'famiglia'
        ? notifiche.filter((n) => {
            const matchRuolo =
              n.destinatarioRuolo === 'famiglia' || n.destinatarioRuolo === 'tutti';
            if (!matchRuolo) return false;
            if (!n.studenteRiferimento || !nomeFiglioNorm) return true;
            return normalizzaNome(n.studenteRiferimento) === nomeFiglioNorm;
          })
        : [];

  const nonLette = notifichePertinenti.filter((n) => !n.letta).length;
  const daConfermare =
    ruolo === 'famiglia'
      ? notifichePertinenti.filter((n) => !n.presaVisioneDataOra).length
      : 0;

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="topbar-icon-btn"
          aria-expanded={sidebarAperta}
          aria-controls="sidebar-principale"
          aria-label={
            sidebarAperta
              ? 'Chiudi menu e impostazioni'
              : 'Apri menu e impostazioni'
          }
          onClick={onToggleSidebar}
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
            <rect width="18" height="18" x="3" y="3" rx="3" />
            <path d="M9 3v18" />
          </svg>
        </button>

        <div className="topbar-title-group">
          <span className="topbar-view-title">{titoloSezione}</span>
          {contestoTesto && (
            <span className="context-chip" title={istitutoAttivo?.dominio}>
              {contestoTesto}
            </span>
          )}
        </div>
      </div>

      <div className="topbar-right">
        {ruolo === 'studente' && (
          <span
            className="score-badge mono-code"
            aria-label={`Punti esperienza: ${xpStudente} XP`}
          >
            {xpStudente} XP
          </span>
        )}

        {(ruolo === 'docente' || ruolo === 'famiglia') && (
          <div className="topbar-notif-wrap" ref={notificheWrapRef}>
            <button
              type="button"
              className="topbar-notif-btn"
              aria-expanded={pannelloNotificheAperto}
              aria-controls="pannello-notifiche-topbar"
              aria-label={`Notifiche: ${nonLette} non lette${
                ruolo === 'famiglia' && daConfermare > 0
                  ? `, ${daConfermare} da confermare`
                  : ''
              }`}
              onClick={() => setPannelloNotificheAperto((prev) => !prev)}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              {nonLette > 0 && (
                <span className="notif-count-badge mono-code">{nonLette}</span>
              )}
              {ruolo === 'famiglia' && daConfermare > 0 && nonLette === 0 && (
                <span className="notif-count-badge warning mono-code">
                  {daConfermare}
                </span>
              )}
            </button>

            {pannelloNotificheAperto && (
              <section
                id="pannello-notifiche-topbar"
                role="region"
                aria-label="Centro notifiche"
                className="notifications-popover"
              >
                <div className="notifications-header">
                  <strong>
                    Notifiche {etichettaRuolo}
                    {ruolo === 'famiglia' && figlioAttivo
                      ? ` · ${figlioAttivo.nome}`
                      : ''}
                  </strong>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {nonLette > 0 && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() =>
                          segnaTutteNotificheLette(
                            ruolo,
                            ruolo === 'famiglia' ? figlioAttivo?.nome : undefined,
                            ruolo === 'docente' ? istitutoAttivo?.id : undefined
                          )
                        }
                      >
                        Segna lette
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => setPannelloNotificheAperto(false)}
                    >
                      Chiudi
                    </button>
                  </div>
                </div>

                {notifichePertinenti.length === 0 ? (
                  <p
                    style={{
                      margin: 0,
                      color: 'var(--text-secondary)',
                      fontSize: '0.92rem',
                    }}
                  >
                    Nessuna notifica disponibile.
                  </p>
                ) : (
                  <div className="notifications-list">
                    {notifichePertinenti.map((notifica) => (
                      <article
                        key={notifica.id}
                        className={`notification-item ${notifica.letta ? '' : 'unread'}`}
                      >
                        <div style={{ display: 'grid', gap: '4px' }}>
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '6px',
                              alignItems: 'center',
                            }}
                          >
                            <span className="subject-tag">
                              {etichettaTipoNotifica(notifica.tipo)}
                            </span>
                            {notifica.materia && (
                              <span className="user-badge">{notifica.materia}</span>
                            )}
                            {ruolo === 'docente' && notifica.studenteRiferimento && (
                              <span className="user-badge">
                                {notifica.studenteRiferimento}
                              </span>
                            )}
                          </div>
                          <strong>{notifica.titolo}</strong>
                          <span style={{ fontSize: '0.9rem' }}>{notifica.messaggio}</span>
                          <span
                            style={{
                              fontSize: '0.8rem',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {notifica.dataOra}
                            {notifica.presaVisioneDataOra
                              ? ` · Presa visione confermata (${notifica.presaVisioneDataOra})`
                              : ''}
                          </span>
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {ruolo === 'famiglia' && !notifica.presaVisioneDataOra && (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => confermaPresaVisione(notifica.id)}
                            >
                              Conferma presa visione
                            </button>
                          )}

                          {ruolo === 'docente' && !notifica.letta && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              onClick={() => segnaNotificaLetta(notifica.id)}
                            >
                              Segna come letta
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        <button
          type="button"
          className="topbar-profile-btn"
          aria-label={`Apri profilo e impostazioni di ${nomeUtente}`}
          onClick={onApriImpostazioni}
        >
          <span className="avatar-circle sm" aria-hidden="true">
            {ottieniIniziali(nomeUtente)}
          </span>
          <span className="topbar-profile-text">
            <span>{nomeUtente}</span>
            <span className="topbar-role-tag">{etichettaRuolo}</span>
          </span>
        </button>
      </div>
    </header>
  );
}