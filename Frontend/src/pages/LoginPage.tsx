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

  // Stati per attivazione Famiglia con token
  const [codiceToken, setCodiceToken] = useState('');
  const [nomeGenitore, setNomeGenitore] = useState('');
  const [emailFamigliaToken, setEmailFamigliaToken] = useState('');
  const [passwordFamigliaToken, setPasswordFamigliaToken] = useState('');
  const [mostraPwdToken, setMostraPwdToken] = useState(false);

  // Stati per login Famiglia esistente
  const [emailFamigliaLogin, setEmailFamigliaLogin] = useState('');
  const [passwordFamigliaLogin, setPasswordFamigliaLogin] = useState('');
  const [mostraPwdLogin, setMostraPwdLogin] = useState(false);

  const selezionaModalita = (nuovaModalita: ModalitaAccesso) => {
    setModalita(nuovaModalita);
    setMessaggioErrore('');
    setMostraPwdToken(false);
    setMostraPwdLogin(false);
  };

  const gestisciSubmitIstituzionale = (evento: FormEvent) => {
    evento.preventDefault();
    setMessaggioErrore('');

    const esito = accediIstituzionale(
      emailIstituzionale.trim(),
      ruoloIstituzionale,
      nomeIstituzionale.trim()
    );

    if (!esito.ok && esito.errore) {
      setMessaggioErrore(esito.errore);
    }
  };

  const gestisciSubmitTokenFamiglia = (evento: FormEvent) => {
    evento.preventDefault();
    setMessaggioErrore('');

    if (passwordFamigliaToken.length < 6) {
      setMessaggioErrore('La password deve contenere almeno 6 caratteri.');
      return;
    }

    const esito = attivaTokenFamiglia(
      codiceToken.trim(),
      emailFamigliaToken.trim(),
      passwordFamigliaToken,
      nomeGenitore.trim()
    );

    if (!esito.ok && esito.errore) {
      setMessaggioErrore(esito.errore);
    }
  };

  const gestisciSubmitLoginFamiglia = (evento: FormEvent) => {
    evento.preventDefault();
    setMessaggioErrore('');

    const esito = accediFamiglia(emailFamigliaLogin.trim(), passwordFamigliaLogin);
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
            className="form-row-3"
            role="tablist"
            aria-label="Modalità di accesso"
          >
            <button
              id="tab-istituzionale"
              type="button"
              role="tab"
              aria-selected={modalita === 'istituzionale'}
              aria-controls="panel-istituzionale"
              className={`btn ${modalita === 'istituzionale' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => selezionaModalita('istituzionale')}
            >
              Scuola (Studente / Docente)
            </button>

            <button
              id="tab-famiglia-token"
              type="button"
              role="tab"
              aria-selected={modalita === 'famiglia_token'}
              aria-controls="panel-famiglia-token"
              className={`btn ${modalita === 'famiglia_token' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => selezionaModalita('famiglia_token')}
            >
              Famiglia (Attiva Token)
            </button>

            <button
              id="tab-famiglia-login"
              type="button"
              role="tab"
              aria-selected={modalita === 'famiglia_login'}
              aria-controls="panel-famiglia-login"
              className={`btn ${modalita === 'famiglia_login' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => selezionaModalita('famiglia_login')}
            >
              Famiglia (Accedi)
            </button>
          </div>

          {messaggioErrore && (
            <div
              role="alert"
              aria-live="polite"
              className="quiz-feedback wrong"
              style={{ marginTop: 0, fontWeight: 600, borderWidth: '2px' }}
            >
              {messaggioErrore}
            </div>
          )}

          {modalita === 'istituzionale' && (
            <form
              id="panel-istituzionale"
              role="tabpanel"
              aria-labelledby="tab-istituzionale"
              onSubmit={gestisciSubmitIstituzionale}
              style={{ display: 'grid', gap: '14px' }}
            >
              <div style={{ display: 'grid', gap: '6px' }}>
                <span className="dsa-label">Seleziona il tuo ruolo scolastico:</span>
                <div className="form-row-2" role="group" aria-label="Ruolo istituzionale">
                  <button
                    type="button"
                    className={`btn ${ruoloIstituzionale === 'studente' ? 'btn-primary' : 'btn-outline'}`}
                    aria-pressed={ruoloIstituzionale === 'studente'}
                    onClick={() => setRuoloIstituzionale('studente')}
                  >
                    Studente
                  </button>
                  <button
                    type="button"
                    className={`btn ${ruoloIstituzionale === 'docente' ? 'btn-primary' : 'btn-outline'}`}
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
                  autoComplete="name"
                  value={nomeIstituzionale}
                  onChange={(e) => setNomeIstituzionale(e.target.value)}
                  placeholder={
                    ruoloIstituzionale === 'docente'
                      ? 'Es. Prof.ssa Elena Bianchi'
                      : 'Es. Marco Rossi'
                  }
                  className="form-input"
                />
              </div>

              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="login-email-ist" className="dsa-label">
                  E-mail istituzionale *
                </label>
                <input
                  id="login-email-ist"
                  type="email"
                  autoComplete="email"
                  required
                  value={emailIstituzionale}
                  onChange={(e) => setEmailIstituzionale(e.target.value)}
                  placeholder="nome.cognome@salvemini.edu.it"
                  className="form-input"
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
            <form
              id="panel-famiglia-token"
              role="tabpanel"
              aria-labelledby="tab-famiglia-token"
              onSubmit={gestisciSubmitTokenFamiglia}
              style={{ display: 'grid', gap: '14px' }}
            >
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
                    autoComplete="off"
                    required
                    value={codiceToken}
                    onChange={(e) => setCodiceToken(e.target.value.toUpperCase())}
                    placeholder="Es. FAM89X2K oppure LUM2026B"
                    className="form-input mono-code"
                  />
                </div>

                <div style={{ display: 'grid', gap: '6px' }}>
                  <label htmlFor="nome-genitore" className="dsa-label">
                    Nome e Cognome Genitore *
                  </label>
                  <input
                    id="nome-genitore"
                    type="text"
                    autoComplete="name"
                    required
                    value={nomeGenitore}
                    onChange={(e) => setNomeGenitore(e.target.value)}
                    placeholder="Es. Laura Rossi"
                    className="form-input"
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
                    autoComplete="email"
                    required
                    value={emailFamigliaToken}
                    onChange={(e) => setEmailFamigliaToken(e.target.value)}
                    placeholder="genitore@email.it"
                    className="form-input"
                  />
                </div>

                <div style={{ display: 'grid', gap: '6px' }}>
                  <label htmlFor="pwd-genitore-token" className="dsa-label">
                    Crea Password (min. 6 caratteri) *
                  </label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input
                      id="pwd-genitore-token"
                      type={mostraPwdToken ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={passwordFamigliaToken}
                      onChange={(e) => setPasswordFamigliaToken(e.target.value)}
                      placeholder="••••••"
                      className="form-input"
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      aria-pressed={mostraPwdToken}
                      aria-label={mostraPwdToken ? 'Nascondi password' : 'Mostra password'}
                      onClick={() => setMostraPwdToken((prev) => !prev)}
                    >
                      {mostraPwdToken ? 'Nascondi' : 'Mostra'}
                    </button>
                  </div>
                </div>
              </div>

              <button type="submit" className="btn btn-primary">
                Attiva profilo Famiglia e collega studente
              </button>
            </form>
          )}

          {modalita === 'famiglia_login' && (
            <form
              id="panel-famiglia-login"
              role="tabpanel"
              aria-labelledby="tab-famiglia-login"
              onSubmit={gestisciSubmitLoginFamiglia}
              style={{ display: 'grid', gap: '14px' }}
            >
              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="email-genitore-login" className="dsa-label">
                  E-mail Genitore *
                </label>
                <input
                  id="email-genitore-login"
                  type="email"
                  autoComplete="email"
                  required
                  value={emailFamigliaLogin}
                  onChange={(e) => setEmailFamigliaLogin(e.target.value)}
                  placeholder="famiglia.rossi@gmail.com"
                  className="form-input"
                />
              </div>

              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="pwd-genitore-login" className="dsa-label">
                  Password *
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    id="pwd-genitore-login"
                    type={mostraPwdLogin ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={passwordFamigliaLogin}
                    onChange={(e) => setPasswordFamigliaLogin(e.target.value)}
                    placeholder="••••••"
                    className="form-input"
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    aria-pressed={mostraPwdLogin}
                    aria-label={mostraPwdLogin ? 'Nascondi password' : 'Mostra password'}
                    onClick={() => setMostraPwdLogin((prev) => !prev)}
                  >
                    {mostraPwdLogin ? 'Nascondi' : 'Mostra'}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary">
                Accedi all&apos;area Famiglia
              </button>
            </form>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          <strong className="dsa-label">Accesso rapido profili dimostrativi:</strong>
          <div className="form-row-3">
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