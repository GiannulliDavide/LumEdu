import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';

export interface BadgeViewProps {
  onApriProfilo?: () => void;
}

export function BadgeView({ onApriProfilo }: BadgeViewProps = {}) {
  const { utente, istitutoAttivo, classeAttiva, materieAttive } = useAuth();
  const {
    ottieniBadgeProfilo,
    ottieniProgressoIndividuale,
    ottieniProgressoCooperativo,
    ottieniMaterieStudente,
  } = useDidattica();

  const [filtroMateria, setFiltroMateria] = useState<string>('tutte');

  const studenteId = utente?.id ?? 'stu-marco';
  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';
  const classe = classeAttiva ?? utente?.classe ?? '2A';

  const vociMaterie = ottieniMaterieStudente({ istitutoId, classe });
  const listaMaterie =
    vociMaterie.length > 0
      ? vociMaterie.map((v) => v.materia)
      : materieAttive.length > 0
        ? materieAttive
        : ['Scienze', 'Matematica', 'Italiano', 'Inglese'];

  const materiaParam = filtroMateria === 'tutte' ? undefined : filtroMateria;

  const progressoIndividuale = ottieniProgressoIndividuale({
    studenteId,
    materia: materiaParam,
  });

  const progressoCooperativo = ottieniProgressoCooperativo({
    istitutoId,
    classe,
    materia: materiaParam,
  });

  const tuttiBadge = ottieniBadgeProfilo({
    studenteId,
    istitutoId,
    classe,
    materia: materiaParam,
  });

  const badgeIndividuali = tuttiBadge.filter((b) => b.ambito === 'individuale');
  const badgeCooperativi = tuttiBadge.filter((b) => b.ambito === 'cooperativo');
  const ottenutiIndividuali = badgeIndividuali.filter((b) => b.sbloccato).length;
  const ottenutiCooperativi = badgeCooperativi.filter((b) => b.sbloccato).length;

  return (
    <section
      aria-labelledby="titolo-sezione-badge"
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
        <div style={{ maxWidth: '620px' }}>
          <span className="subject-tag">Percorso &amp; Traguardi</span>
          <h1 id="titolo-sezione-badge" className="page-title" style={{ marginTop: '6px' }}>
            I tuoi Badge
          </h1>
          <p className="card-meta" style={{ marginTop: '4px' }}>
            Qui trovi i badge guadagnati con il tuo percorso individuale
            {progressoCooperativo
              ? ` e quelli vinti insieme al gruppo classe ${progressoCooperativo.classe} (${progressoCooperativo.numeroStudentiDsa} studenti DSA).`
              : '.'}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-end' }}>
          <div style={{ display: 'grid', gap: '4px', minWidth: '200px' }}>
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
              {listaMaterie.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {onApriProfilo && (
            <button type="button" className="btn btn-outline" onClick={onApriProfilo}>
              Vai al profilo
            </button>
          )}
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
          <div>
            <h2 style={{ margin: 0, fontSize: '1.12rem' }}>
              Badge individuali {filtroMateria !== 'tutte' ? `· ${filtroMateria}` : ''}
            </h2>
            <span className="card-meta">
              {ottenutiIndividuali} su {badgeIndividuali.length} sbloccati
            </span>
          </div>
          <span className="xp-pill mono-num">
            {progressoIndividuale.puntiAttuali} punti
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '12px',
          }}
        >
          {badgeIndividuali.map((badge) => {
            const puntiRiferimento = badge.materia
              ? ottieniProgressoIndividuale({
                  studenteId,
                  materia: badge.materia,
                }).puntiAttuali
              : ottieniProgressoIndividuale({ studenteId }).puntiAttuali;
            const percentuale = badge.sbloccato
              ? 100
              : Math.min(
                  100,
                  Math.round((puntiRiferimento / Math.max(1, badge.sogliaPunti)) * 100)
                );

            return (
              <article
                key={badge.id}
                style={{
                  padding: '14px',
                  borderRadius: 'var(--radius-md)',
                  border: badge.sbloccato
                    ? '2px solid var(--accent-primary)'
                    : '1px solid var(--border-color)',
                  backgroundColor: badge.sbloccato
                    ? 'var(--accent-primary-soft)'
                    : 'var(--bg-primary)',
                  opacity: badge.sbloccato ? 1 : 0.84,
                  display: 'grid',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '1.4rem',
                      color: badge.sbloccato
                        ? 'var(--accent-primary-text)'
                        : 'var(--text-muted)',
                    }}
                    aria-hidden="true"
                  >
                    {badge.icona}
                  </span>
                  <span className={`tag ${badge.sbloccato ? 'tag-mate' : 'tag-neutral'}`}>
                    {badge.sbloccato ? 'Ottenuto' : `Soglia ${badge.sogliaPunti} pt`}
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                  <strong style={{ fontSize: '0.96rem' }}>{badge.titolo}</strong>
                  {badge.materia && (
                    <span className="value-pill" style={{ fontSize: '0.72rem' }}>
                      {badge.materia}
                    </span>
                  )}
                </div>

                <span className="card-meta" style={{ lineHeight: 1.4 }}>
                  {badge.descrizione}
                </span>

                <div
                  role="progressbar"
                  aria-valuenow={percentuale}
                  aria-valuemin={0}
                  aria-valuemax={100}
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

      {/* BADGE COOPERATIVI (visibili solo se >= 2 studenti DSA nella classe) */}
      {progressoCooperativo && (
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
                Badge cooperativi del gruppo classe {progressoCooperativo.classe}
                {filtroMateria !== 'tutte' ? ` · ${filtroMateria}` : ''}
              </h2>
              <span className="card-meta">
                {ottenutiCooperativi} su {badgeCooperativi.length} conquistati insieme ·{' '}
                {progressoCooperativo.numeroStudentiDsa} studenti DSA partecipanti
              </span>
            </div>
            <span className="xp-pill mono-num">
              {progressoCooperativo.puntiAttuali} punti classe
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
              gap: '12px',
            }}
          >
            {badgeCooperativi.map((badge) => {
              const puntiClasseTotali =
                ottieniProgressoCooperativo({ istitutoId, classe })?.puntiAttuali ?? 0;
              const percentuale = badge.sbloccato
                ? 100
                : Math.min(
                    100,
                    Math.round((puntiClasseTotali / Math.max(1, badge.sogliaPunti)) * 100)
                  );

              return (
                <article
                  key={badge.id}
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    border: badge.sbloccato
                      ? '2px solid var(--accent-audio)'
                      : '1px solid var(--border-color)',
                    backgroundColor: badge.sbloccato
                      ? 'var(--accent-audio-soft)'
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
                      gap: '6px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '1.4rem',
                        color: badge.sbloccato
                          ? 'var(--accent-audio-text)'
                          : 'var(--text-muted)',
                      }}
                      aria-hidden="true"
                    >
                      {badge.icona}
                    </span>
                    <span className={`tag ${badge.sbloccato ? 'tag-mate' : 'tag-neutral'}`}>
                      {badge.sbloccato ? 'Conquistato' : `Soglia ${badge.sogliaPunti} pt`}
                    </span>
                  </div>

                  <strong style={{ fontSize: '0.96rem' }}>{badge.titolo}</strong>
                  <span className="card-meta" style={{ lineHeight: 1.4 }}>
                    {badge.descrizione}
                  </span>

                  <div
                    role="progressbar"
                    aria-valuenow={percentuale}
                    aria-valuemin={0}
                    aria-valuemax={100}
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
                        backgroundColor: 'var(--accent-audio)',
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
