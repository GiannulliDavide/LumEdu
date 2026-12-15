import { useState } from 'react';
import type { FormEvent } from 'react';
import { ISTITUTI_REGISTRATI, useAuth } from '../context/AuthContext';

type ModalitaAccesso = 'istituzionale' | 'famiglia_token' | 'famiglia_login';

export function LoginPage() {
  const {
    accediIstituzionale,
    attivaTokenFamiglia,
    accediFamiglia,
    cambiaRuolo,
  } = useAuth();

  const [modalita, setModalita] = useState<ModalitaAccesso>('istituzionale');
  const [messaggioErrore, setMessaggioErrore] = useState('');

  // Stati per accesso istituzionale (Studente / Docente)
  const [ruoloIstituzionale, setRuoloIstituzionale] = useState<'studente' | 'docente'>('studente');
  const [nomeIstituzionale, setNomeIstituzionale] = useState('');
  const [emailIstituzionale, setEmailIstituzionale] = useState('');

  // Stati per attivazione Famiglia con token (RF-05/06)
  const [codiceToken, setCodiceToken] = useState('');
  const [nomeGenitore, setNomeGenitore] = useState('');
  const [emailFamigliaToken, setEmailFamigliaToken] = useState('');
  const [passwordFamigliaToken, setPasswordFamigliaToken] = useState('');

  // Stati per login Famiglia esistente
  const [emailFamigliaLogin, setEmailFamigliaLogin] = useState('');
  const [passwordFamigliaLogin, setPasswordFamigliaLogin] = useState('');

  const selezionaModalita = (nuovaModalita: ModalitaAccesso) => {
    setModalita(nuovaModalita);
    setMessaggioErrore('');
  };

  const gestisciSubmitIstituzionale = (evento: FormEvent) => {
    evento.preventDefault();
    setMessaggioErrore('');

    const esito = accediIstituzionale(
      emailIstituzionale,
      ruoloIstituzionale,
      nomeIstituzionale
    );

    if (!esito.ok && esito.errore) {
      setMessaggioErrore(esito.errore);
    }
  };

  const gestisciSubmitTokenFamiglia = (evento: FormEvent) => {
    evento.preventDefault();
    setMessaggioErrore('');

    const esito = attivaTokenFamiglia(
      codiceToken,
      emailFamigliaToken,
      passwordFamigliaToken,
      nomeGenitore
    );

    if (!esito.ok && esito.errore) {
      setMessaggioErrore(esito.errore);
    }
  };

  const gestisciSubmitLoginFamiglia = (evento: FormEvent) => {
    evento.preventDefault();
    setMessaggioErrore('');

    const esito = accediFamiglia(emailFamigliaLogin, passwordFamigliaLogin);
    if (!esito.ok && esito.errore) {
      setMessaggioErrore(esito.errore);
    }
  };

  return (
    <div className="app-shell">
      <main
        className="main-container"
        style={{
          maxWidth: '780px',
          margin: '32px auto',
          display: 'grid',
          gap: '20px',
        }}
      >
        <section className="card" style={{ display: 'grid', gap: '16px' }}>
          <div>
            <span className="subject-tag">Piattaforma Didattica Inclusiva DSA</span>
            <h1 className="page-title" style={{ marginTop: '10px' }}>
              Accesso a LumEdu
            </h1>
            <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>
              Scegli il tuo profilo per accedere agli strumenti compensativi, ai materiali
              didattici e al monitoraggio condiviso tra scuola e famiglia.
            </p>
          </div>

          <div
            className="role-selector-grid"
            role="tablist"
            aria-label="Modalità di accesso"
          >
            <button
              type="button"
              role="tab"
              aria-selected={modalita === 'istituzionale'}
              className={`role-card ${modalita === 'istituzionale' ? 'active' : ''}`}
              onClick={() => selezionaModalita('istituzionale')}
            >
              Scuola (Studente / Docente)
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={modalita === 'famiglia_token'}
              className={`role-card ${modalita === 'famiglia_token' ? 'active' : ''}`}
              onClick={() => selezionaModalita('famiglia_token')}
            >
              Famiglia (Attiva Token)
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={modalita === 'famiglia_login'}
              className={`role-card ${modalita === 'famiglia_login' ? 'active' : ''}`}
              onClick={() => selezionaModalita('famiglia_login')}
            >
              Famiglia (Accedi)
            </button>
          </div>

          {messaggioErrore && (
            <div
              role="alert"
              aria-live="polite"
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                border: '2px solid #dc2626',
                backgroundColor: '#fef2f2',
                color: '#991b1b',
                fontWeight: 600,
              }}
            >
              {messaggioErrore}
            </div>
          )}

          {modalita === 'istituzionale' && (
            <form onSubmit={gestisciSubmitIstituzionale} style={{ display: 'grid', gap: '14px' }}>
              <div style={{ display: 'grid', gap: '6px' }}>
                <span className="dsa-label">Seleziona il tuo ruolo scolastico:</span>
                <div className="form-row-2" role="group" aria-label="Ruolo istituzionale">
                  <button
                    type="button"
                    className={`role-card ${ruoloIstituzionale === 'studente' ? 'active' : ''}`}
                    aria-pressed={ruoloIstituzionale === 'studente'}
                    onClick={() => setRuoloIstituzionale('studente')}
                  >
                    Studente
                  </button>
                  <button
                    type="button"
                    className={`role-card ${ruoloIstituzionale === 'docente' ? 'active' : ''}`}
                    aria-pressed={ruoloIstituzionale === 'docente'}
                    onClick={() => setRuoloIstituzionale('docente')}
                  >
                    Docente
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="login-nome-ist" className="dsa-label">
                  Nome e Cognome (opzionale)
                </label>
                <input
                  id="login-nome-ist"
                  type="text"
                  value={nomeIstituzionale}
                  onChange={(e) => setNomeIstituzionale(e.target.value)}
                  placeholder={
                    ruoloIstituzionale === 'docente'
                      ? 'Es. Prof.ssa Elena Bianchi'
                      : 'Es. Marco Rossi'
                  }
                  style={{ minHeight: '44px', padding: '10px 12px', borderRadius: '8px' }}
                />
              </div>

              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="login-email-ist" className="dsa-label">
                  E-mail istituzionale *
                </label>
                <input
                  id="login-email-ist"
                  type="email"
                  required
                  value={emailIstituzionale}
                  onChange={(e) => setEmailIstituzionale(e.target.value)}
                  placeholder="nome.cognome@salvemini.edu.it"
                  style={{ minHeight: '44px', padding: '10px 12px', borderRadius: '8px' }}
                />
              </div>

              <div style={{ display: 'grid', gap: '6px' }}>
                <span className="dsa-label">Compila rapidamente con un istituto registrato:</span>
                <div className="dsa-group" style={{ flexWrap: 'wrap' }}>
                  {ISTITUTI_REGISTRATI.map((ist) => (
                    <button
                      key={ist.id}
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() =>
                        setEmailIstituzionale(
                          ruoloIstituzionale === 'docente'
                            ? `elena.bianchi@${ist.dominio}`
                            : `marco.rossi@${ist.dominio}`
                        )
                      }
                    >
                      {ist.nome} (@{ist.dominio})
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" className="btn btn-primary">
                Entra come {ruoloIstituzionale === 'docente' ? 'Docente' : 'Studente'}
              </button>
            </form>
          )}

          {modalita === 'famiglia_token' && (
            <form onSubmit={gestisciSubmitTokenFamiglia} style={{ display: 'grid', gap: '14px' }}>
              <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                Inserisci il codice token univoco fornito dalla scuola (valido per un massimo
                di 2 account genitore) per collegare il profilo di tuo figlio.
              </p>

              <div className="form-row-2">
                <div style={{ display: 'grid', gap: '6px' }}>
                  <label htmlFor="token-famiglia" className="dsa-label">
                    Codice Token Studente *
                  </label>
                  <input
                    id="token-famiglia"
                    type="text"
                    required
                    value={codiceToken}
                    onChange={(e) => setCodiceToken(e.target.value.toUpperCase())}
                    placeholder="Es. FAM89X2K oppure LUM2026B"
                    className="mono-code"
                    style={{ minHeight: '44px', padding: '10px 12px', borderRadius: '8px' }}
                  />
                </div>

                <div style={{ display: 'grid', gap: '6px' }}>
                  <label htmlFor="nome-genitore" className="dsa-label">
                    Nome e Cognome Genitore *
                  </label>
                  <input
                    id="nome-genitore"
                    type="text"
                    required
                    value={nomeGenitore}
                    onChange={(e) => setNomeGenitore(e.target.value)}
                    placeholder="Es. Laura Rossi"
                    style={{ minHeight: '44px', padding: '10px 12px', borderRadius: '8px' }}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div style={{ display: 'grid', gap: '6px' }}>
                  <label htmlFor="email-genitore-token" className="dsa-label">
                    E-mail personale Genitore *
                  </label>
                  <input
                    id="email-genitore-token"
                    type="email"
                    required
                    value={emailFamigliaToken}
                    onChange={(e) => setEmailFamigliaToken(e.target.value)}
                    placeholder="genitore@email.it"
                    style={{ minHeight: '44px', padding: '10px 12px', borderRadius: '8px' }}
                  />
                </div>

                <div style={{ display: 'grid', gap: '6px' }}>
                  <label htmlFor="pwd-genitore-token" className="dsa-label">
                    Crea Password (min. 6 caratteri) *
                  </label>
                  <input
                    id="pwd-genitore-token"
                    type="password"
                    required
                    minLength={6}
                    value={passwordFamigliaToken}
                    onChange={(e) => setPasswordFamigliaToken(e.target.value)}
                    placeholder="••••••"
                    style={{ minHeight: '44px', padding: '10px 12px', borderRadius: '8px' }}
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary">
                Attiva profilo Famiglia e collega studente
              </button>
            </form>
          )}

          {modalita === 'famiglia_login' && (
            <form onSubmit={gestisciSubmitLoginFamiglia} style={{ display: 'grid', gap: '14px' }}>
              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="email-genitore-login" className="dsa-label">
                  E-mail Genitore *
                </label>
                <input
                  id="email-genitore-login"
                  type="email"
                  required
                  value={emailFamigliaLogin}
                  onChange={(e) => setEmailFamigliaLogin(e.target.value)}
                  placeholder="famiglia.rossi@gmail.com"
                  style={{ minHeight: '44px', padding: '10px 12px', borderRadius: '8px' }}
                />
              </div>

              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="pwd-genitore-login" className="dsa-label">
                  Password *
                </label>
                <input
                  id="pwd-genitore-login"
                  type="password"
                  required
                  value={passwordFamigliaLogin}
                  onChange={(e) => setPasswordFamigliaLogin(e.target.value)}
                  placeholder="••••••"
                  style={{ minHeight: '44px', padding: '10px 12px', borderRadius: '8px' }}
                />
              </div>

              <button type="submit" className="btn btn-primary">
                Accedi all&apos;area Famiglia
              </button>
            </form>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          <strong className="dsa-label">Accesso rapido profili dimostrativi:</strong>
          <div className="role-selector-grid">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => cambiaRuolo('studente')}
            >
              Demo Studente (Marco Rossi)
            </button>

            <button
              type="button"
              className="btn btn-outline"
              onClick={() => cambiaRuolo('docente')}
            >
              Demo Docente (Prof.ssa Bianchi)
            </button>

            <button
              type="button"
              className="btn btn-outline"
              onClick={() => cambiaRuolo('famiglia')}
            >
              Demo Famiglia (Laura Rossi)
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}