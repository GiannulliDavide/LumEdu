# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

---

## Backend (FastAPI)

Backend Python di **LumEdu**, piattaforma web inclusiva, gamificata e AI-driven a supporto degli studenti con DSA.

### Struttura

```text
Backend/
└── App/
    ├── main.py          # Avvio FastAPI, CORS e controllo stato (/salute)
    ├── database.py      # Connessione SQLAlchemy 2 (SQLite locale / PostgreSQL)
    ├── models.py        # Modelli del database (27 tabelle)
    ├── security.py      # Hash password, token famiglia e JWT
    ├── seed.py          # Dati dimostrativi per lo sviluppo locale
    ├── routers/         # Endpoint REST divisi per dominio
    └── services/        # Controllo ortografico DSA e supporto AI
```

### Avvio in locale

Dalla cartella `Backend/` (con l'ambiente virtuale Python attivo):

```powershell
# Popolamento opzionale con dati demo (solo sviluppo locale)
python -m App.seed

# Avvio del server di sviluppo
uvicorn App.main:app --reload
```

- Documentazione interattiva API (Swagger): `http://127.0.0.1:8000/docs`
- Stato del servizio e del database: `http://127.0.0.1:8000/salute`

### Database (PostgreSQL e fallback locale)

Il Backend è predisposto per **PostgreSQL** tramite SQLAlchemy 2 (`pool_pre_ping` attivo e conversione automatica di eventuali URL `postgres://` in `postgresql://`).

- **Sviluppo locale:** se `DATABASE_URL` non è impostata, viene creato e usato automaticamente `Backend/lumedu.db` (SQLite).
- **Produzione:** con `ENVIRONMENT=production` la variabile `DATABASE_URL` è obbligatoria e il server non si avvia senza un database configurato.

### Variabili d'ambiente

I file `.env` e `*.db` sono esclusi da Git dal `.gitignore`.

| Variabile | Obbligatoria in produzione | Descrizione |
| :--- | :--- | :--- |
| `ENVIRONMENT` | Sì (`production`) | Modalità di avvio (`development` di default). |
| `DATABASE_URL` | Sì | URL PostgreSQL (es. `postgresql://utente:password@host:5432/lumedu`). |
| `SECRET_KEY` | Sì (min. 32 caratteri) | Chiave segreta per firmare i token JWT. |
| `CORS_ORIGINS` | Sì | Origini Frontend consentite, separate da virgola (default in sviluppo: `http://localhost:5173`, `http://127.0.0.1:5173`). |
| `AI_BASE_URL` | No | URL opzionale di un endpoint gratuito compatibile OpenAI (se vuoto resta attivo il motore locale gratuito). |
| `AI_MODEL` | No | Nome del modello per l'endpoint AI opzionale. |
| `AI_API_KEY` | No | Eventuale chiave per l'endpoint AI opzionale. |

### Moduli API principali

- `auth`, `istituti`, `famiglia`, `studenti` — Autenticazione istituzionale, multi-istituto, attivazione famiglia tramite token e preferenze DSA.
- `classi_materiali`, `quiz` — Materie, gruppi classe, archivio materiali/pubblico, quiz, compiti in classe e correzione con tolleranza ortografica DSA.
- `comunicazione_progressi` — Chat didattiche, notifiche, suggerimenti di ripasso, presa visione, progressi/badge, obiettivi cooperativi e report periodico.
- `ai` — Semplificazione lessicale/sintattica dei testi e generazione assistita di bozze di domande quiz.