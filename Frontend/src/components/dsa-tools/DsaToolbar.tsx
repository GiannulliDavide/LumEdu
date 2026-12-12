import { useDsa } from '../../context/DsaContext';

export function DsaToolbar() {
  const {
    tema,
    setTema,
    spaziaturaLettere,
    setSpaziaturaLettere,
    spaziaturaParole,
    setSpaziaturaParole,
    interlinea,
    setInterlinea,
    righelloAttivo,
    setRighelloAttivo,
    supportoNumericoAttivo,
    setSupportoNumericoAttivo,
    fermaLettura,
  } = useDsa();

  return (
    <aside className="dsa-toolbar" aria-label="Strumenti compensativi DSA">
      <div className="dsa-group">
        <span className="dsa-label">Sfondo:</span>
        <button
          type="button"
          className={`dsa-chip ${tema === 'crema' ? 'active' : ''}`}
          aria-pressed={tema === 'crema'}
          onClick={() => setTema('crema')}
        >
          Crema
        </button>
        <button
          type="button"
          className={`dsa-chip ${tema === 'azzurro' ? 'active' : ''}`}
          aria-pressed={tema === 'azzurro'}
          onClick={() => setTema('azzurro')}
        >
          Azzurro
        </button>
        <button
          type="button"
          className={`dsa-chip ${tema === 'grigio' ? 'active' : ''}`}
          aria-pressed={tema === 'grigio'}
          onClick={() => setTema('grigio')}
        >
          Grigio
        </button>
      </div>

      <div className="dsa-group">
        <label htmlFor="slider-spaziatura-lettere" className="dsa-label">
          Lettere:
        </label>
        <input
          id="slider-spaziatura-lettere"
          type="range"
          className="dsa-slider"
          min="0"
          max="0.15"
          step="0.01"
          value={spaziaturaLettere}
          onChange={(e) => setSpaziaturaLettere(Number(e.target.value))}
        />
      </div>

      <div className="dsa-group">
        <label htmlFor="slider-spaziatura-parole" className="dsa-label">
          Parole:
        </label>
        <input
          id="slider-spaziatura-parole"
          type="range"
          className="dsa-slider"
          min="0"
          max="0.3"
          step="0.02"
          value={spaziaturaParole}
          onChange={(e) => setSpaziaturaParole(Number(e.target.value))}
        />
      </div>

      <div className="dsa-group">
        <label htmlFor="slider-interlinea" className="dsa-label">
          Interlinea:
        </label>
        <input
          id="slider-interlinea"
          type="range"
          className="dsa-slider"
          min="1.0"
          max="2.0"
          step="0.1"
          value={interlinea}
          onChange={(e) => setInterlinea(Number(e.target.value))}
        />
      </div>

      <div className="dsa-group">
        <button
          type="button"
          className={`dsa-chip ${righelloAttivo ? 'active' : ''}`}
          aria-pressed={righelloAttivo}
          onClick={() => setRighelloAttivo(!righelloAttivo)}
        >
          Righello: {righelloAttivo ? 'Attivo' : 'Disattivo'}
        </button>

        <button
          type="button"
          className={`dsa-chip ${supportoNumericoAttivo ? 'active' : ''}`}
          aria-pressed={supportoNumericoAttivo}
          onClick={() => setSupportoNumericoAttivo(!supportoNumericoAttivo)}
        >
          Aiuti Calcolo: {supportoNumericoAttivo ? 'Attivi' : 'Disattivi'}
        </button>

        <button
          type="button"
          className="btn btn-sm btn-outline"
          onClick={fermaLettura}
        >
          Ferma lettura
        </button>
      </div>
    </aside>
  );
}