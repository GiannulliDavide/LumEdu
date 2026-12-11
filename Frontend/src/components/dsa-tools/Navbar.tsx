import { useAuth } from '../../context/AuthContext';

export type SezioneAttiva = 'lezioni' | 'quiz' | 'chat';

interface NavbarProps {
  sezioneAttiva: SezioneAttiva;
  onCambiaSezione: (sezione: SezioneAttiva) => void;
}

export function Navbar({ sezioneAttiva, onCambiaSezione }: NavbarProps) {
  const { ruolo, nomeUtente, cambiaRuolo } = useAuth();

  return (
    <header className="navbar">
      <div className="navbar-left">
        <span className="brand-title">LumEdu</span>

        <nav className="nav-tabs" aria-label="Navigazione principale">
          <button
            type="button"
            className={`nav-tab ${sezioneAttiva === 'lezioni' ? 'active' : ''}`}
            aria-current={sezioneAttiva === 'lezioni' ? 'page' : undefined}
            onClick={() => onCambiaSezione('lezioni')}
          >
            Lezioni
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
      </div>

      <div className="navbar-right">
        <span className="user-badge">
          Profilo: <strong>{nomeUtente}</strong> ({ruolo === 'docente' ? 'Docente' : 'Studente'})
        </span>

        <button
          type="button"
          className="btn btn-sm btn-outline"
          onClick={() => cambiaRuolo(ruolo === 'studente' ? 'docente' : 'studente')}
        >
          Passa a {ruolo === 'studente' ? 'Docente' : 'Studente'}
        </button>
      </div>
    </header>
  );
}