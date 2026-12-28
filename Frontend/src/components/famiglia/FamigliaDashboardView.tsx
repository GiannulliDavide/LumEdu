import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ottieniIstitutoPerId } from '../../services/istitutiService';
import { useDidattica } from '../../context/DidatticaContext';
import { useDsa } from '../../context/DsaContext';
import type { NotificaDidattica } from '../../types/models';

export interface FamigliaDashboardViewProps {
  onApriAndamento: () => void;
  onApriComunicazioni: () => void;
}

type FiltroEventoDashboard =
  | 'tutti'
  | 'nuovo_badge'
  | 'percorso_quiz'
  | 'strumenti_compensativi';

function normalizza(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function classificaEventoFamiglia(
  notifica: NotificaDidattica
): Exclude<FiltroEventoDashboard, 'tutti'> | null {
  if (notifica.eventoFamiglia) return notifica.eventoFamiglia;
  if (notifica.tipo !== 'traguardo_raggiunto') return null;
  const testo = `${notifica.titolo} ${notifica.messaggio}`.toLowerCase();
  if (testo.includes('compensativ') || testo.includes('sessioni')) {
    return 'strumenti_compensativi';
  }
  if (testo.includes('percorso')) {
    return 'percorso_quiz';
  }
  return 'nuovo_badge';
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

function etichettaEvento(
  evento: Exclude<FiltroEventoDashboard, 'tutti'>
): string {
  if (evento === 'nuovo_badge') return 'Nuovo badge sbloccato';
  if (evento === 'percorso_quiz') return 'Percorso quiz completato';
  return 'Strumenti compensativi (K ≥ 3)';
}

export function FamigliaDashboardView({
  onApriAndamento,
  onApriComunicazioni,
}: FamigliaDashboardViewProps) {
  const { figlioAttivo, istitutoAttivo } = useAuth();
  const {
    notifiche,
    ottieniProgressoIndividuale,
    ottieniBadgeProfilo,
    segnaNotificaLetta,
    confermaPresaVisione,
  } = useDidattica();
  const { sessioniConsecutiveDsa } = useDsa();

  const [filtroEvento, setFiltroEvento] = useState<FiltroEventoDashboard>('tutti');
  const sogliaK = 3;

  if (!figlioAttivo) {
    return (
      <div className="page-section">
        <section className="card">
          <h1 className="page-title">Dashboard Famiglia</h1>
          <p className="card-meta">
            Nessuno studente associato al momento. Usa &laquo;Aggiungi studente&raquo; nella
            barra laterale per collegare il profilo tramite codice di attivazione.
          </p>
        </section>
      </div>
    );
  }

  const istitutoStudente =
    ottieniIstitutoPerId(figlioAttivo.istitutoId) ?? istitutoAttivo;

  const progresso = ottieniProgressoIndividuale({ studenteId: figlioAttivo.id });
  const badgeSbloccati = ottieniBadgeProfilo({
    studenteId: figlioAttivo.id,
    istitutoId: figlioAttivo.istitutoId,
    classe: figlioAttivo.classe,
  }).filter((b) => b.sbloccato);

  const avvisiAutomatici = notifiche.filter((n) => {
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
    return classificaEventoFamiglia(n) !== null;
  });

  const comunicazioniDaConfermare = notifiche.filter((n) => {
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
    return !n.presaVisioneDataOra && classificaEventoFamiglia(n) === null;
  }).length;

  const avvisiFiltrati = avvisiAutomatici.filter((n) => {
    if (filtroEvento === 'tutti') return true;
    return classificaEventoFamiglia(n) === filtroEvento;
  });

  const countPerTipo = {
    nuovo_badge: avvisiAutomatici.filter(
      (n) => classificaEventoFamiglia(n) === 'nuovo_badge'
    ).length,
    percorso_quiz: avvisiAutomatici.filter(
      (n) => classificaEventoFamiglia(n) === 'percorso_quiz'
    ).length,
    strumenti_compensativi: avvisiAutomatici.filter(
      (n) => classificaEventoFamiglia(n) === 'strumenti_compensativi'
    ).length,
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
        <div className="page-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'grid', gap: '6px', maxWidth: '680px' }}>
            <div>
              <span className="subject-tag">Dashboard della Famiglia</span>
            </div>
            <h1 className="page-title">{figlioAttivo.nome}</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              {istitutoStudente?.nome ?? 'Istituto scolastico'} · Classe{' '}
              <strong>{figlioAttivo.classe}</strong>. Ricevi qui gli avvisi automatici
              sugli eventi chiave dello studente.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={onApriAndamento}
            >
              Report Andamento
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={onApriComunicazioni}
            >
              Comunicazioni docenti
              {comunicazioniDaConfermare > 0
                ? ` (${comunicazioniDaConfermare})`
                : ''}
            </button>
          </div>
        </div>

        {/* RIEPILOGO DEI 3 EVENTI MONITORATI */}
        <div
          style={{
            display: 'grid',
            gap: '12px',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          }}
        >
          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-primary)',
              display: 'grid',
              gap: '4px',
            }}
          >
            <span className="card-meta">1. Badge guadagnati</span>
            <strong
              className="mono-num"
              style={{ fontSize: '1.38rem', color: 'var(--accent-primary-text)' }}
            >
              {badgeSbloccati.length} sbloccati
            </strong>
            <span className="card-meta">
              {countPerTipo.nuovo_badge} avvisi di sblocco badge
            </span>
          </div>

          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-primary)',
              display: 'grid',
              gap: '4px',
            }}
          >
            <span className="card-meta">2. Percorso di quiz</span>
            <strong
              className="mono-num"
              style={{ fontSize: '1.38rem', color: 'var(--accent-audio-text)' }}
            >
              {progresso.quizCompletati} completati ({progresso.puntiAttuali} XP)
            </strong>
            <span className="card-meta">
              {countPerTipo.percorso_quiz} avvisi completamento percorso
            </span>
          </div>

          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-primary)',
              display: 'grid',
              gap: '4px',
            }}
          >
            <span className="card-meta">
              3. Strumenti compensativi (soglia K = {sogliaK})
            </span>
            <strong
              className="mono-num"
              style={{
                fontSize: '1.38rem',
                color:
                  sessioniConsecutiveDsa >= sogliaK
                    ? 'var(--accent-audio-text)'
                    : 'var(--text-primary)',
              }}
            >
              {sessioniConsecutiveDsa} / {sogliaK} sessioni consecutive
            </strong>
            <span className="card-meta">
              {countPerTipo.strumenti_compensativi} avvisi soglia K raggiunta
            </span>
          </div>
        </div>
      </section>

      {/* FEED AVVISI AUTOMATICAMENTE GENERATI DAI 3 EVENTI */}
      <section className="card" style={{ display: 'grid', gap: '14px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
              Avvisi automatici eventi studente ({avvisiFiltrati.length})
            </h2>
            <p className="card-meta" style={{ margin: '4px 0 0' }}>
              Notifiche generate automaticamente al verificarsi di nuovo badge, completamento
              percorso quiz o uso continuativo degli strumenti compensativi (almeno {sogliaK}{' '}
              sessioni consecutive).
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filtra avvisi per evento"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
        >
          {(
            [
              { id: 'tutti', label: `Tutti (${avvisiAutomatici.length})` },
              {
                id: 'nuovo_badge',
                label: `Nuovo badge (${countPerTipo.nuovo_badge})`,
              },
              {
                id: 'percorso_quiz',
                label: `Percorso quiz (${countPerTipo.percorso_quiz})`,
              },
              {
                id: 'strumenti_compensativi',
                label: `Strumenti compensativi K≥${sogliaK} (${countPerTipo.strumenti_compensativi})`,
              },
            ] as const
          ).map((opz) => (
            <button
              key={opz.id}
              type="button"
              className={`btn btn-sm ${
                filtroEvento === opz.id ? 'btn-primary' : 'btn-outline'
              }`}
              aria-pressed={filtroEvento === opz.id}
              onClick={() => setFiltroEvento(opz.id)}
              style={{ borderRadius: '999px', padding: '6px 14px' }}
            >
              {opz.label}
            </button>
          ))}
        </div>

        {avvisiFiltrati.length === 0 ? (
          <div className="empty-bento" style={{ textAlign: 'center', padding: '22px' }}>
            Nessun avviso registrato per questa categoria su {figlioAttivo.nome}.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '10px' }}>
            {avvisiFiltrati.map((notifica) => {
              const evento = classificaEventoFamiglia(notifica) ?? 'nuovo_badge';
              return (
                <article
                  key={notifica.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 'var(--radius-lg)',
                    border: `1px solid ${
                      notifica.letta ? 'var(--border-color)' : 'var(--accent-primary)'
                    }`,
                    borderLeft: notifica.letta
                      ? undefined
                      : '5px solid var(--accent-primary)',
                    backgroundColor: notifica.letta
                      ? 'var(--bg-primary)'
                      : 'var(--accent-primary-soft)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'grid', gap: '6px', flex: '1 1 280px' }}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        alignItems: 'center',
                      }}
                    >
                      <span className="subject-tag">{etichettaEvento(evento)}</span>
                      {notifica.materia && (
                        <span className="value-pill">{notifica.materia}</span>
                      )}
                      <span className="card-meta mono-num">{formattaDataOra(notifica.dataOra)}</span>
                    </div>
                    <strong>{notifica.titolo}</strong>
                    <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--text-secondary)' }}>
                      {notifica.messaggio}
                    </p>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {!notifica.letta && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => segnaNotificaLetta(notifica.id)}
                      >
                        Segna letto
                      </button>
                    )}
                    {notifica.presaVisioneDataOra ? (
                      <span className="inline-pill-ok mono-num">
                        Presa visione ({formattaDataOra(notifica.presaVisioneDataOra)})
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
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
      </section>
    </div>
  );
}
