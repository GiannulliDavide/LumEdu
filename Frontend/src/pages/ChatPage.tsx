import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useDidattica } from '../context/DidatticaContext';
import { TtsTextReader } from '../components/dsa-tools/TtsTextReader';
import { VoiceDictationButton } from '../components/dsa-tools/VoiceDictationButton';
import type { RuoloUtente } from '../types/models';

export function ChatPage() {
  const { ruolo, nomeUtente, istitutoAttivo, figlioAttivo } = useAuth();
  const { stanzeChat, messaggiChat, inviaMessaggioChat, inviaNotifica } = useDidattica();

  const [stanzaSelezionataId, setStanzaSelezionataId] = useState<string>('');
  const [testoMessaggio, setTestoMessaggio] = useState<string>('');

  const istitutoCorrenteId =
    ruolo === 'famiglia' && figlioAttivo
      ? figlioAttivo.istitutoId
      : (istitutoAttivo?.id ?? 'ist-salvemini');

  const classeRiferimento = figlioAttivo?.classe ?? '2A';

  const stanzeFiltrate = stanzeChat.filter((stanza) => {
    if (stanza.istitutoId !== istitutoCorrenteId) return false;
    if (ruolo === 'studente' || ruolo === 'famiglia') {
      return stanza.classe.toUpperCase() === classeRiferimento.toUpperCase();
    }
    return true;
  });

  const stanzeDisponibili = stanzeFiltrate.length > 0 ? stanzeFiltrate : stanzeChat;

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
    if (!stanzaAttiva || !testoMessaggio.trim()) return;

    inviaMessaggioChat(stanzaAttiva.id, nomeUtente, ruolo, testoMessaggio);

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
  };

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <section className="card" style={{ display: 'grid', gap: '14px' }}>
        <div>
          <span className="subject-tag">
            Comunicazione Didattica · {istitutoAttivo?.nome ?? 'LumEdu'}
          </span>
          <h1 className="page-title" style={{ marginTop: '8px', marginBottom: 0 }}>
            Chat di Materia e Classe
          </h1>
          <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>
            Canali separati per disciplina e classe per chiarimenti sulle lezioni, compiti e
            coordinamento scuola-famiglia.
          </p>
        </div>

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
                type="button"
                role="tab"
                aria-selected={attiva}
                className={`btn btn-sm ${attiva ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setStanzaSelezionataId(stanza.id)}
              >
                {stanza.nomeStanza}
              </button>
            );
          })}
        </div>
      </section>

      {stanzaAttiva && (
        <section className="card" style={{ display: 'grid', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              paddingBottom: '10px',
              borderBottom: '1px solid var(--border-color, #cbd5e1)',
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
            role="log"
            aria-live="polite"
            aria-label={`Messaggi nella stanza ${stanzaAttiva.nomeStanza}`}
            style={{ display: 'grid', gap: '12px' }}
          >
            {messaggiStanza.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                Nessun messaggio in questa stanza. Scrivi tu il primo messaggio!
              </p>
            ) : (
              messaggiStanza.map((msg) => {
                const isMioMessaggio = msg.autore === nomeUtente;
                return (
                  <article
                    key={msg.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color, #cbd5e1)',
                      backgroundColor: isMioMessaggio
                        ? 'var(--accent-audio-soft)'
                        : 'transparent',
                      display: 'grid',
                      gap: '8px',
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
              borderTop: '1px solid var(--border-color, #cbd5e1)',
            }}
          >
            <label htmlFor="chat-nuovo-messaggio" className="dsa-label">
              Scrivi oppure detta un messaggio in {stanzaAttiva.nomeStanza}:
            </label>

            <textarea
              id="chat-nuovo-messaggio"
              rows={2}
              value={testoMessaggio}
              onChange={(e) => setTestoMessaggio(e.target.value)}
              placeholder="Scrivi qui la tua domanda o usa il microfono..."
              style={{ padding: '10px 12px', borderRadius: '8px', fontFamily: 'inherit' }}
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
                onTrascrizione={(testoVocale) =>
                  setTestoMessaggio((prev) =>
                    prev.trim() ? `${prev.trim()} ${testoVocale}` : testoVocale
                  )
                }
              />
            </div>
          </form>
        </section>
      )}
    </div>
  );
}