import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';
import { didatticaApi } from '../../services/didatticaApi';
import {
  formattaNomeStudenteDaEmail,
  generaIdStudenteDaEmail,
} from '../../services/istitutiService';
import type { GruppoClasse, PartecipanteClasse } from '../../types/models';

interface StudenteIdoneo {
  id: string;
  nome: string;
  email: string;
  classe: string;
}

interface DocenteCreaClasseViewProps {
  materia: string;
  onClasseCreata?: (gruppo: GruppoClasse) => void;
}

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function DocenteCreaClasseView({
  materia,
  onClasseCreata,
}: DocenteCreaClasseViewProps) {
  const { utente, nomeUtente, istitutoAttivo } = useAuth();
  const { gruppiClasse, creaGruppoClasse } = useDidattica();

  const istitutoId = istitutoAttivo?.id ?? 'ist-salvemini';
  const docenteId = utente?.id ?? 'doc-1';

  const [nomeGruppoClasse, setNomeGruppoClasse] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [partecipanti, setPartecipanti] = useState<PartecipanteClasse[]>([]);
  const [studentiIdonei, setStudentiIdonei] = useState<StudenteIdoneo[]>([]);
  const [caricamentoStudenti, setCaricamentoStudenti] = useState(false);
  const [mostraSuggerimenti, setMostraSuggerimenti] = useState(false);
  const [errorePartecipante, setErrorePartecipante] = useState('');
  const [erroreForm, setErroreForm] = useState('');
  const [confermaCreazione, setConfermaCreazione] = useState<{
    gruppo: GruppoClasse;
    numeroNotificati: number;
  } | null>(null);

  // Carica esclusivamente gli studenti a cui questo docente insegna la materia selezionata
  useEffect(() => {
    let annullato = false;
    setCaricamentoStudenti(true);
    didatticaApi
      .elencoStudentiMateria({ materia, solo_miei_studenti: true })
      .then((lista) => {
        if (annullato) return;
        setStudentiIdonei(
          lista.map((s) => ({
            id: String(s.id),
            nome: s.nome,
            email: s.email.toLowerCase(),
            classe: s.classe,
          }))
        );
      })
      .catch(() => {
        if (!annullato) setStudentiIdonei([]);
      })
      .finally(() => {
        if (!annullato) setCaricamentoStudenti(false);
      });
    return () => {
      annullato = true;
    };
  }, [materia, istitutoId, docenteId]);

  const queryEmailNorm = emailInput.trim().toLowerCase();
  const suggerimenti = studentiIdonei
    .filter((s) => {
      if (partecipanti.some((p) => p.email === s.email)) return false;
      if (!queryEmailNorm) return true;
      return `${s.nome} ${s.email} ${s.classe}`.toLowerCase().includes(queryEmailNorm);
    })
    .slice(0, 8);

  const aggiungiPartecipanteDaEmail = (
    emailDaAggiungere: string,
    nomeEsplicito?: string,
    idEsplicito?: string
  ) => {
    setErrorePartecipante('');
    const pulita = emailDaAggiungere.trim().toLowerCase();
    if (!REGEX_EMAIL.test(pulita)) {
      setErrorePartecipante(
        'Inserisci un indirizzo e-mail istituzionale valido (es. nome.cognome@salvemini.edu.it).'
      );
      return;
    }

    const matchIdoneo = studentiIdonei.find((s) => s.email === pulita);
    if (studentiIdonei.length > 0 && !matchIdoneo) {
      setErrorePartecipante(
        `Puoi aggiungere solo studenti a cui insegni ${materia} in questo istituto.`
      );
      return;
    }

    if (partecipanti.some((p) => p.email === pulita)) {
      setErrorePartecipante('Questo studente è già presente nell’elenco partecipanti.');
      return;
    }

    const nuovo: PartecipanteClasse = {
      id: idEsplicito ?? matchIdoneo?.id ?? generaIdStudenteDaEmail(pulita),
      nome: nomeEsplicito?.trim() || matchIdoneo?.nome || formattaNomeStudenteDaEmail(pulita),
      email: pulita,
    };

    setPartecipanti((prev) => [...prev, nuovo]);
    setEmailInput('');
    setMostraSuggerimenti(false);
  };

  const gestisciCreaClasse = (evento: FormEvent) => {
    evento.preventDefault();
    setErroreForm('');
    setConfermaCreazione(null);

    const nomePulito = nomeGruppoClasse.trim().toUpperCase();
    if (!nomePulito) {
      setErroreForm('Inserisci il nome del gruppo classe (es. 3B).');
      return;
    }

    const esisteGia = gruppiClasse.some(
      (g) =>
        g.istitutoId === istitutoId &&
        g.nome.trim().toUpperCase() === nomePulito &&
        g.materia.trim().toLowerCase() === materia.trim().toLowerCase()
    );
    if (esisteGia) {
      setErroreForm(
        `Esiste già un gruppo classe "${nomePulito}" per ${materia} in ${istitutoAttivo?.nome ?? 'questa scuola'}.`
      );
      return;
    }

    const creato = creaGruppoClasse(istitutoId, nomePulito, materia, {
      docenteId,
      docenteNome: nomeUtente,
      partecipanti,
    });

    if (!creato) {
      setErroreForm('Impossibile creare il gruppo classe. Verifica i dati inseriti.');
      return;
    }

    setConfermaCreazione({
      gruppo: creato,
      numeroNotificati: partecipanti.length,
    });
    setNomeGruppoClasse('');
    setPartecipanti([]);
    setEmailInput('');
  };

  return (
    <div className="page-section">
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '8px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <span className="subject-tag">{materia}</span>
          <span className="value-pill">{istitutoAttivo?.nome ?? 'Istituto attivo'}</span>
        </div>
        <h1 className="page-title">Crea un nuovo gruppo di {materia}</h1>
        <p className="card-meta" style={{ margin: 0 }}>
          Compila il nome del gruppo classe e aggiungi i partecipanti tramite la loro
          e-mail istituzionale. Ogni studente aggiunto riceverà una notifica di inserimento
          nel gruppo classe.
        </p>
      </section>

      <section className="card" style={{ display: 'grid', gap: '18px' }}>
        <form onSubmit={gestisciCreaClasse} style={{ display: 'grid', gap: '16px' }}>
          <div style={{ display: 'grid', gap: '6px', maxWidth: '380px' }}>
            <label htmlFor="doc-nome-gruppo-classe" className="dsa-label">
              Nome del gruppo *
            </label>
            <input
              id="doc-nome-gruppo-classe"
              type="text"
              required
              className="form-input"
              placeholder="Es. 3B oppure 2A-POT"
              value={nomeGruppoClasse}
              onChange={(e) => {
                setNomeGruppoClasse(e.target.value);
                if (erroreForm) setErroreForm('');
              }}
            />
          </div>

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
            <div>
              <strong className="dsa-label" style={{ display: 'block' }}>
                Aggiungi partecipanti tramite e-mail istituzionale
              </strong>
              <span className="card-meta">
                Inserisci manualmente l&apos;e-mail istituzionale dello studente (es.{' '}
                <code>marco.rossi@{istitutoAttivo?.dominio ?? 'salvemini.edu.it'}</code>).
              </span>
            </div>

            <div
              className="autocomplete-wrap"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '10px',
                alignItems: 'flex-start',
              }}
            >
              <div style={{ position: 'relative', flex: '1 1 280px' }}>
                <input
                  type="text"
                  aria-label="E-mail istituzionale partecipante"
                  className="form-input"
                  style={{ backgroundColor: 'var(--bg-card)' }}
                  placeholder={`nome.cognome@${istitutoAttivo?.dominio ?? 'salvemini.edu.it'}`}
                  value={emailInput}
                  onFocus={() => setMostraSuggerimenti(true)}
                  onBlur={() => {
                    window.setTimeout(() => setMostraSuggerimenti(false), 140);
                  }}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    setMostraSuggerimenti(true);
                    if (errorePartecipante) setErrorePartecipante('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      aggiungiPartecipanteDaEmail(emailInput);
                    }
                  }}
                />

                {mostraSuggerimenti && suggerimenti.length > 0 && (
                  <div
                    role="listbox"
                    aria-label={`Studenti di ${materia}`}
                    className="autocomplete-listbox"
                  >
                    {suggerimenti.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        className="autocomplete-option"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() =>
                          aggiungiPartecipanteDaEmail(s.email, s.nome, s.id)
                        }
                      >
                        <span className="autocomplete-option-main">
                          <strong className="autocomplete-email">{s.nome}</strong>
                          <span className="autocomplete-institute">
                            {s.email} {s.classe ? `· Classe ${s.classe}` : ''}
                          </span>
                        </span>
                        <span className="autocomplete-badge">{materia}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="btn btn-outline"
                onClick={() => aggiungiPartecipanteDaEmail(emailInput)}
              >
                + Aggiungi partecipante
              </button>
            </div>

            <div style={{ display: 'grid', gap: '8px' }}>
              <span className="card-meta" style={{ fontWeight: 700 }}>
                Studenti a cui insegni {materia} ({studentiIdonei.length})
              </span>
              {caricamentoStudenti ? (
                <span className="card-meta">Caricamento studenti abilitati...</span>
              ) : studentiIdonei.length === 0 ? (
                <span className="card-meta">
                  Nessuno studente risulta attualmente associato a {materia} per il tuo
                  account in questo istituto.
                </span>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {studentiIdonei.map((s) => {
                    const giaAggiunto = partecipanti.some((p) => p.email === s.email);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`btn btn-sm ${giaAggiunto ? 'btn-primary' : 'btn-outline'}`}
                        aria-pressed={giaAggiunto}
                        onClick={() => {
                          if (giaAggiunto) {
                            setPartecipanti((prev) =>
                              prev.filter((item) => item.email !== s.email)
                            );
                          } else {
                            aggiungiPartecipanteDaEmail(s.email, s.nome, s.id);
                          }
                        }}
                      >
                        {giaAggiunto ? '✓ ' : '+ '}
                        {s.nome} {s.classe ? `(${s.classe})` : ''}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {errorePartecipante && (
              <div role="alert" className="quiz-feedback wrong" style={{ marginTop: 0 }}>
                {errorePartecipante}
              </div>
            )}

            <div style={{ display: 'grid', gap: '8px' }}>
              <span className="card-meta" style={{ fontWeight: 700 }}>
                Partecipanti da aggiungere ({partecipanti.length})
              </span>

              {partecipanti.length === 0 ? (
                <div className="empty-bento" style={{ padding: '14px' }}>
                  Nessun partecipante ancora aggiunto. Puoi aggiungerli ora via e-mail
                  istituzionale o anche in seguito nella sezione della classe.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '6px' }}>
                  {partecipanti.map((part) => (
                    <div
                      key={part.email}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <div>
                        <strong>{part.nome}</strong>{' '}
                        <span className="card-meta">({part.email})</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() =>
                          setPartecipanti((prev) =>
                            prev.filter((item) => item.email !== part.email)
                          )
                        }
                      >
                        Rimuovi
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {erroreForm && (
            <div role="alert" className="quiz-feedback wrong" style={{ marginTop: 0 }}>
              {erroreForm}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <button type="submit" className="btn btn-primary">
              Crea gruppo
            </button>
          </div>
        </form>

        {confermaCreazione && (
          <div
            role="status"
            className="quiz-feedback correct"
            style={{ marginTop: 0, display: 'grid', gap: '10px' }}
          >
            <div>
              <strong>
                Gruppo classe {confermaCreazione.gruppo.nome} ({confermaCreazione.gruppo.materia})
                creato con successo!
              </strong>{' '}
              {confermaCreazione.numeroNotificati > 0
                ? `Inviata notifica automatica a ${confermaCreazione.numeroNotificati} ${
                    confermaCreazione.numeroNotificati === 1 ? 'studente' : 'studenti'
                  }.`
                : 'Puoi ora aggiungere partecipanti e caricare materiali, quiz e messaggi.'}
            </div>

            {onClasseCreata && (
              <div>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => onClasseCreata(confermaCreazione.gruppo)}
                >
                  Apri gruppo {confermaCreazione.gruppo.nome} →
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
