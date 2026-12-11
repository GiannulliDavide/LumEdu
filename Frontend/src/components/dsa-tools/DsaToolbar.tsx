import { useDsa } from '../../context/DsaContext';

export function DsaToolbar() {
  const {
    tema,
    setTema,
    spaziaturaLettere,
    setSpaziaturaLettere,
    interlinea,
    setInterlinea,
    righelloAttivo,
    setRighelloAttivo,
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
        <label htmlFor="slider-spaziatura" className="dsa-label">
          Spaziatura:
        </label>
        <input
          id="slider-spaziatura"
          type="range"
          className="dsa-slider"
          min="0"
          max="0.14"
          step="0.02"
          value={spaziaturaLettere}
          onChange={(e) => setSpaziaturaLettere(Number(e.target.value))}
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
          min="1.4"
          max="2.2"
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
          className="btn btn-sm btn-outline"
          onClick={fermaLettura}
        >
          Ferma lettura
        </button>
      </div>
    </aside>
  );
}