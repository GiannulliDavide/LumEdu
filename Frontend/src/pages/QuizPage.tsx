import { useState } from 'react';

export interface DomandaQuiz {
  id: string;
  materia: string;
  testo: string;
  opzioni: string[];
  indiceCorretto: number;
  spiegazione: string;
}

const domandeIniziali: DomandaQuiz[] = [
  {
    id: 'quiz-1',
    materia: 'Scienze',
    testo: 'Quale sostanza permette alle piante di catturare la luce del sole durante la fotosintesi?',
    opzioni: ['Il glucosio', 'La clorofilla', 'L’anidride carbonica'],
    indiceCorretto: 1,
    spiegazione: 'La clorofilla è il pigmento verde presente nelle foglie che assorbe l’energia luminosa.',
  },
  {
    id: 'quiz-2',
    materia: 'Matematica',
    testo: 'Quale frazione è equivalente a 1/2?',
    opzioni: ['2/4', '1/3', '3/4'],
    indiceCorretto: 0,
    spiegazione: 'Moltiplicando numeratore e denominatore di 1/2 per 2 si ottiene 2/4, che rappresenta la stessa quantità.',
  },
];

export function QuizPage() {
  const [domande] = useState<DomandaQuiz[]>(domandeIniziali);

  return (
    <section aria-labelledby="titolo-sez-quiz" style={{ display: 'grid', gap: '20px' }}>
      <h1 id="titolo-sez-quiz" style={{ margin: 0, fontSize: '1.6rem' }}>
        Quiz di Autovalutazione
      </h1>

      {domande.map((domanda, indiceDomanda) => (
        <article
          key={domanda.id}
          style={{
            backgroundColor: 'var(--bg-card, #ffffff)',
            border: '1px solid var(--border-color, #cbd5e1)',
            borderRadius: '12px',
            padding: '24px',
            letterSpacing: 'var(--dsa-letter-spacing, 0.04em)',
            lineHeight: 'var(--dsa-line-height, 1.6)',
          }}
        >
          <span
            style={{
              fontSize: '0.8rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: '#2563eb',
            }}
          >
            Domanda {indiceDomanda + 1} · {domanda.materia}
          </span>

          <h2 style={{ marginTop: '8px', fontSize: '1.15rem' }}>{domanda.testo}</h2>

          <div style={{ display: 'grid', gap: '10px' }}>
            {domanda.opzioni.map((opzione, indiceOpzione) => (
              <div
                key={opzione}
                style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: '1px solid #94a3b8',
                }}
              >
                {indiceOpzione + 1}. {opzione}
              </div>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}