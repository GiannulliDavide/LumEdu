import { useState } from 'react';
import type { FormEvent } from 'react';
import { useDsa } from '../context/DsaContext';
import { useAuth } from '../context/AuthContext';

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
  const { ruolo } = useAuth();

  const [domande, setDomande] = useState<DomandaQuiz[]>(domandeIniziali);
  const [risposteSelezionate, setRisposteSelezionate] = useState<Record<string, number>>({});
  const [verificato, setVerificato] = useState<boolean>(false);

  const [materiaNuova, setMateriaNuova] = useState('Scienze');
  const [testoNuovo, setTestoNuovo] = useState('');
  const [opzione1, setOpzione1] = useState('');
  const [opzione2, setOpzione2] = useState('');
  const [opzione3, setOpzione3] = useState('');
  const [indiceCorrettoNuovo, setIndiceCorrettoNuovo] = useState<number>(0);
  const [spiegazioneNuova, setSpiegazioneNuova] = useState('');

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

  const aggiungiDomanda = (evento: FormEvent) => {
    evento.preventDefault();
    if (!testoNuovo.trim() || !opzione1.trim() || !opzione2.trim() || !opzione3.trim()) return;

    const nuovaDomanda: DomandaQuiz = {
      id: `quiz-${Date.now()}`,
      materia: materiaNuova.trim() || 'Generale',
      testo: testoNuovo.trim(),
      opzioni: [opzione1.trim(), opzione2.trim(), opzione3.trim()],
      indiceCorretto: indiceCorrettoNuovo,
      spiegazione: spiegazioneNuova.trim() || 'Rivedi la spiegazione nella lezione collegata.',
    };

    setDomande([...domande, nuovaDomanda]);
    setTestoNuovo('');
    setOpzione1('');
    setOpzione2('');
    setOpzione3('');
    setIndiceCorrettoNuovo(0);
    setSpiegazioneNuova('');
  };

  const punteggio = domande.reduce((totale, domanda) => {
    return risposteSelezionate[domanda.id] === domanda.indiceCorretto ? totale + 1 : totale;
  }, 0);

  return (
    <section className="page-section" aria-labelledby="titolo-sez-quiz">
      <div className="page-header">
        <h1 id="titolo-sez-quiz" className="page-title">
          Quiz di Autovalutazione
        </h1>

        {verificato && (
          <strong role="status" className="score-badge">
            Risultato: {punteggio} su {domande.length}
          </strong>
        )}
      </div>

      {ruolo === 'docente' && (
        <form
          className="teacher-form"
          onSubmit={aggiungiDomanda}
          aria-label="Aggiungi nuova domanda al quiz"
        >
          <h2 className="teacher-form-title">Inserisci nuova domanda (Area Docente)</h2>

          <div className="form-row-2">
            <input
              type="text"
              className="form-input"
              placeholder="Materia (es. Scienze)"
              value={materiaNuova}
              onChange={(e) => setMateriaNuova(e.target.value)}
            />

            <input
              type="text"
              className="form-input"
              placeholder="Testo della domanda"
              value={testoNuovo}
              onChange={(e) => setTestoNuovo(e.target.value)}
              required
            />
          </div>

          <div className="form-row-3">
            <input
              type="text"
              className="form-input"
              placeholder="Opzione 1"
              value={opzione1}
              onChange={(e) => setOpzione1(e.target.value)}
              required
            />

            <input
              type="text"
              className="form-input"
              placeholder="Opzione 2"
              value={opzione2}
              onChange={(e) => setOpzione2(e.target.value)}
              required
            />

            <input
              type="text"
              className="form-input"
              placeholder="Opzione 3"
              value={opzione3}
              onChange={(e) => setOpzione3(e.target.value)}
              required
            />
          </div>

          <div className="form-row-2">
            <select
              aria-label="Seleziona risposta corretta"
              className="form-select"
              value={indiceCorrettoNuovo}
              onChange={(e) => setIndiceCorrettoNuovo(Number(e.target.value))}
            >
              <option value={0}>Risposta corretta: Opzione 1</option>
              <option value={1}>Risposta corretta: Opzione 2</option>
              <option value={2}>Risposta corretta: Opzione 3</option>
            </select>

            <input
              type="text"
              className="form-input"
              placeholder="Breve spiegazione del feedback"
              value={spiegazioneNuova}
              onChange={(e) => setSpiegazioneNuova(e.target.value)}
            />
          </div>

          <div>
            <button type="submit" className="btn btn-primary">
              Aggiungi domanda
            </button>
          </div>
        </form>
      )}

      {domande.map((domanda, indiceDomanda) => {
        const sceltaUtente = risposteSelezionate[domanda.id];
        const rispostaEsatta = sceltaUtente === domanda.indiceCorretto;

        return (
          <article key={domanda.id} className="card">
            <div className="card-header">
              <div>
                <span className="subject-tag">
                  Domanda {indiceDomanda + 1} · {domanda.materia}
                </span>
                <h2 className="card-title">{domanda.testo}</h2>
              </div>

              <button
                type="button"
                className="btn btn-audio"
                onClick={() => ascoltaDomanda(domanda)}
              >
                Ascolta domanda
              </button>
            </div>

            <div className="quiz-options">
              {domanda.opzioni.map((opzione, indiceOpzione) => {
                const selezionata = sceltaUtente === indiceOpzione;
                let classeOpzione = 'quiz-option';

                if (verificato) {
                  if (indiceOpzione === domanda.indiceCorretto) {
                    classeOpzione += ' correct';
                  } else if (selezionata) {
                    classeOpzione += ' wrong';
                  }
                } else if (selezionata) {
                  classeOpzione += ' selected';
                }

                return (
                  <button
                    key={opzione}
                    type="button"
                    className={classeOpzione}
                    onClick={() => selezionaRisposta(domanda.id, indiceOpzione)}
                    aria-pressed={selezionata}
                    disabled={verificato}
                  >
                    {indiceOpzione + 1}. {opzione}
                  </button>
                );
              })}
            </div>

            {verificato && (
              <div className={`quiz-feedback ${rispostaEsatta ? 'correct' : 'wrong'}`}>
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

      <div>
        {!verificato ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setVerificato(true)}
          >
            Verifica risposte
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-outline"
            onClick={ripetiQuiz}
          >
            Riprova quiz
          </button>
        )}
      </div>
    </section>
  );
}