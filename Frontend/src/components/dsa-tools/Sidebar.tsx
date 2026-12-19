import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';
import { useDsa } from '../../context/DsaContext';
import type { SezioneAttiva } from './Topbar';

interface SidebarProps {
  aperta: boolean;
  onEspandi: () => void;
  onChiudi: () => void;
  sezioneAttiva: SezioneAttiva;
  onCambiaSezione: (sezione: SezioneAttiva) => void;
  focusProfiloTrigger: number;
}

const OPZIONI_RUOLO = [
  { id: 'studente', etichetta: 'Studente' },
  { id: 'docente', etichetta: 'Docente' },
  { id: 'famiglia', etichetta: 'Famiglia' },
] as const;

const OPZIONI_TEMA = [
  {
    id: 'crema',
    etichetta: 'Crema',
    bg: '#faf7f0',
    accent: '#2856c8',
    ink: '#1a201c',
  },
  {
    id: 'azzurro',
    etichetta: 'Azzurro',
    bg: '#ecf3fb',
    accent: '#1c4f94',
    ink: '#142333',
  },
  {
    id: 'grigio',
    etichetta: 'Grigio',
    bg: '#eff1f4',
    accent: '#365694',
    ink: '#1a1d21',
  },
] as const;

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

export function Sidebar({
  aperta,
  onEspandi,
  onChiudi,
  sezioneAttiva,
  onCambiaSezione,
  focusProfiloTrigger,
}: SidebarProps) {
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

  const { notifiche } = useDidattica();

  const {
    tema,
    setTema,
    dimensioneTesto,
    setDimensioneTesto,
    spaziaturaLettere,
    setSpaziaturaLettere,
    spaziaturaParole,
    setSpaziaturaParole,
    interlinea,
    setInterlinea,
    righelloAttivo,
    setRighelloAttivo,
    bordiAltoContrasto,
    setBordiAltoContrasto,
    supportoNumericoAttivo,
    setSupportoNumericoAttivo,
    tolleranzaOrtografica,
    setTolleranzaOrtografica,
    sintesiVocaleAutomatica,
    setSintesiVocaleAutomatica,
    ripristinaPredefinitiDsa,
    testoInLetturaId,
    fermaLettura,
  } = useDsa();

  const [mostraImpostazioni, setMostraImpostazioni] = useState(false);
  const impostazioniHeadRef = useRef<HTMLButtonElement>(null);
  const letturaAttiva = Boolean(testoInLetturaId);

  const pannelloImpostazioniVisibile = aperta && mostraImpostazioni;

  useEffect(() => {
    const gestisciKeyDown = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      if (window.innerWidth <= 960 && aperta) {
        onChiudi();
      } else if (pannelloImpostazioniVisibile) {
        setMostraImpostazioni(false);
      }
    };

    window.addEventListener('keydown', gestisciKeyDown);
    return () => window.removeEventListener('keydown', gestisciKeyDown);
  }, [aperta, pannelloImpostazioniVisibile, onChiudi]);

  useEffect(() => {
    if (!focusProfiloTrigger) return;
    setMostraImpostazioni(true);

    const timer = window.setTimeout(() => {
      impostazioniHeadRef.current?.focus({ preventScroll: true });
    }, 60);

    return () => window.clearTimeout(timer);
  }, [focusProfiloTrigger]);

  const etichettaRuolo =
    ruolo === 'docente' ? 'Docente' : ruolo === 'famiglia' ? 'Famiglia' : 'Studente';

  const nomeFiglioNorm = figlioAttivo ? normalizzaNome(figlioAttivo.nome) : '';

  const comunicazioniNonLette = notifiche.some((n) => {
    if (n.letta || n.tipo !== 'comunicazione') return false;
    const matchRuolo = n.destinatarioRuolo === ruolo || n.destinatarioRuolo === 'tutti';
    if (!matchRuolo) return false;
    if (ruolo === 'docente' && n.istitutoId && istitutoAttivo?.id) {
      return n.istitutoId === istitutoAttivo.id;
    }
    if (ruolo === 'famiglia' && n.studenteRiferimento && nomeFiglioNorm) {
      return normalizzaNome(n.studenteRiferimento) === nomeFiglioNorm;
    }
    return true;
  });

  const sottotitoloCompatto =
    ruolo === 'famiglia' && figlioAttivo
      ? `${etichettaRuolo} · ${figlioAttivo.nome} (${figlioAttivo.classe})`
      : ruolo === 'studente' && figlioAttivo?.classe
        ? `${etichettaRuolo} · Classe ${figlioAttivo.classe}`
        : istitutoAttivo
          ? `${etichettaRuolo} · ${istitutoAttivo.nome}`
          : etichettaRuolo;

  const dettaglioIstituto =
    ruolo === 'famiglia' && figlioAttivo
      ? `${figlioAttivo.nome} · Classe ${figlioAttivo.classe}`
      : (istitutoAttivo?.dominio ?? istitutoAttivo?.nome ?? etichettaRuolo);

  const apriImpostazioni = () => {
    if (!aperta) {
      onEspandi();
    }
    setMostraImpostazioni(true);
  };

  const gestisciComprimi = () => {
    setMostraImpostazioni(false);
    onChiudi();
  };

  const gestisciNav = (sezione: SezioneAttiva) => {
    if (window.innerWidth <= 960) {
      setMostraImpostazioni(false);
    }
    onCambiaSezione(sezione);
  };

  const etichettaDimensione = Number.isInteger(dimensioneTesto)
    ? `${dimensioneTesto}px`
    : `${dimensioneTesto.toFixed(1)}px`;

  return (
    <>
      <div
        className={`sidebar-backdrop ${aperta ? 'open' : ''}`}
        aria-hidden="true"
        onClick={gestisciComprimi}
      />

      <aside
        id="sidebar-principale"
        className={`sidebar ${aperta ? 'open' : 'collapsed'} ${pannelloImpostazioniVisibile ? 'show-settings' : ''}`}
        aria-label="Menu laterale e impostazioni"
      >
        <div className="sidebar-viewport">
          <div className="sidebar-track">
            {/* PANNELLO 1: MENU PRINCIPALE */}
            <div
              className="sidebar-pane sidebar-pane--menu"
              aria-hidden={pannelloImpostazioniVisibile}
            >
              <div className="sidebar-head">
                <a
                  href="#contenuto-principale"
                  className="brand"
                  aria-label="LumEdu Home"
                  onClick={(e) => {
                    e.preventDefault();
                    gestisciNav('lezioni');
                  }}
                >
                  <span className="brand-logo" aria-hidden="true">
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
                      <path d="M2 6.5A2.5 2.5 0 0 1 4.5 4H11v16H4.5A2.5 2.5 0 0 1 2 17.5z" />
                      <path d="M22 6.5A2.5 2.5 0 0 0 19.5 4H13v16h6.5a2.5 2.5 0 0 0 2.5-2.5z" />
                      <path d="M12 1v2.5" />
                    </svg>
                  </span>
                  <span className="hide-on-collapse">LumEdu</span>
                </a>

                <button
                  type="button"
                  className="icon-btn hide-on-collapse"
                  aria-label="Comprimi barra laterale"
                  title="Comprimi barra laterale"
                  onClick={gestisciComprimi}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="11 17 6 12 11 7" />
                    <polyline points="18 17 13 12 18 7" />
                  </svg>
                </button>
              </div>

              <nav className="sidebar-nav" aria-label="Sezioni piattaforma">
                <button
                  type="button"
                  className={`nav-item ${sezioneAttiva === 'lezioni' ? 'active' : ''}`}
                  aria-current={sezioneAttiva === 'lezioni' ? 'page' : undefined}
                  aria-label={ruolo === 'famiglia' ? 'Progressi' : 'Lezioni'}
                  title={ruolo === 'famiglia' ? 'Progressi' : 'Lezioni'}
                  onClick={() => gestisciNav('lezioni')}
                >
                  <span className="nav-item-left">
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
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                    </svg>
                    <span className="hide-on-collapse">
                      {ruolo === 'famiglia' ? 'Progressi' : 'Lezioni'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  className={`nav-item ${sezioneAttiva === 'quiz' ? 'active' : ''}`}
                  aria-current={sezioneAttiva === 'quiz' ? 'page' : undefined}
                  aria-label="Quiz"
                  title="Quiz"
                  onClick={() => gestisciNav('quiz')}
                >
                  <span className="nav-item-left">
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
                      <circle cx="12" cy="12" r="10" />
                      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <span className="hide-on-collapse">Quiz</span>
                  </span>
                </button>

                <button
                  type="button"
                  className={`nav-item ${sezioneAttiva === 'chat' ? 'active' : ''}`}
                  aria-current={sezioneAttiva === 'chat' ? 'page' : undefined}
                  aria-label="Chat"
                  title="Chat"
                  onClick={() => gestisciNav('chat')}
                >
                  <span className="nav-item-left">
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
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    <span className="hide-on-collapse">Chat</span>
                  </span>
                  {comunicazioniNonLette && (
                    <span
                      className="dot-unread hide-on-collapse"
                      aria-label="Messaggi non letti"
                    />
                  )}
                </button>
              </nav>

              <p className="sidebar-section-label hide-on-collapse">Tema rapido</p>
              <div className="quick-theme-row hide-on-collapse">
                <span
                  style={{
                    fontSize: '0.8em',
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Sfondo
                </span>
                <div className="swatch-group" role="group" aria-label="Cambio rapido tema">
                  {OPZIONI_TEMA.map((opzione) => (
                    <button
                      key={opzione.id}
                      type="button"
                      className={`theme-swatch-btn ${tema === opzione.id ? 'active' : ''}`}
                      aria-label={`Tema ${opzione.etichetta}`}
                      aria-pressed={tema === opzione.id}
                      style={{ backgroundColor: opzione.bg }}
                      onClick={() => setTema(opzione.id)}
                    />
                  ))}
                </div>
              </div>

              <div className="sidebar-footer">
                <button
                  type="button"
                  className="profile-card-btn"
                  aria-label="Apri Profilo e Impostazioni"
                  title={`${nomeUtente} — Impostazioni`}
                  onClick={apriImpostazioni}
                >
                  <span className="avatar">
                    <span>{ottieniIniziali(nomeUtente)}</span>
                    <span className="avatar-status" aria-hidden="true" />
                  </span>
                  <span className="profile-card-info hide-on-collapse">
                    <span className="profile-card-name">{nomeUtente}</span>
                    <span className="profile-card-meta" title={sottotitoloCompatto}>
                      {sottotitoloCompatto}
                    </span>
                  </span>
                  <svg
                    className="hide-on-collapse"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.2.6.76 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.75 0-1.31.4-1.51 1z" />
                  </svg>
                </button>
              </div>
            </div>

            {/* PANNELLO 2: PROFILO & IMPOSTAZIONI */}
            <div
              id="profilo-impostazioni-sidebar"
              className="sidebar-pane sidebar-pane--settings"
              aria-label="Profilo e impostazioni"
              aria-hidden={!pannelloImpostazioniVisibile}
            >
              <div className="settings-pane-head">
                <button
                  ref={impostazioniHeadRef}
                  type="button"
                  className="back-btn"
                  onClick={() => setMostraImpostazioni(false)}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="19" y1="12" x2="5" y2="12" />
                    <polyline points="12 19 5 12 12 5" />
                  </svg>
                  <span>Torna al menu</span>
                </button>
              </div>

              <div className="settings-body">
                <div className="settings-profile-hero">
                  <span className="avatar avatar-lg" aria-hidden="true">
                    {ottieniIniziali(nomeUtente)}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <strong
                      style={{
                        display: 'block',
                        fontSize: '0.95em',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {nomeUtente}
                    </strong>
                    <span
                      style={{
                        display: 'block',
                        fontSize: '0.74em',
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {dettaglioIstituto}
                    </span>
                    <span className="tag tag-mate" style={{ marginTop: '4px' }}>
                      {etichettaRuolo}
                    </span>
                  </div>
                </div>

                <div className="settings-group" role="group" aria-label="Cambio ruolo demo">
                  <p className="settings-group-title">Cambio Ruolo Demo</p>
                  <div className="segmented">
                    {OPZIONI_RUOLO.map((opzione) => (
                      <button
                        key={opzione.id}
                        type="button"
                        className={`seg-btn ${ruolo === opzione.id ? 'active' : ''}`}
                        aria-pressed={ruolo === opzione.id}
                        onClick={() => {
                          if (ruolo !== opzione.id) cambiaRuolo(opzione.id);
                        }}
                      >
                        {opzione.etichetta}
                      </button>
                    ))}
                  </div>
                </div>

                {utente && ruolo !== 'famiglia' && utente.istitutiCollegati.length > 1 && (
                  <div className="settings-group">
                    <label
                      className="settings-group-title"
                      htmlFor="selettore-istituto-sidebar"
                    >
                      Istituto attivo
                    </label>
                    <select
                      id="selettore-istituto-sidebar"
                      className="modern-select"
                      value={utente.istitutoAttivoId}
                      onChange={(e) => cambiaIstitutoAttivo(e.target.value)}
                    >
                      {utente.istitutiCollegati.map((ist) => (
                        <option key={ist.id} value={ist.id}>
                          {ist.nome} ({ist.citta})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {ruolo === 'famiglia' &&
                  utente?.figliAssociati &&
                  utente.figliAssociati.length > 1 && (
                    <div className="settings-group">
                      <label
                        className="settings-group-title"
                        htmlFor="selettore-figlio-sidebar"
                      >
                        Figlio visualizzato
                      </label>
                      <select
                        id="selettore-figlio-sidebar"
                        className="modern-select"
                        value={utente.figlioAttivoId ?? ''}
                        onChange={(e) => cambiaFiglioAttivo(e.target.value)}
                      >
                        {utente.figliAssociati.map((figlio) => (
                          <option key={figlio.id} value={figlio.id}>
                            {figlio.nome} ({figlio.classe})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                <div className="settings-group">
                  <p className="settings-group-title">Temi visivi anti-abbagliamento</p>
                  <div className="theme-cards-grid">
                    {OPZIONI_TEMA.map((opzione) => (
                      <button
                        key={opzione.id}
                        type="button"
                        className={`theme-card ${tema === opzione.id ? 'active' : ''}`}
                        aria-pressed={tema === opzione.id}
                        onClick={() => setTema(opzione.id)}
                      >
                        <span
                          className="theme-preview"
                          style={{ backgroundColor: opzione.bg }}
                          aria-hidden="true"
                        >
                          <span style={{ backgroundColor: opzione.accent }} />
                          <span style={{ backgroundColor: opzione.ink }} />
                        </span>
                        <span>{opzione.etichetta}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="settings-group">
                  <p className="settings-group-title">Tipografia &amp; Lettura DSA</p>

                  <div className="slider-row">
                    <label className="slider-label" htmlFor="slider-dimensione-testo">
                      <span>Dimensione testo</span>
                      <span className="mono-num">{etichettaDimensione}</span>
                    </label>
                    <input
                      id="slider-dimensione-testo"
                      type="range"
                      min="15"
                      max="24"
                      step="0.5"
                      value={dimensioneTesto}
                      aria-valuetext={etichettaDimensione}
                      onChange={(e) => setDimensioneTesto(Number(e.target.value))}
                    />
                  </div>

                  <div className="slider-row">
                    <label className="slider-label" htmlFor="slider-spaziatura-lettere">
                      <span>Spaziatura lettere</span>
                      <span className="mono-num">{spaziaturaLettere.toFixed(2)}em</span>
                    </label>
                    <input
                      id="slider-spaziatura-lettere"
                      type="range"
                      min="0"
                      max="0.12"
                      step="0.01"
                      value={spaziaturaLettere}
                      aria-valuetext={`${spaziaturaLettere.toFixed(2)} em`}
                      onChange={(e) => setSpaziaturaLettere(Number(e.target.value))}
                    />
                  </div>

                  <div className="slider-row">
                    <label className="slider-label" htmlFor="slider-spaziatura-parole">
                      <span>Spaziatura parole</span>
                      <span className="mono-num">{spaziaturaParole.toFixed(2)}em</span>
                    </label>
                    <input
                      id="slider-spaziatura-parole"
                      type="range"
                      min="0"
                      max="0.24"
                      step="0.02"
                      value={spaziaturaParole}
                      aria-valuetext={`${spaziaturaParole.toFixed(2)} em`}
                      onChange={(e) => setSpaziaturaParole(Number(e.target.value))}
                    />
                  </div>

                  <div className="slider-row">
                    <label className="slider-label" htmlFor="slider-interlinea">
                      <span>Interlinea</span>
                      <span className="mono-num">{interlinea.toFixed(2)}</span>
                    </label>
                    <input
                      id="slider-interlinea"
                      type="range"
                      min="1.3"
                      max="2.1"
                      step="0.05"
                      value={interlinea}
                      aria-valuetext={interlinea.toFixed(2)}
                      onChange={(e) => setInterlinea(Number(e.target.value))}
                    />
                  </div>

                  <label className="toggle-row">
                    <span className="toggle-text">Righello guida di lettura</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={righelloAttivo}
                        onChange={(e) => setRighelloAttivo(e.target.checked)}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  <label className="toggle-row">
                    <span className="toggle-text">Bordi alto contrasto</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={bordiAltoContrasto}
                        onChange={(e) => setBordiAltoContrasto(e.target.checked)}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  <label className="toggle-row">
                    <span className="toggle-text">Aiuti calcolo</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={supportoNumericoAttivo}
                        onChange={(e) => setSupportoNumericoAttivo(e.target.checked)}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  <label className="toggle-row">
                    <span className="toggle-text">Tolleranza ortografica quiz</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={tolleranzaOrtografica}
                        onChange={(e) => setTolleranzaOrtografica(e.target.checked)}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  <label className="toggle-row">
                    <span className="toggle-text">Sintesi vocale automatica</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={sintesiVocaleAutomatica}
                        onChange={(e) => setSintesiVocaleAutomatica(e.target.checked)}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: '100%', fontSize: '0.84em' }}
                    onClick={ripristinaPredefinitiDsa}
                  >
                    Ripristina predefiniti DSA
                  </button>

                  {letturaAttiva && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      style={{ width: '100%', fontSize: '0.84em' }}
                      onClick={fermaLettura}
                    >
                      Ferma lettura
                    </button>
                  )}
                </div>

                <div className="settings-group">
                  <button type="button" className="btn btn-logout" onClick={esci}>
                    Esci dall&apos;account
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}