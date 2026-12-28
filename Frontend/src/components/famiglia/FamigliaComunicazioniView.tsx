import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';
import type { TipoNotifica } from '../../types/models';

type FiltroPresaVisione = 'tutte' | 'da_confermare' | 'confermate';

function normalizza(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function formattaDataOra(valore?: string): string {
  if (!valore) return '';
  const ms = Date.parse(valore);
  if (!Number.isFinite(ms)) return valore;
  return new Date(ms).toLocaleString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function etichettaTipoComunicazione(tipo: TipoNotifica): string {
  switch (tipo) {
    case 'suggerimento_ripasso':
      return 'Suggerimento ripasso';
    case 'nuovo_materiale':
      return 'Piano personalizzato';
    case 'comunicazione':
      return 'Comunicazione docente';
    case 'allerta_errori':
      return 'Segnalazione difficoltà';
    case 'traguardo_raggiunto':
      return 'Avviso traguardo';
    default:
      return 'Avviso scuola';
  }
}

export function FamigliaComunicazioniView() {
  const { figlioAttivo } = useAuth();
  const { notifiche, confermaPresaVisione } = useDidattica();

  const [filtro, setFiltro] = useState<FiltroPresaVisione>('tutte');

  if (!figlioAttivo) {
    return (
      <div className="page-section">
        <section className="card">
          <h1 className="page-title">Comunicazioni Scuola–Famiglia</h1>
          <p className="card-meta">
            Collega uno studente dalla sezione &laquo;Aggiungi studente&raquo; per
            visualizzare e confermare le comunicazioni ricevute dai docenti.
          </p>
        </section>
      </div>
    );
  }

  const notificheStudente = notifiche.filter((n) => {
    if (n.destinatarioRuolo !== 'famiglia' && n.destinatarioRuolo !== 'tutti') {
      return false;
    }
    if (n.istitutoId && n.istitutoId !== figlioAttivo.istitutoId) return false;
    if (n.studenteId && n.studenteId !== figlioAttivo.id) return false;
    if (
      !n.studenteId &&
      n.studenteRiferimento &&
      normalizza(n.studenteRiferimento) !== normalizza(figlioAttivo.nome)
    ) {
      return false;
    }
    // Le comunicazioni esplicite dei docenti (manuali, IA, suggerimenti ripasso, piani personalizzati)
    return (
      n.tipo === 'comunicazione' ||
      n.tipo === 'suggerimento_ripasso' ||
      n.tipo === 'nuovo_materiale' ||
      n.tipo === 'allerta_errori'
    );
  });

  const daConfermareCount = notificheStudente.filter(
    (n) => !n.presaVisioneDataOra
  ).length;
  const confermateCount = notificheStudente.filter((n) =>
    Boolean(n.presaVisioneDataOra)
  ).length;

  const elencoFiltrato = notificheStudente.filter((n) => {
    if (filtro === 'da_confermare') return !n.presaVisioneDataOra;
    if (filtro === 'confermate') return Boolean(n.presaVisioneDataOra);
    return true;
  });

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
        <div className="page-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'grid', gap: '6px', maxWidth: '680px' }}>
            <div>
              <span className="subject-tag">Area Famiglia · Comunicazioni</span>
            </div>
            <h1 className="page-title">
              Comunicazioni dai Docenti — {figlioAttivo.nome}
            </h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Consulta gli avvisi e i suggerimenti di ripasso inviati dai docenti per{' '}
              <strong>{figlioAttivo.nome}</strong>. Contrassegna ciascuna comunicazione con il
              comando esplicito di <strong>Presa visione</strong> per registrarne data e ora.
            </p>
          </div>

          {daConfermareCount > 0 ? (
            <span className="inline-pill-warn mono-num">
              {daConfermareCount} da confermare
            </span>
          ) : (
            <span className="inline-pill-ok">Tutte confermate</span>
          )}
        </div>

        <div
          role="group"
          aria-label="Filtra comunicazioni per presa visione"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
        >
          {(
            [
              { id: 'tutte', label: `Tutte (${notificheStudente.length})` },
              {
                id: 'da_confermare',
                label: `In attesa di presa visione (${daConfermareCount})`,
              },
              {
                id: 'confermate',
                label: `Confermate (${confermateCount})`,
              },
            ] as const
          ).map((opz) => (
            <button
              key={opz.id}
              type="button"
              className={`btn btn-sm ${
                filtro === opz.id ? 'btn-primary' : 'btn-outline'
              }`}
              aria-pressed={filtro === opz.id}
              onClick={() => setFiltro(opz.id)}
              style={{ borderRadius: '999px', padding: '6px 14px' }}
            >
              {opz.label}
            </button>
          ))}
        </div>
      </section>

      {elencoFiltrato.length === 0 ? (
        <div className="card empty-bento" style={{ textAlign: 'center', padding: '24px' }}>
          Nessuna comunicazione presente per questa selezione su {figlioAttivo.nome}.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '12px' }}>
          {elencoFiltrato.map((notifica) => {
            const confermata = Boolean(notifica.presaVisioneDataOra);
            return (
              <article
                key={notifica.id}
                className="card"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '14px',
                  borderColor: confermata
                    ? 'var(--border-color)'
                    : 'var(--accent-primary)',
                  borderLeft: confermata
                    ? undefined
                    : '5px solid var(--accent-primary)',
                }}
              >
                <div style={{ display: 'grid', gap: '6px', flex: '1 1 300px' }}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      alignItems: 'center',
                    }}
                  >
                    <span className="subject-tag">
                      {etichettaTipoComunicazione(notifica.tipo)}
                    </span>
                    {notifica.materia && (
                      <span className="value-pill">{notifica.materia}</span>
                    )}
                    {notifica.docenteNome && (
                      <span className="card-meta">{notifica.docenteNome}</span>
                    )}
                  </div>

                  <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                    {notifica.titolo}
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                    {notifica.messaggio}
                  </p>
                  <span className="card-meta mono-num">
                    Ricevuta: {formattaDataOra(notifica.dataOra)}
                  </span>
                </div>

                <div>
                  {confermata ? (
                    <span
                      className="inline-pill-ok mono-num"
                      style={{ padding: '8px 14px' }}
                    >
                      Presa visione registrata ({formattaDataOra(notifica.presaVisioneDataOra)})
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => confermaPresaVisione(notifica.id)}
                    >
                      Presa visione
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
