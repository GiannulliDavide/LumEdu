import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDsa } from '../../context/DsaContext';
import type { TemaDsa } from '../../types/models';

const OPZIONI_TEMA: {
  id: TemaDsa;
  etichetta: string;
  sfondo: string;
  testo: string;
  accento: string;
}[] = [
  {
    id: 'crema',
    etichetta: 'Crema Caldo',
    sfondo: '#f6f1e6',
    testo: '#1a2332',
    accento: '#2563eb',
  },
  {
    id: 'azzurro',
    etichetta: 'Azzurro Tenue',
    sfondo: '#e7f1fb',
    testo: '#142233',
    accento: '#1d4ed8',
  },
  {
    id: 'grigio',
    etichetta: 'Grigio Neutro',
    sfondo: '#eaedf2',
    testo: '#18202c',
    accento: '#2f4f8f',
  },
];

interface OptionCardProps {
  attiva: boolean;
  titolo: string;
  onClick: () => void;
}

function OptionCard({ attiva, titolo, onClick }: OptionCardProps) {
  return (
    <button
      type="button"
      aria-pressed={attiva}
      onClick={onClick}
      style={{
        width: '100%',
        minHeight: '52px',
        padding: '12px 14px',
        borderRadius: 'var(--radius-md)',
        border: attiva
          ? '2px solid var(--accent-primary)'
          : '1px solid var(--border-strong)',
        backgroundColor: attiva
          ? 'var(--accent-primary-soft)'
          : 'var(--bg-card)',
        color: attiva ? 'var(--accent-primary-text)' : 'var(--text-primary)',
        fontFamily: 'inherit',
        fontSize: '0.94rem',
        fontWeight: attiva ? 700 : 600,
        letterSpacing: 'inherit',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        cursor: 'pointer',
        boxShadow: attiva ? 'var(--shadow-xs)' : 'none',
        transition:
          'border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: '22px',
          height: '22px',
          borderRadius: '50%',
          flexShrink: 0,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: attiva
            ? '2px solid var(--accent-primary)'
            : '2px solid var(--border-input)',
          backgroundColor: attiva ? 'var(--accent-primary)' : 'transparent',
          color: '#ffffff',
        }}
      >
        {attiva && (
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </span>
      <span>{titolo}</span>
    </button>
  );
}

interface QuestionBlockProps {
  numero: number;
  labelId: string;
  domanda: string;
  children: React.ReactNode;
}

function QuestionBlock({ numero, labelId, domanda, children }: QuestionBlockProps) {
  return (
    <div
      style={{
        padding: '16px',
        borderRadius: 'var(--radius-lg)',
        backgroundColor: 'var(--bg-primary)',
        border: '1px solid var(--border-color)',
        display: 'grid',
        gap: '12px',
      }}
    >
      <div
        id={labelId}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '10px',
        }}
      >
        <span
          aria-hidden="true"
          className="mono-code"
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '9px',
            backgroundColor: 'var(--accent-primary-soft)',
            color: 'var(--accent-primary-text)',
            border: '1px solid var(--border-color)',
            fontSize: '0.84rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            marginTop: '1px',
          }}
        >
          {numero}
        </span>
        <span
          className="dsa-label"
          style={{
            fontSize: '0.96rem',
            lineHeight: 1.45,
            color: 'var(--text-primary)',
          }}
        >
          {domanda}
        </span>
      </div>
      {children}
    </div>
  );
}

export function OnboardingDsaModal() {
  const { nomeUtente, completaOnboardingStudente } = useAuth();
  const { applicaConfigurazioneIniziale } = useDsa();

  const [difficoltaLettura, setDifficoltaLettura] = useState<boolean>(true);
  const [difficoltaCalcolo, setDifficoltaCalcolo] = useState<boolean>(true);
  const [attivaRighello, setAttivaRighello] = useState<boolean>(false);
  const [temaPreferito, setTemaPreferito] = useState<TemaDsa>('crema');

  const salvaPreferenzeIniziali = (evento: FormEvent) => {
    evento.preventDefault();
    applicaConfigurazioneIniziale({
      difficoltaLettura,
      difficoltaCalcolo,
      temaPreferito,
      attivaRighello,
    });
    completaOnboardingStudente();
  };

  const temaSelezionato =
    OPZIONI_TEMA.find((opzione) => opzione.id === temaPreferito) ?? OPZIONI_TEMA[0];

  return (
    <section
      aria-labelledby="titolo-onboarding-dsa"
      style={{
        width: '100%',
        maxWidth: '780px',
        margin: '0 auto',
        display: 'grid',
        gap: '16px',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
          <span className="brand-mark" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
          </span>
          <div>
            <span
              className="brand-title"
              style={{
                display: 'block',
                fontSize: '1.18rem',
                color: 'var(--text-primary)',
                lineHeight: 1.1,
              }}
            >
              LumEdu
            </span>
            <span className="brand-subtitle">Didattica inclusiva</span>
          </div>
        </div>

        <span className="score-badge">4 brevi scelte</span>
      </div>

      <form
        className="card"
        onSubmit={salvaPreferenzeIniziali}
        style={{
          display: 'grid',
          gap: '20px',
          boxShadow: 'var(--shadow-md)',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 55%)',
        }}
      >
        <div style={{ display: 'grid', gap: '8px' }}>
          <div>
            <span className="subject-tag">Configurazione Iniziale</span>
          </div>
          <h1
            id="titolo-onboarding-dsa"
            className="page-title"
            style={{ lineHeight: 1.2 }}
          >
            Benvenuto su LumEdu, {nomeUtente}
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
            Rispondi a queste 4 brevi domande per adattare automaticamente caratteri, colori e
            strumenti di supporto al tuo stile di studio. Potrai modificarli in ogni momento.
          </p>
        </div>

        <div style={{ display: 'grid', gap: '14px' }}>
          <QuestionBlock
            numero={1}
            labelId="onboarding-q1"
            domanda="Vuoi attivare la spaziatura ampliata tra lettere e parole per facilitare la lettura?"
          >
            <div className="form-row-2" role="group" aria-labelledby="onboarding-q1">
              <OptionCard
                attiva={difficoltaLettura}
                titolo="Sì, attiva lettura facilitata"
                onClick={() => setDifficoltaLettura(true)}
              />
              <OptionCard
                attiva={!difficoltaLettura}
                titolo="No, mantieni spaziatura standard"
                onClick={() => setDifficoltaLettura(false)}
              />
            </div>
          </QuestionBlock>

          <QuestionBlock
            numero={2}
            labelId="onboarding-q2"
            domanda="Vuoi visualizzare la linea dei numeri e i blocchi visivi negli esercizi di calcolo?"
          >
            <div className="form-row-2" role="group" aria-labelledby="onboarding-q2">
              <OptionCard
                attiva={difficoltaCalcolo}
                titolo="Sì, mostra aiuti visivi matematici"
                onClick={() => setDifficoltaCalcolo(true)}
              />
              <OptionCard
                attiva={!difficoltaCalcolo}
                titolo="No, nascondi aiuti visivi"
                onClick={() => setDifficoltaCalcolo(false)}
              />
            </div>
          </QuestionBlock>

          <QuestionBlock
            numero={3}
            labelId="onboarding-q3"
            domanda="Desideri attivare subito il righello digitale per seguire meglio le righe di testo?"
          >
            <div className="form-row-2" role="group" aria-labelledby="onboarding-q3">
              <OptionCard
                attiva={attivaRighello}
                titolo="Sì, attiva righello digitale"
                onClick={() => setAttivaRighello(true)}
              />
              <OptionCard
                attiva={!attivaRighello}
                titolo="No, lo attiverò al bisogno"
                onClick={() => setAttivaRighello(false)}
              />
            </div>
          </QuestionBlock>

          <QuestionBlock
            numero={4}
            labelId="onboarding-q4"
            domanda="Scegli lo sfondo a basso contrasto più riposante per i tuoi occhi:"
          >
            <div className="form-row-3" role="group" aria-labelledby="onboarding-q4">
              {OPZIONI_TEMA.map((opzione) => {
                const attivo = temaPreferito === opzione.id;
                return (
                  <button
                    key={opzione.id}
                    type="button"
                    aria-pressed={attivo}
                    onClick={() => setTemaPreferito(opzione.id)}
                    style={{
                      width: '100%',
                      minHeight: '84px',
                      padding: '10px',
                      borderRadius: 'var(--radius-md)',
                      border: attivo
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-strong)',
                      backgroundColor: attivo
                        ? 'var(--accent-primary-soft)'
                        : 'var(--bg-card)',
                      color: attivo
                        ? 'var(--accent-primary-text)'
                        : 'var(--text-primary)',
                      fontFamily: 'Lexend, sans-serif',
                      fontSize: '0.88rem',
                      fontWeight: attivo ? 700 : 600,
                      display: 'grid',
                      gap: '8px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      boxShadow: attivo ? 'var(--shadow-xs)' : 'none',
                      transition:
                        'border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        backgroundColor: opzione.sfondo,
                        color: opzione.testo,
                        border: '1px solid rgba(15, 23, 42, 0.14)',
                        fontSize: '0.92rem',
                        fontWeight: 700,
                      }}
                    >
                      <span>Aa</span>
                      <span
                        style={{
                          width: '12px',
                          height: '12px',
                          borderRadius: '50%',
                          backgroundColor: opzione.accento,
                          flexShrink: 0,
                        }}
                      />
                    </span>

                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '6px',
                      }}
                    >
                      <span>{opzione.etichetta}</span>
                      {attivo && (
                        <span
                          aria-hidden="true"
                          style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            backgroundColor: 'var(--accent-primary)',
                            color: '#ffffff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <svg
                            width="11"
                            height="11"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </QuestionBlock>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            paddingTop: '14px',
            borderTop: '1px solid var(--border-color)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span className="value-pill">
              Lettura: {difficoltaLettura ? 'Facilitata' : 'Standard'}
            </span>
            <span className="value-pill">
              Calcolo: {difficoltaCalcolo ? 'Aiuti attivi' : 'Standard'}
            </span>
            <span className="value-pill">
              Righello: {attivaRighello ? 'Attivo' : 'Off'}
            </span>
            <span className="value-pill">Tema: {temaSelezionato.etichetta}</span>
          </div>

          <button type="submit" className="btn btn-primary">
            <span>Salva configurazione e inizia a studiare</span>
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </button>
        </div>
      </form>
    </section>
  );
}