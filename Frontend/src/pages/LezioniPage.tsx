import { useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { ISTITUTI_REGISTRATI, useAuth } from '../context/AuthContext';
import { useDidattica } from '../context/DidatticaContext';
import type { TipoNotifica } from '../context/DidatticaContext';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import type {
  GruppoClasse,
  LivelloVisibilitaMateriale,
  MaterialeDidattico,
} from '../types/models';

type FeedbackDocente = {
  testo: string;
  tipo: 'correct' | 'warning';
};

type FeedbackMessaggio = {
  testo: string;
  tipo: 'correct' | 'wrong';
};

function normalizzaNome(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:!?()«»"’']/g, '')
    .replace(/\s+/g, ' ');
}

function ottieniIniziali(nome: string): string {
  const parti = nome.trim().split(/\s+/).filter(Boolean);
  if (parti.length === 0) return 'LE';
  if (parti.length === 1) return parti[0].slice(0, 2).toUpperCase();
  return `${parti[0][0]}${parti[parti.length - 1][0]}`.toUpperCase();
}

function etichettaTipoNotifica(tipo: TipoNotifica): string {
  switch (tipo) {
    case 'allerta_errori':
      return 'Allerta difficoltà';
    case 'suggerimento_ripasso':
      return 'Suggerimento ripasso';
    case 'traguardo_raggiunto':
      return 'Traguardo';
    case 'nuovo_materiale':
      return 'Nuovo materiale';
    default:
      return 'Comunicazione';
  }
}

function materialeVisibileAStudente(
  mat: MaterialeDidattico,
  gruppiClasse: GruppoClasse[],
  istitutoId: string,
  classe: string,
  nomeStudente: string
): boolean {
  if (mat.isBozza) return false;

  const origine = mat.origine ?? 'docente';
  if (origine === 'archivio_pubblico') {
    return mat.consigliatoDalDocente;
  }

  if (mat.istitutoId !== istitutoId) return false;

  const nomeNorm = normalizzaNome(nomeStudente);
  const classeUpper = classe.trim().toUpperCase();

  if (mat.visibilita === 'singolo_studente') {
    return (
      Boolean(mat.destinatarioSpecifica) &&
      normalizzaNome(mat.destinatarioSpecifica ?? '') === nomeNorm
    );
  }

  if (mat.visibilita === 'singola_classe') {
    if (mat.destinatarioSpecifica?.trim().toUpperCase() !== classeUpper) {
      return false;
    }
  }

  const gruppoCorrispondente = gruppiClasse.find(
    (g) =>
      g.istitutoId === istitutoId &&
      g.nome.trim().toUpperCase() === classeUpper &&
      normalizzaNome(g.materia) === normalizzaNome(mat.materia)
  );

  if (!gruppoCorrispondente) {
    return true;
  }

  return gruppoCorrispondente.studentiAbilitati.some(
    (abilitato) => normalizzaNome(abilitato) === nomeNorm
  );
}

export function LezioniPage() {
  const {
    utente,
    ruolo,
    nomeUtente,
    istitutoAttivo,
    materieAttive,
    figlioAttivo,
    collegaNuovoIstituto,
    collegaFiglioConToken,
  } = useAuth();

  const {
    gruppiClasse,
    materiali,
    storicoTentativi,
    notifiche,
    creaGruppoClasse,
    eliminaGruppoClasse,
    aggiungiStudenteAClasse,
    rimuoviStudenteDaClasse,
    impostaStudenteDsa,
    haObiettivoCooperativo,
    pubblicaMateriale,
    modificaMateriale,
    pubblicaDaArchivioPersonale,
    eliminaMateriale,
    attivaLikeMateriale,
    attivaConsigliatoDocente,
    semplificaTestoConIA,
    estraiParoleChiaveIA,
    applicaSemplificazioneAMateriale,
    generaDomandeDaMaterialeIA,
    ottieniStudentiConAllerta,
    ottieniXpStudente,
    ottieniBadgeStudente,
    ottieniObiettivoClasse,
    inviaNotifica,
    inviaSuggerimentoRipasso,
    confermaPresaVisione,
  } = useDidattica();

  const istitutoCorrenteId = istitutoAttivo?.id ?? 'ist-salvemini';
  const autoreCorrenteId = utente?.id ?? 'doc-1';

  const formMaterialeRef = useRef<HTMLElement | null>(null);
  const tabMieiRef = useRef<HTMLButtonElement | null>(null);
  const tabArchivioRef = useRef<HTMLButtonElement | null>(null);

  // Stati condivisi filtri e lettura
  const [materiaFiltro, setMateriaFiltro] = useState<string>('Tutte');
  const [schedaArchivioPubblico, setSchedaArchivioPubblico] = useState<boolean>(false);
  const [soloConsigliatiDocente, setSoloConsigliatiDocente] = useState<boolean>(false);
  const [versioneOriginalePerId, setVersioneOriginalePerId] = useState<Record<string, boolean>>({});

  // Stati Docente: gruppi classe e secondo istituto
  const [emailNuovoIstituto, setEmailNuovoIstituto] = useState('');
  const [messaggioIstituto, setMessaggioIstituto] = useState<FeedbackMessaggio | null>(null);
  const [nuovaClasseNome, setNuovaClasseNome] = useState('');
  const [nuovaClasseMateria, setNuovaClasseMateria] = useState(materieAttive[0] ?? 'Scienze');
  const [erroreClasse, setErroreClasse] = useState('');
  const [studentePerGruppo, setStudentePerGruppo] = useState<Record<string, string>>({});
  const [dsaNuovoStudentePerGruppo, setDsaNuovoStudentePerGruppo] = useState<
    Record<string, boolean>
  >({});
  const [gruppoInConfermaElimina, setGruppoInConfermaElimina] = useState<string | null>(null);

  // Stati Docente: pubblicazione / modifica materiale + archivio personale + IA
  const [idMaterialeInModifica, setIdMaterialeInModifica] = useState<string | null>(null);
  const [materialeInConfermaElimina, setMaterialeInConfermaElimina] = useState<string | null>(null);
  const [titoloMateriale, setTitoloMateriale] = useState('');
  const [materiaMateriale, setMateriaMateriale] = useState(materieAttive[0] ?? 'Scienze');
  const [contenutoMateriale, setContenutoMateriale] = useState('');
  const [anteprimaSemplificata, setAnteprimaSemplificata] = useState('');
  const [mostraAnteprimaIA, setMostraAnteprimaIA] = useState<boolean>(false);
  const [anteprimaParoleChiave, setAnteprimaParoleChiave] = useState<string[]>([]);
  const [visibilitaMateriale, setVisibilitaMateriale] =
    useState<LivelloVisibilitaMateriale>('tutte_classi_materia');
  const [destinatarioMateriale, setDestinatarioMateriale] = useState('');
  const [condividiInArchivio, setCondividiInArchivio] = useState<boolean>(true);
  const [feedbackDocente, setFeedbackDocente] = useState<FeedbackDocente | null>(null);
  const [erroreFormMateriale, setErroreFormMateriale] = useState('');

  // Stati Docente: suggerimenti di ripasso e comunicazioni famiglia
  const [ripassoStudente, setRipassoStudente] = useState('');
  const [ripassoMateria, setRipassoMateria] = useState(materieAttive[0] ?? 'Scienze');
  const [ripassoMessaggio, setRipassoMessaggio] = useState('');
  const [feedbackRipasso, setFeedbackRipasso] = useState<FeedbackMessaggio | null>(null);

  // Stati Famiglia: associazione token figlio
  const [nuovoTokenFiglio, setNuovoTokenFiglio] = useState('');
  const [feedbackFamiglia, setFeedbackFamiglia] = useState<FeedbackMessaggio | null>(null);

  // Sincronizza i default e azzera modifiche/conferme pendenti al cambio istituto
  const [istitutoPrecedente, setIstitutoPrecedente] = useState(istitutoCorrenteId);
  if (istitutoPrecedente !== istitutoCorrenteId) {
    setIstitutoPrecedente(istitutoCorrenteId);
    const primaMateria = materieAttive[0] ?? 'Scienze';
    setNuovaClasseMateria(primaMateria);
    setIdMaterialeInModifica(null);
    setMaterialeInConfermaElimina(null);
    setGruppoInConfermaElimina(null);
    setTitoloMateriale('');
    setMateriaMateriale(primaMateria);
    setContenutoMateriale('');
    setAnteprimaSemplificata('');
    setMostraAnteprimaIA(false);
    setAnteprimaParoleChiave([]);
    setVisibilitaMateriale('tutte_classi_materia');
    setDestinatarioMateriale('');
    setCondividiInArchivio(true);
    setErroreFormMateriale('');
    setMessaggioIstituto(null);
    setRipassoStudente('');
    setRipassoMateria(primaMateria);
    setRipassoMessaggio('');
    setFeedbackRipasso(null);
    setMateriaFiltro('Tutte');
    setErroreClasse('');
  }

  const etichettaVisibilita = (mat: MaterialeDidattico): string => {
    if (mat.isBozza) {
      return 'Bozza personale';
    }
    if (mat.visibilita === 'tutte_classi_materia') {
      return `Tutte le classi (${mat.materia})`;
    }
    if (mat.visibilita === 'singola_classe') {
      return `Classe ${mat.destinatarioSpecifica?.trim() || '—'}`;
    }
    return `Piano personale: ${mat.destinatarioSpecifica?.trim() || 'Studente'}`;
  };

  // =========================================================================
  // VISTA FAMIGLIA: MONITORAGGIO PROGRESSI, PRESA VISIONE E PIANI
  // =========================================================================
  if (ruolo === 'famiglia') {
    const gestisciAggiuntaFiglio = (evento: FormEvent) => {
      evento.preventDefault();
      setFeedbackFamiglia(null);
      const tokenPulito = nuovoTokenFiglio.trim();
      if (!tokenPulito) {
        setFeedbackFamiglia({
          testo: 'Inserisci un codice token valido prima di confermare.',
          tipo: 'wrong',
        });
        return;
      }
      const esito = collegaFiglioConToken(tokenPulito);
      if (!esito.ok && esito.errore) {
        setFeedbackFamiglia({ testo: esito.errore, tipo: 'wrong' });
        return;
      }
      setNuovoTokenFiglio('');
      setFeedbackFamiglia({
        testo: 'Profilo studente collegato correttamente al tuo account famiglia.',
        tipo: 'correct',
      });
    };

    const formCollegaFiglio = (
      <section className="card" style={{ display: 'grid', gap: '12px' }}>
        <h2 style={{ margin: 0, fontSize: '1.14rem', color: 'var(--text-primary)' }}>
          {figlioAttivo
            ? 'Collega un altro figlio tramite Token'
            : 'Collega il profilo di tuo figlio tramite Token'}
        </h2>
        <form
          onSubmit={gestisciAggiuntaFiglio}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}
        >
          <input
            type="text"
            value={nuovoTokenFiglio}
            onChange={(e) => setNuovoTokenFiglio(e.target.value.toUpperCase())}
            placeholder="Es. LUM2026B"
            className="form-input mono-code"
            aria-label="Codice token studente"
            style={{ flex: '1 1 200px', maxWidth: '300px' }}
          />
          <button type="submit" className="btn btn-primary">
            Associa Studente
          </button>
        </form>
        {feedbackFamiglia && (
          <div
            role={feedbackFamiglia.tipo === 'wrong' ? 'alert' : 'status'}
            aria-live="polite"
            className={`quiz-feedback ${feedbackFamiglia.tipo}`}
            style={{ marginTop: 0, fontWeight: 600 }}
          >
            {feedbackFamiglia.testo}
          </div>
        )}
      </section>
    );

    if (!figlioAttivo) {
      return (
        <div className="page-section">
          <section className="card" style={{ display: 'grid', gap: '8px' }}>
            <div>
              <span className="subject-tag">Area Famiglia · Monitoraggio Condiviso</span>
            </div>
            <h1 className="page-title">Nessuno studente collegato</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
              Associa il codice token fornito dalla scuola per consultare progressi, quiz svolti,
              schede didattiche e comunicazioni.
            </p>
          </section>
          {formCollegaFiglio}
        </div>
      );
    }

    const nomeStudente = figlioAttivo.nome;
    const istitutoIdStudente = figlioAttivo.istitutoId;
    const classeStudente = figlioAttivo.classe;
    const istitutoStudente = ISTITUTI_REGISTRATI.find((i) => i.id === istitutoIdStudente);

    const xpFiglio = ottieniXpStudente(nomeStudente);
    const badgeFiglio = ottieniBadgeStudente(nomeStudente);
    const obiettivoCooperativo = ottieniObiettivoClasse(istitutoIdStudente, classeStudente);

    const tentativiFiglio = storicoTentativi.filter(
      (t) =>
        normalizzaNome(t.studenteNome) === normalizzaNome(nomeStudente) &&
        (!t.istitutoId || t.istitutoId === istitutoIdStudente)
    );

    const materialiFiglio = materiali.filter((mat) =>
      materialeVisibileAStudente(
        mat,
        gruppiClasse,
        istitutoIdStudente,
        classeStudente,
        nomeStudente
      )
    );

    const notificheFiglio = notifiche.filter((n) => {
      const matchRuolo = n.destinatarioRuolo === 'famiglia' || n.destinatarioRuolo === 'tutti';
      if (!matchRuolo) return false;
      if (n.istitutoId && n.istitutoId !== istitutoIdStudente) return false;
      if (!n.studenteRiferimento) return true;
      return normalizzaNome(n.studenteRiferimento) === normalizzaNome(nomeStudente);
    });

    const notificheDaConfermare = notificheFiglio.filter((n) => !n.presaVisioneDataOra).length;

    const percentualeClasse = obiettivoCooperativo
      ? Math.min(
          100,
          Math.round(
            (obiettivoCooperativo.puntiAttuali / obiettivoCooperativo.puntiObiettivo) * 100
          )
        )
      : 0;

    return (
      <div className="page-section">
        <section
          className="card"
          style={{
            display: 'grid',
            gap: '16px',
            backgroundImage:
              'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
          }}
        >
          <div style={{ display: 'grid', gap: '6px' }}>
            <div>
              <span className="subject-tag">Area Famiglia · Monitoraggio Condiviso</span>
            </div>
            <h1 className="page-title">Progressi di {nomeStudente}</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
              Istituto:{' '}
              <strong>
                {istitutoStudente?.nome ?? istitutoAttivo?.nome ?? 'Istituto non specificato'}
              </strong>{' '}
              · Classe: <strong>{classeStudente}</strong>
            </p>
          </div>

          <div className="form-row-2">
            <div
              style={{
                padding: '16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-primary)',
                display: 'grid',
                gap: '8px',
              }}
            >
              <span className="dsa-label">Punteggio Individuale e Badge</span>
              <div
                style={{ fontSize: '1.42rem', fontWeight: 700, color: 'var(--accent-primary-text)' }}
                className="mono-code"
              >
                {xpFiglio} XP accumulati
              </div>
              {badgeFiglio.length === 0 ? (
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  Nessun badge ancora sbloccato.
                </span>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {badgeFiglio.map((badge) => (
                    <span key={badge} className="keyword-pill">
                      {badge}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div
              style={{
                padding: '16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-primary)',
                display: 'grid',
                gap: '8px',
                alignContent: 'start',
              }}
            >
              {obiettivoCooperativo ? (
                <>
                  <span className="dsa-label">{obiettivoCooperativo.titolo}</span>
                  <div
                    style={{ fontWeight: 700, color: 'var(--text-primary)' }}
                    className="mono-code"
                  >
                    {obiettivoCooperativo.puntiAttuali} / {obiettivoCooperativo.puntiObiettivo} XP (
                    {percentualeClasse}%)
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={percentualeClasse}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Avanzamento sfida di classe: ${percentualeClasse}%`}
                    style={{
                      height: '12px',
                      borderRadius: '999px',
                      backgroundColor: 'var(--bg-surface-2)',
                      border: '1px solid var(--border-color)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${percentualeClasse}%`,
                        height: '100%',
                        backgroundColor: 'var(--accent-primary)',
                        transition: 'width 0.25s ease',
                      }}
                    />
                  </div>
                </>
              ) : (
                <>
                  <span className="dsa-label">Percorso Gamification Individuale</span>
                  <span style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                    La sfida cooperativa di gruppo si attiva nelle classi con almeno due studenti
                    con percorso DSA registrato.
                  </span>
                </>
              )}
            </div>
          </div>
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
              Comunicazioni e Presa Visione ({notificheFiglio.length})
            </h2>
            {notificheDaConfermare > 0 && (
              <span className="score-badge">
                {notificheDaConfermare} in attesa di conferma
              </span>
            )}
          </div>

          {notificheFiglio.length === 0 ? (
            <div
              style={{
                padding: '20px 16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px dashed var(--border-strong)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-secondary)',
                textAlign: 'center',
              }}
            >
              Nessuna comunicazione scolastica registrata al momento per {nomeStudente}.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {notificheFiglio.map((notifica) => (
                <article
                  key={notifica.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 'var(--radius-lg)',
                    border: `1px solid ${
                      notifica.presaVisioneDataOra
                        ? 'var(--border-color)'
                        : 'var(--accent-audio)'
                    }`,
                    backgroundColor: notifica.presaVisioneDataOra
                      ? 'var(--bg-primary)'
                      : 'var(--accent-audio-soft)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'grid', gap: '6px', flex: '1 1 260px' }}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        alignItems: 'center',
                      }}
                    >
                      <span className="subject-tag">{etichettaTipoNotifica(notifica.tipo)}</span>
                      {notifica.materia && (
                        <span
                          className="user-badge"
                          style={{
                            padding: '2px 10px',
                            borderRadius: '999px',
                            backgroundColor: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                          }}
                        >
                          {notifica.materia}
                        </span>
                      )}
                    </div>
                    <strong style={{ color: 'var(--text-primary)' }}>{notifica.titolo}</strong>
                    <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--text-primary)' }}>
                      {notifica.messaggio}
                    </p>
                    <span
                      className="mono-code"
                      style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}
                    >
                      Inviata: {notifica.dataOra}
                    </span>
                  </div>

                  <div>
                    {notifica.presaVisioneDataOra ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 12px',
                          borderRadius: '999px',
                          backgroundColor: 'var(--accent-audio-soft)',
                          border: '1px solid var(--accent-audio)',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                          color: 'var(--accent-audio-text)',
                        }}
                      >
                        Presa visione confermata ({notifica.presaVisioneDataOra})
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => confermaPresaVisione(notifica.id)}
                      >
                        Conferma presa visione
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
              Attività e Quiz Svolti ({tentativiFiglio.length})
            </h2>
            <span className="value-pill mono-code">{tentativiFiglio.length}</span>
          </div>

          {tentativiFiglio.length === 0 ? (
            <div
              style={{
                padding: '20px 16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px dashed var(--border-strong)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-secondary)',
                textAlign: 'center',
              }}
            >
              Nessun quiz registrato al momento.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {tentativiFiglio.map((tent) => (
                <div
                  key={tent.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div>
                    <strong style={{ color: 'var(--text-primary)' }}>{tent.materia}</strong> ·{' '}
                    <span>{tent.modalita === 'verifica' ? 'Verifica' : 'Ripasso libero'}</span> ·{' '}
                    <span
                      className="mono-code"
                      style={{ color: 'var(--text-secondary)', fontSize: '0.84rem' }}
                    >
                      {tent.dataOra}
                    </span>
                  </div>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '4px 12px',
                      borderRadius: '999px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      backgroundColor: tent.corretta
                        ? 'var(--accent-audio-soft)'
                        : 'var(--accent-warning-soft)',
                      border: `1px solid ${
                        tent.corretta
                          ? 'var(--accent-audio)'
                          : 'var(--accent-warning-border)'
                      }`,
                      color: tent.corretta
                        ? 'var(--accent-audio-text)'
                        : 'var(--accent-warning-text)',
                    }}
                  >
                    {tent.corretta
                      ? tent.correttaConTolleranza
                        ? 'Corretta (con tolleranza ortografica)'
                        : 'Corretta'
                      : 'Da ripassare'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
              Schede Didattiche e Piani Personalizzati ({materialiFiglio.length})
            </h2>
            <span className="value-pill mono-code">{materialiFiglio.length}</span>
          </div>

          {materialiFiglio.length === 0 ? (
            <div
              style={{
                padding: '20px 16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px dashed var(--border-strong)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-secondary)',
                textAlign: 'center',
              }}
            >
              Nessuna scheda didattica disponibile al momento per {nomeStudente}.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gap: '12px',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
              }}
            >
              {materialiFiglio.map((mat) => (
                <article
                  key={mat.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 'var(--radius-lg)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                    display: 'grid',
                    gap: '8px',
                    alignContent: 'start',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      alignItems: 'center',
                    }}
                  >
                    <span className="subject-tag">{mat.materia}</span>
                    <span
                      className="user-badge"
                      style={{
                        padding: '2px 10px',
                        borderRadius: '999px',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                      }}
                    >
                      {etichettaVisibilita(mat)}
                    </span>
                  </div>
                  <strong style={{ color: 'var(--text-primary)' }}>{mat.titolo}</strong>
                  <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--text-secondary)' }}>
                    {mat.contenutoSemplificato ?? mat.contenuto}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {formCollegaFiglio}
      </div>
    );
  }

  // =========================================================================
  // VISTA DOCENTE: ARCHIVIO PERSONALE, CLASSI, IA E SUGGERIMENTI FAMIGLIA
  // =========================================================================
  if (ruolo === 'docente') {
    const gruppiIstituto = gruppiClasse.filter((g) => g.istitutoId === istitutoCorrenteId);
    const materialiIstituto = materiali.filter((m) => m.istitutoId === istitutoCorrenteId);
    const bozzePersonali = materialiIstituto.filter(
      (m) => Boolean(m.isBozza) && m.autoreId === autoreCorrenteId
    );
    const materialiPubblicatiIstituto = materialiIstituto.filter((m) => !m.isBozza);

    const materieDocenteDisponibili =
      materieAttive.length > 0
        ? materieAttive
        : ['Scienze', 'Matematica', 'Informatica', 'Italiano'];

    const opzioniMaterieForm = Array.from(
      new Set([...materieDocenteDisponibili, ...(materiaMateriale ? [materiaMateriale] : [])])
    );
    const materiaMaterialeEffettiva = idMaterialeInModifica
      ? materiaMateriale
      : materieDocenteDisponibili.includes(materiaMateriale)
        ? materiaMateriale
        : materieDocenteDisponibili[0];

    const opzioniMaterieRipasso = Array.from(
      new Set([...materieDocenteDisponibili, ...(ripassoMateria ? [ripassoMateria] : [])])
    );
    const ripassoMateriaEffettiva = opzioniMaterieRipasso.includes(ripassoMateria)
      ? ripassoMateria
      : materieDocenteDisponibili[0];

    const nomiStudentiIstituto = Array.from(
      new Set(gruppiIstituto.flatMap((g) => g.studentiAbilitati))
    );

    const allerteAttive = ottieniStudentiConAllerta(istitutoCorrenteId);
    const notificheInviateFamiglie = notifiche.filter(
      (n) =>
        n.destinatarioRuolo === 'famiglia' &&
        (n.tipo === 'suggerimento_ripasso' || n.tipo === 'nuovo_materiale') &&
        (!n.istitutoId || n.istitutoId === istitutoCorrenteId)
    );

    const resetFormMateriale = () => {
      setIdMaterialeInModifica(null);
      setTitoloMateriale('');
      setMateriaMateriale(materieDocenteDisponibili[0]);
      setContenutoMateriale('');
      setAnteprimaSemplificata('');
      setMostraAnteprimaIA(false);
      setAnteprimaParoleChiave([]);
      setVisibilitaMateriale('tutte_classi_materia');
      setDestinatarioMateriale('');
      setCondividiInArchivio(true);
      setErroreFormMateriale('');
    };

    const gestisciCollegaIstituto = (evento: FormEvent) => {
      evento.preventDefault();
      setMessaggioIstituto(null);
      const esito = collegaNuovoIstituto(emailNuovoIstituto);
      if (!esito.ok && esito.errore) {
        setMessaggioIstituto({ testo: esito.errore, tipo: 'wrong' });
        return;
      }
      setEmailNuovoIstituto('');
      setMessaggioIstituto({
        testo: 'Nuovo istituto collegato al profilo docente.',
        tipo: 'correct',
      });
    };

    const gestisciCreaClasse = (evento: FormEvent) => {
      evento.preventDefault();
      setErroreClasse('');
      const nomePulito = nuovaClasseNome.trim();
      const materiaPulita = nuovaClasseMateria.trim();

      if (!nomePulito || !materiaPulita) {
        setErroreClasse('Inserisci sia il nome della classe sia la materia.');
        return;
      }

      const esisteGia = gruppiIstituto.some(
        (g) =>
          g.nome.trim().toUpperCase() === nomePulito.toUpperCase() &&
          normalizzaNome(g.materia) === normalizzaNome(materiaPulita)
      );
      if (esisteGia) {
        setErroreClasse(
          `Esiste già un gruppo classe "${nomePulito.toUpperCase()}" per ${materiaPulita} in questo istituto.`
        );
        return;
      }

      creaGruppoClasse(istitutoCorrenteId, nomePulito, materiaPulita);
      setNuovaClasseNome('');
      setFeedbackDocente({
        testo: `Gruppo classe "${nomePulito.toUpperCase()}" (${materiaPulita}) creato con successo.`,
        tipo: 'correct',
      });
    };

    const gestisciAnteprimaIA = () => {
      if (!contenutoMateriale.trim()) return;
      setAnteprimaSemplificata(semplificaTestoConIA(contenutoMateriale));
      setAnteprimaParoleChiave(estraiParoleChiaveIA(contenutoMateriale));
      setMostraAnteprimaIA(true);
    };

    const gestisciSemplificaEsistente = (mat: MaterialeDidattico) => {
      applicaSemplificazioneAMateriale(mat.id);
      if (idMaterialeInModifica === mat.id) {
        setAnteprimaSemplificata(semplificaTestoConIA(mat.contenuto));
        setAnteprimaParoleChiave(estraiParoleChiaveIA(mat.contenuto));
        setMostraAnteprimaIA(true);
      }
      setFeedbackDocente({
        testo: mat.isBozza
          ? `Semplificazione IA applicata alla bozza "${mat.titolo}".`
          : `Semplificazione IA applicata alla scheda "${mat.titolo}".`,
        tipo: 'correct',
      });
    };

    const avviaModificaMateriale = (mat: MaterialeDidattico) => {
      const testoSemplificato = mat.contenutoSemplificato ?? '';
      setIdMaterialeInModifica(mat.id);
      setTitoloMateriale(mat.titolo);
      setMateriaMateriale(mat.materia);
      setContenutoMateriale(mat.contenuto);
      setAnteprimaSemplificata(testoSemplificato);
      setMostraAnteprimaIA(Boolean(testoSemplificato));
      setAnteprimaParoleChiave(mat.paroleChiave);
      setVisibilitaMateriale(mat.visibilita);
      setDestinatarioMateriale(mat.destinatarioSpecifica ?? '');
      setCondividiInArchivio(mat.pubblico);
      setErroreFormMateriale('');
      setFeedbackDocente(null);
      formMaterialeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const salvaSchedaDidattica = (comeBozza: boolean) => {
      setErroreFormMateriale('');
      setFeedbackDocente(null);

      const titoloPulito = titoloMateriale.trim();
      const contenutoPulito = contenutoMateriale.trim();
      const destinatarioPulito = destinatarioMateriale.trim();

      if (!titoloPulito || !contenutoPulito) {
        setErroreFormMateriale('Inserisci sia il titolo sia il testo della scheda didattica.');
        return;
      }

      if (!comeBozza && visibilitaMateriale !== 'tutte_classi_materia' && !destinatarioPulito) {
        setErroreFormMateriale(
          visibilitaMateriale === 'singola_classe'
            ? 'Specifica il nome della classe prima di pubblicare.'
            : 'Specifica nome e cognome dello studente prima di pubblicare.'
        );
        return;
      }

      const paroleChiaveFinali =
        anteprimaParoleChiave.length > 0 ? anteprimaParoleChiave : undefined;
      const semplificatoFinale = anteprimaSemplificata.trim() || undefined;
      const destinatarioFinale =
        visibilitaMateriale === 'tutte_classi_materia' ? undefined : destinatarioPulito;

      if (idMaterialeInModifica) {
        const precedente = materiali.find((m) => m.id === idMaterialeInModifica);
        const eraBozza = Boolean(precedente?.isBozza);

        const giaNotificatoStessoStudente =
          !eraBozza &&
          precedente?.visibilita === 'singolo_studente' &&
          normalizzaNome(precedente.destinatarioSpecifica ?? '') ===
            normalizzaNome(destinatarioPulito);

        modificaMateriale(idMaterialeInModifica, {
          materia: materiaMaterialeEffettiva,
          titolo: titoloPulito,
          contenuto: contenutoPulito,
          contenutoSemplificato: semplificatoFinale,
          paroleChiave: paroleChiaveFinali ?? precedente?.paroleChiave,
          visibilita: visibilitaMateriale,
          destinatarioSpecifica: destinatarioFinale,
          pubblico: comeBozza ? false : condividiInArchivio,
          isBozza: comeBozza,
        });

        if (
          !comeBozza &&
          visibilitaMateriale === 'singolo_studente' &&
          destinatarioPulito &&
          !giaNotificatoStessoStudente
        ) {
          inviaNotifica({
            destinatarioRuolo: 'famiglia',
            istitutoId: precedente?.istitutoId ?? istitutoCorrenteId,
            studenteRiferimento: destinatarioPulito,
            materia: materiaMaterialeEffettiva,
            tipo: 'nuovo_materiale',
            titolo: 'Nuovo piano didattico personalizzato',
            messaggio: `${nomeUtente} ha pubblicato "${titoloPulito}" per ${destinatarioPulito}.`,
          });
        }

        resetFormMateriale();
        setFeedbackDocente({
          testo: comeBozza
            ? 'Modifiche salvate nell’Archivio Personale come bozza privata.'
            : eraBozza
              ? 'Bozza pubblicata con successo.'
              : 'Scheda didattica aggiornata con successo.',
          tipo: 'correct',
        });
        return;
      }

      pubblicaMateriale({
        istitutoId: istitutoCorrenteId,
        autoreId: autoreCorrenteId,
        autoreNome: nomeUtente,
        materia: materiaMaterialeEffettiva,
        titolo: titoloPulito,
        contenuto: contenutoPulito,
        contenutoSemplificato: semplificatoFinale,
        paroleChiave: paroleChiaveFinali,
        visibilita: visibilitaMateriale,
        destinatarioSpecifica: destinatarioFinale,
        pubblico: comeBozza ? false : condividiInArchivio,
        isBozza: comeBozza,
      });

      if (!comeBozza && visibilitaMateriale === 'singolo_studente' && destinatarioPulito) {
        inviaNotifica({
          destinatarioRuolo: 'famiglia',
          istitutoId: istitutoCorrenteId,
          studenteRiferimento: destinatarioPulito,
          materia: materiaMaterialeEffettiva,
          tipo: 'nuovo_materiale',
          titolo: 'Nuovo piano didattico personalizzato',
          messaggio: `${nomeUtente} ha pubblicato "${titoloPulito}" per ${destinatarioPulito}.`,
        });
      }

      resetFormMateriale();
      setFeedbackDocente({
        testo: comeBozza
          ? 'Scheda salvata nell’Archivio Personale come bozza privata.'
          : 'Scheda didattica pubblicata con successo.',
        tipo: 'correct',
      });
    };

    const gestisciPubblicaDaBozza = (mat: MaterialeDidattico) => {
      if (mat.visibilita !== 'tutte_classi_materia' && !mat.destinatarioSpecifica?.trim()) {
        avviaModificaMateriale(mat);
        setErroreFormMateriale('Specifica il destinatario prima di pubblicare questa bozza.');
        return;
      }

      pubblicaDaArchivioPersonale(mat.id);

      if (mat.visibilita === 'singolo_studente' && mat.destinatarioSpecifica?.trim()) {
        inviaNotifica({
          destinatarioRuolo: 'famiglia',
          istitutoId: mat.istitutoId,
          studenteRiferimento: mat.destinatarioSpecifica.trim(),
          materia: mat.materia,
          tipo: 'nuovo_materiale',
          titolo: 'Nuovo piano didattico personalizzato',
          messaggio: `${nomeUtente} ha pubblicato "${mat.titolo}" per ${mat.destinatarioSpecifica.trim()}.`,
        });
      }

      if (idMaterialeInModifica === mat.id) {
        resetFormMateriale();
      }
      setFeedbackDocente({
        testo: `Scheda "${mat.titolo}" pubblicata dall’Archivio Personale.`,
        tipo: 'correct',
      });
    };

    const gestisciEliminaMateriale = (mat: MaterialeDidattico) => {
      eliminaMateriale(mat.id);
      setMaterialeInConfermaElimina(null);
      if (idMaterialeInModifica === mat.id) {
        resetFormMateriale();
      }
      setFeedbackDocente({
        testo: `Scheda "${mat.titolo}" eliminata definitivamente.`,
        tipo: 'correct',
      });
    };

    const gestisciGeneraQuizDaScheda = (materialeId: string, titoloScheda: string) => {
      const creati = generaDomandeDaMaterialeIA(materialeId);
      if (creati.length > 0) {
        setFeedbackDocente({
          testo: `Generate ${creati.length} nuove domande quiz IA dalla scheda "${titoloScheda}".`,
          tipo: 'correct',
        });
      } else {
        setFeedbackDocente({
          testo: `Nessuna nuova domanda generata per "${titoloScheda}" (potrebbero essere già presenti o il testo è troppo breve).`,
          tipo: 'warning',
        });
      }
    };

    const gestisciInvioSuggerimento = (evento: FormEvent) => {
      evento.preventDefault();
      setFeedbackRipasso(null);
      const studentePulito = ripassoStudente.trim();
      const messaggioPulito = ripassoMessaggio.trim();

      if (!studentePulito || !messaggioPulito) {
        setFeedbackRipasso({
          testo: 'Inserisci il nome dello studente e il testo del suggerimento.',
          tipo: 'wrong',
        });
        return;
      }

      inviaSuggerimentoRipasso({
        studenteNome: studentePulito,
        materia: ripassoMateriaEffettiva,
        messaggio: messaggioPulito,
        istitutoId: istitutoCorrenteId,
      });

      setRipassoMessaggio('');
      setFeedbackRipasso({
        testo: `Suggerimento di ripasso inviato alla famiglia di ${studentePulito} (${ripassoMateriaEffettiva}).`,
        tipo: 'correct',
      });
    };

    const inModificaBozza = Boolean(
      idMaterialeInModifica &&
        materiali.find((m) => m.id === idMaterialeInModifica)?.isBozza
    );

    return (
      <div className="page-section">
        <section
          className="card"
          style={{
            display: 'grid',
            gap: '16px',
            backgroundImage:
              'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
          }}
        >
          <div className="page-header" style={{ alignItems: 'flex-start' }}>
            <div style={{ display: 'grid', gap: '6px' }}>
              <div>
                <span className="subject-tag">Area Docente · {istitutoAttivo?.nome}</span>
              </div>
              <h1 className="page-title">Gestione Didattica e Adattamento DSA</h1>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="value-pill mono-code">
                {bozzePersonali.length} bozze
              </span>
              <span className="score-badge mono-code">
                {materialiPubblicatiIstituto.length} pubblicate
              </span>
              <span className="value-pill mono-code">
                {gruppiIstituto.length} classi
              </span>
              {allerteAttive.length > 0 && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '4px 12px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--accent-warning-soft)',
                    border: '1px solid var(--accent-warning-border)',
                    color: 'var(--accent-warning-text)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                >
                  {allerteAttive.length} allerte
                </span>
              )}
            </div>
          </div>

          <form
            onSubmit={gestisciCollegaIstituto}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
              alignItems: 'center',
              padding: '12px 14px',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
            }}
          >
            <label htmlFor="email-secondo-istituto" className="dsa-label">
              Collega un altro istituto:
            </label>
            <input
              id="email-secondo-istituto"
              type="email"
              value={emailNuovoIstituto}
              onChange={(e) => setEmailNuovoIstituto(e.target.value)}
              placeholder="nome@panettipitagora.edu.it"
              className="form-input"
              style={{
                flex: '1 1 240px',
                maxWidth: '340px',
                backgroundColor: 'var(--bg-card)',
              }}
            />
            <button type="submit" className="btn btn-sm btn-outline">
              Collega Istituto
            </button>
            {messaggioIstituto && (
              <span
                role={messaggioIstituto.tipo === 'wrong' ? 'alert' : 'status'}
                aria-live="polite"
                style={{
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  color:
                    messaggioIstituto.tipo === 'wrong'
                      ? 'var(--accent-danger-text)'
                      : 'var(--accent-audio-text)',
                }}
              >
                {messaggioIstituto.testo}
              </span>
            )}
          </form>
        </section>

        <section className="card" style={{ display: 'grid', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
              Allerte Difficoltà e Suggerimenti alla Famiglia
            </h2>
            {allerteAttive.length > 0 && (
              <span className="score-badge">{allerteAttive.length} segnalazioni attive</span>
            )}
          </div>

          {allerteAttive.length > 0 ? (
            <div style={{ display: 'grid', gap: '8px' }}>
              {allerteAttive.map((allerta) => (
                <div
                  key={`${allerta.studenteNome}-${allerta.materia}`}
                  className="quiz-feedback warning"
                  style={{
                    marginTop: 0,
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    borderLeft: '4px solid var(--accent-warning-border)',
                  }}
                >
                  <div>
                    <strong>{allerta.studenteNome}</strong> · {allerta.materia}:{' '}
                    {allerta.erroriConsecutivi} errori consecutivi in verifica.
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      setRipassoStudente(allerta.studenteNome);
                      setRipassoMateria(allerta.materia);
                      setRipassoMessaggio(
                        `Si consiglia un breve ripasso guidato in ${allerta.materia} utilizzando le schede semplificate e la sintesi vocale prima della prossima verifica.`
                      );
                      setFeedbackRipasso(null);
                    }}
                  >
                    Prepara suggerimento
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
              Nessuna allerta attiva per errori consecutivi. Puoi comunque inviare una nota o un
              suggerimento di ripasso personalizzato a una famiglia qui sotto.
            </p>
          )}

          <form
            onSubmit={gestisciInvioSuggerimento}
            style={{
              display: 'grid',
              gap: '12px',
              padding: '14px',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div className="form-row-2">
              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="ripasso-studente" className="dsa-label">
                  Studente destinatario *
                </label>
                <input
                  id="ripasso-studente"
                  type="text"
                  list="studenti-istituto-datalist"
                  required
                  value={ripassoStudente}
                  onChange={(e) => setRipassoStudente(e.target.value)}
                  placeholder="Es. Marco Rossi"
                  className="form-input"
                  style={{ backgroundColor: 'var(--bg-card)' }}
                />
              </div>

              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="ripasso-materia" className="dsa-label">
                  Materia *
                </label>
                <select
                  id="ripasso-materia"
                  value={ripassoMateriaEffettiva}
                  onChange={(e) => setRipassoMateria(e.target.value)}
                  className="form-select"
                  style={{ backgroundColor: 'var(--bg-card)' }}
                >
                  {opzioniMaterieRipasso.map((mat) => (
                    <option key={mat} value={mat}>
                      {mat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '6px' }}>
              <label htmlFor="ripasso-messaggio" className="dsa-label">
                Suggerimento di ripasso / nota per la famiglia *
              </label>
              <textarea
                id="ripasso-messaggio"
                rows={2}
                required
                value={ripassoMessaggio}
                onChange={(e) => setRipassoMessaggio(e.target.value)}
                placeholder="Scrivi l'argomento da ripassare e eventuali strumenti compensativi consigliati..."
                className="form-textarea"
                style={{ minHeight: '78px', backgroundColor: 'var(--bg-card)' }}
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary">
                Invia suggerimento alla famiglia
              </button>
            </div>
          </form>

          {feedbackRipasso && (
            <div
              role={feedbackRipasso.tipo === 'wrong' ? 'alert' : 'status'}
              aria-live="polite"
              className={`quiz-feedback ${feedbackRipasso.tipo}`}
              style={{ marginTop: 0, fontWeight: 600 }}
            >
              {feedbackRipasso.testo}
            </div>
          )}

          {notificheInviateFamiglie.length > 0 && (
            <div
              style={{
                display: 'grid',
                gap: '8px',
                paddingTop: '12px',
                borderTop: '1px solid var(--border-color)',
              }}
            >
              <span className="dsa-label">Stato presa visione comunicazioni famiglia:</span>
              {notificheInviateFamiglie.slice(0, 5).map((notifica) => (
                <div
                  key={notifica.id}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.9rem',
                  }}
                >
                  <div>
                    <strong>{notifica.studenteRiferimento ?? 'Famiglia'}</strong> ·{' '}
                    {notifica.titolo}
                  </div>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '3px 10px',
                      borderRadius: '999px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      backgroundColor: notifica.presaVisioneDataOra
                        ? 'var(--accent-audio-soft)'
                        : 'var(--bg-surface-2)',
                      color: notifica.presaVisioneDataOra
                        ? 'var(--accent-audio-text)'
                        : 'var(--text-secondary)',
                    }}
                  >
                    {notifica.presaVisioneDataOra
                      ? `Presa visione: ${notifica.presaVisioneDataOra}`
                      : 'In attesa di conferma'}
                  </span>
                </div>
              ))}
            </div>
          )}

          <datalist id="studenti-istituto-datalist">
            {nomiStudentiIstituto.map((nome) => (
              <option key={nome} value={nome} />
            ))}
          </datalist>
        </section>

        <section
          ref={formMaterialeRef}
          className="card"
          style={{
            display: 'grid',
            gap: '16px',
            boxShadow: idMaterialeInModifica ? 'var(--shadow-md)' : 'var(--shadow-xs)',
            borderColor: idMaterialeInModifica
              ? 'var(--accent-primary)'
              : 'var(--border-color)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              paddingBottom: '12px',
              borderBottom: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
                {idMaterialeInModifica
                  ? 'Modifica Scheda Didattica'
                  : 'Crea o Pubblica Materiale Didattico (Visibilità a 3 Livelli)'}
              </h2>
              {idMaterialeInModifica && (
                <span className="subject-tag">Modalità modifica</span>
              )}
            </div>
            {idMaterialeInModifica && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={resetFormMateriale}
              >
                Annulla modifica
              </button>
            )}
          </div>

          <form
            onSubmit={(evento) => {
              evento.preventDefault();
              salvaSchedaDidattica(false);
            }}
            style={{ display: 'grid', gap: '14px' }}
          >
            <div className="form-row-2">
              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="doc-titolo-mat" className="dsa-label">
                  Titolo scheda didattica *
                </label>
                <input
                  id="doc-titolo-mat"
                  type="text"
                  required
                  value={titoloMateriale}
                  onChange={(e) => setTitoloMateriale(e.target.value)}
                  placeholder="Es. Le Equazioni di Primo Grado"
                  className="form-input"
                />
              </div>

              <div style={{ display: 'grid', gap: '6px' }}>
                <label htmlFor="doc-materia-mat" className="dsa-label">
                  Materia *
                </label>
                <select
                  id="doc-materia-mat"
                  value={materiaMaterialeEffettiva}
                  onChange={(e) => setMateriaMateriale(e.target.value)}
                  className="form-select"
                >
                  {opzioniMaterieForm.map((mat) => (
                    <option key={mat} value={mat}>
                      {mat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '6px' }}>
              <label htmlFor="doc-contenuto-mat" className="dsa-label">
                Testo della lezione *
              </label>
              <textarea
                id="doc-contenuto-mat"
                required
                rows={4}
                value={contenutoMateriale}
                onChange={(e) => setContenutoMateriale(e.target.value)}
                placeholder="Inserisci il contenuto della lezione da salvare in bozza, semplificare con l'IA o condividere..."
                className="form-textarea"
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-sm btn-audio"
                onClick={gestisciAnteprimaIA}
                disabled={!contenutoMateriale.trim()}
                style={{ borderRadius: '999px', padding: '7px 16px' }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275 1.275L21 12l-5.813-1.912a2 2 0 0 1 1.275-1.275L12 3Z" />
                </svg>
                <span>Genera testo semplificato e parole chiave con IA</span>
              </button>
            </div>

            {mostraAnteprimaIA && (
              <div
                style={{
                  padding: '14px',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--accent-audio-soft)',
                  border: '1px solid var(--accent-audio)',
                  display: 'grid',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <label
                    htmlFor="doc-anteprima-semp"
                    className="dsa-label"
                    style={{ color: 'var(--accent-audio-text)' }}
                  >
                    Versione ad alta leggibilità (modificabile):
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      setAnteprimaSemplificata('');
                      setAnteprimaParoleChiave([]);
                      setMostraAnteprimaIA(false);
                    }}
                  >
                    Rimuovi versione semplificata
                  </button>
                </div>
                <textarea
                  id="doc-anteprima-semp"
                  rows={3}
                  value={anteprimaSemplificata}
                  onChange={(e) => setAnteprimaSemplificata(e.target.value)}
                  placeholder="Scrivi qui la versione semplificata oppure rimuovila..."
                  className="form-textarea"
                  style={{ backgroundColor: 'var(--bg-card)' }}
                />
                {anteprimaParoleChiave.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {anteprimaParoleChiave.map((kw) => (
                      <span key={kw} className="keyword-pill">
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div
              style={{
                padding: '14px',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                display: 'grid',
                gap: '12px',
              }}
            >
              <div className="form-row-2">
                <div style={{ display: 'grid', gap: '6px' }}>
                  <label htmlFor="doc-visibilita-mat" className="dsa-label">
                    Destinatari (Livello di visibilità)
                  </label>
                  <select
                    id="doc-visibilita-mat"
                    value={visibilitaMateriale}
                    onChange={(e) =>
                      setVisibilitaMateriale(e.target.value as LivelloVisibilitaMateriale)
                    }
                    className="form-select"
                    style={{ backgroundColor: 'var(--bg-card)' }}
                  >
                    <option value="tutte_classi_materia">
                      Livello 1: Tutte le mie classi della materia
                    </option>
                    <option value="singola_classe">Livello 2: Singola classe</option>
                    <option value="singolo_studente">
                      Livello 3: Singolo studente (Piano personalizzato)
                    </option>
                  </select>
                </div>

                {visibilitaMateriale !== 'tutte_classi_materia' && (
                  <div style={{ display: 'grid', gap: '6px' }}>
                    <label htmlFor="doc-destinatario-spec" className="dsa-label">
                      {visibilitaMateriale === 'singola_classe'
                        ? 'Nome Classe (es. 2A)'
                        : 'Nome e Cognome Studente (es. Marco Rossi)'}
                    </label>
                    <input
                      id="doc-destinatario-spec"
                      type="text"
                      list={
                        visibilitaMateriale === 'singolo_studente'
                          ? 'studenti-istituto-datalist'
                          : undefined
                      }
                      value={destinatarioMateriale}
                      onChange={(e) => setDestinatarioMateriale(e.target.value)}
                      placeholder={
                        visibilitaMateriale === 'singola_classe' ? '2A' : 'Marco Rossi'
                      }
                      className="form-input"
                      style={{ backgroundColor: 'var(--bg-card)' }}
                    />
                  </div>
                )}
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '10px',
                  minHeight: '44px',
                  cursor: 'pointer',
                  fontSize: '0.93rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={condividiInArchivio}
                  onChange={(e) => setCondividiInArchivio(e.target.checked)}
                  style={{
                    width: '18px',
                    height: '18px',
                    accentColor: 'var(--accent-primary)',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                />
                <span>Condividi anche nell&apos;Archivio Pubblico della scuola</span>
              </label>
            </div>

            {erroreFormMateriale && (
              <div
                role="alert"
                className="quiz-feedback wrong"
                style={{ marginTop: 0, fontWeight: 600 }}
              >
                {erroreFormMateriale}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              <button type="submit" className="btn btn-primary">
                {idMaterialeInModifica
                  ? inModificaBozza
                    ? 'Salva e pubblica'
                    : 'Salva modifiche'
                  : 'Pubblica Scheda Didattica'}
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={() => salvaSchedaDidattica(true)}
              >
                {idMaterialeInModifica
                  ? inModificaBozza
                    ? 'Aggiorna bozza privata'
                    : 'Sposta in Archivio Personale (bozza)'
                  : 'Salva in Archivio Personale (bozza)'}
              </button>
            </div>
          </form>
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
                Archivio Personale — Bozze Private ({bozzePersonali.length})
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                Visibili solo a te finché non decidi di pubblicarle per classe, studente o archivio.
              </p>
            </div>
            <span className="value-pill mono-code">{bozzePersonali.length}</span>
          </div>

          {bozzePersonali.length === 0 ? (
            <div
              style={{
                padding: '20px 16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px dashed var(--border-strong)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-secondary)',
                textAlign: 'center',
              }}
            >
              Nessuna bozza salvata nell&apos;Archivio Personale.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              {bozzePersonali.map((mat) => {
                const isInModifica = idMaterialeInModifica === mat.id;
                return (
                  <article
                    key={mat.id}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-lg)',
                      border: isInModifica
                        ? '2px solid var(--accent-primary)'
                        : '1px dashed var(--border-strong)',
                      backgroundColor: 'var(--bg-subtle)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '8px',
                          alignItems: 'center',
                        }}
                      >
                        <span className="subject-tag">{mat.materia}</span>
                        <span
                          className="user-badge"
                          style={{
                            padding: '2px 10px',
                            borderRadius: '999px',
                            backgroundColor: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                          }}
                        >
                          Bozza privata
                        </span>
                        {mat.destinatarioSpecifica && (
                          <span
                            className="user-badge"
                            style={{
                              padding: '2px 10px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--bg-card)',
                              border: '1px solid var(--border-color)',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                            }}
                          >
                            Destinatario previsto: {mat.destinatarioSpecifica}
                          </span>
                        )}
                      </div>
                      {mat.dataAggiornamento && (
                        <span
                          className="mono-code"
                          style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}
                        >
                          Aggiornata: {mat.dataAggiornamento}
                        </span>
                      )}
                    </div>

                    <h3 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--text-primary)' }}>
                      {mat.titolo}
                    </h3>
                    <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                      {mat.contenutoSemplificato ?? mat.contenuto}
                    </p>

                    {mat.paroleChiave.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {mat.paroleChiave.map((kw) => (
                          <span key={kw} className="keyword-pill">
                            {kw}
                          </span>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '4px' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => gestisciPubblicaDaBozza(mat)}
                      >
                        Pubblica ora
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => avviaModificaMateriale(mat)}
                      >
                        Modifica
                      </button>

                      {!mat.contenutoSemplificato && (
                        <button
                          type="button"
                          className="btn btn-sm btn-audio"
                          onClick={() => gestisciSemplificaEsistente(mat)}
                        >
                          Semplifica con IA
                        </button>
                      )}

                      {materialeInConfermaElimina === mat.id ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => gestisciEliminaMateriale(mat)}
                          >
                            Conferma eliminazione
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => setMaterialeInConfermaElimina(null)}
                          >
                            Annulla
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => setMaterialeInConfermaElimina(mat.id)}
                        >
                          Elimina
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
              Schede Pubblicate nell&apos;Istituto ({materialiPubblicatiIstituto.length})
            </h2>
            <span className="value-pill mono-code">{materialiPubblicatiIstituto.length}</span>
          </div>

          {materialiPubblicatiIstituto.length === 0 ? (
            <div
              style={{
                padding: '20px 16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px dashed var(--border-strong)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-secondary)',
                textAlign: 'center',
              }}
            >
              Nessuna scheda pubblicata per questo istituto.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              {materialiPubblicatiIstituto.map((mat) => {
                const isInModifica = idMaterialeInModifica === mat.id;
                return (
                  <article
                    key={mat.id}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-lg)',
                      border: isInModifica
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-color)',
                      backgroundColor: isInModifica
                        ? 'var(--accent-primary-soft)'
                        : 'var(--bg-primary)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '8px',
                          alignItems: 'center',
                        }}
                      >
                        <span className="subject-tag">{mat.materia}</span>
                        <span
                          className="user-badge"
                          style={{
                            padding: '2px 10px',
                            borderRadius: '999px',
                            backgroundColor: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                          }}
                        >
                          {etichettaVisibilita(mat)}
                        </span>
                        {mat.pubblico && (
                          <span
                            className="user-badge"
                            style={{
                              padding: '2px 10px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--bg-card)',
                              border: '1px solid var(--border-color)',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                            }}
                          >
                            Archivio Pubblico
                          </span>
                        )}
                        {mat.consigliatoDalDocente && (
                          <span className="score-badge">Consigliato dal docente</span>
                        )}
                      </div>
                      <span
                        className="mono-code"
                        style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}
                      >
                        {mat.likes} Like
                        {mat.dataAggiornamento ? ` · ${mat.dataAggiornamento}` : ''}
                      </span>
                    </div>

                    <h3 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--text-primary)' }}>
                      {mat.titolo}
                    </h3>
                    <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                      {mat.contenutoSemplificato ?? mat.contenuto}
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        paddingTop: '8px',
                        borderTop: '1px solid var(--border-color)',
                      }}
                    >
                      {!mat.contenutoSemplificato && (
                        <button
                          type="button"
                          className="btn btn-sm btn-audio"
                          onClick={() => gestisciSemplificaEsistente(mat)}
                        >
                          Semplifica con IA
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => gestisciGeneraQuizDaScheda(mat.id, mat.titolo)}
                      >
                        Genera Quiz IA dalla scheda
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() =>
                          attivaConsigliatoDocente(mat.id, autoreCorrenteId, nomeUtente)
                        }
                      >
                        {mat.consigliatoDalDocente
                          ? 'Rimuovi Consigliato'
                          : 'Segna come Consigliato'}
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => avviaModificaMateriale(mat)}
                      >
                        Modifica
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => {
                          modificaMateriale(mat.id, { isBozza: true, pubblico: false });
                          if (idMaterialeInModifica === mat.id) {
                            setCondividiInArchivio(false);
                          }
                          setFeedbackDocente({
                            testo: `Scheda "${mat.titolo}" spostata nell’Archivio Personale.`,
                            tipo: 'correct',
                          });
                        }}
                      >
                        Sposta in Bozze
                      </button>

                      {materialeInConfermaElimina === mat.id ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => gestisciEliminaMateriale(mat)}
                          >
                            Conferma eliminazione
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => setMaterialeInConfermaElimina(null)}
                          >
                            Annulla
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => setMaterialeInConfermaElimina(mat.id)}
                        >
                          Elimina
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
              Gruppi Classe, Studenti Abilitati e Percorsi DSA ({gruppiIstituto.length})
            </h2>
            <span className="value-pill mono-code">{gruppiIstituto.length}</span>
          </div>

          <form
            onSubmit={gestisciCreaClasse}
            style={{
              display: 'grid',
              gap: '10px',
              padding: '12px 14px',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
              <input
                type="text"
                required
                value={nuovaClasseNome}
                onChange={(e) => {
                  setNuovaClasseNome(e.target.value);
                  if (erroreClasse) setErroreClasse('');
                }}
                placeholder="Classe (es. 3B)"
                aria-label="Nome nuova classe"
                className="form-input"
                style={{
                  flex: '1 1 160px',
                  maxWidth: '220px',
                  backgroundColor: 'var(--bg-card)',
                }}
              />
              <input
                type="text"
                required
                value={nuovaClasseMateria}
                onChange={(e) => {
                  setNuovaClasseMateria(e.target.value);
                  if (erroreClasse) setErroreClasse('');
                }}
                placeholder="Materia (es. Scienze)"
                aria-label="Materia nuova classe"
                className="form-input"
                style={{
                  flex: '1 1 180px',
                  maxWidth: '240px',
                  backgroundColor: 'var(--bg-card)',
                }}
              />
              <button type="submit" className="btn btn-sm btn-primary">
                Crea Gruppo Classe
              </button>
            </div>

            {erroreClasse && (
              <div
                role="alert"
                className="quiz-feedback wrong"
                style={{ marginTop: 0, fontWeight: 600 }}
              >
                {erroreClasse}
              </div>
            )}
          </form>

          <div style={{ display: 'grid', gap: '14px' }}>
            {gruppiIstituto.map((gruppo) => {
              const sfidaAttiva = haObiettivoCooperativo(istitutoCorrenteId, gruppo.nome);
              const studentiDsa = gruppo.studentiDsa ?? [];

              return (
                <div
                  key={gruppo.id}
                  style={{
                    padding: '16px',
                    borderRadius: 'var(--radius-lg)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                    display: 'grid',
                    gap: '12px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        alignItems: 'center',
                      }}
                    >
                      <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                        Classe {gruppo.nome}
                      </strong>
                      <span className="subject-tag">{gruppo.materia}</span>
                      <span
                        className="user-badge"
                        style={{
                          padding: '3px 10px',
                          borderRadius: '999px',
                          backgroundColor: sfidaAttiva
                            ? 'var(--accent-audio-soft)'
                            : 'var(--bg-card)',
                          border: `1px solid ${
                            sfidaAttiva ? 'var(--accent-audio)' : 'var(--border-color)'
                          }`,
                          color: sfidaAttiva
                            ? 'var(--accent-audio-text)'
                            : 'var(--text-secondary)',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                        }}
                      >
                        {sfidaAttiva
                          ? 'Sfida cooperativa attiva (2+ DSA)'
                          : 'Percorso individuale'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {gruppoInConfermaElimina === gruppo.id ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => {
                              eliminaGruppoClasse(gruppo.id);
                              setGruppoInConfermaElimina(null);
                              setFeedbackDocente({
                                testo: `Gruppo classe "${gruppo.nome}" (${gruppo.materia}) eliminato.`,
                                tipo: 'correct',
                              });
                            }}
                          >
                            Conferma eliminazione
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => setGruppoInConfermaElimina(null)}
                          >
                            Annulla
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => setGruppoInConfermaElimina(gruppo.id)}
                        >
                          Elimina classe
                        </button>
                      )}
                    </div>
                  </div>

                  {gruppo.studentiAbilitati.length === 0 ? (
                    <span style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                      Nessuno studente inserito in questo gruppo.
                    </span>
                  ) : (
                    <div style={{ display: 'grid', gap: '8px' }}>
                      {gruppo.studentiAbilitati.map((studente) => {
                        const isStudenteDsa = studentiDsa.some(
                          (dsaNome) => normalizzaNome(dsaNome) === normalizzaNome(studente)
                        );
                        return (
                          <div
                            key={studente}
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '8px',
                              padding: '10px 12px',
                              borderRadius: 'var(--radius-md)',
                              border: '1px solid var(--border-color)',
                              backgroundColor: 'var(--bg-card)',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                gap: '10px',
                              }}
                            >
                              <span className="avatar-circle sm" aria-hidden="true">
                                {ottieniIniziali(studente)}
                              </span>
                              <strong style={{ color: 'var(--text-primary)' }}>{studente}</strong>
                              {isStudenteDsa && <span className="keyword-pill">DSA</span>}
                            </div>

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                              <button
                                type="button"
                                className={`btn btn-sm ${isStudenteDsa ? 'btn-primary' : 'btn-outline'}`}
                                aria-pressed={isStudenteDsa}
                                onClick={() =>
                                  impostaStudenteDsa(gruppo.id, studente, !isStudenteDsa)
                                }
                              >
                                {isStudenteDsa ? 'Rimuovi flag DSA' : 'Segna come DSA'}
                              </button>

                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                onClick={() => rimuoviStudenteDaClasse(gruppo.id, studente)}
                              >
                                Rimuovi
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form
                    onSubmit={(evento) => {
                      evento.preventDefault();
                      const nomeDaAggiungere = (studentePerGruppo[gruppo.id] ?? '').trim();
                      if (!nomeDaAggiungere) return;

                      const giaPresente = gruppo.studentiAbilitati.some(
                        (nome) => normalizzaNome(nome) === normalizzaNome(nomeDaAggiungere)
                      );
                      if (giaPresente) {
                        setFeedbackDocente({
                          testo: `${nomeDaAggiungere} è già presente nella classe ${gruppo.nome}.`,
                          tipo: 'warning',
                        });
                        return;
                      }

                      aggiungiStudenteAClasse(
                        gruppo.id,
                        nomeDaAggiungere,
                        Boolean(dsaNuovoStudentePerGruppo[gruppo.id])
                      );
                      setStudentePerGruppo((prev) => ({ ...prev, [gruppo.id]: '' }));
                      setDsaNuovoStudentePerGruppo((prev) => ({
                        ...prev,
                        [gruppo.id]: false,
                      }));
                      setFeedbackDocente({
                        testo: `${nomeDaAggiungere} abilitato nella classe ${gruppo.nome}.`,
                        tipo: 'correct',
                      });
                    }}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '10px',
                      alignItems: 'center',
                      paddingTop: '8px',
                      borderTop: '1px solid var(--border-color)',
                    }}
                  >
                    <input
                      type="text"
                      value={studentePerGruppo[gruppo.id] ?? ''}
                      onChange={(e) =>
                        setStudentePerGruppo((prev) => ({
                          ...prev,
                          [gruppo.id]: e.target.value,
                        }))
                      }
                      placeholder="Nome studente da abilitare..."
                      aria-label={`Aggiungi studente alla classe ${gruppo.nome}`}
                      className="form-input"
                      style={{
                        flex: '1 1 200px',
                        maxWidth: '280px',
                        backgroundColor: 'var(--bg-card)',
                      }}
                    />

                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        minHeight: '44px',
                        cursor: 'pointer',
                        fontSize: '0.9rem',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(dsaNuovoStudentePerGruppo[gruppo.id])}
                        onChange={(e) =>
                          setDsaNuovoStudentePerGruppo((prev) => ({
                            ...prev,
                            [gruppo.id]: e.target.checked,
                          }))
                        }
                        style={{
                          width: '18px',
                          height: '18px',
                          accentColor: 'var(--accent-primary)',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      />
                      <span>Percorso DSA</span>
                    </label>

                    <button type="submit" className="btn btn-sm btn-outline">
                      Abilita Studente
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        </section>

        {feedbackDocente && (
          <div
            style={{
              position: 'fixed',
              bottom: '20px',
              right: '20px',
              zIndex: 50,
              maxWidth: 'min(440px, calc(100vw - 32px))',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-card)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <div
              role="status"
              aria-live="polite"
              className={`quiz-feedback ${feedbackDocente.tipo}`}
              style={{
                marginTop: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                fontWeight: 600,
              }}
            >
              <span>{feedbackDocente.testo}</span>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                aria-label="Chiudi notifica"
                onClick={() => setFeedbackDocente(null)}
              >
                Chiudi
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VISTA STUDENTE: SCHEDE COMPENSATIVE, TTS SINCRONIZZATO E ARCHIVIO PUBBLICO
  // =========================================================================
  const idUtenteStudente = utente?.id;
  const classeStudente =
    utente?.classe?.trim().toUpperCase() ||
    figlioAttivo?.classe?.trim().toUpperCase() ||
    '2A';

  const cambiaTabArchivio = (vaiAdArchivio: boolean) => {
    if (vaiAdArchivio === schedaArchivioPubblico) return;
    setSchedaArchivioPubblico(vaiAdArchivio);
    setMateriaFiltro('Tutte');
    if (!vaiAdArchivio) {
      setSoloConsigliatiDocente(false);
    }
  };

  const gestisciFrecceTab = (
    evento: KeyboardEvent<HTMLButtonElement>,
    vaiAdArchivio: boolean
  ) => {
    if (evento.key === 'ArrowLeft' || evento.key === 'ArrowRight') {
      evento.preventDefault();
      cambiaTabArchivio(vaiAdArchivio);
      if (vaiAdArchivio) {
        tabArchivioRef.current?.focus();
      } else {
        tabMieiRef.current?.focus();
      }
    }
  };

  const materialiTabCorrente = materiali.filter((mat) => {
    if (mat.isBozza) return false;
    if (schedaArchivioPubblico) {
      return mat.pubblico && mat.istitutoId === istitutoCorrenteId;
    }
    return materialeVisibileAStudente(
      mat,
      gruppiClasse,
      istitutoCorrenteId,
      classeStudente,
      nomeUtente
    );
  });

  const materieDisponibili = Array.from(
    new Set(['Tutte', ...materialiTabCorrente.map((m) => m.materia)])
  );

  const materiaFiltroEffettiva = materieDisponibili.includes(materiaFiltro)
    ? materiaFiltro
    : 'Tutte';

  const materialiDisponibili = materialiTabCorrente
    .filter((mat) => {
      if (schedaArchivioPubblico && soloConsigliatiDocente && !mat.consigliatoDalDocente) {
        return false;
      }
      if (materiaFiltroEffettiva !== 'Tutte' && mat.materia !== materiaFiltroEffettiva) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (!schedaArchivioPubblico) return 0;
      if (a.consigliatoDalDocente !== b.consigliatoDalDocente) {
        return a.consigliatoDalDocente ? -1 : 1;
      }
      if (b.likes !== a.likes) {
        return b.likes - a.likes;
      }
      return a.titolo.localeCompare(b.titolo, 'it');
    });

  return (
    <div className="page-section">
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '16px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
        }}
      >
        <div className="page-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'grid', gap: '6px' }}>
            <div>
              <span className="subject-tag">
                Classe {classeStudente} · {istitutoAttivo?.nome}
              </span>
            </div>
            <h1 className="page-title">
              {schedaArchivioPubblico ? 'Archivio Pubblico Condiviso' : 'Le Mie Lezioni'}
            </h1>
            {schedaArchivioPubblico && (
              <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                Ordinato automaticamente per schede consigliate dal docente e numero di Mi piace.
              </p>
            )}
          </div>

          <div
            className="role-segmented"
            role="tablist"
            aria-label="Sorgente materiali didattici"
            style={{
              gridTemplateColumns: 'repeat(2, 1fr)',
              width: 'min(100%, 360px)',
            }}
          >
            <button
              ref={tabMieiRef}
              type="button"
              role="tab"
              aria-selected={!schedaArchivioPubblico}
              tabIndex={!schedaArchivioPubblico ? 0 : -1}
              className={`role-pill ${!schedaArchivioPubblico ? 'active' : ''}`}
              onClick={() => cambiaTabArchivio(false)}
              onKeyDown={(e) => gestisciFrecceTab(e, true)}
              style={{ fontSize: '0.84rem', padding: '8px 10px' }}
            >
              I miei materiali
            </button>
            <button
              ref={tabArchivioRef}
              type="button"
              role="tab"
              aria-selected={schedaArchivioPubblico}
              tabIndex={schedaArchivioPubblico ? 0 : -1}
              className={`role-pill ${schedaArchivioPubblico ? 'active' : ''}`}
              onClick={() => cambiaTabArchivio(true)}
              onKeyDown={(e) => gestisciFrecceTab(e, false)}
              style={{ fontSize: '0.84rem', padding: '8px 10px' }}
            >
              Archivio Pubblico
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
            role="group"
            aria-label="Filtra per materia"
          >
            {materieDisponibili.map((mat) => (
              <button
                key={mat}
                type="button"
                className={`btn btn-sm ${materiaFiltroEffettiva === mat ? 'btn-primary' : 'btn-outline'}`}
                aria-pressed={materiaFiltroEffettiva === mat}
                onClick={() => setMateriaFiltro(mat)}
                style={{ borderRadius: '999px', padding: '6px 14px' }}
              >
                {mat}
              </button>
            ))}
          </div>

          {schedaArchivioPubblico && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                minHeight: '44px',
                padding: '6px 14px',
                borderRadius: '999px',
                backgroundColor: soloConsigliatiDocente
                  ? 'var(--accent-primary-soft)'
                  : 'var(--bg-primary)',
                border: `1px solid ${
                  soloConsigliatiDocente ? 'var(--accent-primary)' : 'var(--border-color)'
                }`,
                cursor: 'pointer',
                fontSize: '0.88rem',
                fontWeight: 600,
              }}
            >
              <input
                type="checkbox"
                checked={soloConsigliatiDocente}
                onChange={(e) => setSoloConsigliatiDocente(e.target.checked)}
                style={{
                  width: '17px',
                  height: '17px',
                  accentColor: 'var(--accent-primary)',
                  cursor: 'pointer',
                }}
              />
              <span>Solo consigliati dal docente</span>
            </label>
          )}
        </div>
      </section>

      {materialiDisponibili.length === 0 ? (
        <section className="card">
          <div
            style={{
              padding: '24px 16px',
              borderRadius: 'var(--radius-lg)',
              border: '1px dashed var(--border-strong)',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-secondary)',
              textAlign: 'center',
            }}
          >
            Nessuna scheda didattica trovata con i filtri selezionati.
          </div>
        </section>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          {materialiDisponibili.map((mat) => {
            const haVersioneSemplificata = Boolean(mat.contenutoSemplificato);
            const mostraOriginale = Boolean(versioneOriginalePerId[mat.id]);
            const testoAttivo =
              haVersioneSemplificata && !mostraOriginale
                ? (mat.contenutoSemplificato as string)
                : mat.contenuto;
            const piaciutoDaUtente =
              idUtenteStudente && Array.isArray(mat.piaciutiDaUtenti)
                ? mat.piaciutiDaUtenti.includes(idUtenteStudente)
                : mat.piaciutoDaMe;

            return (
              <article
                key={mat.id}
                className="card"
                style={{
                  display: 'grid',
                  gap: '16px',
                  boxShadow: 'var(--shadow-xs)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    paddingBottom: '10px',
                    borderBottom: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      alignItems: 'center',
                    }}
                  >
                    <span className="subject-tag">{mat.materia}</span>
                    {mat.consigliatoDalDocente && (
                      <span className="score-badge">Consigliato dal docente</span>
                    )}
                    <span
                      className="user-badge"
                      style={{
                        padding: '3px 10px',
                        borderRadius: '999px',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                      }}
                    >
                      {etichettaVisibilita(mat)}
                    </span>
                  </div>

                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span className="avatar-circle sm" aria-hidden="true">
                      {ottieniIniziali(mat.autoreNome)}
                    </span>
                    <span
                      style={{
                        fontSize: '0.88rem',
                        color: 'var(--text-secondary)',
                        fontWeight: 600,
                      }}
                    >
                      {mat.autoreNome}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: '1.28rem', color: 'var(--text-primary)' }}>
                    {mat.titolo}
                  </h2>

                  {haVersioneSemplificata && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() =>
                        setVersioneOriginalePerId((prev) => ({
                          ...prev,
                          [mat.id]: !prev[mat.id],
                        }))
                      }
                      style={{ borderRadius: '999px', padding: '6px 14px' }}
                    >
                      {mostraOriginale ? 'Torna al testo semplificato' : 'Mostra testo originale'}
                    </button>
                  )}
                </div>

                <TtsTextReader
                  idSorgente={`lezione-${mat.id}`}
                  testo={testoAttivo}
                  mostraControllo={true}
                  etichettaAscolta="Ascolta lezione"
                />

                {mat.paroleChiave.length > 0 && (
                  <div
                    style={{
                      display: 'grid',
                      gap: '8px',
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-lg)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <span className="dsa-label" style={{ fontSize: '0.86rem' }}>
                      Concetti chiave da ricordare:
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {mat.paroleChiave.map((parola) => (
                        <span key={parola} className="keyword-pill">
                          {parola}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    paddingTop: '10px',
                    borderTop: '1px solid var(--border-color)',
                  }}
                >
                  <button
                    type="button"
                    className={`btn btn-sm ${piaciutoDaUtente ? 'btn-primary' : 'btn-outline'}`}
                    aria-pressed={piaciutoDaUtente}
                    onClick={() => attivaLikeMateriale(mat.id, idUtenteStudente)}
                    style={{ borderRadius: '999px', padding: '6px 16px' }}
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill={piaciutoDaUtente ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                    </svg>
                    <span>
                      {piaciutoDaUtente ? 'Ti piace' : 'Mi piace'} ({mat.likes})
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}