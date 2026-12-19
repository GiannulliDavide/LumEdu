import { useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDsa } from '../../context/DsaContext';
import type { SezioneAttiva } from './Topbar';

interface SidebarProps {
  aperta: boolean;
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
  { id: 'crema', etichetta: 'Crema' },
  { id: 'azzurro', etichetta: 'Azzurro' },
  { id: 'grigio', etichetta: 'Grigio' },
] as const;

function ottieniIniziali(nome: string): string {
  const parti = nome.trim().split(/\s+/).filter(Boolean);
  if (parti.length === 0) return 'LE';
  if (parti.length === 1) return parti[0].slice(0, 2).toUpperCase();
  return `${parti[0][0]}${parti[parti.length - 1][0]}`.toUpperCase();
}

export function Sidebar({
  aperta,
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

  const {
    tema,
    setTema,
    spaziaturaLettere,
    setSpaziaturaLettere,
    spaziaturaParole,
    setSpaziaturaParole,
    interlinea,
    setInterlinea,
    righelloAttivo,
    setRighelloAttivo,
    supportoNumericoAttivo,
    setSupportoNumericoAttivo,
    testoInLetturaId,
    fermaLettura,
  } = useDsa();

  const profiloRef = useRef<HTMLElement>(null);
  const letturaAttiva = Boolean(testoInLetturaId);

  useEffect(() => {
    if (!aperta) return;

    const gestisciKeyDown = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape' && window.innerWidth <= 960) {
        onChiudi();
      }
    };

    window.addEventListener('keydown', gestisciKeyDown);
    return () => window.removeEventListener('keydown', gestisciKeyDown);
  }, [aperta, onChiudi]);

  useEffect(() => {
    if (!focusProfiloTrigger || !profiloRef.current) return;

    const preferisceRidotto = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const timer = window.setTimeout(() => {
      profiloRef.current?.scrollIntoView({
        behavior: preferisceRidotto ? 'auto' : 'smooth',
        block: 'start',
      });
      profiloRef.current?.focus({ preventScroll: true });
    }, 30);

    return () => window.clearTimeout(timer);
  }, [focusProfiloTrigger]);

  const etichettaRuolo =
    ruolo === 'docente' ? 'Docente' : ruolo === 'famiglia' ? 'Famiglia' : 'Studente';

  const sottotitoloProfilo =
    ruolo === 'famiglia' && figlioAttivo
      ? `${etichettaRuolo} · ${figlioAttivo.nome} (${figlioAttivo.classe})`
      : istitutoAttivo
        ? `${etichettaRuolo} · ${istitutoAttivo.nome}`
        : etichettaRuolo;

  const ripristinaLeggibilita = () => {
    setTema('crema');
    setSpaziaturaLettere(0.04);
    setSpaziaturaParole(0.08);
    setInterlinea(1.6);
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${aperta ? 'open' : ''}`}
        aria-hidden="true"
        onClick={onChiudi}
      />

      <aside
        id="sidebar-principale"
        className={`sidebar ${aperta ? 'open' : ''}`}
        aria-label="Menu di navigazione, profilo e impostazioni DSA"
      >
        <div className="sidebar-header">
          <div className="sidebar-brand">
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
              <span className="brand-title">LumEdu</span>
              <span className="brand-subtitle">Didattica inclusiva</span>
            </div>
          </div>

          <button
            type="button"
            className="topbar-icon-btn"
            aria-label="Chiudi menu e impostazioni"
            onClick={onChiudi}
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
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div className="sidebar-scroll">
          <div className="sidebar-section">
            <p className="sidebar-section-label">Navigazione</p>
            <nav className="sidebar-nav" aria-label="Navigazione principale">
              <button
                type="button"
                className={`sidebar-nav-item ${sezioneAttiva === 'lezioni' ? 'active' : ''}`}
                aria-current={sezioneAttiva === 'lezioni' ? 'page' : undefined}
                onClick={() => onCambiaSezione('lezioni')}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                </svg>
                <span>{ruolo === 'famiglia' ? 'Progressi' : 'Lezioni'}</span>
              </button>

              <button
                type="button"
                className={`sidebar-nav-item ${sezioneAttiva === 'quiz' ? 'active' : ''}`}
                aria-current={sezioneAttiva === 'quiz' ? 'page' : undefined}
                onClick={() => onCambiaSezione('quiz')}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                  <path d="M12 17h.01" />
                </svg>
                <span>Quiz</span>
              </button>

              <button
                type="button"
                className={`sidebar-nav-item ${sezioneAttiva === 'chat' ? 'active' : ''}`}
                aria-current={sezioneAttiva === 'chat' ? 'page' : undefined}
                onClick={() => onCambiaSezione('chat')}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                <span>Chat</span>
              </button>
            </nav>
          </div>

          <div className="sidebar-divider" aria-hidden="true" />

          <section
            id="profilo-impostazioni-sidebar"
            ref={profiloRef}
            tabIndex={-1}
            className="sidebar-section"
            aria-label="Profilo utente e impostazioni"
          >
            <p className="sidebar-section-label">Profilo &amp; Impostazioni</p>

            <div className="profile-card">
              <span className="avatar-circle" aria-hidden="true">
                {ottieniIniziali(nomeUtente)}
              </span>
              <div className="profile-meta">
                <span className="profile-name">{nomeUtente}</span>
                <span className="profile-sub" title={sottotitoloProfilo}>
                  {sottotitoloProfilo}
                </span>
              </div>
            </div>

            <div className="settings-panel">
              <div className="settings-block" role="group" aria-label="Cambio ruolo demo">
                <span className="dsa-label">Ruolo demo</span>
                <div className="role-segmented">
                  {OPZIONI_RUOLO.map((opzione) => (
                    <button
                      key={opzione.id}
                      type="button"
                      className={`role-pill ${ruolo === opzione.id ? 'active' : ''}`}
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
                <div className="settings-block">
                  <label htmlFor="selettore-istituto-sidebar" className="dsa-label">
                    Istituto attivo
                  </label>
                  <select
                    id="selettore-istituto-sidebar"
                    className="form-select"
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
                  <div className="settings-block">
                    <label htmlFor="selettore-figlio-sidebar" className="dsa-label">
                      Studente associato
                    </label>
                    <select
                      id="selettore-figlio-sidebar"
                      className="form-select"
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

              <div className="settings-block" role="group" aria-label="Colore di sfondo">
                <span className="dsa-label">Tema sfondo</span>
                <div className="theme-grid">
                  {OPZIONI_TEMA.map((opzione) => (
                    <button
                      key={opzione.id}
                      type="button"
                      className={`theme-swatch-btn ${tema === opzione.id ? 'active' : ''}`}
                      aria-pressed={tema === opzione.id}
                      onClick={() => setTema(opzione.id)}
                    >
                      <span className={`swatch-dot ${opzione.id}`} aria-hidden="true" />
                      <span>{opzione.etichetta}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="sidebar-section" aria-label="Strumenti compensativi DSA">
            <p className="sidebar-section-label">Strumenti DSA</p>

            <div className="settings-panel">
              <div className="settings-block">
                <div className="settings-label-row">
                  <label htmlFor="slider-spaziatura-lettere" className="dsa-label">
                    Spaziatura lettere
                  </label>
                  <span className="value-pill mono-code" aria-hidden="true">
                    {spaziaturaLettere.toFixed(2)}em
                  </span>
                </div>
                <input
                  id="slider-spaziatura-lettere"
                  type="range"
                  className="dsa-slider"
                  min="0"
                  max="0.15"
                  step="0.01"
                  value={spaziaturaLettere}
                  aria-valuetext={`${spaziaturaLettere.toFixed(2)} em`}
                  onChange={(e) => setSpaziaturaLettere(Number(e.target.value))}
                />
              </div>

              <div className="settings-block">
                <div className="settings-label-row">
                  <label htmlFor="slider-spaziatura-parole" className="dsa-label">
                    Spaziatura parole
                  </label>
                  <span className="value-pill mono-code" aria-hidden="true">
                    {spaziaturaParole.toFixed(2)}em
                  </span>
                </div>
                <input
                  id="slider-spaziatura-parole"
                  type="range"
                  className="dsa-slider"
                  min="0"
                  max="0.3"
                  step="0.02"
                  value={spaziaturaParole}
                  aria-valuetext={`${spaziaturaParole.toFixed(2)} em`}
                  onChange={(e) => setSpaziaturaParole(Number(e.target.value))}
                />
              </div>

              <div className="settings-block">
                <div className="settings-label-row">
                  <label htmlFor="slider-interlinea" className="dsa-label">
                    Interlinea
                  </label>
                  <span className="value-pill mono-code" aria-hidden="true">
                    {interlinea.toFixed(1)}×
                  </span>
                </div>
                <input
                  id="slider-interlinea"
                  type="range"
                  className="dsa-slider"
                  min="1.0"
                  max="2.0"
                  step="0.1"
                  value={interlinea}
                  aria-valuetext={`${interlinea.toFixed(1)} volte`}
                  onChange={(e) => setInterlinea(Number(e.target.value))}
                />
              </div>

              <div className="toggle-list">
                <button
                  type="button"
                  className={`dsa-toggle-row ${righelloAttivo ? 'active' : ''}`}
                  aria-pressed={righelloAttivo}
                  onClick={() => setRighelloAttivo(!righelloAttivo)}
                >
                  <span>Righello guida</span>
                  <span className="status-chip">{righelloAttivo ? 'Attivo' : 'Off'}</span>
                </button>

                <button
                  type="button"
                  className={`dsa-toggle-row ${supportoNumericoAttivo ? 'active' : ''}`}
                  aria-pressed={supportoNumericoAttivo}
                  onClick={() => setSupportoNumericoAttivo(!supportoNumericoAttivo)}
                >
                  <span>Aiuti calcolo</span>
                  <span className="status-chip">
                    {supportoNumericoAttivo ? 'Attivi' : 'Off'}
                  </span>
                </button>
              </div>

              <div style={{ display: 'grid', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  aria-label="Ripristina sfondo crema e spaziature predefinite"
                  onClick={ripristinaLeggibilita}
                >
                  Ripristina testo
                </button>

                <button
                  type="button"
                  className={`btn btn-sm ${letturaAttiva ? 'btn-danger' : 'btn-outline'}`}
                  disabled={!letturaAttiva}
                  onClick={fermaLettura}
                >
                  Ferma lettura
                </button>
              </div>
            </div>
          </section>
        </div>

        <div className="sidebar-footer">
          <button
            type="button"
            className="btn btn-sm btn-outline sidebar-logout-btn"
            onClick={esci}
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" x2="9" y1="12" y2="12" />
            </svg>
            <span>Esci</span>
          </button>
        </div>
      </aside>
    </>
  );
}