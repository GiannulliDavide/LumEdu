import { useState } from 'react';
import type { FormEvent } from 'react';
import { ISTITUTI_REGISTRATI, useAuth } from '../context/AuthContext';
import { useDidattica } from '../context/DidatticaContext';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import { VoiceDictationButton } from '../components/dsa-tools/VoiceDictationButton';
import type { RuoloUtente } from '../types/models';

function normalizzaNome(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function ChatPage() {
  const { ruolo, nomeUtente, istitutoAttivo, figlioAttivo } = useAuth();
  const {
    gruppiClasse,
    stanzeChat,
    messaggiChat,
    inviaMessaggioChat,
    inviaNotifica,
  } = useDidattica();

  const [stanzaSelezionataId, setStanzaSelezionataId] = useState<string>('');
  const [testoMessaggio, setTestoMessaggio] = useState<string>('');
  const [confermaInvio, setConfermaInvio] = useState<string>('');

  const istitutoCorrenteId =
    ruolo === 'famiglia' && figlioAttivo
      ? figlioAttivo.istitutoId
      : (istitutoAttivo?.id ?? 'ist-salvemini');

  const nomeIstitutoCorrente =
    ISTITUTI_REGISTRATI.find((ist) => ist.id === istitutoCorrenteId)?.nome ??
    istitutoAttivo?.nome ??
    'LumEdu';

  const classeRiferimento = figlioAttivo?.classe ?? '2A';
  const nomeStudenteRiferimento =
    ruolo === 'famiglia' ? (figlioAttivo?.nome ?? 'Marco Rossi') : nomeUtente;

  const stanzeDisponibili = stanzeChat.filter((stanza) => {
    if (stanza.istitutoId !== istitutoCorrenteId) return false;

    if (ruolo === 'studente' || ruolo === 'famiglia') {
      if (stanza.classe.trim().toUpperCase() !== classeRiferimento.trim().toUpperCase()) {
        return false;
      }

      const gruppoCorrispondente = gruppiClasse.find(
        (g) =>
          g.istitutoId === stanza.istitutoId &&
          g.nome.trim().toUpperCase() === stanza.classe.trim().toUpperCase() &&
          normalizzaNome(g.materia) === normalizzaNome(stanza.materia)
      );

      if (!gruppoCorrispondente) {
        return true;
      }

      return gruppoCorrispondente.studentiAbilitati.some(
        (abilitato) => normalizzaNome(abilitato) === normalizzaNome(nomeStudenteRiferimento)
      );
    }

    return true;
  });

  const stanzaAttiva =
    stanzeDisponibili.find((s) => s.id === stanzaSelezionataId) ??
    stanzeDisponibili[0] ??
    null;

  const messaggiStanza = stanzaAttiva
    ? messaggiChat.filter((msg) => msg.stanzaId === stanzaAttiva.id)
    : [];

  const etichettaRuolo = (ruoloMsg: RuoloUtente): string => {
    if (ruoloMsg === 'docente') return 'Docente';
    if (ruoloMsg === 'famiglia') return 'Famiglia';
    return 'Studente';
  };

  const gestisciInvioMessaggio = (evento: FormEvent) => {
    evento.preventDefault();
    const testoPulito = testoMessaggio.trim();
    if (!stanzaAttiva || !testoPulito) return;

    inviaMessaggioChat(stanzaAttiva.id, nomeUtente, ruolo, testoPulito);

    if (ruolo === 'famiglia') {
      inviaNotifica({
        destinatarioRuolo: 'docente',
        studenteRiferimento: figlioAttivo?.nome,
        materia: stanzaAttiva.materia,
        tipo: 'comunicazione',
        titolo: `Nuovo messaggio famiglia in ${stanzaAttiva.materia}`,
        messaggio: `${nomeUtente} ha scritto nella stanza ${stanzaAttiva.nomeStanza}.`,
      });
    }

    setTestoMessaggio('');
    setConfermaInvio(`Messaggio inviato in ${stanzaAttiva.nomeStanza}.`);
  };

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <section className="card" style={{ display: 'grid', gap: '14px' }}>
        <div>
          <span className="subject-tag">
            Comunicazione Didattica · {nomeIstitutoCorrente}
          </span>
          <h1 className="page-title" style={{ marginTop: '8px', marginBottom: 0 }}>
            Chat di Materia e Classe
          </h1>
          <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>
            Canali separati per disciplina e classe per chiarimenti sulle lezioni, compiti e
            coordinamento scuola-famiglia.
          </p>
        </div>

        {stanzeDisponibili.length > 0 && (
          <div
            className="dsa-group"
            style={{ flexWrap: 'wrap' }}
            role="tablist"
            aria-label="Seleziona stanza chat di materia"
          >
            {stanzeDisponibili.map((stanza) => {
              const attiva = stanzaAttiva?.id === stanza.id;
              return (
                <button
                  key={stanza.id}
                  id={`chat-tab-${stanza.id}`}
                  type="button"
                  role="tab"
                  aria-selected={attiva}
                  aria-controls={`chat-panel-${stanza.id}`}
                  className={`btn btn-sm ${attiva ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setStanzaSelezionataId(stanza.id);
                    setConfermaInvio('');
                  }}
                >
                  {stanza.nomeStanza}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {!stanzaAttiva ? (
        <section className="card">
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            {ruolo === 'docente'
              ? 'Nessuna stanza chat attiva per questo istituto. Crea un gruppo classe dalla sezione Lezioni per aprire un nuovo canale.'
              : 'Nessuna stanza chat disponibile al momento per la tua classe o il tuo profilo.'}
          </p>
        </section>
      ) : (
        <section
          id={`chat-panel-${stanzaAttiva.id}`}
          role="tabpanel"
          aria-labelledby={`chat-tab-${stanzaAttiva.id}`}
          className="card"
          style={{ display: 'grid', gap: '16px' }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              paddingBottom: '10px',
              borderBottom: '1px solid var(--border-color)',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{stanzaAttiva.nomeStanza}</h2>
              <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {messaggiStanza.length} messaggi nella discussione
              </span>
            </div>
            <span className="subject-tag">{stanzaAttiva.materia}</span>
          </div>

          <div
            className="chat-log"
            role="log"
            aria-live="polite"
            aria-label={`Messaggi nella stanza ${stanzaAttiva.nomeStanza}`}
            style={{
              padding: 0,
              border: 'none',
              boxShadow: 'none',
              backgroundColor: 'transparent',
            }}
          >
            {messaggiStanza.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                Nessun messaggio in questa stanza. Scrivi tu il primo messaggio!
              </p>
            ) : (
              messaggiStanza.map((msg) => {
                const isMioMessaggio = msg.autore === nomeUtente && msg.ruolo === ruolo;
                const isDocente = msg.ruolo === 'docente';
                return (
                  <article
                    key={msg.id}
                    className={`chat-bubble ${isDocente ? 'docente' : ''}`.trim()}
                    style={
                      isMioMessaggio
                        ? {
                            backgroundColor: 'var(--accent-audio-soft)',
                            borderColor: 'var(--accent-audio)',
                          }
                        : undefined
                    }
                  >
                    <div className="chat-meta">
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                        <strong>{msg.autore}</strong>
                        <span className="user-badge">{etichettaRuolo(msg.ruolo)}</span>
                      </div>
                      <span
                        className="mono-code"
                        style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}
                      >
                        {msg.orario}
                      </span>
                    </div>

                    <TtsTextReader
                      idSorgente={`chat-msg-${msg.id}`}
                      testo={msg.testo}
                      mostraControllo={true}
                      etichettaAscolta="Ascolta messaggio"
                    />
                  </article>
                );
              })
            )}
          </div>

          <form
            onSubmit={gestisciInvioMessaggio}
            style={{
              display: 'grid',
              gap: '10px',
              paddingTop: '12px',
              borderTop: '1px solid var(--border-color)',
            }}
          >
            <label htmlFor="chat-nuovo-messaggio" className="dsa-label">
              Scrivi oppure detta un messaggio in {stanzaAttiva.nomeStanza}:
            </label>

            <textarea
              id="chat-nuovo-messaggio"
              rows={2}
              value={testoMessaggio}
              onChange={(e) => {
                setTestoMessaggio(e.target.value);
                if (confermaInvio) setConfermaInvio('');
              }}
              placeholder="Scrivi qui la tua domanda o usa il microfono..."
              className="form-textarea"
              style={{ minHeight: '76px' }}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!testoMessaggio.trim()}
              >
                Invia messaggio
              </button>

              <VoiceDictationButton
                etichetta="Detta messaggio"
                onTrascrizione={(testoVocale) => {
                  setTestoMessaggio((prev) =>
                    prev.trim() ? `${prev.trim()} ${testoVocale}` : testoVocale
                  );
                  if (confermaInvio) setConfermaInvio('');
                }}
              />
            </div>

            {confermaInvio && (
              <div
                role="status"
                aria-live="polite"
                className="quiz-feedback correct"
                style={{ marginTop: 0, fontWeight: 600 }}
              >
                {confermaInvio}
              </div>
            )}
          </form>
        </section>
      )}
    </div>
  );
}