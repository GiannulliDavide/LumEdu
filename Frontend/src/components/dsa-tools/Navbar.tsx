import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';

export type SezioneAttiva = 'lezioni' | 'quiz' | 'chat';

interface NavbarProps {
  sezioneAttiva: SezioneAttiva;
  onCambiaSezione: (sezione: SezioneAttiva) => void;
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
    puntiXp,
    notifiche,
    segnaNotificaLetta,
    segnaTutteNotificheLette,
  } = useDidattica();

  const [pannelloNotificheAperto, setPannelloNotificheAperto] = useState(false);

  const etichettaRuolo =
    ruolo === 'docente' ? 'Docente' : ruolo === 'famiglia' ? 'Famiglia' : 'Studente';

  const notifichePertinenti =
    ruolo === 'docente' || ruolo === 'famiglia'
      ? notifiche.filter(
          (n) => n.destinatarioRuolo === ruolo || n.destinatarioRuolo === 'tutti'
        )
      : [];

  const nonLette = notifichePertinenti.filter((n) => !n.letta).length;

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
            onClick={() => onCambiaSezione('lezioni')}
          >
            {ruolo === 'famiglia' ? 'Progressi' : 'Lezioni'}
          </button>

          <button
            type="button"
            className={`nav-tab ${sezioneAttiva === 'quiz' ? 'active' : ''}`}
            aria-current={sezioneAttiva === 'quiz' ? 'page' : undefined}
            onClick={() => onCambiaSezione('quiz')}
          >
            Quiz
          </button>

          <button
            type="button"
            className={`nav-tab ${sezioneAttiva === 'chat' ? 'active' : ''}`}
            aria-current={sezioneAttiva === 'chat' ? 'page' : undefined}
            onClick={() => onCambiaSezione('chat')}
          >
            Chat
          </button>
        </nav>

        {utente && utente.istitutiCollegati.length > 1 ? (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <label htmlFor="selettore-istituto-navbar" className="dsa-label">
              Istituto:
            </label>
            <select
              id="selettore-istituto-navbar"
              value={utente.istitutoAttivoId}
              onChange={(e) => cambiaIstitutoAttivo(e.target.value)}
              style={{ minHeight: '44px', padding: '6px 10px', borderRadius: '8px' }}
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
                value={utente.figlioAttivoId ?? ''}
                onChange={(e) => cambiaFiglioAttivo(e.target.value)}
                style={{ minHeight: '44px', padding: '6px 10px', borderRadius: '8px' }}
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
          <span className="score-badge mono-code" aria-label={`Punti esperienza: ${puntiXp} XP`}>
            {puntiXp} XP
          </span>
        )}

        {(ruolo === 'docente' || ruolo === 'famiglia') && (
          <button
            type="button"
            className="btn btn-sm btn-outline"
            aria-expanded={pannelloNotificheAperto}
            aria-controls="pannello-notifiche-navbar"
            onClick={() => setPannelloNotificheAperto((prev) => !prev)}
          >
            Notifiche ({nonLette})
          </button>
        )}

        <span className="user-badge">
          <strong>{nomeUtente}</strong> ({etichettaRuolo})
        </span>

        <button
          type="button"
          className="btn btn-sm btn-outline"
          onClick={() => cambiaRuolo(prossimoRuoloDemo)}
        >
          Demo: {etichettaProssimoRuolo}
        </button>

        <button type="button" className="btn btn-sm btn-outline" onClick={esci}>
          Esci
        </button>
      </div>

      {pannelloNotificheAperto && (ruolo === 'docente' || ruolo === 'famiglia') && (
        <section
          id="pannello-notifiche-navbar"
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
              Notifiche {etichettaRuolo} ({nonLette} non lette)
            </strong>
            {nonLette > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => segnaTutteNotificheLette(ruolo)}
              >
                Segna tutte come lette
              </button>
            )}
          </div>

          {notifichePertinenti.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Nessuna notifica disponibile.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {notifichePertinenti.map((notifica) => (
                <div
                  key={notifica.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    backgroundColor: notifica.letta
                      ? 'transparent'
                      : 'var(--accent-audio-soft)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'grid', gap: '2px' }}>
                    <strong>{notifica.titolo}</strong>
                    <span style={{ fontSize: '0.92rem' }}>{notifica.messaggio}</span>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {notifica.dataOra}
                    </span>
                  </div>

                  {!notifica.letta && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => segnaNotificaLetta(notifica.id)}
                    >
                      Segna come letta
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </header>
  );
}