import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';
import type { TipoNotifica } from '../../context/DidatticaContext';

export type SezioneAttiva = 'lezioni' | 'quiz' | 'chat';

interface NavbarProps {
  sezioneAttiva: SezioneAttiva;
  onCambiaSezione: (sezione: SezioneAttiva) => void;
}

function normalizzaNome(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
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

export function Navbar({ sezioneAttiva, onCambiaSezione }: NavbarProps) {
  const {
    utente,
    ruolo,
    nomeUtente,
    istitutoAttivo,
    figlioAttivo,
    cambiaIstitutoAttivo,
    cambiaFiglioAttivo,
    cambiaRuolo,
    esci,
  } = useAuth();

  const {
    ottieniXpStudente,
    notifiche,
    segnaNotificaLetta,
    confermaPresaVisione,
    segnaTutteNotificheLette,
  } = useDidattica();

  const [pannelloNotificheAperto, setPannelloNotificheAperto] = useState(false);

  useEffect(() => {
    if (!pannelloNotificheAperto) return;

    const gestisciKeyDown = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        setPannelloNotificheAperto(false);
      }
    };

    window.addEventListener('keydown', gestisciKeyDown);
    return () => window.removeEventListener('keydown', gestisciKeyDown);
  }, [pannelloNotificheAperto]);

  const etichettaRuolo =
    ruolo === 'docente' ? 'Docente' : ruolo === 'famiglia' ? 'Famiglia' : 'Studente';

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

  const prossimoRuoloDemo =
    ruolo === 'studente' ? 'docente' : ruolo === 'docente' ? 'famiglia' : 'studente';

  const etichettaProssimoRuolo =
    prossimoRuoloDemo === 'docente'
      ? 'Docente'
      : prossimoRuoloDemo === 'famiglia'
        ? 'Famiglia'
        : 'Studente';

  return (
    <header className="navbar" style={{ flexWrap: 'wrap', gap: '12px' }}>
      <div className="navbar-left" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <span className="brand-title">LumEdu</span>

        <nav className="nav-tabs" aria-label="Navigazione principale">
          <button
            type="button"
            className={`nav-tab ${sezioneAttiva === 'lezioni' ? 'active' : ''}`}
            aria-current={sezioneAttiva === 'lezioni' ? 'page' : undefined}
            style={{ minHeight: '44px' }}
            onClick={() => onCambiaSezione('lezioni')}
          >
            {ruolo === 'famiglia' ? 'Progressi' : 'Lezioni'}
          </button>

          <button
            type="button"
            className={`nav-tab ${sezioneAttiva === 'quiz' ? 'active' : ''}`}
            aria-current={sezioneAttiva === 'quiz' ? 'page' : undefined}
            style={{ minHeight: '44px' }}
            onClick={() => onCambiaSezione('quiz')}
          >
            Quiz
          </button>

          <button
            type="button"
            className={`nav-tab ${sezioneAttiva === 'chat' ? 'active' : ''}`}
            aria-current={sezioneAttiva === 'chat' ? 'page' : undefined}
            style={{ minHeight: '44px' }}
            onClick={() => onCambiaSezione('chat')}
          >
            Chat
          </button>
        </nav>

        {utente && ruolo !== 'famiglia' && utente.istitutiCollegati.length > 1 ? (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <label htmlFor="selettore-istituto-navbar" className="dsa-label">
              Istituto:
            </label>
            <select
              id="selettore-istituto-navbar"
              className="form-select"
              value={utente.istitutoAttivoId}
              onChange={(e) => cambiaIstitutoAttivo(e.target.value)}
              style={{ width: 'auto', minHeight: '44px', padding: '6px 10px' }}
            >
              {utente.istitutiCollegati.map((ist) => (
                <option key={ist.id} value={ist.id}>
                  {ist.nome} ({ist.citta})
                </option>
              ))}
            </select>
          </div>
        ) : (
          istitutoAttivo && (
            <span className="user-badge" title={`Dominio: ${istitutoAttivo.dominio}`}>
              {istitutoAttivo.nome}
            </span>
          )
        )}

        {ruolo === 'famiglia' &&
          utente?.figliAssociati &&
          utente.figliAssociati.length > 1 && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <label htmlFor="selettore-figlio-navbar" className="dsa-label">
                Studente:
              </label>
              <select
                id="selettore-figlio-navbar"
                className="form-select"
                value={utente.figlioAttivoId ?? ''}
                onChange={(e) => cambiaFiglioAttivo(e.target.value)}
                style={{ width: 'auto', minHeight: '44px', padding: '6px 10px' }}
              >
                {utente.figliAssociati.map((figlio) => (
                  <option key={figlio.id} value={figlio.id}>
                    {figlio.nome} ({figlio.classe})
                  </option>
                ))}
              </select>
            </div>
          )}

        {ruolo === 'famiglia' &&
          utente?.figliAssociati &&
          utente.figliAssociati.length === 1 &&
          figlioAttivo && (
            <span className="user-badge">
              Figlio: <strong>{figlioAttivo.nome}</strong> ({figlioAttivo.classe})
            </span>
          )}
      </div>

      <div className="navbar-right" style={{ flexWrap: 'wrap', gap: '8px' }}>
        {ruolo === 'studente' && (
          <span
            className="score-badge mono-code"
            aria-label={`Punti esperienza: ${xpStudente} XP`}
          >
            {xpStudente} XP
          </span>
        )}

        {(ruolo === 'docente' || ruolo === 'famiglia') && (
          <button
            type="button"
            className="btn btn-sm btn-outline"
            style={{ minHeight: '44px' }}
            aria-expanded={pannelloNotificheAperto}
            aria-controls="pannello-notifiche-navbar"
            onClick={() => setPannelloNotificheAperto((prev) => !prev)}
          >
            Notifiche ({nonLette}
            {ruolo === 'famiglia' && daConfermare > 0 ? ` · ${daConfermare} da confermare` : ''})
          </button>
        )}

        <span className="user-badge">
          <strong>{nomeUtente}</strong> ({etichettaRuolo})
        </span>

        <button
          type="button"
          className="btn btn-sm btn-outline"
          style={{ minHeight: '44px' }}
          onClick={() => cambiaRuolo(prossimoRuoloDemo)}
        >
          Demo: {etichettaProssimoRuolo}
        </button>

        <button
          type="button"
          className="btn btn-sm btn-outline"
          style={{ minHeight: '44px' }}
          onClick={esci}
        >
          Esci
        </button>
      </div>

      {pannelloNotificheAperto && (ruolo === 'docente' || ruolo === 'famiglia') && (
        <section
          id="pannello-notifiche-navbar"
          role="region"
          aria-label="Centro notifiche"
          className="card"
          style={{
            width: '100%',
            marginTop: '8px',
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
            <strong>
              Notifiche {etichettaRuolo}
              {ruolo === 'famiglia' && figlioAttivo ? ` — ${figlioAttivo.nome}` : ''} ({nonLette}{' '}
              non lette
              {ruolo === 'famiglia' && daConfermare > 0
                ? `, ${daConfermare} in attesa di presa visione`
                : ''}
              )
            </strong>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {nonLette > 0 && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  style={{ minHeight: '44px' }}
                  onClick={() =>
                    segnaTutteNotificheLette(
                      ruolo,
                      ruolo === 'famiglia' ? figlioAttivo?.nome : undefined,
                      ruolo === 'docente' ? istitutoAttivo?.id : undefined
                    )
                  }
                >
                  Segna tutte come lette
                </button>
              )}

              <button
                type="button"
                className="btn btn-sm btn-outline"
                style={{ minHeight: '44px' }}
                onClick={() => setPannelloNotificheAperto(false)}
              >
                Chiudi
              </button>
            </div>
          </div>

          {notifichePertinenti.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Nessuna notifica disponibile.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {notifichePertinenti.map((notifica) => (
                <article
                  key={notifica.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: notifica.letta
                      ? 'transparent'
                      : 'var(--accent-audio-soft)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'grid', gap: '4px', flex: '1 1 260px' }}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '6px',
                        alignItems: 'center',
                      }}
                    >
                      <span className="subject-tag">{etichettaTipoNotifica(notifica.tipo)}</span>
                      {notifica.materia && (
                        <span className="user-badge">{notifica.materia}</span>
                      )}
                      {ruolo === 'docente' && notifica.studenteRiferimento && (
                        <span className="user-badge">{notifica.studenteRiferimento}</span>
                      )}
                    </div>
                    <strong>{notifica.titolo}</strong>
                    <span style={{ fontSize: '0.92rem' }}>{notifica.messaggio}</span>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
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
                        style={{ minHeight: '44px' }}
                        onClick={() => confermaPresaVisione(notifica.id)}
                      >
                        Conferma presa visione
                      </button>
                    )}

                    {ruolo === 'docente' && !notifica.letta && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        style={{ minHeight: '44px' }}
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
    </header>
  );
}