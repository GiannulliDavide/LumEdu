import { useDsa } from '../../context/DsaContext';
import type { TemaDsa } from '../../types/models';

export function DsaToolbar() {
  const {
    tema,
    setTema,
    letterSpacing,
    setLetterSpacing,
    lineHeight,
    setLineHeight,
    righelloAttivo,
    setRighelloAttivo,
    leggiTesto,
    fermaLettura,
  } = useDsa();

  const temi: { id: TemaDsa; label: string; colore: string }[] = [
    { id: 'crema', label: 'Crema', colore: '#fdf6e3' },
    { id: 'azzurro', label: 'Azzurro', colore: '#e8f4f8' },
    { id: 'grigio', label: 'Grigio', colore: '#f0f2f5' },
  ];

  const gestisciLetturaPagina = () => {
    const contenitore = document.querySelector('main');
    const testoDaLeggere = contenitore ? contenitore.innerText : document.body.innerText;
    if (testoDaLeggere.trim()) {
      leggiTesto(testoDaLeggere);
    }
  };

  return (
    <header
      role="region"
      aria-label="Strumenti compensativi DSA"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '16px',
        padding: '12px 20px',
        backgroundColor: 'var(--bg-card, #ffffff)',
        borderBottom: '1px solid var(--border-color, #cbd5e1)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Sfondo:</span>
        {temi.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTema(t.id)}
            aria-pressed={tema === t.id}
            style={{
              backgroundColor: t.colore,
              color: '#1e293b',
              border: tema === t.id ? '2px solid #2563eb' : '1px solid #94a3b8',
              borderRadius: '6px',
              padding: '4px 10px',
              cursor: 'pointer',
              fontWeight: tema === t.id ? 700 : 500,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.9rem' }}>
        <span>Lettere:</span>
        <input
          type="range"
          min="0"
          max="0.15"
          step="0.01"
          value={letterSpacing}
          onChange={(e) => setLetterSpacing(Number(e.target.value))}
        />
      </label>

      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.9rem' }}>
        <span>Interlinea:</span>
        <input
          type="range"
          min="1.4"
          max="2.4"
          step="0.1"
          value={lineHeight}
          onChange={(e) => setLineHeight(Number(e.target.value))}
        />
      </label>

      <button
        type="button"
        onClick={() => setRighelloAttivo(!righelloAttivo)}
        aria-pressed={righelloAttivo}
        style={{
          padding: '6px 12px',
          borderRadius: '6px',
          border: '1px solid #2563eb',
          backgroundColor: righelloAttivo ? '#2563eb' : 'transparent',
          color: righelloAttivo ? '#ffffff' : 'inherit',
          cursor: 'pointer',
          fontWeight: 600,
        }}
      >
        {righelloAttivo ? 'Righello: ON' : 'Righello: OFF'}
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          type="button"
          onClick={gestisciLetturaPagina}
          style={{
            padding: '6px 12px',
            borderRadius: '6px',
            border: '1px solid #059669',
            backgroundColor: '#059669',
            color: '#ffffff',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          Ascolta
        </button>

        <button
          type="button"
          onClick={fermaLettura}
          style={{
            padding: '6px 12px',
            borderRadius: '6px',
            border: '1px solid #dc2626',
            backgroundColor: 'transparent',
            color: '#dc2626',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          Ferma
        </button>
      </div>
    </header>
  );
}