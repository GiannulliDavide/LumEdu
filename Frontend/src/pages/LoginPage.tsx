import { useState } from 'react';
import type { FormEvent } from 'react';
import { ISTITUTI_REGISTRATI, useAuth } from '../context/AuthContext';
import type { Istituto, RuoloUtente } from '../types/models';

export function LoginPage() {
  const { accediIstituzionale, attivaTokenFamiglia, accediFamiglia } = useAuth();

  const [ruoloSelezionato, setRuoloSelezionato] = useState<RuoloUtente>('studente');
  const [modalitaFamiglia, setModalitaFamiglia] = useState<'accedi' | 'attiva_token'>('attiva_token');

  const [nomeCompleto, setNomeCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [codiceToken, setCodiceToken] = useState('');
  const [mostraSuggerimenti, setMostraSuggerimenti] = useState(false);
  const [errore, setErrore] = useState('');

  const calcolaSuggerimentiIstituti = (): Istituto[] => {
    if (ruoloSelezionato === 'famiglia') return [];
    const valore = email.trim().toLowerCase();
    if (!valore) return [];

    if (valore.includes('@')) {
      const dominioDigitato = valore.split('@')[1] ?? '';
      return ISTITUTI_REGISTRATI.filter(
        (ist) =>
          ist.dominio.toLowerCase().includes(dominioDigitato) &&
          ist.dominio.toLowerCase() !== dominioDigitato
      );
    }

    return ISTITUTI_REGISTRATI.filter(
      (ist) =>
        ist.dominio.toLowerCase().includes(valore) ||
        ist.nome.toLowerCase().includes(valore)
    );
  };

  const suggerimentiIstituti = mostraSuggerimenti ? calcolaSuggerimentiIstituti() : [];

  const selezionaIstituto = (istituto: Istituto) => {
    const parteLocale = email.includes('@')
      ? email.split('@')[0].trim()
      : email.trim().replace(/\s+/g, '.').toLowerCase();

    const prefissoValido = parteLocale.length > 0 ? parteLocale : 'utente';
    setEmail(`${prefissoValido}@${istituto.dominio}`);
    setMostraSuggerimenti(false);
    setErrore('');
  };

  const cambiaRuoloSelezionato = (nuovoRuolo: RuoloUtente) => {
    setRuoloSelezionato(nuovoRuolo);
    setErrore('');
    setMostraSuggerimenti(false);
  };

  const gestisciSubmit = (evento: FormEvent) => {
    evento.preventDefault();
    setErrore('');

    if (ruoloSelezionato === 'studente' || ruoloSelezionato === 'docente') {
      const esito = accediIstituzionale(email, ruoloSelezionato, nomeCompleto);
      if (!esito.ok && esito.errore) {
        setErrore(esito.errore);
      }
      return;
    }

    if (modalitaFamiglia === 'attiva_token') {
      const esito = attivaTokenFamiglia(codiceToken, email, password, nomeCompleto);
      if (!esito.ok && esito.errore) {
        setErrore(esito.errore);
      }
      return;
    }

    const esito = accediFamiglia(email, password);
    if (!esito.ok && esito.errore) {
      setErrore(esito.errore);
    }
  };

  return (
    <main className="auth-layout">
      <section className="auth-hero" aria-labelledby="titolo-benvenuto-lumedu">
        <div>
          <span className="subject-tag" style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: '#ffffff' }}>
            Piattaforma Didattica Inclusiva DSA
          </span>
          <h1 id="titolo-benvenuto-lumedu" style={{ fontSize: '2.2rem', marginTop: '16px' }}>
            LumEdu
          </h1>
          <p style={{ fontSize: '1.1rem', opacity: 0.95 }}>
            Ambiente di studio accessibile, supporto intelligenza artificiale per docenti e
            alleanza educativa con le famiglie.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature-pill">
              <strong>Accesso Istituzionale Multi-Scuola (RF-01 / RF-04)</strong>
              <p style={{ margin: '4px 0 0', fontSize: '0.92rem' }}>
                Riconoscimento automatico dell’istituto dal dominio scolastico e delle materie insegnate.
              </p>
            </div>

            <div className="auth-feature-pill">
              <strong>Attivazione Rapida Famiglia con Token (RF-05 / RNF-04)</strong>
              <p style={{ margin: '4px 0 0', fontSize: '0.92rem' }}>
                Collegamento sicuro al percorso scolastico tramite codice univoco a utilizzi limitati.
              </p>
            </div>
          </div>
        </div>

        <p style={{ margin: 0, fontSize: '0.88rem', opacity: 0.85 }}>
          Conforme a WCAG 2.1 · Tipografia ad alta leggibilità · Zero timer punitivi
        </p>
      </section>

      <section className="auth-panel" aria-label="Modulo di autenticazione">
        <div className="auth-card">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.5rem' }}>Accedi a LumEdu</h2>
            <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Seleziona il tuo profilo per continuare.
            </p>
          </div>

          <div className="role-selector-grid" role="group" aria-label="Seleziona tipo di profilo">
            <button
              type="button"
              className={`role-card ${ruoloSelezionato === 'studente' ? 'active' : ''}`}
              aria-pressed={ruoloSelezionato === 'studente'}
              onClick={() => cambiaRuoloSelezionato('studente')}
            >
              Studente
            </button>
            <button
              type="button"
              className={`role-card ${ruoloSelezionato === 'docente' ? 'active' : ''}`}
              aria-pressed={ruoloSelezionato === 'docente'}
              onClick={() => cambiaRuoloSelezionato('docente')}
            >
              Docente
            </button>
            <button
              type="button"
              className={`role-card ${ruoloSelezionato === 'famiglia' ? 'active' : ''}`}
              aria-pressed={ruoloSelezionato === 'famiglia'}
              onClick={() => cambiaRuoloSelezionato('famiglia')}
            >
              Famiglia
            </button>
          </div>

          {ruoloSelezionato === 'famiglia' && (
            <div className="form-row-2" role="group" aria-label="Modalità accesso famiglia">
              <button
                type="button"
                className={`btn ${modalitaFamiglia === 'attiva_token' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setModalitaFamiglia('attiva_token');
                  setErrore('');
                }}
              >
                Attiva con Token
              </button>
              <button
                type="button"
                className={`btn ${modalitaFamiglia === 'accedi' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setModalitaFamiglia('accedi');
                  setErrore('');
                }}
              >
                Accedi con E-mail
              </button>
            </div>
          )}

          <form onSubmit={gestisciSubmit} style={{ display: 'grid', gap: '14px' }}>
            {ruoloSelezionato === 'famiglia' && modalitaFamiglia === 'attiva_token' && (
              <div>
                <label htmlFor="input-token-famiglia" className="dsa-label">
                  Codice Token Studente (min. 8 caratteri)
                </label>
                <input
                  id="input-token-famiglia"
                  type="text"
                  className="form-input mono-code"
                  placeholder="Es. FAM89X2K"
                  value={codiceToken}
                  onChange={(e) => setCodiceToken(e.target.value.toUpperCase())}
                  required
                />
              </div>
            )}

            {(ruoloSelezionato !== 'famiglia' || modalitaFamiglia === 'attiva_token') && (
              <div>
                <label htmlFor="input-nome-utente" className="dsa-label">
                  Nome e Cognome (opzionale per profilo istituzionale)
                </label>
                <input
                  id="input-nome-utente"
                  type="text"
                  className="form-input"
                  placeholder={
                    ruoloSelezionato === 'docente'
                      ? 'Es. Prof.ssa Elena Bianchi'
                      : ruoloSelezionato === 'famiglia'
                        ? 'Es. Laura Rossi'
                        : 'Es. Marco Rossi'
                  }
                  value={nomeCompleto}
                  onChange={(e) => setNomeCompleto(e.target.value)}
                />
              </div>
            )}

            <div className="autocomplete-wrap">
              <label htmlFor="input-email-accesso" className="dsa-label">
                {ruoloSelezionato === 'famiglia'
                  ? 'E-mail personale genitore'
                  : 'E-mail istituzionale (digita per cercare il dominio)'}
              </label>
              <input
                id="input-email-accesso"
                type="email"
                className="form-input"
                placeholder={
                  ruoloSelezionato === 'famiglia'
                    ? 'genitore@email.it'
                    : 'nome.cognome@salvemini.edu.it'
                }
                value={email}
                onFocus={() => setMostraSuggerimenti(true)}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setMostraSuggerimenti(true);
                }}
                required
              />

              {suggerimentiIstituti.length > 0 && (
                <div
                  className="autocomplete-dropdown"
                  role="listbox"
                  aria-label="Istituti scolastici suggeriti"
                >
                  {suggerimentiIstituti.map((ist) => (
                    <button
                      key={ist.id}
                      type="button"
                      className="autocomplete-item"
                      onClick={() => selezionaIstituto(ist)}
                    >
                      <span>
                        <strong>{ist.nome}</strong> ({ist.citta})
                      </span>
                      <span className="mono-code" style={{ fontSize: '0.82rem' }}>
                        @{ist.dominio}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {ruoloSelezionato === 'famiglia' && (
              <div>
                <label htmlFor="input-password-famiglia" className="dsa-label">
                  Password (min. 6 caratteri)
                </label>
                <input
                  id="input-password-famiglia"
                  type="password"
                  className="form-input"
                  placeholder="Inserisci password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            )}

            {errore && (
              <div role="alert" className="quiz-feedback wrong" style={{ marginTop: 0 }}>
                <strong>Attenzione: </strong>
                <span>{errore}</span>
              </div>
            )}

            <button type="submit" className="btn btn-primary">
              {ruoloSelezionato === 'famiglia' && modalitaFamiglia === 'attiva_token'
                ? 'Attiva Account Famiglia'
                : 'Entra nella piattaforma'}
            </button>
          </form>

          <div
            style={{
              borderTop: '1px solid var(--border-color)',
              paddingTop: '14px',
              display: 'grid',
              gap: '8px',
            }}
          >
            <span className="dsa-label">Compilazione rapida per test:</span>
            <div className="dsa-group">
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => {
                  setRuoloSelezionato('studente');
                  setNomeCompleto('Marco Rossi');
                  setEmail('marco.rossi@salvemini.edu.it');
                  setErrore('');
                }}
              >
                Demo Studente
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => {
                  setRuoloSelezionato('docente');
                  setNomeCompleto('Prof.ssa Elena Bianchi');
                  setEmail('elena.bianchi@salvemini.edu.it');
                  setErrore('');
                }}
              >
                Demo Docente
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => {
                  setRuoloSelezionato('famiglia');
                  setModalitaFamiglia('attiva_token');
                  setCodiceToken('FAM89X2K');
                  setNomeCompleto('Laura Rossi');
                  setEmail('laura.rossi@gmail.com');
                  setPassword('123456');
                  setErrore('');
                }}
              >
                Demo Token Famiglia
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}