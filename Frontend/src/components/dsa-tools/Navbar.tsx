import { useAuth } from '../../context/AuthContext';

export type SezioneAttiva = 'lezioni' | 'quiz' | 'chat';

interface NavbarProps {
  sezioneAttiva: SezioneAttiva;
  onCambiaSezione: (sezione: SezioneAttiva) => void;
}

export function Navbar({ sezioneAttiva, onCambiaSezione }: NavbarProps) {
  const { ruolo, nomeUtente, cambiaRuolo } = useAuth();

  const schede: { id: SezioneAttiva; label: string }[] = [
    { id: 'lezioni', label: 'Lezioni' },
    { id: 'quiz', label: 'Quiz' },
    { id: 'chat', label: 'Chat' },
  ];

  return (
    <nav
      aria-label="Navigazione principale LumEdu"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '16px',
        padding: '14px 20px',
        backgroundColor: 'var(--bg-card, #ffffff)',
        borderBottom: '1px solid var(--border-color, #cbd5e1)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
        <strong style={{ fontSize: '1.2rem', color: '#2563eb' }}>LumEdu</strong>

        <div style={{ display: 'flex', gap: '8px' }}>
          {schede.map((scheda) => {
            const attiva = sezioneAttiva === scheda.id;
            return (
              <button
                key={scheda.id}
                type="button"
                onClick={() => onCambiaSezione(scheda.id)}
                aria-current={attiva ? 'page' : undefined}
                style={{
                  padding: '6px 14px',
                  borderRadius: '6px',
                  border: attiva ? '2px solid #2563eb' : '1px solid #94a3b8',
                  backgroundColor: attiva ? '#2563eb' : 'transparent',
                  color: attiva ? '#ffffff' : 'inherit',
                  fontWeight: attiva ? 700 : 500,
                  cursor: 'pointer',
                }}
              >
                {scheda.label}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span style={{ fontSize: '0.9rem' }}>
          <strong>{nomeUtente}</strong> ({ruolo === 'studente' ? 'Studente' : 'Docente'})
        </span>

        <button
          type="button"
          onClick={() => cambiaRuolo(ruolo === 'studente' ? 'docente' : 'studente')}
          style={{
            padding: '6px 12px',
            borderRadius: '6px',
            border: '1px solid #0f172a',
            backgroundColor: 'transparent',
            color: 'inherit',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '0.85rem',
          }}
        >
          Passa a {ruolo === 'studente' ? 'Docente' : 'Studente'}
        </button>
      </div>
    </nav>
  );
}