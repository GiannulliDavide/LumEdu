import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDsa } from '../../context/DsaContext';
import type { TemaDsa } from '../../types/models';

const OPZIONI_TEMA: { id: TemaDsa; etichetta: string; coloreAnteprima: string }[] = [
  { id: 'crema', etichetta: 'Crema Caldo', coloreAnteprima: '#fdf6e3' },
  { id: 'azzurro', etichetta: 'Azzurro Tenue', coloreAnteprima: '#eaf4fc' },
  { id: 'grigio', etichetta: 'Grigio Neutro', coloreAnteprima: '#eef1f5' },
];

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

  return (
    <section
      aria-labelledby="titolo-onboarding-dsa"
      style={{
        maxWidth: '720px',
        margin: '32px auto',
        padding: '0 20px',
      }}
    >
      <form
        className="card"
        onSubmit={salvaPreferenzeIniziali}
        style={{ display: 'grid', gap: '20px' }}
      >
        <div>
          <span className="subject-tag">Configurazione Iniziale</span>
          <h1 id="titolo-onboarding-dsa" className="page-title" style={{ marginTop: '10px' }}>
            Benvenuto su LumEdu, {nomeUtente}
          </h1>
          <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)' }}>
            Rispondi a queste 4 brevi domande per adattare automaticamente caratteri, colori e
            strumenti di supporto al tuo stile di studio. Potrai modificarli in ogni momento.
          </p>
        </div>

        <div style={{ display: 'grid', gap: '8px' }}>
          <span id="onboarding-q1" className="dsa-label">
            1. Vuoi attivare la spaziatura ampliata tra lettere e parole per facilitare la lettura?
          </span>
          <div className="form-row-2" role="group" aria-labelledby="onboarding-q1">
            <button
              type="button"
              className={`btn ${difficoltaLettura ? 'btn-primary' : 'btn-outline'}`}
              aria-pressed={difficoltaLettura}
              onClick={() => setDifficoltaLettura(true)}
            >
              Sì, attiva lettura facilitata
            </button>
            <button
              type="button"
              className={`btn ${!difficoltaLettura ? 'btn-primary' : 'btn-outline'}`}
              aria-pressed={!difficoltaLettura}
              onClick={() => setDifficoltaLettura(false)}
            >
              No, mantieni spaziatura standard
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '8px' }}>
          <span id="onboarding-q2" className="dsa-label">
            2. Vuoi visualizzare la linea dei numeri e i blocchi visivi negli esercizi di calcolo?
          </span>
          <div className="form-row-2" role="group" aria-labelledby="onboarding-q2">
            <button
              type="button"
              className={`btn ${difficoltaCalcolo ? 'btn-primary' : 'btn-outline'}`}
              aria-pressed={difficoltaCalcolo}
              onClick={() => setDifficoltaCalcolo(true)}
            >
              Sì, mostra aiuti visivi matematici
            </button>
            <button
              type="button"
              className={`btn ${!difficoltaCalcolo ? 'btn-primary' : 'btn-outline'}`}
              aria-pressed={!difficoltaCalcolo}
              onClick={() => setDifficoltaCalcolo(false)}
            >
              No, nascondi aiuti visivi
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '8px' }}>
          <span id="onboarding-q3" className="dsa-label">
            3. Desideri attivare subito il righello digitale per seguire meglio le righe di testo?
          </span>
          <div className="form-row-2" role="group" aria-labelledby="onboarding-q3">
            <button
              type="button"
              className={`btn ${attivaRighello ? 'btn-primary' : 'btn-outline'}`}
              aria-pressed={attivaRighello}
              onClick={() => setAttivaRighello(true)}
            >
              Sì, attiva righello digitale
            </button>
            <button
              type="button"
              className={`btn ${!attivaRighello ? 'btn-primary' : 'btn-outline'}`}
              aria-pressed={!attivaRighello}
              onClick={() => setAttivaRighello(false)}
            >
              No, lo attiverò al bisogno
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '8px' }}>
          <span id="onboarding-q4" className="dsa-label">
            4. Scegli lo sfondo a basso contrasto più riposante per i tuoi occhi:
          </span>
          <div className="form-row-3" role="group" aria-labelledby="onboarding-q4">
            {OPZIONI_TEMA.map((opzione) => {
              const attivo = temaPreferito === opzione.id;
              return (
                <button
                  key={opzione.id}
                  type="button"
                  className={`btn ${attivo ? 'btn-primary' : 'btn-outline'}`}
                  aria-pressed={attivo}
                  onClick={() => setTemaPreferito(opzione.id)}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '18px',
                      height: '18px',
                      borderRadius: '50%',
                      backgroundColor: opzione.coloreAnteprima,
                      border: attivo
                        ? '2px solid #ffffff'
                        : '1px solid var(--border-input)',
                      flexShrink: 0,
                    }}
                  />
                  <span>{opzione.etichetta}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
          <button type="submit" className="btn btn-primary">
            Salva configurazione e inizia a studiare
          </button>
        </div>
      </form>
    </section>
  );
}