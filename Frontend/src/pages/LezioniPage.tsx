import { useState } from 'react';
import type { FormEvent } from 'react';
import { useDsa } from '../context/DsaContext';
import { useAuth } from '../context/AuthContext';

export interface Lezione {
  id: string;
  materia: string;
  titolo: string;
  contenuto: string;
  paroleChiave: string[];
}

const lezioniIniziali: Lezione[] = [
  {
    id: 'lez-1',
    materia: 'Scienze',
    titolo: 'La fotosintesi clorofilliana',
    contenuto:
      'Le piante producono il proprio nutrimento trasformando acqua e anidride carbonica in zuccheri grazie alla luce del sole catturata dalla clorofilla.',
    paroleChiave: ['Clorofilla', 'Luce solare', 'Glucosio', 'Ossigeno'],
  },
  {
    id: 'lez-2',
    materia: 'Matematica',
    titolo: 'Le frazioni equivalenti',
    contenuto:
      'Due frazioni si dicono equivalenti quando rappresentano la stessa parte dell’intero, anche se sono scritte con numeri diversi (ad esempio 1/2 e 2/4).',
    paroleChiave: ['Numeratore', 'Denominatore', 'Equivalenza'],
  },
];

export function LezioniPage() {
  const { leggiTesto } = useDsa();
  const { ruolo } = useAuth();

  const [lezioni, setLezioni] = useState<Lezione[]>(lezioniIniziali);
  const [materia, setMateria] = useState('');
  const [titolo, setTitolo] = useState('');
  const [contenuto, setContenuto] = useState('');
  const [paroleChiaveTesto, setParoleChiaveTesto] = useState('');

  const ascoltaLezione = (lezione: Lezione) => {
    leggiTesto(`${lezione.titolo}. ${lezione.contenuto}`);
  };

  const aggiungiLezione = (evento: FormEvent) => {
    evento.preventDefault();
    if (!titolo.trim() || !contenuto.trim()) return;

    const elencoParole = paroleChiaveTesto
      .split(',')
      .map((parola) => parola.trim())
      .filter((parola) => parola.length > 0);

    const nuovaLezione: Lezione = {
      id: `lez-${Date.now()}`,
      materia: materia.trim() || 'Generale',
      titolo: titolo.trim(),
      contenuto: contenuto.trim(),
      paroleChiave: elencoParole.length > 0 ? elencoParole : ['Studio'],
    };

    setLezioni([nuovaLezione, ...lezioni]);
    setMateria('');
    setTitolo('');
    setContenuto('');
    setParoleChiaveTesto('');
  };

  return (
    <section className="page-section" aria-labelledby="titolo-sez-lezioni">
      <div className="page-header">
        <h1 id="titolo-sez-lezioni" className="page-title">
          Lezioni Semplificate
        </h1>
      </div>

      {ruolo === 'docente' && (
        <form
          className="teacher-form"
          onSubmit={aggiungiLezione}
          aria-label="Crea nuova lezione"
        >
          <h2 className="teacher-form-title">Crea nuova lezione (Area Docente)</h2>

          <div className="form-row-2">
            <input
              type="text"
              className="form-input"
              placeholder="Materia (es. Storia)"
              value={materia}
              onChange={(e) => setMateria(e.target.value)}
            />

            <input
              type="text"
              className="form-input"
              placeholder="Titolo della lezione"
              value={titolo}
              onChange={(e) => setTitolo(e.target.value)}
              required
            />
          </div>

          <textarea
            className="form-textarea"
            rows={3}
            placeholder="Testo breve e chiaro della lezione..."
            value={contenuto}
            onChange={(e) => setContenuto(e.target.value)}
            required
          />

          <input
            type="text"
            className="form-input"
            placeholder="Parole chiave separate da virgola (es. Fotosintesi, Sole, Foglie)"
            value={paroleChiaveTesto}
            onChange={(e) => setParoleChiaveTesto(e.target.value)}
          />

          <div>
            <button type="submit" className="btn btn-primary">
              Pubblica lezione
            </button>
          </div>
        </form>
      )}

      {lezioni.map((lezione) => (
        <article key={lezione.id} className="card">
          <div className="card-header">
            <div>
              <span className="subject-tag">{lezione.materia}</span>
              <h2 className="card-title">{lezione.titolo}</h2>
            </div>

            <button
              type="button"
              className="btn btn-audio"
              onClick={() => ascoltaLezione(lezione)}
            >
              Ascolta lezione
            </button>
          </div>

          <p>{lezione.contenuto}</p>

          <div className="keywords-row" aria-label="Parole chiave della lezione">
            <strong>Parole chiave:</strong>
            {lezione.paroleChiave.map((parola) => (
              <span key={parola} className="keyword-pill">
                {parola}
              </span>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}