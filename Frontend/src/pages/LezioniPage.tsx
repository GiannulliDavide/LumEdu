import { useState } from 'react';
import type { FormEvent } from 'react';
import { useDsa } from '../context/DsaContext';
import { useAuth } from '../context/AuthContext';

export interface Lezione {
  id: string;
  titolo: string;
  materia: string;
  contenuto: string;
  paroleChiave: string[];
}

const lezioniIniziali: Lezione[] = [
  {
    id: 'lez-1',
    titolo: 'La Fotosintesi Clorofilliana',
    materia: 'Scienze',
    contenuto:
      'La fotosintesi clorofilliana è il processo con cui le piante trasformano acqua e anidride carbonica in glucosio e ossigeno grazie alla luce del sole catturata dalla clorofilla.',
    paroleChiave: ['Clorofilla', 'Luce solare', 'Glucosio', 'Ossigeno'],
  },
  {
    id: 'lez-2',
    titolo: 'Le Frazioni Equivalenti',
    materia: 'Matematica',
    contenuto:
      'Due frazioni si dicono equivalenti quando rappresentano la stessa quantità rispetto all’intero, anche se sono scritte con numeratori e denominatori diversi.',
    paroleChiave: ['Numeratore', 'Denominatore', 'Stessa quantità'],
  },
];

export function LezioniPage() {
  const { leggiTesto } = useDsa();
  const { ruolo } = useAuth();

  const [lezioni, setLezioni] = useState<Lezione[]>(lezioniIniziali);
  const [titolo, setTitolo] = useState('');
  const [materia, setMateria] = useState('Italiano');
  const [contenuto, setContenuto] = useState('');
  const [paroleChiaveInput, setParoleChiaveInput] = useState('');

  const aggiungiLezione = (evento: FormEvent) => {
    evento.preventDefault();
    if (!titolo.trim() || !contenuto.trim()) return;

    const paroleChiave = paroleChiaveInput
      .split(',')
      .map((parola) => parola.trim())
      .filter(Boolean);

    const nuovaLezione: Lezione = {
      id: `lez-${Date.now()}`,
      titolo: titolo.trim(),
      materia: materia.trim() || 'Generale',
      contenuto: contenuto.trim(),
      paroleChiave: paroleChiave.length > 0 ? paroleChiave : ['Concetto base'],
    };

    setLezioni([nuovaLezione, ...lezioni]);
    setTitolo('');
    setContenuto('');
    setParoleChiaveInput('');
  };

  return (
    <section aria-labelledby="titolo-sez-lezioni" style={{ display: 'grid', gap: '20px' }}>
      <h1 id="titolo-sez-lezioni" style={{ margin: 0, fontSize: '1.6rem' }}>
        Lezioni Accessibili
      </h1>

      {ruolo === 'docente' && (
        <form
          onSubmit={aggiungiLezione}
          aria-label="Pubblica nuova lezione"
          style={{
            backgroundColor: 'var(--bg-card, #ffffff)',
            border: '2px solid #2563eb',
            borderRadius: '12px',
            padding: '20px',
            display: 'grid',
            gap: '12px',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.15rem', color: '#2563eb' }}>
            Inserisci nuova unità didattica (Area Docente)
          </h2>

          <div style={{ display: 'grid', gap: '10px', gridTemplateColumns: '2fr 1fr' }}>
            <input
              type="text"
              placeholder="Titolo della lezione"
              value={titolo}
              onChange={(e) => setTitolo(e.target.value)}
              required
              style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #94a3b8' }}
            />

            <input
              type="text"
              placeholder="Materia (es. Storia)"
              value={materia}
              onChange={(e) => setMateria(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #94a3b8' }}
            />
          </div>

          <textarea
            rows={4}
            placeholder="Testo della spiegazione (frasi brevi e chiare per facilitare la lettura)..."
            value={contenuto}
            onChange={(e) => setContenuto(e.target.value)}
            required
            style={{
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #94a3b8',
              fontFamily: 'inherit',
            }}
          />

          <input
            type="text"
            placeholder="Parole chiave separate da virgola (es. Cellula, Nucleo, DNA)"
            value={paroleChiaveInput}
            onChange={(e) => setParoleChiaveInput(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #94a3b8' }}
          />

          <button
            type="submit"
            style={{
              justifySelf: 'start',
              padding: '8px 16px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Pubblica lezione
          </button>
        </form>
      )}

      {lezioni.map((lezione) => (
        <article
          key={lezione.id}
          style={{
            backgroundColor: 'var(--bg-card, #ffffff)',
            border: '1px solid var(--border-color, #cbd5e1)',
            borderRadius: '12px',
            padding: '24px',
            letterSpacing: 'var(--dsa-letter-spacing, 0.04em)',
            lineHeight: 'var(--dsa-line-height, 1.6)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '12px',
            }}
          >
            <div>
              <span
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: '#2563eb',
                }}
              >
                {lezione.materia}
              </span>
              <h2 style={{ margin: '4px 0 0 0', fontSize: '1.25rem' }}>{lezione.titolo}</h2>
            </div>

            <button
              type="button"
              onClick={() => leggiTesto(`${lezione.titolo}. ${lezione.contenuto}`)}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: '1px solid #059669',
                backgroundColor: '#059669',
                color: '#ffffff',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Ascolta lezione
            </button>
          </div>

          <p style={{ marginTop: 0 }}>{lezione.contenuto}</p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.9rem' }}>Concetti chiave:</strong>
            {lezione.paroleChiave.map((parola) => (
              <span
                key={parola}
                style={{
                  backgroundColor: 'rgba(37, 99, 235, 0.12)',
                  color: '#1d4ed8',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                {parola}
              </span>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}