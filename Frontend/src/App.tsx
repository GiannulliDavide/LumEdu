import { DsaProvider } from './context/DsaContext';
import { DsaToolbar } from './components/dsa-tools/DsaToolbar';
import { ReadingRuler } from './components/dsa-tools/ReadingRuler';

export default function App() {
  return (
    <DsaProvider>
      <div
        style={{
          minHeight: '100vh',
          backgroundColor: 'var(--bg-primary, #fdf6e3)',
          color: 'var(--text-primary, #1e293b)',
          transition: 'background-color 0.2s ease, color 0.2s ease',
        }}
      >
        <DsaToolbar />
        <ReadingRuler />

        <main style={{ maxWidth: '760px', margin: '40px auto', padding: '0 20px' }}>
          <article
            style={{
              backgroundColor: 'var(--bg-card, #ffffff)',
              border: '1px solid var(--border-color, #cbd5e1)',
              borderRadius: '12px',
              padding: '28px',
              letterSpacing: 'var(--dsa-letter-spacing, 0.04em)',
              lineHeight: 'var(--dsa-line-height, 1.6)',
            }}
          >
            <h1 style={{ marginTop: 0, fontSize: '1.6rem' }}>
              LumEdu — Modulo di Studio Accessibile
            </h1>
            <p>
              Benvenuto nella piattaforma didattica LumEdu. Utilizza la barra degli
              strumenti in alto per selezionare lo sfondo più riposante tra Crema,
              Azzurro e Grigio e regolare la spaziatura delle lettere e l&apos;interlinea.
            </p>
            <p style={{ marginBottom: 0 }}>
              Puoi attivare il righello di lettura per seguire ogni riga con il cursore
              oppure premere il pulsante Ascolta per avviare la sintesi vocale del testo.
            </p>
          </article>
        </main>
      </div>
    </DsaProvider>
  );
}
