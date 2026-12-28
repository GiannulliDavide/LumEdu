import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';
import { useDsa } from '../../context/DsaContext';
import { didatticaApi } from '../../services/didatticaApi';
import type { CadenzaRiepilogo, RiepilogoPeriodicoStudente } from '../../types/models';

export interface ProfiloStudenteViewProps {
  onApriBadge?: () => void;
  onRiapriOnboarding?: () => void;
}

const ETICHETTA_CADENZA: Record<CadenzaRiepilogo, string> = {
  settimanale: 'Settimanale',
  bisettimanale: 'Bisettimanale',
  mensile: 'Mensile',
};

export function ProfiloStudenteView({
  onApriBadge,
  onRiapriOnboarding,
}: ProfiloStudenteViewProps = {}) {
  const {
    nomeUtente,
    utente,
    istitutoAttivo,
    classeAttiva,
    materieAttive,
    cadenzaRiepilogo: cadenzaAuth,
    setCadenzaRiepilogo: setCadenzaAuth,
  } = useAuth();

  const {
    cadenzaRiepilogo: cadenzaDidattica,
    setCadenzaRiepilogo: setCadenzaDidattica,
    ottieniMaterieStudente,
    ottieniProgressoIndividuale,
    ottieniProgressoCooperativo,
    ottieniRiepilogoPeriodico,
    ottieniBadgeProfilo,
    ottieniStrumentiGlobaliStudente,
  } = useDidattica();

  const { configGlobale } = useDsa();

  const [filtroIndividuale, setFiltroIndividuale] = useState<string>('tutte');
  const [filtroCooperativo, setFiltroCooperativo] = useState<string>('tutte');

  const studenteId = utente?.id ?? 'stu-marco';
  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';
  const classe = classeAttiva ?? utente?.classe ?? '2A';

  const cadenzaAttiva: CadenzaRiepilogo = cadenzaAuth ?? cadenzaDidattica ?? 'settimanale';

  const cambiaCadenza = (nuova: CadenzaRiepilogo) => {
    setCadenzaAuth(nuova);
    setCadenzaDidattica(nuova);
  };

  const vociMaterie = ottieniMaterieStudente({ istitutoId, classe });
  const listaMaterie =
    vociMaterie.length > 0
      ? vociMaterie.map((v) => v.materia)
      : materieAttive.length > 0
        ? materieAttive
        : ['Scienze', 'Matematica', 'Italiano', 'Inglese'];

  const progressoGlobale = ottieniProgressoIndividuale({ studenteId });
  const progressoIndividuale = ottieniProgressoIndividuale({
    studenteId,
    materia: filtroIndividuale === 'tutte' ? undefined : filtroIndividuale,
  });

  const progressoCooperativo = ottieniProgressoCooperativo({
    istitutoId,
    classe,
    materia: filtroCooperativo === 'tutte' ? undefined : filtroCooperativo,
  });

  const riepilogoLocale = ottieniRiepilogoPeriodico({
    studenteId,
    cadenza: cadenzaAttiva,
  });

  const [riepilogoDb, setRiepilogoDb] = useState<RiepilogoPeriodicoStudente | null>(null);

  useEffect(() => {
    let annullato = false;
    didatticaApi
      .ottieniReportPeriodico({ cadenza: cadenzaAttiva })
      .then((res) => {
        if (annullato) return;
        const fmt = (iso: string) =>
          new Date(iso).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
        const mapVoce = (v: (typeof res.voci_per_materia)[number]) => ({
          materia: v.materia_nome,
          materiaId: v.materia_codice.toLowerCase(),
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
  }, [cadenzaAttiva, utente?.id]);

  const riepilogo =
    riepilogoDb && riepilogoDb.vociPerMateria.length > 0 ? riepilogoDb : riepilogoLocale;

  const badgeOttenuti = ottieniBadgeProfilo({
    studenteId,
    istitutoId,
    classe,
  }).filter((b) => b.sbloccato);

  const strumentiGlobali = ottieniStrumentiGlobaliStudente(studenteId);

  const riepilogoStrumentiAttivi: string[] = [];
  if (strumentiGlobali.fontAltaLeggibilita) riepilogoStrumentiAttivi.push('Font alta leggibilità');
  if (strumentiGlobali.spaziaturaAumentata) riepilogoStrumentiAttivi.push('Spaziatura aumentata');
  if (configGlobale.righelloAttivo || strumentiGlobali.evidenziazioneRigaAttiva) {
    riepilogoStrumentiAttivi.push('Righello lettura');
  }
  if (configGlobale.sintesiVocaleAutomatica || strumentiGlobali.sintesiVocaleAttiva) {
    riepilogoStrumentiAttivi.push('Sintesi vocale');
  }
  if (configGlobale.dettaturaAttiva || strumentiGlobali.dettaturaVocaleAttiva) {
    riepilogoStrumentiAttivi.push('Dettatura vocale');
  }
  if (configGlobale.tolleranzaOrtografica || strumentiGlobali.tolleranzaOrtograficaAttiva) {
    riepilogoStrumentiAttivi.push('Tolleranza ortografica');
  }
  if (strumentiGlobali.mappaConcettualeRapida) {
    riepilogoStrumentiAttivi.push('Mappa concettuale rapida');
  }
  if (configGlobale.supportoNumericoAttivo || strumentiGlobali.lineaDeiNumeriAttiva) {
    riepilogoStrumentiAttivi.push('Linea dei numeri');
  }
  if (strumentiGlobali.calcolatriceSupporto) {
    riepilogoStrumentiAttivi.push('Calcolatrice di supporto');
  }
  if (strumentiGlobali.modalitaTestoSemplificato) {
    riepilogoStrumentiAttivi.push('Testo semplificato');
  }

  return (
    <section
      aria-labelledby="titolo-profilo-studente"
      className="page-section"
      style={{ display: 'grid', gap: '20px' }}
    >
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '14px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 58%)',
        }}
      >
        <div>
          <span className="subject-tag">Il mio percorso · Studente DSA</span>
          <h1 id="titolo-profilo-studente" className="page-title" style={{ marginTop: '6px' }}>
            Profilo di {nomeUtente}
          </h1>
          <p className="card-meta" style={{ marginTop: '4px' }}>
            Classe <strong>{classe}</strong>
            {istitutoAttivo ? ` · ${istitutoAttivo.nome}` : ''} · Punti totali quiz:{' '}
            <strong>{progressoGlobale.puntiAttuali} punti</strong> · Quiz completati:{' '}
            <strong>{progressoGlobale.quizCompletati}</strong> · Badge ottenuti:{' '}
            <strong>{badgeOttenuti.length}</strong>
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {onApriBadge && (
            <button type="button" className="btn btn-primary" onClick={onApriBadge}>
              Apri sezione Badge ({badgeOttenuti.length})
            </button>
          )}
          {onRiapriOnboarding && (
            <button type="button" className="btn btn-outline" onClick={onRiapriOnboarding}>
              Rifai quiz iniziale
            </button>
          )}
        </div>
      </div>

      {/* BARRA DEL PERCORSO INDIVIDUALE */}
      <div className="card" style={{ display: 'grid', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
              Barra del percorso individuale
            </h2>
            <span className="card-meta">
              Somma dei punteggi dei quiz svolti
              {filtroIndividuale === 'tutte'
                ? ' in tutte le materie.'
                : ` in ${filtroIndividuale}.`}{' '}
              ({progressoIndividuale.quizCompletati} quiz svolti)
            </span>
          </div>

          <select
            aria-label="Filtra barra individuale per materia"
            className="modern-select"
            style={{ width: 'auto', minWidth: '185px' }}
            value={filtroIndividuale}
            onChange={(e) => setFiltroIndividuale(e.target.value)}
          >
            <option value="tutte">Tutte le materie</option>
            {listaMaterie.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressoIndividuale.percentuale}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Avanzamento percorso individuale"
          style={{
            width: '100%',
            height: '14px',
            borderRadius: '999px',
            backgroundColor: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${progressoIndividuale.percentuale}%`,
              height: '100%',
              borderRadius: '999px',
              backgroundColor: 'var(--accent-primary)',
              transition: 'width 0.25s ease',
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.88rem',
            color: 'var(--text-secondary)',
          }}
        >
          <span className="mono-num">
            {progressoIndividuale.puntiAttuali} / {progressoIndividuale.puntiObiettivo} punti
          </span>
          <span className="mono-num">{progressoIndividuale.percentuale}%</span>
        </div>
      </div>

      {/* BARRA COOPERATIVA (solo se >= 2 studenti DSA nella classe) */}
      {progressoCooperativo && (
        <div className="card" style={{ display: 'grid', gap: '12px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
                {progressoCooperativo.titolo}
              </h2>
              <span className="card-meta">
                Visibile a tutti i {progressoCooperativo.numeroStudentiDsa} studenti DSA della
                classe {progressoCooperativo.classe}:{' '}
                {progressoCooperativo.studentiDsa.join(', ')}.
              </span>
            </div>

            <select
              aria-label="Filtra barra cooperativa per materia"
              className="modern-select"
              style={{ width: 'auto', minWidth: '185px' }}
              value={filtroCooperativo}
              onChange={(e) => setFiltroCooperativo(e.target.value)}
            >
              <option value="tutte">Tutte le materie</option>
              {listaMaterie.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progressoCooperativo.percentuale}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Avanzamento percorso cooperativo"
            style={{
              width: '100%',
              height: '14px',
              borderRadius: '999px',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${progressoCooperativo.percentuale}%`,
                height: '100%',
                borderRadius: '999px',
                backgroundColor: 'var(--accent-audio)',
                transition: 'width 0.25s ease',
              }}
            />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.88rem',
              color: 'var(--text-secondary)',
            }}
          >
            <span className="mono-num">
              {progressoCooperativo.puntiAttuali} / {progressoCooperativo.puntiObiettivo}{' '}
              punti classe
            </span>
            <span className="mono-num">{progressoCooperativo.percentuale}%</span>
          </div>
        </div>
      )}

      {/* RIEPILOGO PERIODICO CONFIGURABILE (PREDEFINITO: SETTIMANALE) */}
      <div className="card" style={{ display: 'grid', gap: '14px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
              Riepilogo periodico ({ETICHETTA_CADENZA[cadenzaAttiva].toLowerCase()})
            </h2>
            <span className="card-meta">
              Periodo corrente: <strong>{riepilogo.inizioPeriodoCorrente}</strong> –{' '}
              <strong>{riepilogo.finePeriodoCorrente}</strong> · Periodo precedente:{' '}
              {riepilogo.inizioPeriodoPrecedente} – {riepilogo.finePeriodoPrecedente}
            </span>
          </div>

          <div style={{ display: 'grid', gap: '4px' }}>
            <label
              htmlFor="cadenza-riepilogo-select"
              className="card-meta"
              style={{ fontWeight: 700 }}
            >
              Cadenza riepilogo
            </label>
            <select
              id="cadenza-riepilogo-select"
              aria-label="Cadenza del riepilogo periodico"
              className="modern-select"
              style={{ width: 'auto', minWidth: '175px' }}
              value={cadenzaAttiva}
              onChange={(e) => cambiaCadenza(e.target.value as CadenzaRiepilogo)}
            >
              <option value="settimanale">Settimanale (predefinita)</option>
              <option value="bisettimanale">Bisettimanale</option>
              <option value="mensile">Mensile</option>
            </select>
          </div>
        </div>

        <div className="form-row-2">
          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              display: 'grid',
              gap: '6px',
            }}
          >
            <span className="card-meta">
              Materie con punteggio assoluto più elevato
            </span>
            {riepilogo.materiePunteggioPiuAlto.length > 0 ? (
              <>
                <strong style={{ fontSize: '1.05rem', color: 'var(--accent-primary-text)' }}>
                  {riepilogo.materiePunteggioPiuAlto.map((m) => m.materia).join(', ')}
                </strong>
                <span className="mono-num" style={{ fontSize: '0.88rem' }}>
                  {riepilogo.materiePunteggioPiuAlto[0].punteggioAssolutoTotale} punti totali
                </span>
              </>
            ) : (
              <span className="card-meta">Nessun punteggio registrato ancora.</span>
            )}
          </div>

          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              display: 'grid',
              gap: '6px',
            }}
          >
            <span className="card-meta">
              Materie con maggiore incremento rispetto al periodo precedente
            </span>
            {riepilogo.materieIncrementoMaggiore.length > 0 ? (
              <>
                <strong style={{ fontSize: '1.05rem', color: 'var(--accent-audio-text)' }}>
                  {riepilogo.materieIncrementoMaggiore.map((m) => m.materia).join(', ')}
                </strong>
                <span className="mono-num" style={{ fontSize: '0.88rem' }}>
                  +{riepilogo.materieIncrementoMaggiore[0].incremento} punti rispetto al periodo
                  precedente
                </span>
              </>
            ) : (
              <span className="card-meta">
                Nessun incremento positivo registrato nel periodo corrente.
              </span>
            )}
          </div>
        </div>

        {riepilogo.vociPerMateria.length > 0 && (
          <div style={{ display: 'grid', gap: '8px' }}>
            <strong style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Dettaglio per materia
            </strong>
            <div style={{ display: 'grid', gap: '6px' }}>
              {riepilogo.vociPerMateria
                .slice()
                .sort((a, b) => b.punteggioAssolutoTotale - a.punteggioAssolutoTotale)
                .map((voce) => (
                  <div
                    key={voce.materia}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '0.9rem',
                    }}
                  >
                    <strong>{voce.materia}</strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                      <span className="card-meta mono-num">
                        Totale: <strong>{voce.punteggioAssolutoTotale} pt</strong>
                      </span>
                      <span className="card-meta mono-num">
                        Periodo: {voce.punteggioPeriodoCorrente} pt (prec.{' '}
                        {voce.punteggioPeriodoPrecedente} pt)
                      </span>
                      <span
                        className="value-pill mono-num"
                        style={
                          voce.incremento > 0
                            ? {
                                backgroundColor: 'var(--accent-audio-soft)',
                                borderColor: 'var(--accent-audio)',
                                color: 'var(--accent-audio-text)',
                              }
                            : undefined
                        }
                      >
                        {voce.incremento > 0 ? `+${voce.incremento}` : voce.incremento} pt
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* RIEPILOGO STRUMENTI COMPENSATIVI GLOBALI */}
      <div className="card" style={{ display: 'grid', gap: '10px' }}>
        <h2 style={{ margin: 0, fontSize: '1.08rem' }}>
          Strumenti compensativi globali attivi
        </h2>
        <p className="card-meta" style={{ margin: 0 }}>
          Configurati dal mini quiz iniziale e modificabili in qualsiasi momento dalle
          Impostazioni nella barra laterale oppure localmente mentre svolgi un singolo quiz.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {riepilogoStrumentiAttivi.length > 0 ? (
            riepilogoStrumentiAttivi.map((nome) => (
              <span key={nome} className="keyword-pill">
                {nome}
              </span>
            ))
          ) : (
            <span className="card-meta">Nessuno strumento extra attivo al momento.</span>
          )}
        </div>
      </div>
    </section>
  );
}
