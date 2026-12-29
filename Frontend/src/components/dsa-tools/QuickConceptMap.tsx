export interface NodoMappaConcettuale {
  etichetta: string;
  dettaglio?: string;
}

export interface QuickConceptMapProps {
  titolo: string;
  nodi: NodoMappaConcettuale[];
  descrizione?: string;
}

export function QuickConceptMap({
  titolo,
  nodi,
  descrizione,
}: QuickConceptMapProps) {
  const nodiPuliti = nodi.filter((n) => n.etichetta.trim().length > 0).slice(0, 8);
  if (nodiPuliti.length === 0) return null;

  return (
    <div
      role="region"
      aria-label={`Mappa concettuale rapida: ${titolo}`}
      style={{
        display: 'grid',
        gap: '12px',
        padding: '14px',
        borderRadius: 'var(--radius-lg)',
        backgroundColor: 'var(--bg-primary)',
        border: '1px solid var(--border-color)',
      }}
    >
      <div style={{ display: 'grid', gap: '2px' }}>
        <strong style={{ fontSize: '0.94rem', color: 'var(--text-primary)' }}>
          Mappa concettuale rapida
        </strong>
        {descrizione && (
          <span className="card-meta">{descrizione}</span>
        )}
      </div>

      {/* Nodo centrale */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div
          style={{
            padding: '10px 18px',
            borderRadius: '999px',
            backgroundColor: 'var(--accent-primary)',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '0.98rem',
            textAlign: 'center',
            boxShadow: '0 4px 12px rgba(37, 99, 235, 0.22)',
            maxWidth: '100%',
            overflowWrap: 'anywhere',
          }}
        >
          {titolo}
        </div>
      </div>

      {/* Connettore verticale centrale */}
      <div
        aria-hidden="true"
        style={{
          width: '2px',
          height: '14px',
          backgroundColor: 'var(--accent-primary)',
          margin: '-12px auto',
          opacity: 0.55,
        }}
      />

      {/* Rami / nodi collegati */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '10px',
          paddingTop: '10px',
          borderTop: '2px dashed var(--border-strong)',
        }}
      >
        {nodiPuliti.map((nodo, idx) => (
          <div
            key={`${nodo.etichetta}-${idx}`}
            style={{
              display: 'grid',
              gap: '4px',
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--accent-primary)',
              boxShadow: 'var(--shadow-xs)',
              minWidth: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '999px',
                  backgroundColor: 'var(--accent-primary-soft)',
                  color: 'var(--accent-primary-text)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {idx + 1}
              </span>
              <strong
                style={{
                  fontSize: '0.92rem',
                  color: 'var(--text-primary)',
                  overflowWrap: 'anywhere',
                }}
              >
                {nodo.etichetta}
              </strong>
            </div>
            {nodo.dettaglio && (
              <span
                className="card-meta"
                style={{ fontSize: '0.82rem', overflowWrap: 'anywhere' }}
              >
                {nodo.dettaglio}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
