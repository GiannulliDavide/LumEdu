import { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';
import type { NotificaDidattica, TipoNotifica } from '../../types/models';

interface AvvisiDocenteViewProps {
  onApriConsegneQuiz?: () => void;
  onApriComunicazioniFamiglia?: () => void;
}

type FiltroAvvisi = 'tutti' | 'allerta_errori' | 'consegna_quiz' | 'non_letti';

function etichettaTipo(tipo: TipoNotifica): string {
  switch (tipo) {
    case 'allerta_errori':
      return 'Allerta errori';
    case 'consegna_quiz':
      return 'Quiz consegnato';
    case 'comunicazione':
      return 'Comunicazione';
    case 'suggerimento_ripasso':
      return 'Suggerimento ripasso';
    case 'traguardo_raggiunto':
      return 'Traguardo';
    case 'nuovo_materiale':
      return 'Nuovo materiale';
    case 'revisione_quiz':
      return 'Quiz revisionato';
    default:
      return 'Avviso';
  }
}

export function AvvisiDocenteView({
  onApriConsegneQuiz,
  onApriComunicazioniFamiglia,
}: AvvisiDocenteViewProps) {
  const { utente, istitutoAttivo } = useAuth();
  const {
    notifiche,
    tracciamentoErroriEsercizi,
    consegneQuiz,
    segnaNotificaLetta,
    segnaTutteNotificheLette,
  } = useDidattica();

  const [filtro, setFiltro] = useState<FiltroAvvisi>('tutti');
  const [filtroMateria, setFiltroMateria] = useState<string>('tutte');

  const istitutoId = istitutoAttivo?.id;
  const docenteId = utente?.id;

  const avvisiDocente = useMemo<NotificaDidattica[]>(() => {
    return notifiche.filter((n) => {
      if (n.destinatarioRuolo !== 'docente' && n.destinatarioRuolo !== 'tutti') {
        return false;
      }
      if (n.istitutoId && istitutoId && n.istitutoId !== istitutoId) {
        return false;
      }
      if (n.docenteId && docenteId && n.docenteId !== docenteId) {
        return false;
      }
      return true;
    });
  }, [notifiche, istitutoId, docenteId]);

  const materieDisponibili = useMemo(() => {
    const set = new Set<string>();
    avvisiDocente.forEach((n) => {
      if (n.materia) set.add(n.materia);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'it'));
  }, [avvisiDocente]);

  const avvisiFiltrati = useMemo(() => {
    return avvisiDocente.filter((n) => {
      if (filtroMateria !== 'tutte' && n.materia !== filtroMateria) return false;
      if (filtro === 'non_letti') return !n.letta;
      if (filtro === 'allerta_errori') return n.tipo === 'allerta_errori';
      if (filtro === 'consegna_quiz') return n.tipo === 'consegna_quiz';
      return true;
    });
  }, [avvisiDocente, filtro, filtroMateria]);

  const totaleNonLetti = avvisiDocente.filter((n) => !n.letta).length;
  const totaleAllerte = avvisiDocente.filter((n) => n.tipo === 'allerta_errori').length;
  const consegneInAttesa = consegneQuiz.filter((c) => {
    if (c.stato !== 'inviato_in_attesa') return false;
    return true;
  }).length;

  const serieCritiche = useMemo(() => {
    return Object.values(tracciamentoErroriEsercizi)
      .filter((t) => {
        if (t.erroriConsecutivi <= 0) return false;
        if (t.docenteId && docenteId && t.docenteId !== docenteId) return false;
        return true;
      })
      .sort((a, b) => b.erroriConsecutivi - a.erroriConsecutivi);
  }, [tracciamentoErroriEsercizi, docenteId]);

  return (
    <div className="page-section">
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '16px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-warning-soft), transparent 58%)',
        }}
      >
        <div className="page-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'grid', gap: '6px', maxWidth: '640px' }}>
            <div>
              <span className="subject-tag">Area Docente · Monitoraggio</span>
            </div>
            <h1 className="page-title">Avvisi e Allerte Studenti</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Ricevi segnalazioni automatiche quando uno studente sbaglia lo stesso esercizio per
              N volte consecutive (predefinito: 3) e monitora i quiz consegnati da revisionare.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            {totaleNonLetti > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() =>
                  segnaTutteNotificheLette('docente', undefined, istitutoAttivo?.id)
                }
              >
                Segna tutti letti ({totaleNonLetti})
              </button>
            )}
            {onApriConsegneQuiz && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={onApriConsegneQuiz}
              >
                Revisiona Quiz ({consegneInAttesa})
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gap: '12px',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          }}
        >
          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              display: 'grid',
              gap: '4px',
            }}
          >
            <span className="card-meta">Allerte errori consecutivi</span>
            <strong
              className="mono-num"
              style={{
                fontSize: '1.4rem',
                color:
                  totaleAllerte > 0 ? 'var(--accent-warning-text)' : 'var(--text-primary)',
              }}
            >
              {totaleAllerte}
            </strong>
          </div>

          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              display: 'grid',
              gap: '4px',
            }}
          >
            <span className="card-meta">Avvisi non letti</span>
            <strong className="mono-num" style={{ fontSize: '1.4rem' }}>
              {totaleNonLetti}
            </strong>
          </div>

          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              display: 'grid',
              gap: '4px',
            }}
          >
            <span className="card-meta">Consegne da valutare</span>
            <strong
              className="mono-num"
              style={{ fontSize: '1.4rem', color: 'var(--accent-primary-text)' }}
            >
              {consegneInAttesa}
            </strong>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <div
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
            role="group"
            aria-label="Filtra tipologia avvisi"
          >
            {(
              [
                { id: 'tutti', label: 'Tutti' },
                { id: 'allerta_errori', label: 'Allerte errori' },
                { id: 'consegna_quiz', label: 'Consegne quiz' },
                { id: 'non_letti', label: 'Non letti' },
              ] as const
            ).map((voce) => (
              <button
                key={voce.id}
                type="button"
                className={`btn btn-sm ${filtro === voce.id ? 'btn-primary' : 'btn-outline'}`}
                aria-pressed={filtro === voce.id}
                onClick={() => setFiltro(voce.id)}
                style={{ borderRadius: '999px', padding: '6px 14px' }}
              >
                {voce.label}
              </button>
            ))}
          </div>

          {materieDisponibili.length > 0 && (
            <select
              aria-label="Filtra avvisi per materia"
              className="modern-select"
              style={{ width: 'auto', minWidth: '180px' }}
              value={filtroMateria}
              onChange={(e) => setFiltroMateria(e.target.value)}
            >
              <option value="tutte">Tutte le materie</option>
              {materieDisponibili.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>

      <section className="card" style={{ display: 'grid', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            Elenco Avvisi ({avvisiFiltrati.length})
          </h2>
        </div>

        {avvisiFiltrati.length === 0 ? (
          <div
            style={{
              padding: '22px 16px',
              borderRadius: 'var(--radius-lg)',
              border: '1px dashed var(--border-strong)',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-secondary)',
              textAlign: 'center',
            }}
          >
            Nessun avviso presente per il filtro selezionato.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '10px' }}>
            {avvisiFiltrati.map((notifica) => {
              const isAllerta = notifica.tipo === 'allerta_errori';
              return (
                <article
                  key={notifica.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 'var(--radius-lg)',
                    border: `1px solid ${
                      isAllerta
                        ? 'var(--accent-warning-border)'
                        : notifica.letta
                          ? 'var(--border-color)'
                          : 'var(--accent-primary)'
                    }`,
                    borderLeft: isAllerta
                      ? '5px solid var(--accent-warning-border)'
                      : notifica.letta
                        ? undefined
                        : '5px solid var(--accent-primary)',
                    backgroundColor: isAllerta
                      ? 'var(--accent-warning-soft)'
                      : notifica.letta
                        ? 'var(--bg-primary)'
                        : 'var(--accent-primary-soft)',
                    display: 'grid',
                    gap: '8px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      <span
                        className="subject-tag"
                        style={
                          isAllerta
                            ? {
                                backgroundColor: 'var(--bg-card)',
                                color: 'var(--accent-warning-text)',
                                borderColor: 'var(--accent-warning-border)',
                              }
                            : undefined
                        }
                      >
                        {etichettaTipo(notifica.tipo)}
                      </span>
                      {notifica.materia && (
                        <span className="value-pill">{notifica.materia}</span>
                      )}
                      {notifica.classeId && (
                        <span className="card-meta">Classe {notifica.classeId}</span>
                      )}
                      {notifica.studenteRiferimento && (
                        <span className="card-meta">
                          <strong>{notifica.studenteRiferimento}</strong>
                        </span>
                      )}
                    </div>

                    <span className="card-meta mono-num">{notifica.dataOra}</span>
                  </div>

                  <strong style={{ fontSize: '0.98rem', color: 'var(--text-primary)' }}>
                    {notifica.titolo}
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--text-primary)' }}>
                    {notifica.messaggio}
                  </p>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {!notifica.letta && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => segnaNotificaLetta(notifica.id)}
                      >
                        Segna come letto
                      </button>
                    )}
                    {notifica.tipo === 'consegna_quiz' && onApriConsegneQuiz && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={onApriConsegneQuiz}
                      >
                        Apri revisione quiz
                      </button>
                    )}
                    {notifica.tipo === 'allerta_errori' && onApriComunicazioniFamiglia && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={onApriComunicazioniFamiglia}
                      >
                        Invia suggerimento alla famiglia
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {serieCritiche.length > 0 && (
        <section className="card" style={{ display: 'grid', gap: '12px' }}>
          <h2 style={{ margin: 0, fontSize: '1.12rem' }}>
            Monitoraggio errori consecutivi per esercizio
          </h2>
          <div style={{ display: 'grid', gap: '8px' }}>
            {serieCritiche.map((item) => (
              <div
                key={item.chiave}
                style={{
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '0.9rem' }}>
                  <strong>{item.studenteNome}</strong> · {item.materia} · Quiz &laquo;
                  {item.quizTitolo}&raquo; · Domanda n° {item.numeroDomanda}
                </span>
                <span
                  className="value-pill mono-num"
                  style={
                    item.notificaInviataPerSerie
                      ? {
                          backgroundColor: 'var(--accent-warning-soft)',
                          borderColor: 'var(--accent-warning-border)',
                          color: 'var(--accent-warning-text)',
                        }
                      : undefined
                  }
                >
                  {item.erroriConsecutivi}{' '}
                  {item.erroriConsecutivi === 1 ? 'errore' : 'errori'} consecutivi
                  {item.notificaInviataPerSerie ? ' · Allerta inviata' : ''}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
