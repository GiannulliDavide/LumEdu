import { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';

export interface BadgeItem {
  id: string;
  titolo: string;
  descrizione: string;
  sogliaXp: number;
  materia?: string;
  tipo: 'individuale' | 'cooperativo';
  icona: string;
}

export interface BadgeViewProps {
  /** Numero di studenti DSA nella classe (se >= 2 mostra i badge cooperativi). */
  numeroStudentiDsaClasse?: number;
  /** Punteggio totale del gruppo classe (se non fornito da DidatticaContext). */
  xpClasseTotale?: number;
  /** Punteggio del gruppo classe per singola materia. */
  xpClassePerMateria?: Record<string, number>;
  /** Punteggio individuale per singola materia (fallback se il context non lo espone). */
  xpIndividualePerMateria?: Record<string, number>;
}

const BADGE_INDIVIDUALI_BASE: Omit<BadgeItem, 'tipo'>[] = [
  {
    id: 'ind-primi-passi',
    titolo: 'Primi Passi',
    descrizione: 'Raggiungi 50 punti nel tuo percorso.',
    sogliaXp: 50,
    icona: '🌱',
  },
  {
    id: 'ind-costanza',
    titolo: 'Costanza nello Studio',
    descrizione: 'Raggiungi 150 punti completando i quiz.',
    sogliaXp: 150,
    icona: '⭐',
  },
  {
    id: 'ind-esploratore',
    titolo: 'Esploratore Attento',
    descrizione: 'Raggiungi 300 punti nel percorso individuale.',
    sogliaXp: 300,
    icona: '🧭',
  },
  {
    id: 'ind-maestro',
    titolo: 'Traguardo Maestro',
    descrizione: 'Raggiungi 500 punti complessivi.',
    sogliaXp: 500,
    icona: '🏆',
  },
];

const BADGE_COOPERATIVI_BASE: Omit<BadgeItem, 'tipo'>[] = [
  {
    id: 'coop-squadra-start',
    titolo: 'Squadra in Movimento',
    descrizione: 'Il gruppo classe DSA raggiunge 100 punti insieme.',
    sogliaXp: 100,
    icona: '🤝',
  },
  {
    id: 'coop-forza-gruppo',
    titolo: 'Forza di Classe',
    descrizione: 'Il gruppo classe DSA raggiunge 300 punti insieme.',
    sogliaXp: 300,
    icona: '🚀',
  },
  {
    id: 'coop-campioni',
    titolo: 'Campioni Insieme',
    descrizione: 'Il gruppo classe DSA raggiunge 600 punti insieme.',
    sogliaXp: 600,
    icona: '🌟',
  },
];

export function BadgeView({
  numeroStudentiDsaClasse = 1,
  xpClasseTotale = 0,
  xpClassePerMateria = {},
  xpIndividualePerMateria = {},
}: BadgeViewProps) {
  const { nomeUtente, materieAttive } = useAuth();
  const { ottieniXpStudente } = useDidattica();

  const [filtroMateria, setFiltroMateria] = useState<string>('tutte');

  const xpIndividualeTotale = ottieniXpStudente(nomeUtente);
  const mostraSezioneCooperativa = numeroStudentiDsaClasse >= 2;

  const xpIndividualeFiltrato =
    filtroMateria === 'tutte'
      ? xpIndividualeTotale
      : (xpIndividualePerMateria[filtroMateria] ?? 0);

  const xpClasseFiltrato =
    filtroMateria === 'tutte'
      ? xpClasseTotale
      : (xpClassePerMateria[filtroMateria] ?? 0);

  const badgeIndividuali = useMemo<BadgeItem[]>(
    () =>
      BADGE_INDIVIDUALI_BASE.map((b) => ({
        ...b,
        tipo: 'individuale',
        materia: filtroMateria === 'tutte' ? undefined : filtroMateria,
      })),
    [filtroMateria]
  );

  const badgeCooperativi = useMemo<BadgeItem[]>(
    () =>
      BADGE_COOPERATIVI_BASE.map((b) => ({
        ...b,
        tipo: 'cooperativo',
        materia: filtroMateria === 'tutte' ? undefined : filtroMateria,
      })),
    [filtroMateria]
  );

  return (
    <section
      aria-labelledby="titolo-sezione-badge"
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
          <span className="subject-tag">Percorso &amp; Traguardi</span>
          <h1 id="titolo-sezione-badge" className="page-title" style={{ marginTop: '6px' }}>
            I tuoi Badge
          </h1>
          <p className="card-meta" style={{ marginTop: '4px' }}>
            Qui trovi i badge sbloccati con il tuo percorso individuale
            {mostraSezioneCooperativa
              ? ' e quelli conquistati insieme al tuo gruppo classe.'
              : '.'}
          </p>
        </div>

        <div style={{ display: 'grid', gap: '4px', minWidth: '210px' }}>
          <label
            htmlFor="filtro-materia-badge"
            className="card-meta"
            style={{ fontWeight: 700 }}
          >
            Filtra per materia
          </label>
          <select
            id="filtro-materia-badge"
            className="modern-select"
            value={filtroMateria}
            onChange={(e) => setFiltroMateria(e.target.value)}
          >
            <option value="tutte">Tutte le materie</option>
            {materieAttive.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* BADGE INDIVIDUALI */}
      <div className="card" style={{ display: 'grid', gap: '14px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.12rem' }}>
            Badge individuali{' '}
            {filtroMateria !== 'tutte' ? `· ${filtroMateria}` : ''}
          </h2>
          <span className="xp-pill mono-num">{xpIndividualeFiltrato} XP</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '12px',
          }}
        >
          {badgeIndividuali.map((badge) => {
            const sbloccato = xpIndividualeFiltrato >= badge.sogliaXp;
            const percentuale = Math.min(
              100,
              Math.round((xpIndividualeFiltrato / Math.max(1, badge.sogliaXp)) * 100)
            );
            return (
              <article
                key={badge.id}
                style={{
                  padding: '14px',
                  borderRadius: 'var(--radius-md)',
                  border: sbloccato
                    ? '2px solid var(--accent-primary)'
                    : '1px solid var(--border-color)',
                  backgroundColor: sbloccato
                    ? 'var(--accent-primary-soft)'
                    : 'var(--bg-primary)',
                  opacity: sbloccato ? 1 : 0.82,
                  display: 'grid',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ fontSize: '1.5rem' }} aria-hidden="true">
                    {badge.icona}
                  </span>
                  <span className={`tag ${sbloccato ? 'tag-mate' : 'tag-neutral'}`}>
                    {sbloccato ? 'Ottenuto' : `Soglia ${badge.sogliaXp} XP`}
                  </span>
                </div>
                <strong style={{ fontSize: '0.96rem' }}>{badge.titolo}</strong>
                <span className="card-meta" style={{ lineHeight: 1.4 }}>
                  {badge.descrizione}
                </span>
                <div
                  aria-label={`Progresso badge ${badge.titolo}: ${percentuale}%`}
                  style={{
                    height: '7px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--bg-card)',
                    overflow: 'hidden',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      width: `${percentuale}%`,
                      height: '100%',
                      backgroundColor: 'var(--accent-primary)',
                    }}
                  />
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* BADGE COOPERATIVI (solo se >= 2 studenti DSA nella classe) */}
      {mostraSezioneCooperativa && (
        <div className="card" style={{ display: 'grid', gap: '14px' }}>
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
              <h2 style={{ margin: 0, fontSize: '1.12rem' }}>
                Badge cooperativi del gruppo classe{' '}
                {filtroMateria !== 'tutte' ? `· ${filtroMateria}` : ''}
              </h2>
              <span className="card-meta">
                Visibile perché nella classe partecipano {numeroStudentiDsaClasse} studenti DSA.
              </span>
            </div>
            <span className="xp-pill mono-num">{xpClasseFiltrato} XP classe</span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '12px',
            }}
          >
            {badgeCooperativi.map((badge) => {
              const sbloccato = xpClasseFiltrato >= badge.sogliaXp;
              const percentuale = Math.min(
                100,
                Math.round((xpClasseFiltrato / Math.max(1, badge.sogliaXp)) * 100)
              );
              return (
                <article
                  key={badge.id}
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    border: sbloccato
                      ? '2px solid var(--accent-primary)'
                      : '1px solid var(--border-color)',
                    backgroundColor: sbloccato
                      ? 'var(--accent-primary-soft)'
                      : 'var(--bg-primary)',
                    display: 'grid',
                    gap: '8px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontSize: '1.5rem' }} aria-hidden="true">
                      {badge.icona}
                    </span>
                    <span className={`tag ${sbloccato ? 'tag-mate' : 'tag-neutral'}`}>
                      {sbloccato ? 'Conquistato' : `Soglia ${badge.sogliaXp} XP`}
                    </span>
                  </div>
                  <strong style={{ fontSize: '0.96rem' }}>{badge.titolo}</strong>
                  <span className="card-meta" style={{ lineHeight: 1.4 }}>
                    {badge.descrizione}
                  </span>
                  <div
                    aria-label={`Progresso badge cooperativo ${badge.titolo}: ${percentuale}%`}
                    style={{
                      height: '7px',
                      borderRadius: '999px',
                      backgroundColor: 'var(--bg-card)',
                      overflow: 'hidden',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      style={{
                        width: `${percentuale}%`,
                        height: '100%',
                        backgroundColor: 'var(--accent-primary)',
                      }}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}