import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { didatticaApi } from '../../services/didatticaApi';
import { ottieniIstitutoPerId } from '../../services/istitutiService';
import { generaMateriaId, useDidattica } from '../../context/DidatticaContext';
import type { CadenzaRiepilogo, RiepilogoPeriodicoStudente } from '../../types/models';

const ETICHETTA_CADENZA: Record<CadenzaRiepilogo, string> = {
  settimanale: 'Settimanale',
  bisettimanale: 'Bisettimanale',
  mensile: 'Mensile',
};

export function FamigliaAndamentoView() {
  const { figlioAttivo, istitutoAttivo } = useAuth();
  const {
    consegneQuiz,
    quizDidattici,
    cadenzaRiepilogo,
    setCadenzaRiepilogo,
    ottieniMaterieStudente,
    ottieniProgressoIndividuale,
    ottieniProgressoCooperativo,
    ottieniBadgeProfilo,
    ottieniRiepilogoPeriodico,
  } = useDidattica();

  const [filtroMateria, setFiltroMateria] = useState<string>('tutte');
  const [riepilogoDb, setRiepilogoDb] = useState<RiepilogoPeriodicoStudente | null>(null);

  useEffect(() => {
    if (!figlioAttivo) {
      setRiepilogoDb(null);
      return;
    }
    const idNum = Number(figlioAttivo.id);
    if (!Number.isFinite(idNum) || idNum <= 0) return;
    let annullato = false;
    didatticaApi
      .ottieniReportPeriodico({ cadenza: cadenzaRiepilogo, studente_id: idNum })
      .then((res) => {
        if (annullato) return;
        const fmt = (iso: string) =>
          new Date(iso).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
        const mapVoce = (v: (typeof res.voci_per_materia)[number]) => ({
          materia: v.materia_nome,
          materiaId: generaMateriaId(v.materia_nome),
          punteggioAssolutoTotale: v.punteggio_assoluto_totale,
          punteggioPeriodoCorrente: v.punteggio_periodo_corrente,
          punteggioPeriodoPrecedente: v.punteggio_periodo_precedente,
          incremento: v.incremento,
          tentativiNelPeriodo: v.tentativi_nel_periodo,
        });
        setRiepilogoDb({
          cadenza: res.cadenza,
          inizioPeriodoCorrente: fmt(res.inizio_periodo_corrente),
          finePeriodoCorrente: fmt(res.fine_periodo_corrente),
          inizioPeriodoPrecedente: fmt(res.inizio_periodo_precedente),
          finePeriodoPrecedente: fmt(res.fine_periodo_precedente),
          vociPerMateria: res.voci_per_materia.map(mapVoce),
          materiePunteggioPiuAlto: res.materie_punteggio_piu_alto.map(mapVoce),
          materieIncrementoMaggiore: res.materie_incremento_maggiore.map(mapVoce),
        });
      })
      .catch(() => {
        if (!annullato) setRiepilogoDb(null);
      });
    return () => {
      annullato = true;
    };
  }, [figlioAttivo, cadenzaRiepilogo]);

  if (!figlioAttivo) {
    return (
      <div className="page-section">
        <section className="card">
          <h1 className="page-title">Report Andamento Scolastico</h1>
          <p className="card-meta">
            Collega prima uno studente per visualizzare il report dell&apos;andamento e i
            badge guadagnati.
          </p>
        </section>
      </div>
    );
  }

  const istitutoId = figlioAttivo.istitutoId;
  const istitutoStudente =
    ottieniIstitutoPerId(istitutoId) ?? istitutoAttivo;

  const vociMaterie = ottieniMaterieStudente({
    istitutoId,
    classe: figlioAttivo.classe,
    studenteId: figlioAttivo.id,
    studenteNome: figlioAttivo.nome,
    studenteEmail: figlioAttivo.email,
  });

  const materieDisponibili = Array.from(
    new Set([
      ...vociMaterie.map((v) => v.materia),
      ...consegneQuiz
        .filter((c) => c.studenteId === figlioAttivo.id)
        .map((c) => c.materia),
    ])
  ).sort((a, b) => a.localeCompare(b, 'it'));

  const materiaParam = filtroMateria === 'tutte' ? undefined : filtroMateria;
  const matIdFiltro = materiaParam ? generaMateriaId(materiaParam) : null;

  const progressoIndividuale = ottieniProgressoIndividuale({
    studenteId: figlioAttivo.id,
    materia: materiaParam,
  });

  const progressoCooperativo = ottieniProgressoCooperativo({
    istitutoId,
    classe: figlioAttivo.classe,
    materia: materiaParam,
  });

  const tuttiBadge = ottieniBadgeProfilo({
    studenteId: figlioAttivo.id,
    istitutoId,
    classe: figlioAttivo.classe,
    materia: materiaParam,
  });
  const badgeGuadagnati = tuttiBadge.filter((b) => b.sbloccato);
  const badgeInCorso = tuttiBadge.filter((b) => !b.sbloccato);

  const riepilogoLocale = ottieniRiepilogoPeriodico({
    studenteId: figlioAttivo.id,
    cadenza: cadenzaRiepilogo,
  });
  const riepilogo =
    riepilogoDb && riepilogoDb.vociPerMateria.length > 0 ? riepilogoDb : riepilogoLocale;

  const vociReportFiltrate = matIdFiltro
    ? riepilogo.vociPerMateria.filter(
        (v) => (v.materiaId ?? generaMateriaId(v.materia)) === matIdFiltro
      )
    : riepilogo.vociPerMateria;

  const mappaQuiz = new Map(quizDidattici.map((q) => [q.id, q]));

  const consegneStudente = consegneQuiz
    .filter((c) => {
      if (c.studenteId !== figlioAttivo.id) return false;
      if (!matIdFiltro) return true;
      return (c.materiaId ?? generaMateriaId(c.materia)) === matIdFiltro;
    })
    .slice()
    .sort((a, b) => Date.parse(b.dataInvio) - Date.parse(a.dataInvio));

  return (
    <div className="page-section">
      {/* HEADER + FILTRO PER MATERIA */}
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
              <span className="subject-tag">Area Famiglia · Andamento Scolastico</span>
            </div>
            <h1 className="page-title">
              Report Andamento e Badge — {figlioAttivo.nome}
            </h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              {istitutoStudente?.nome ?? 'Istituto'} · Classe{' '}
              <strong>{figlioAttivo.classe}</strong>. Filtra per materia per analizzare
              punteggi, incrementi nel periodo e badge guadagnati.
            </p>
          </div>

          <label style={{ display: 'grid', gap: '4px' }}>
            <span className="card-meta" style={{ fontWeight: 700 }}>
              Periodo confronto
            </span>
            <select
              aria-label="Seleziona cadenza report andamento"
              className="modern-select"
              value={cadenzaRiepilogo}
              onChange={(e) => setCadenzaRiepilogo(e.target.value as CadenzaRiepilogo)}
            >
              {(Object.keys(ETICHETTA_CADENZA) as CadenzaRiepilogo[]).map((cad) => (
                <option key={cad} value={cad}>
                  {ETICHETTA_CADENZA[cad]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* FILTRO PER MATERIA */}
        <div style={{ display: 'grid', gap: '8px' }}>
          <span className="dsa-label">Filtra andamento per materia</span>
          <div
            role="group"
            aria-label="Filtra report andamento per materia"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
          >
            <button
              type="button"
              className={`btn btn-sm ${
                filtroMateria === 'tutte' ? 'btn-primary' : 'btn-outline'
              }`}
              aria-pressed={filtroMateria === 'tutte'}
              onClick={() => setFiltroMateria('tutte')}
              style={{ borderRadius: '999px', padding: '6px 14px' }}
            >
              Tutte le materie
            </button>
            {materieDisponibili.map((mat) => {
              const attiva =
                filtroMateria !== 'tutte' &&
                generaMateriaId(filtroMateria) === generaMateriaId(mat);
              return (
                <button
                  key={mat}
                  type="button"
                  className={`btn btn-sm ${attiva ? 'btn-primary' : 'btn-outline'}`}
                  aria-pressed={attiva}
                  onClick={() => setFiltroMateria(mat)}
                  style={{ borderRadius: '999px', padding: '6px 14px' }}
                >
                  {mat}
                </button>
              );
            })}
          </div>
        </div>

        {/* KPI DEL REPORT FILTRATO */}
        <div
          style={{
            display: 'grid',
            gap: '12px',
            gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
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
            <span className="card-meta">
              Punteggio individuale{' '}
              {filtroMateria === 'tutte' ? '(totale)' : `(${filtroMateria})`}
            </span>
            <strong
              className="mono-num"
              style={{ fontSize: '1.38rem', color: 'var(--accent-primary-text)' }}
            >
              {progressoIndividuale.puntiAttuali} XP
            </strong>
            <span className="card-meta">
              {progressoIndividuale.quizCompletati} quiz completati (esclusi compiti in
              classe)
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
            <span className="card-meta">Badge guadagnati</span>
            <strong
              className="mono-num"
              style={{ fontSize: '1.38rem', color: 'var(--accent-audio-text)' }}
            >
              {badgeGuadagnati.length} / {tuttiBadge.length}
            </strong>
            <span className="card-meta">
              {filtroMateria === 'tutte'
                ? 'Su tutte le materie + cooperativi'
                : `Riferiti a ${filtroMateria}`}
            </span>
          </div>

          {progressoCooperativo && (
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
              <span className="card-meta">{progressoCooperativo.titolo}</span>
              <strong className="mono-num" style={{ fontSize: '1.28rem' }}>
                {progressoCooperativo.puntiAttuali} /{' '}
                {progressoCooperativo.puntiObiettivo} XP
              </strong>
              <span className="card-meta">
                {progressoCooperativo.percentuale}% dell&apos;obiettivo di classe
              </span>
            </div>
          )}
        </div>
      </section>

      {/* BADGE GUADAGNATI */}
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
          <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
            Badge guadagnati ({badgeGuadagnati.length})
          </h2>
          {filtroMateria !== 'tutte' && (
            <span className="value-pill">Filtro: {filtroMateria}</span>
          )}
        </div>

        {badgeGuadagnati.length === 0 ? (
          <div className="empty-bento">
            Nessun badge ancora guadagnato per questa selezione.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gap: '10px',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            }}
          >
            {badgeGuadagnati.map((b) => (
              <article
                key={b.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--accent-primary-soft)',
                  border: '1px solid var(--accent-primary)',
                  display: 'grid',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '1.2rem' }} aria-hidden="true">
                    {b.icona}
                  </span>
                  <span className="inline-pill-ok">
                    {b.ambito === 'cooperativo' ? 'Cooperativo' : 'Individuale'} · Ottenuto
                  </span>
                </div>
                <strong>{b.titolo}</strong>
                <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                  {b.descrizione}
                </span>
              </article>
            ))}
          </div>
        )}

        {badgeInCorso.length > 0 && (
          <details>
            <summary
              className="card-meta"
              style={{ cursor: 'pointer', fontWeight: 700 }}
            >
              Prossimi badge da raggiungere ({badgeInCorso.length})
            </summary>
            <div
              style={{
                display: 'grid',
                gap: '8px',
                gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                marginTop: '10px',
              }}
            >
              {badgeInCorso.map((b) => (
                <div
                  key={b.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    opacity: 0.85,
                    display: 'grid',
                    gap: '4px',
                  }}
                >
                  <strong>
                    {b.icona} {b.titolo}
                  </strong>
                  <span className="card-meta">{b.descrizione}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>

      {/* DETTAGLIO ANDAMENTO PER MATERIA NEL PERIODO */}
      <section className="card" style={{ display: 'grid', gap: '12px' }}>
        <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
          Dettaglio per materia ({riepilogo.inizioPeriodoCorrente} –{' '}
          {riepilogo.finePeriodoCorrente})
        </h2>

        {vociReportFiltrate.length === 0 ? (
          <div className="empty-bento">
            Nessun dato disponibile nel periodo per la materia selezionata.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '8px' }}>
            {vociReportFiltrate.map((voce) => (
              <div
                key={voce.materia}
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'grid', gap: '2px' }}>
                  <strong>{voce.materia}</strong>
                  <span className="card-meta mono-num">
                    {voce.tentativiNelPeriodo} svolgimenti nel periodo corrente
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <span className="score-badge mono-num">
                    Totale: {voce.punteggioAssolutoTotale} pt
                  </span>
                  <span className="value-pill mono-num">
                    Periodo: {voce.punteggioPeriodoCorrente} pt
                  </span>
                  <span
                    className={
                      voce.incremento > 0 ? 'inline-pill-ok mono-num' : 'inline-pill-muted mono-num'
                    }
                  >
                    {voce.incremento > 0 ? `+${voce.incremento}` : voce.incremento} pt vs
                    prec.
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ELENCO QUIZ SVOLTI DALLO STUDENTE */}
      <section className="card" style={{ display: 'grid', gap: '12px' }}>
        <h2 style={{ margin: 0, fontSize: '1.14rem' }}>
          Storico Quiz Svolti ({consegneStudente.length})
        </h2>

        {consegneStudente.length === 0 ? (
          <div className="empty-bento">
            Nessun quiz svolto per il filtro selezionato.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '8px' }}>
            {consegneStudente.map((c) => {
              const quiz = mappaQuiz.get(c.quizId);
              const punteggio =
                c.punteggioDocenteTotale ?? c.punteggioAutoChiuse;
              return (
                <div
                  key={c.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'grid', gap: '4px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                      <span className="subject-tag">{c.materia}</span>
                      {quiz?.isCompitoInClasse && (
                        <span className="inline-pill-warn">Compito in classe</span>
                      )}
                      {c.isRipasso && (
                        <span className="inline-pill-muted">Ripasso #{c.numeroTentativo}</span>
                      )}
                    </div>
                    <strong>{quiz?.titolo ?? `Quiz ${c.materia}`}</strong>
                    <span className="card-meta mono-num">
                      {new Date(c.dataInvio).toLocaleDateString('it-IT')}
                    </span>
                  </div>

                  <div>
                    {quiz?.isCompitoInClasse && c.stato !== 'revisionato_docente' ? (
                      <span className="inline-pill-warn">
                        In attesa di valutazione docente
                      </span>
                    ) : (
                      <span className="score-badge mono-num">
                        {punteggio} / {c.punteggioMassimoTotale} pt
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
