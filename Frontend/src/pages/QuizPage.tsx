import { useState } from 'react';
import { useDsa } from '../context/DsaContext';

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
  const { leggiTesto } = useDsa();
  const [domande] = useState<DomandaQuiz[]>(domandeIniziali);
  const [risposteSelezionate, setRisposteSelezionate] = useState<Record<string, number>>({});
  const [verificato, setVerificato] = useState<boolean>(false);

  const selezionaRisposta = (idDomanda: string, indiceOpzione: number) => {
    if (verificato) return;
    setRisposteSelezionate((precedenti) => ({
      ...precedenti,
      [idDomanda]: indiceOpzione,
    }));
  };

  const ascoltaDomanda = (domanda: DomandaQuiz) => {
    const elencoOpzioni = domanda.opzioni
      .map((opzione, indice) => `Opzione ${indice + 1}: ${opzione}`)
      .join('. ');
    leggiTesto(`${domanda.testo}. ${elencoOpzioni}`);
  };

  const ripetiQuiz = () => {
    setRisposteSelezionate({});
    setVerificato(false);
  };

  const punteggio = domande.reduce((totale, domanda) => {
    return risposteSelezionate[domanda.id] === domanda.indiceCorretto ? totale + 1 : totale;
  }, 0);

  return (
    <section aria-labelledby="titolo-sez-quiz" style={{ display: 'grid', gap: '20px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <h1 id="titolo-sez-quiz" style={{ margin: 0, fontSize: '1.6rem' }}>
          Quiz di Autovalutazione
        </h1>

        {verificato && (
          <strong
            role="status"
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              backgroundColor: 'rgba(37, 99, 235, 0.12)',
              color: '#1d4ed8',
            }}
          >
            Risultato: {punteggio} su {domande.length}
          </strong>
        )}
      </div>

      {domande.map((domanda, indiceDomanda) => {
        const sceltaUtente = risposteSelezionate[domanda.id];
        const rispostaEsatta = sceltaUtente === domanda.indiceCorretto;

        return (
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

              <button
                type="button"
                onClick={() => ascoltaDomanda(domanda)}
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
                Ascolta domanda
              </button>
            </div>

            <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>{domanda.testo}</h2>

            <div style={{ display: 'grid', gap: '10px' }}>
              {domanda.opzioni.map((opzione, indiceOpzione) => {
                const selezionata = sceltaUtente === indiceOpzione;
                let coloreBordo = selezionata ? '2px solid #2563eb' : '1px solid #94a3b8';

                if (verificato) {
                  if (indiceOpzione === domanda.indiceCorretto) {
                    coloreBordo = '2px solid #059669';
                  } else if (selezionata) {
                    coloreBordo = '2px solid #dc2626';
                  }
                }

                return (
                  <button
                    key={opzione}
                    type="button"
                    onClick={() => selezionaRisposta(domanda.id, indiceOpzione)}
                    aria-pressed={selezionata}
                    style={{
                      textAlign: 'left',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: coloreBordo,
                      backgroundColor: selezionata ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
                      color: 'inherit',
                      fontWeight: selezionata ? 700 : 500,
                      cursor: verificato ? 'default' : 'pointer',
                    }}
                  >
                    {indiceOpzione + 1}. {opzione}
                  </button>
                );
              })}
            </div>

            {verificato && (
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: rispostaEsatta
                    ? 'rgba(5, 150, 105, 0.12)'
                    : 'rgba(220, 38, 38, 0.1)',
                }}
              >
                <strong>
                  {rispostaEsatta
                    ? 'Risposta corretta! '
                    : `Risposta da rivedere (corretta: ${domanda.opzioni[domanda.indiceCorretto]}). `}
                </strong>
                <span>{domanda.spiegazione}</span>
              </div>
            )}
          </article>
        );
      })}

      <div style={{ display: 'flex', gap: '12px' }}>
        {!verificato ? (
          <button
            type="button"
            onClick={() => setVerificato(true)}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Verifica risposte
          </button>
        ) : (
          <button
            type="button"
            onClick={ripetiQuiz}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: '1px solid #2563eb',
              backgroundColor: 'transparent',
              color: 'inherit',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Riprova quiz
          </button>
        )}
      </div>
    </section>
  );
}