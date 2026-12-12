import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDsa } from '../../context/DsaContext';
import type { TemaDsa } from '../../types/models';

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
      <form className="card" onSubmit={salvaPreferenzeIniziali} style={{ display: 'grid', gap: '20px' }}>
        <div>
          <span className="subject-tag">Configurazione Iniziale · RF-16</span>
          <h1 id="titolo-onboarding-dsa" className="page-title" style={{ marginTop: '10px' }}>
            Benvenuto su LumEdu, {nomeUtente}
          </h1>
          <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)' }}>
            Rispondi a queste 4 brevi domande per adattare automaticamente caratteri, colori e
            strumenti di supporto al tuo stile di studio. Potrai modificarli in ogni momento.
          </p>
        </div>

        <div style={{ display: 'grid', gap: '8px' }}>
          <span className="dsa-label">
            1. Vuoi attivare la spaziatura ampliata tra lettere e parole per facilitare la lettura?
          </span>
          <div className="form-row-2" role="group" aria-label="Preferenza spaziatura lettura">
            <button
              type="button"
              className={`role-card ${difficoltaLettura ? 'active' : ''}`}
              aria-pressed={difficoltaLettura}
              onClick={() => setDifficoltaLettura(true)}
            >
              Sì, attiva lettura facilitata
            </button>
            <button
              type="button"
              className={`role-card ${!difficoltaLettura ? 'active' : ''}`}
              aria-pressed={!difficoltaLettura}
              onClick={() => setDifficoltaLettura(false)}
            >
              No, mantieni spaziatura standard
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '8px' }}>
          <span className="dsa-label">
            2. Vuoi visualizzare la linea dei numeri e i blocchi visivi negli esercizi di calcolo?
          </span>
          <div className="form-row-2" role="group" aria-label="Preferenza supporto calcolo">
            <button
              type="button"
              className={`role-card ${difficoltaCalcolo ? 'active' : ''}`}
              aria-pressed={difficoltaCalcolo}
              onClick={() => setDifficoltaCalcolo(true)}
            >
              Sì, mostra aiuti visivi matematici
            </button>
            <button
              type="button"
              className={`role-card ${!difficoltaCalcolo ? 'active' : ''}`}
              aria-pressed={!difficoltaCalcolo}
              onClick={() => setDifficoltaCalcolo(false)}
            >
              No, nascondi aiuti visivi
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '8px' }}>
          <span className="dsa-label">
            3. Desideri attivare subito il righello digitale per seguire meglio le righe di testo?
          </span>
          <div className="form-row-2" role="group" aria-label="Preferenza righello di lettura">
            <button
              type="button"
              className={`role-card ${attivaRighello ? 'active' : ''}`}
              aria-pressed={attivaRighello}
              onClick={() => setAttivaRighello(true)}
            >
              Sì, attiva righello digitale
            </button>
            <button
              type="button"
              className={`role-card ${!attivaRighello ? 'active' : ''}`}
              aria-pressed={!attivaRighello}
              onClick={() => setAttivaRighello(false)}
            >
              No, lo attiverò al bisogno
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '8px' }}>
          <span className="dsa-label">
            4. Scegli lo sfondo a basso contrasto più riposante per i tuoi occhi:
          </span>
          <div className="role-selector-grid" role="group" aria-label="Scelta tema cromatico iniziale">
            <button
              type="button"
              className={`role-card ${temaPreferito === 'crema' ? 'active' : ''}`}
              aria-pressed={temaPreferito === 'crema'}
              onClick={() => setTemaPreferito('crema')}
            >
              Crema Caldo
            </button>
            <button
              type="button"
              className={`role-card ${temaPreferito === 'azzurro' ? 'active' : ''}`}
              aria-pressed={temaPreferito === 'azzurro'}
              onClick={() => setTemaPreferito('azzurro')}
            >
              Azzurro Tenue
            </button>
            <button
              type="button"
              className={`role-card ${temaPreferito === 'grigio' ? 'active' : ''}`}
              aria-pressed={temaPreferito === 'grigio'}
              onClick={() => setTemaPreferito('grigio')}
            >
              Grigio Neutro
            </button>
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