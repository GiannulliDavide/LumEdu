import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useDsa } from '../context/DsaContext';
import { cercaSuggerimentiEmailIstituzionale } from '../services/istitutiService';
import type { SuggerimentoEmailIstituzionale } from '../services/istitutiService';

type ModalitaAccesso = 'istituzionale' | 'famiglia_token' | 'famiglia_login';

const OPZIONI_TEMA = [
  { id: 'crema', etichetta: 'Crema' },
  { id: 'azzurro', etichetta: 'Azzurro' },
  { id: 'grigio', etichetta: 'Grigio' },
] as const;

const PUNTI_FORZA = [
  { titolo: 'Lettura TTS', testo: 'Sintesi vocale con evidenziazione parole' },
  { titolo: 'Comfort visivo', testo: 'Temi morbidi, righello e spaziatura' },
  { titolo: 'Scuola e famiglia', testo: 'Progressi, quiz e avvisi condivisi' },
] as const;

export function LoginPage() {
  const {
    accediIstituzionale,
    attivaTokenFamiglia,
    accediFamiglia,
  } = useAuth();
  const { tema, setTema } = useDsa();

  const tabIstRef = useRef<HTMLButtonElement | null>(null);
  const tabTokenRef = useRef<HTMLButtonElement | null>(null);
  const tabLoginRef = useRef<HTMLButtonElement | null>(null);

  const [modalita, setModalita] = useState<ModalitaAccesso>('istituzionale');
  const [messaggioErrore, setMessaggioErrore] = useState('');
  const [caricamento, setCaricamento] = useState(false);

  // Stati per accesso istituzionale (Studente / Docente)
  const [ruoloIstituzionale, setRuoloIstituzionale] = useState<'studente' | 'docente'>('studente');
  const [emailIstituzionale, setEmailIstituzionale] = useState('');
  const [passwordIstituzionale, setPasswordIstituzionale] = useState('');
  const [mostraPwdIst, setMostraPwdIst] = useState(false);
  const [suggerimentiEmail, setSuggerimentiEmail] = useState<SuggerimentoEmailIstituzionale[]>(
    []
  );
  const [ricercaSuggerimentiInCorso, setRicercaSuggerimentiInCorso] = useState(false);
  const [dropdownEmailAperto, setDropdownEmailAperto] = useState(false);
  const [indiceSuggerimentoAttivo, setIndiceSuggerimentoAttivo] = useState(-1);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const autocompleteWrapRef = useRef<HTMLDivElement | null>(null);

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
    setDropdownEmailAperto(false);
  };

  useEffect(() => {
    if (modalita !== 'istituzionale' || !dropdownEmailAperto) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setRicercaSuggerimentiInCorso(true);
      try {
        const risultati = await cercaSuggerimentiEmailIstituzionale({
          query: emailIstituzionale,
          ruolo: ruoloIstituzionale,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setSuggerimentiEmail(risultati);
          setIndiceSuggerimentoAttivo((prev) =>
            risultati.length > 0 ? Math.min(Math.max(prev, 0), risultati.length - 1) : -1
          );
          setRicercaSuggerimentiInCorso(false);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setSuggerimentiEmail([]);
          setRicercaSuggerimentiInCorso(false);
        }
      }
    }, 80);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [
    modalita,
    dropdownEmailAperto,
    emailIstituzionale,
    ruoloIstituzionale,
  ]);

  useEffect(() => {
    if (!dropdownEmailAperto) return;
    const gestisciClickEsterno = (evento: MouseEvent) => {
      if (
        autocompleteWrapRef.current &&
        !autocompleteWrapRef.current.contains(evento.target as Node)
      ) {
        setDropdownEmailAperto(false);
        setIndiceSuggerimentoAttivo(-1);
      }
    };
    document.addEventListener('mousedown', gestisciClickEsterno);
    return () => document.removeEventListener('mousedown', gestisciClickEsterno);
  }, [dropdownEmailAperto]);

  const selezionaSuggerimentoEmail = (sugg: SuggerimentoEmailIstituzionale) => {
    setEmailIstituzionale(sugg.emailSuggerita);
    setMessaggioErrore('');
    setDropdownEmailAperto(false);
    setIndiceSuggerimentoAttivo(-1);

    if (sugg.completaSoloDominio) {
      window.requestAnimationFrame(() => {
        const input = emailInputRef.current;
        if (input) {
          input.focus();
          input.setSelectionRange(0, 0);
        }
      });
    }
  };

  const gestisciTastiAutocomplete = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      if (!dropdownEmailAperto) {
        setDropdownEmailAperto(true);
        return;
      }
      if (suggerimentiEmail.length > 0) {
        setIndiceSuggerimentoAttivo((prev) => (prev + 1) % suggerimentiEmail.length);
      }
      return;
    }

    if (evento.key === 'ArrowUp') {
      if (!dropdownEmailAperto || suggerimentiEmail.length === 0) return;
      evento.preventDefault();
      setIndiceSuggerimentoAttivo((prev) =>
        prev <= 0 ? suggerimentiEmail.length - 1 : prev - 1
      );
      return;
    }

    if (evento.key === 'Escape') {
      if (dropdownEmailAperto) {
        evento.preventDefault();
        setDropdownEmailAperto(false);
        setIndiceSuggerimentoAttivo(-1);
      }
      return;
    }

    if (
      evento.key === 'Enter' &&
      dropdownEmailAperto &&
      indiceSuggerimentoAttivo >= 0 &&
      indiceSuggerimentoAttivo < suggerimentiEmail.length
    ) {
      evento.preventDefault();
      selezionaSuggerimentoEmail(suggerimentiEmail[indiceSuggerimentoAttivo]);
    }
  };

  const gestisciFrecceModalita = (
    evento: KeyboardEvent<HTMLButtonElement>,
    corrente: ModalitaAccesso
  ) => {
    if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return;
    evento.preventDefault();

    const ordine: ModalitaAccesso[] = ['istituzionale', 'famiglia_token', 'famiglia_login'];
    const idx = ordine.indexOf(corrente);
    const delta = evento.key === 'ArrowRight' ? 1 : -1;
    const prossima = ordine[(idx + delta + ordine.length) % ordine.length];

    selezionaModalita(prossima);
    if (prossima === 'istituzionale') tabIstRef.current?.focus();
    if (prossima === 'famiglia_token') tabTokenRef.current?.focus();
    if (prossima === 'famiglia_login') tabLoginRef.current?.focus();
  };

  const gestisciSubmitIstituzionale = async (evento: FormEvent) => {
    evento.preventDefault();
    setMessaggioErrore('');
    setCaricamento(true);
    try {
      const esito = await accediIstituzionale(
        emailIstituzionale.trim(),
        passwordIstituzionale,
        ruoloIstituzionale
      );
      if (!esito.ok && esito.errore) {
        setMessaggioErrore(esito.errore);
      }
    } finally {
      setCaricamento(false);
    }
  };

  const gestisciSubmitTokenFamiglia = async (evento: FormEvent) => {
    evento.preventDefault();
    setMessaggioErrore('');

    if (passwordFamigliaToken.length < 8) {
      setMessaggioErrore('La password deve contenere almeno 8 caratteri.');
      return;
    }

    setCaricamento(true);
    try {
      const esito = await attivaTokenFamiglia(
        codiceToken.trim().toUpperCase(),
        emailFamigliaToken.trim(),
        passwordFamigliaToken,
        nomeGenitore.trim()
      );
      if (!esito.ok && esito.errore) {
        setMessaggioErrore(esito.errore);
      }
    } finally {
      setCaricamento(false);
    }
  };

  const gestisciSubmitLoginFamiglia = async (evento: FormEvent) => {
    evento.preventDefault();
    setMessaggioErrore('');
    setCaricamento(true);
    try {
      const esito = await accediFamiglia(emailFamigliaLogin.trim(), passwordFamigliaLogin);
      if (!esito.ok && esito.errore) {
        setMessaggioErrore(esito.errore);
      }
    } finally {
      setCaricamento(false);
    }
  };

  return (
    <div
      className="bento-shell"
      style={{
        flexDirection: 'column',
        padding: '20px 16px 48px',
        gap: '20px',
      }}
    >
      <a href="#contenuto-principale" className="skip-link">
        Salta al contenuto principale
      </a>

      <header
        style={{
          width: '100%',
          maxWidth: '1060px',
          margin: '0 auto',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
          <span className="brand-mark" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
          </span>
          <div>
            <span
              className="brand-title"
              style={{
                display: 'block',
                fontSize: '1.22rem',
                color: 'var(--text-primary)',
                lineHeight: 1.1,
              }}
            >
              LumEdu
            </span>
            <span className="brand-subtitle">Didattica inclusiva</span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Colore di sfondo"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            boxShadow: 'var(--shadow-xs)',
          }}
        >
          {OPZIONI_TEMA.map((opzione) => (
            <button
              key={opzione.id}
              type="button"
              className={`theme-swatch-btn ${tema === opzione.id ? 'active' : ''}`}
              aria-pressed={tema === opzione.id}
              onClick={() => setTema(opzione.id)}
              style={{
                flexDirection: 'row',
                minHeight: '44px',
                padding: '6px 12px',
                gap: '6px',
                fontSize: '0.82rem',
              }}
            >
              <span className={`swatch-dot ${opzione.id}`} aria-hidden="true" />
              <span>{opzione.etichetta}</span>
            </button>
          ))}
        </div>
      </header>

      <main
        id="contenuto-principale"
        tabIndex={-1}
        style={{
          width: '100%',
          maxWidth: '1060px',
          margin: '0 auto',
          display: 'grid',
          gap: '20px',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))',
          alignItems: 'start',
        }}
      >
        <div style={{ display: 'grid', gap: '16px' }}>
          <section
            className="card"
            style={{
              display: 'grid',
              gap: '18px',
              backgroundImage:
                'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 62%)',
            }}
          >
            <div>
              <span className="subject-tag">Piattaforma Didattica Inclusiva DSA</span>
              <h1
                className="page-title"
                style={{
                  marginTop: '12px',
                  fontSize: 'clamp(1.75rem, 3vw, 2.25rem)',
                  lineHeight: 1.18,
                }}
              >
                Accesso a LumEdu
              </h1>
              <p
                style={{
                  margin: '10px 0 0',
                  color: 'var(--text-secondary)',
                  fontSize: '0.98rem',
                }}
              >
                Scegli il tuo profilo per accedere agli strumenti compensativi, ai materiali
                didattici e al monitoraggio condiviso tra scuola e famiglia.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gap: '10px',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              }}
            >
              {PUNTI_FORZA.map((item) => (
                <div
                  key={item.titolo}
                  style={{
                    padding: '12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '4px',
                  }}
                >
                  <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                    {item.titolo}
                  </strong>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {item.testo}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section
          className="card"
          style={{
            display: 'grid',
            gap: '18px',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: '1.25rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
              }}
            >
              Accedi al tuo spazio
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Seleziona la modalità di ingresso per proseguire.
            </p>
          </div>

          <div
            className="role-segmented"
            role="tablist"
            aria-label="Modalità di accesso"
          >
            <button
              ref={tabIstRef}
              id="tab-istituzionale"
              type="button"
              role="tab"
              aria-selected={modalita === 'istituzionale'}
              aria-controls="panel-istituzionale"
              aria-label="Scuola (Studente / Docente)"
              tabIndex={modalita === 'istituzionale' ? 0 : -1}
              className={`role-pill ${modalita === 'istituzionale' ? 'active' : ''}`}
              onClick={() => selezionaModalita('istituzionale')}
              onKeyDown={(e) => gestisciFrecceModalita(e, 'istituzionale')}
              style={{ padding: '8px 6px', fontSize: '0.8rem', lineHeight: 1.25 }}
            >
              Scuola
            </button>

            <button
              ref={tabTokenRef}
              id="tab-famiglia-token"
              type="button"
              role="tab"
              aria-selected={modalita === 'famiglia_token'}
              aria-controls="panel-famiglia-token"
              aria-label="Famiglia (Attiva Token)"
              tabIndex={modalita === 'famiglia_token' ? 0 : -1}
              className={`role-pill ${modalita === 'famiglia_token' ? 'active' : ''}`}
              onClick={() => selezionaModalita('famiglia_token')}
              onKeyDown={(e) => gestisciFrecceModalita(e, 'famiglia_token')}
              style={{ padding: '8px 6px', fontSize: '0.8rem', lineHeight: 1.25 }}
            >
              Attiva Token
            </button>

            <button
              ref={tabLoginRef}
              id="tab-famiglia-login"
              type="button"
              role="tab"
              aria-selected={modalita === 'famiglia_login'}
              aria-controls="panel-famiglia-login"
              aria-label="Famiglia (Accedi)"
              tabIndex={modalita === 'famiglia_login' ? 0 : -1}
              className={`role-pill ${modalita === 'famiglia_login' ? 'active' : ''}`}
              onClick={() => selezionaModalita('famiglia_login')}
              onKeyDown={(e) => gestisciFrecceModalita(e, 'famiglia_login')}
              style={{ padding: '8px 6px', fontSize: '0.8rem', lineHeight: 1.25 }}
            >
              Accedi Famiglia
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
                <span className="dsa-label">Ruolo scolastico</span>
                <div
                  className="role-segmented"
                  role="group"
                  aria-label="Ruolo istituzionale"
                  style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}
                >
                  <button
                    type="button"
                    className={`role-pill ${ruoloIstituzionale === 'studente' ? 'active' : ''}`}
                    aria-pressed={ruoloIstituzionale === 'studente'}
                    onClick={() => setRuoloIstituzionale('studente')}
                    style={{ fontSize: '0.85rem' }}
                  >
                    Studente
                  </button>
                  <button
                    type="button"
                    className={`role-pill ${ruoloIstituzionale === 'docente' ? 'active' : ''}`}
                    aria-pressed={ruoloIstituzionale === 'docente'}
                    onClick={() => setRuoloIstituzionale('docente')}
                    style={{ fontSize: '0.85rem' }}
                  >
                    Docente
                  </button>
                </div>
              </div>

              <div ref={autocompleteWrapRef} className="autocomplete-wrap" style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="login-email-ist" className="dsa-label">
                  E-mail istituzionale *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    ref={emailInputRef}
                    id="login-email-ist"
                    type="text"
                    inputMode="email"
                    autoComplete="off"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={dropdownEmailAperto}
                    aria-controls="lista-suggerimenti-email"
                    aria-activedescendant={
                      dropdownEmailAperto &&
                      indiceSuggerimentoAttivo >= 0 &&
                      suggerimentiEmail[indiceSuggerimentoAttivo]
                        ? `opzione-email-${suggerimentiEmail[indiceSuggerimentoAttivo].id}`
                        : undefined
                    }
                    required
                    value={emailIstituzionale}
                    onFocus={() => setDropdownEmailAperto(true)}
                    onChange={(e) => {
                      setEmailIstituzionale(e.target.value);
                      setDropdownEmailAperto(true);
                      setIndiceSuggerimentoAttivo(0);
                    }}
                    onKeyDown={gestisciTastiAutocomplete}
                    placeholder="nome.cognome@salvemini.edu.it"
                    className="form-input"
                  />

                  {dropdownEmailAperto && (
                    <div
                      id="lista-suggerimenti-email"
                      role="listbox"
                      aria-label="Suggerimenti istituti ed e-mail istituzionali"
                      className="autocomplete-listbox"
                    >
                      {ricercaSuggerimentiInCorso ? (
                        <div className="autocomplete-status">
                          Ricerca istituti registrati in corso...
                        </div>
                      ) : suggerimentiEmail.length === 0 ? (
                        <div className="autocomplete-status">
                          Nessun istituto trovato per &laquo;{emailIstituzionale.trim()}&raquo;.
                          Prova a cercare per nome scuola, città o dominio (es. salvemini, bari,
                          fermi).
                        </div>
                      ) : (
                        suggerimentiEmail.map((sugg, idx) => {
                          const attivo = idx === indiceSuggerimentoAttivo;
                          return (
                            <button
                              key={sugg.id}
                              id={`opzione-email-${sugg.id}`}
                              type="button"
                              role="option"
                              aria-selected={attivo}
                              className={`autocomplete-option ${attivo ? 'active' : ''}`}
                              onMouseDown={(e) => e.preventDefault()}
                              onMouseEnter={() => setIndiceSuggerimentoAttivo(idx)}
                              onClick={() => selezionaSuggerimentoEmail(sugg)}
                            >
                              <span className="autocomplete-option-main">
                                <strong className="autocomplete-email">
                                  {sugg.completaSoloDominio
                                    ? `nome.cognome${sugg.emailSuggerita}`
                                    : sugg.emailSuggerita}
                                </strong>
                                <span className="autocomplete-institute">
                                  {sugg.istituto.nome} · {sugg.istituto.citta}
                                  {sugg.nomeContatto ? ` (${sugg.nomeContatto})` : ''}
                                </span>
                              </span>
                              <span className="autocomplete-badge">
                                {sugg.tipo === 'account_registrato'
                                  ? 'Account'
                                  : `@${sugg.istituto.dominio}`}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
                <span className="card-meta" style={{ fontSize: '0.8rem' }}>
                  Inizia a scrivere il tuo nome o quello dell&apos;istituto per visualizzare i
                  suggerimenti dal database.
                </span>
              </div>

              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="login-password-ist" className="dsa-label">
                  Password *
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    id="login-password-ist"
                    type={mostraPwdIst ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={passwordIstituzionale}
                    onChange={(e) => setPasswordIstituzionale(e.target.value)}
                    placeholder="••••••"
                    className="form-input"
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    aria-pressed={mostraPwdIst}
                    aria-label={mostraPwdIst ? 'Nascondi password' : 'Mostra password'}
                    onClick={() => setMostraPwdIst((prev) => !prev)}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {mostraPwdIst ? 'Nascondi' : 'Mostra'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={caricamento}
                style={{ width: '100%' }}
              >
                {caricamento
                  ? 'Accesso in corso...'
                  : `Entra come ${ruoloIstituzionale === 'docente' ? 'Docente' : 'Studente'}`}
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
              <div
                style={{
                  margin: 0,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.88rem',
                  color: 'var(--text-secondary)',
                  display: 'grid',
                  gap: '6px',
                }}
              >
                <strong style={{ color: 'var(--text-primary)' }}>
                  Come creare un nuovo account Famiglia (4 passaggi):
                </strong>
                <ol style={{ margin: 0, paddingLeft: '18px', display: 'grid', gap: '3px' }}>
                  <li>
                    Inserisci un <strong>Codice Token valido</strong> dello studente
                    (es. <code className="mono-code">LUM-DC-2026F</code>,{' '}
                    <code className="mono-code">LUM-ES-2026F</code> o{' '}
                    <code className="mono-code">LUM-FB-2026F</code>).
                  </li>
                  <li>Scrivi nome e cognome del genitore.</li>
                  <li>
                    Usa un&apos;<strong>e-mail personale nuova</strong> (non già
                    registrata nel sistema).
                  </li>
                  <li>
                    Scegli una password di almeno <strong>8 caratteri</strong> e premi il
                    pulsante qui sotto.
                  </li>
                </ol>
                <span style={{ fontSize: '0.82rem' }}>
                  Hai già creato l&apos;account? Usa la scheda{' '}
                  <strong>Accedi Famiglia</strong>. Per collegare un altro figlio potrai
                  usare <strong>Aggiungi studente</strong> dopo l&apos;accesso.
                </span>
              </div>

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
                    placeholder="Es. LUM-XX-2026A"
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
                  Crea Password (min. 8 caratteri) *
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    id="pwd-genitore-token"
                    type={mostraPwdToken ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={passwordFamigliaToken}
                    onChange={(e) => setPasswordFamigliaToken(e.target.value)}
                    placeholder="••••••"
                    className="form-input"
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    aria-pressed={mostraPwdToken}
                    aria-label={mostraPwdToken ? 'Nascondi password' : 'Mostra password'}
                    onClick={() => setMostraPwdToken((prev) => !prev)}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {mostraPwdToken ? 'Nascondi' : 'Mostra'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={caricamento}
                style={{ width: '100%' }}
              >
                {caricamento
                  ? 'Attivazione in corso...'
                  : 'Attiva profilo Famiglia e collega studente'}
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
                  placeholder="genitore@email.it"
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
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    aria-pressed={mostraPwdLogin}
                    aria-label={mostraPwdLogin ? 'Nascondi password' : 'Mostra password'}
                    onClick={() => setMostraPwdLogin((prev) => !prev)}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {mostraPwdLogin ? 'Nascondi' : 'Mostra'}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                Accedi all&apos;area Famiglia
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}