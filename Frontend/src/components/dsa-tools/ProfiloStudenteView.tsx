import { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';

export type CadenzaRiepilogo = 'settimanale' | 'mensile' | 'bimestrale';

export interface ProfiloStudenteViewProps {
  /** Numero di studenti DSA nella classe (se >= 2 mostra la barra cooperativa). */
  numeroStudentiDsaClasse?: number;
  /** Punteggio individuale per singola materia. */
  xpIndividualePerMateria?: Record<string, number>;
  /** Incremento di punteggio rispetto al periodo precedente per materia. */
  incrementoPerMateria?: Record<string, number>;
  /** Punteggio totale del gruppo classe. */
  xpClasseTotale?: number;
  /** Punteggio del gruppo classe per singola materia. */
  xpClassePerMateria?: Record<string, number>;
  /** Callback opzionale per passare direttamente alla sezione Badge. */
  onApriBadge?: () => void;
}

const OBBIETTIVO_INDIVIDUALE_DEFAULT = 500;
const OBBIETTIVO_CLASSE_DEFAULT = 600;

export function ProfiloStudenteView({
  numeroStudentiDsaClasse = 1,
  xpIndividualePerMateria = {},
  incrementoPerMateria = {},
  xpClasseTotale = 0,
  xpClassePerMateria = {},
  onApriBadge,
}: ProfiloStudenteViewProps) {
  const { nomeUtente, utente, materieAttive } = useAuth();
  const { ottieniXpStudente } = useDidattica();

  const [filtroIndividuale, setFiltroIndividuale] = useState<string>('tutte');
  const [filtroCooperativo, setFiltroCooperativo] = useState<string>('tutte');
  const [cadenzaRiepilogo, setCadenzaRiepilogo] =
    useState<CadenzaRiepilogo>('settimanale');

  const xpTotaleStudente = ottieniXpStudente(nomeUtente);
  const mostraBarraCooperativa = numeroStudentiDsaClasse >= 2;

  const xpIndividualeValore =
    filtroIndividuale === 'tutte'
      ? xpTotaleStudente
      : (xpIndividualePerMateria[filtroIndividuale] ?? 0);

  const xpCooperativoValore =
    filtroCooperativo === 'tutte'
      ? xpClasseTotale
      : (xpClassePerMateria[filtroCooperativo] ?? 0);

  const percIndividuale = Math.min(
    100,
    Math.round((xpIndividualeValore / OBBIETTIVO_INDIVIDUALE_DEFAULT) * 100)
  );
  const percCooperativa = Math.min(
    100,
    Math.round((xpCooperativoValore / OBBIETTIVO_CLASSE_DEFAULT) * 100)
  );

  const riepilogoMaterie = useMemo(() => {
    const righe = materieAttive.map((materia) => ({
      materia,
      punteggio: xpIndividualePerMateria[materia] ?? 0,
      incremento: incrementoPerMateria[materia] ?? 0,
    }));

    const perPunteggio = [...righe].sort((a, b) => b.punteggio - a.punteggio);
    const perIncremento = [...righe].sort((a, b) => b.incremento - a.incremento);

    return {
      miglioreAssoluta: perPunteggio[0] ?? null,
      miglioreIncremento: perIncremento[0] ?? null,
      righe: perPunteggio,
    };
  }, [materieAttive, xpIndividualePerMateria, incrementoPerMateria]);

  return (
    <section
      aria-labelledby="titolo-profilo-studente"
      style={{ display: 'grid', gap: '20px' }}
    >
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div>
          <span className="subject-tag">Il mio percorso</span>
          <h1 id="titolo-profilo-studente" className="page-title" style={{ marginTop: '6px' }}>
            Profilo di {nomeUtente}
          </h1>
          <p className="card-meta" style={{ marginTop: '4px' }}>
            {utente?.classe ? `Classe ${utente.classe} · ` : ''}
            Punti totali accumulati: <strong>{xpTotaleStudente} XP</strong>
          </p>
        </div>

        {onApriBadge && (
          <button type="button" className="btn btn-primary" onClick={onApriBadge}>
            Apri sezione Badge
          </button>
        )}
      </div>

      {/* BARRA INDIVIDUALE */}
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
              Percorso individuale
            </h2>
            <span className="card-meta">
              Somma dei punteggi dei quiz svolti
              {filtroIndividuale === 'tutte'
                ? ' in tutte le materie.'
                : ` in ${filtroIndividuale}.`}
            </span>
          </div>

          <select
            aria-label="Filtra barra individuale per materia"
            className="modern-select"
            style={{ width: 'auto', minWidth: '180px' }}
            value={filtroIndividuale}
            onChange={(e) => setFiltroIndividuale(e.target.value)}
          >
            <option value="tutte">Tutte le materie</option>
            {materieAttive.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div
          role="progressbar"
          aria-valuenow={percIndividuale}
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
              width: `${percIndividuale}%`,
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
            {xpIndividualeValore} / {OBBIETTIVO_INDIVIDUALE_DEFAULT} XP
          </span>
          <span className="mono-num">{percIndividuale}%</span>
        </div>
      </div>

      {/* BARRA COOPERATIVA (solo se >= 2 studenti DSA nella classe) */}
      {mostraBarraCooperativa && (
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
                Percorso cooperativo del gruppo classe
              </h2>
              <span className="card-meta">
                Condivisa tra i {numeroStudentiDsaClasse} studenti DSA della classe.
              </span>
            </div>

            <select
              aria-label="Filtra barra cooperativa per materia"
              className="modern-select"
              style={{ width: 'auto', minWidth: '180px' }}
              value={filtroCooperativo}
              onChange={(e) => setFiltroCooperativo(e.target.value)}
            >
              <option value="tutte">Tutte le materie</option>
              {materieAttive.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div
            role="progressbar"
            aria-valuenow={percCooperativa}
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
                width: `${percCooperativa}%`,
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
              {xpCooperativoValore} / {OBBIETTIVO_CLASSE_DEFAULT} XP classe
            </span>
            <span className="mono-num">{percCooperativa}%</span>
          </div>
        </div>
      )}

      {/* RIEPILOGO PERIODICO CONFIGURABILE */}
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
              Riepilogo {cadenzaRiepilogo}
            </h2>
            <span className="card-meta">
              Confronto con il periodo precedente per evidenziare punti di forza e crescita.
            </span>
          </div>

          <select
            aria-label="Cadenza del riepilogo periodico"
            className="modern-select"
            style={{ width: 'auto', minWidth: '170px' }}
            value={cadenzaRiepilogo}
            onChange={(e) => setCadenzaRiepilogo(e.target.value as CadenzaRiepilogo)}
          >
            <option value="settimanale">Settimanale</option>
            <option value="mensile">Mensile</option>
            <option value="bimestrale">Bimestrale</option>
          </select>
        </div>

        <div className="form-row-2">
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
            <span className="card-meta">Punteggio assoluto più elevato</span>
            <strong style={{ fontSize: '1.05rem' }}>
              {riepilogoMaterie.miglioreAssoluta
                ? riepilogoMaterie.miglioreAssoluta.materia
                : '—'}
            </strong>
            <span className="mono-num" style={{ fontSize: '0.88rem' }}>
              {riepilogoMaterie.miglioreAssoluta
                ? `${riepilogoMaterie.miglioreAssoluta.punteggio} XP`
                : '0 XP'}
            </span>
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
            <span className="card-meta">Maggiore incremento nel periodo</span>
            <strong style={{ fontSize: '1.05rem' }}>
              {riepilogoMaterie.miglioreIncremento
                ? riepilogoMaterie.miglioreIncremento.materia
                : '—'}
            </strong>
            <span className="mono-num" style={{ fontSize: '0.88rem' }}>
              {riepilogoMaterie.miglioreIncremento
                ? `+${riepilogoMaterie.miglioreIncremento.incremento} XP`
                : '+0 XP'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}