import type { GruppoClasse, LivelloVisibilitaMateriale } from '../../types/models';
import type { ValoreDestinatariPubblicazione } from '../../utils/destinatariPubblicazione';

interface SelettoreDestinatariPubblicazioneProps {
  valore: ValoreDestinatariPubblicazione;
  onChange: (nuovo: ValoreDestinatariPubblicazione) => void;
  gruppiMateria: GruppoClasse[];
  materia: string;
  idPrefisso?: string;
  nascondiArchivioPubblicoSeCompito?: boolean;
}

interface StudenteOpzione {
  nome: string;
  email?: string;
  id?: string;
  classi: string[];
}

function normalizza(valore: string): string {
  return valore.trim().toLowerCase();
}

export function SelettoreDestinatariPubblicazione({
  valore,
  onChange,
  gruppiMateria,
  materia,
  idPrefisso = 'dest',
  nascondiArchivioPubblicoSeCompito = false,
}: SelettoreDestinatariPubblicazioneProps) {
  const classiDisponibili = Array.from(
    new Set(gruppiMateria.map((g) => g.nome.trim().toUpperCase()))
  );

  const mappaStudenti = new Map<string, StudenteOpzione>();
  for (const g of gruppiMateria) {
    const classe = g.nome.trim().toUpperCase();
    for (const nome of g.studentiAbilitati) {
      const key = normalizza(nome);
      const part = g.partecipanti?.find((p) => normalizza(p.nome) === key);
      const esistente = mappaStudenti.get(key);
      if (esistente) {
        if (!esistente.classi.includes(classe)) esistente.classi.push(classe);
      } else {
        mappaStudenti.set(key, {
          nome,
          email: part?.email,
          id: part?.id,
          classi: [classe],
        });
      }
    }
  }
  const elencoStudenti = Array.from(mappaStudenti.values()).sort((a, b) =>
    a.nome.localeCompare(b.nome, 'it')
  );

  const toggleClasseMultipla = (classe: string) => {
    const esiste = valore.classiMultiple.includes(classe);
    const prossime = esiste
      ? valore.classiMultiple.filter((c) => c !== classe)
      : [...valore.classiMultiple, classe];
    onChange({ ...valore, classiMultiple: prossime });
  };

  const toggleStudente = (nome: string) => {
    const esiste = valore.studentiSelezionati.includes(nome);
    const prossimi = esiste
      ? valore.studentiSelezionati.filter((s) => s !== nome)
      : [...valore.studentiSelezionati, nome];
    onChange({ ...valore, studentiSelezionati: prossimi });
  };

  const opzioniModalitaBase: { id: LivelloVisibilitaMateriale; label: string }[] = [
    { id: 'singola_classe', label: 'Singolo gruppo (DSA)' },
    { id: 'piu_classi', label: 'Più gruppi di questa materia' },
    { id: 'alunni_specifici', label: 'Singolo studente / alunni specifici' },
    { id: 'solo_archivio_pubblico', label: 'Solo Archivio Pubblico' },
  ];
  const opzioniModalita = nascondiArchivioPubblicoSeCompito
    ? opzioniModalitaBase.filter((o) => o.id !== 'solo_archivio_pubblico')
    : opzioniModalitaBase;

  return (
    <div
      style={{
        padding: '14px',
        borderRadius: 'var(--radius-lg)',
        backgroundColor: 'var(--bg-primary)',
        border: '1px solid var(--border-color)',
        display: 'grid',
        gap: '12px',
      }}
    >
      <div style={{ display: 'grid', gap: '6px' }}>
        <span className="dsa-label">Destinatari della pubblicazione ({materia})</span>
        <div
          role="group"
          aria-label="Seleziona modalità destinatari"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
        >
          {opzioniModalita.map((opz) => {
            const attiva =
              valore.visibilita === opz.id ||
              (opz.id === 'alunni_specifici' &&
                valore.visibilita === 'singolo_studente');
            return (
              <button
                key={opz.id}
                type="button"
                aria-pressed={attiva}
                className={`btn btn-sm ${attiva ? 'btn-primary' : 'btn-outline'}`}
                style={{ borderRadius: '999px', padding: '6px 14px' }}
                onClick={() =>
                  onChange({
                    ...valore,
                    visibilita: opz.id,
                    classeSingola:
                      opz.id === 'singola_classe' &&
                      classiDisponibili.length > 0 &&
                      !classiDisponibili.includes(valore.classeSingola.trim().toUpperCase())
                        ? classiDisponibili[0]
                        : valore.classeSingola,
                    condividiArchivioPubblico:
                      opz.id === 'solo_archivio_pubblico'
                        ? true
                        : valore.condividiArchivioPubblico,
                  })
                }
              >
                {opz.label}
              </button>
            );
          })}
        </div>
      </div>

      {valore.visibilita === 'singola_classe' && (
        <div style={{ display: 'grid', gap: '6px' }}>
          <label htmlFor={`${idPrefisso}-singola-classe`} className="card-meta" style={{ fontWeight: 700 }}>
            Seleziona il gruppo ({materia})
          </label>
          {classiDisponibili.length === 0 ? (
            <span className="card-meta">
              Nessun gruppo creato per {materia}. Crea prima un gruppo in &ldquo;I miei gruppi&rdquo;.
            </span>
          ) : (
            <select
              id={`${idPrefisso}-singola-classe`}
              className="form-select"
              style={{ backgroundColor: 'var(--bg-card)', maxWidth: '280px' }}
              value={
                classiDisponibili.includes(valore.classeSingola)
                  ? valore.classeSingola
                  : classiDisponibili[0]
              }
              onChange={(e) =>
                onChange({ ...valore, classeSingola: e.target.value })
              }
            >
              {classiDisponibili.map((cl) => (
                <option key={cl} value={cl}>
                  Gruppo {cl} (tutti gli studenti DSA)
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {valore.visibilita === 'piu_classi' && (
        <div style={{ display: 'grid', gap: '8px' }}>
          <span className="card-meta" style={{ fontWeight: 700 }}>
            Seleziona i gruppi di {materia} da raggiungere contemporaneamente (
            {valore.classiMultiple.length} selezionati):
          </span>
          {classiDisponibili.length === 0 ? (
            <span className="card-meta">
              Nessun gruppo disponibile per {materia}.
            </span>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {classiDisponibili.map((cl) => {
                const checked = valore.classiMultiple.includes(cl);
                return (
                  <label
                    key={cl}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: checked
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-color)',
                      backgroundColor: checked
                        ? 'var(--accent-primary-soft)'
                        : 'var(--bg-card)',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '0.88rem',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleClasseMultipla(cl)}
                    />
                    <span>Gruppo {cl}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {(valore.visibilita === 'alunni_specifici' ||
        valore.visibilita === 'singolo_studente') && (
        <div style={{ display: 'grid', gap: '8px' }}>
          <span className="card-meta" style={{ fontWeight: 700 }}>
            Seleziona gli alunni destinatari per l&apos;invio privato (
            {valore.studentiSelezionati.length} selezionati):
          </span>
          {elencoStudenti.length === 0 ? (
            <span className="card-meta">
              Nessun alunno iscritto nelle tue classi di {materia}.
            </span>
          ) : (
            <div style={{ display: 'grid', gap: '6px' }}>
              {elencoStudenti.map((stu) => {
                const checked = valore.studentiSelezionati.includes(stu.nome);
                return (
                  <label
                    key={stu.nome}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: checked
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-color)',
                      backgroundColor: checked
                        ? 'var(--accent-primary-soft)'
                        : 'var(--bg-card)',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStudente(stu.nome)}
                      />
                      <strong>{stu.nome}</strong>
                      {stu.email && (
                        <span className="card-meta" style={{ fontSize: '0.82rem' }}>
                          ({stu.email})
                        </span>
                      )}
                    </span>
                    <span className="value-pill">Classi: {stu.classi.join(', ')}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {valore.visibilita !== 'solo_archivio_pubblico' &&
        !nascondiArchivioPubblicoSeCompito && (
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              minHeight: '40px',
              cursor: 'pointer',
              fontSize: '0.9rem',
            }}
          >
            <input
              type="checkbox"
              checked={valore.condividiArchivioPubblico}
              onChange={(e) =>
                onChange({
                  ...valore,
                  condividiArchivioPubblico: e.target.checked,
                })
              }
              style={{
                width: '18px',
                height: '18px',
                accentColor: 'var(--accent-primary)',
                cursor: 'pointer',
              }}
            />
            <span>Condividi anche nell&apos;Archivio Pubblico della piattaforma</span>
          </label>
        )}
    </div>
  );
}
