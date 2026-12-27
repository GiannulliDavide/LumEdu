import { useState } from 'react';
import type { FormEvent } from 'react';
import { ISTITUTI_REGISTRATI, useAuth } from '../../context/AuthContext';

export interface FamigliaAggiungiStudenteViewProps {
  onStudenteAggiunto: (figlioId: string) => void;
}

export function FamigliaAggiungiStudenteView({
  onStudenteAggiunto,
}: FamigliaAggiungiStudenteViewProps) {
  const { utente, collegaFiglioConToken, cambiaFiglioAttivo } = useAuth();
  const [codiceToken, setCodiceToken] = useState('');
  const [feedback, setFeedback] = useState<{
    testo: string;
    ok: boolean;
  } | null>(null);

  const figliAssociati = utente?.figliAssociati ?? [];

  const gestisciSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const tokenPulito = codiceToken.trim().toUpperCase();
    if (!tokenPulito) {
      setFeedback({
        testo: 'Inserisci il codice di attivazione dello studente.',
        ok: false,
      });
      return;
    }

    const esito = collegaFiglioConToken(tokenPulito);
    if (!esito.ok) {
      setFeedback({
        testo: esito.errore ?? 'Impossibile collegare lo studente con questo token.',
        ok: false,
      });
      return;
    }

    setCodiceToken('');
    setFeedback({
      testo:
        'Studente collegato al tuo account Famiglia! Ora è visibile nella sezione Profili associati nella barra laterale.',
      ok: true,
    });
  };

  return (
    <div className="page-section">
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '16px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
        }}
      >
        <div style={{ display: 'grid', gap: '6px', maxWidth: '660px' }}>
          <div>
            <span className="subject-tag">Area Famiglia · Collegamento Profili</span>
          </div>
          <h1 className="page-title">Aggiungi uno Studente</h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
            Inserisci il codice di attivazione fornito dalla scuola per collegare un altro
            figlio al tuo account Famiglia (ogni codice consente al massimo{' '}
            <strong>2 attivazioni</strong> per i componenti della famiglia). Una volta
            collegato, lo studente comparirà sotto <strong>Profili associati</strong> nella
            sidebar.
          </p>
        </div>

        <form
          onSubmit={gestisciSubmit}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            alignItems: 'center',
          }}
        >
          <input
            type="text"
            className="form-input mono-code"
            placeholder="Es. LUM2026B oppure SAR2026A"
            aria-label="Codice di attivazione studente"
            value={codiceToken}
            onChange={(e) => setCodiceToken(e.target.value.toUpperCase())}
            style={{ flex: '1 1 240px', maxWidth: '340px' }}
          />
          <button type="submit" className="btn btn-primary">
            Collega studente a Profili associati
          </button>
        </form>

        <div className="card-meta" style={{ fontSize: '0.84rem' }}>
          Codici demo disponibili per testare l&apos;aggiunta di altri figli:{' '}
          <code className="mono-code">LUM2026B</code> (Giulia Rossi, 1B),{' '}
          <code className="mono-code">SAR2026A</code> (Sara Neri, 2A),{' '}
          <code className="mono-code">LUC2026C</code> (Luca Verdi, 2A).
        </div>

        {feedback && (
          <div
            role={feedback.ok ? 'status' : 'alert'}
            className={`quiz-feedback ${feedback.ok ? 'correct' : 'wrong'}`}
            style={{ marginTop: 0 }}
          >
            {feedback.testo}
          </div>
        )}
      </section>

      <section className="card" style={{ display: 'grid', gap: '12px' }}>
        <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
          Profili associati al tuo account ({figliAssociati.length})
        </h2>

        {figliAssociati.length === 0 ? (
          <div className="empty-bento">Nessun profilo studente associato.</div>
        ) : (
          <div style={{ display: 'grid', gap: '8px' }}>
            {figliAssociati.map((figlio) => {
              const ist = ISTITUTI_REGISTRATI.find(
                (i) => i.id === figlio.istitutoId
              );
              const attivo = utente?.figlioAttivoId === figlio.id;
              return (
                <div
                  key={figlio.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: attivo
                      ? '2px solid var(--accent-primary)'
                      : '1px solid var(--border-color)',
                    backgroundColor: attivo
                      ? 'var(--accent-primary-soft)'
                      : 'var(--bg-primary)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'grid', gap: '2px' }}>
                    <strong>{figlio.nome}</strong>
                    <span className="card-meta">
                      {ist?.nome ?? 'Istituto'} · Classe {figlio.classe} · {figlio.email}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${attivo ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => {
                      cambiaFiglioAttivo(figlio.id);
                      onStudenteAggiunto(figlio.id);
                    }}
                  >
                    {attivo ? 'Apri Dashboard' : 'Seleziona e apri Dashboard'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
