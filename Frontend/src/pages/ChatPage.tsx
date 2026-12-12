import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useDsa } from '../context/DsaContext';
import type { RuoloUtente } from '../types/models';

export interface MessaggioChat {
  id: string;
  autore: string;
  ruolo: RuoloUtente;
  testo: string;
  orario: string;
}

const messaggiIniziali: MessaggioChat[] = [
  {
    id: 'msg-1',
    autore: 'Prof.ssa Elena Bianchi',
    ruolo: 'docente',
    testo: 'Ciao! Se hai dubbi sulla lezione di Scienze o sulle frazioni, scrivimi pure qui.',
    orario: '10:15',
  },
  {
    id: 'msg-2',
    autore: 'Marco Rossi',
    ruolo: 'studente',
    testo: 'Grazie professoressa! Ho riletto la scheda sulla fotosintesi con il righello ed è tutto chiaro.',
    orario: '10:18',
  },
];

export function ChatPage() {
  const { ruolo, nomeUtente } = useAuth();
  const { leggiTesto } = useDsa();
  const [messaggi, setMessaggi] = useState<MessaggioChat[]>(messaggiIniziali);
  const [nuovoTesto, setNuovoTesto] = useState('');

  const inviaMessaggio = (evento: FormEvent) => {
    evento.preventDefault();
    if (!nuovoTesto.trim()) return;

    const orarioCorrente = new Date().toLocaleTimeString('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const nuovoMessaggio: MessaggioChat = {
      id: `msg-${Date.now()}`,
      autore: nomeUtente,
      ruolo,
      testo: nuovoTesto.trim(),
      orario: orarioCorrente,
    };

    setMessaggi([...messaggi, nuovoMessaggio]);
    setNuovoTesto('');
  };

  const ascoltaMessaggio = (msg: MessaggioChat) => {
    leggiTesto(`${msg.autore} scrive: ${msg.testo}`);
  };

  return (
    <section aria-labelledby="titolo-sez-chat" style={{ display: 'grid', gap: '20px' }}>
      <h1 id="titolo-sez-chat" style={{ margin: 0, fontSize: '1.6rem' }}>
        Chat di Supporto Didattico
      </h1>

      <div
        role="log"
        aria-label="Cronologia messaggi"
        style={{
          backgroundColor: 'var(--bg-card, #ffffff)',
          border: '1px solid var(--border-color, #cbd5e1)',
          borderRadius: '12px',
          padding: '20px',
          display: 'grid',
          gap: '14px',
          letterSpacing: 'var(--dsa-letter-spacing, 0.04em)',
          lineHeight: 'var(--dsa-line-height, 1.6)',
        }}
      >
        {messaggi.map((msg) => {
          const isDocente = msg.ruolo === 'docente';
          const etichettaRuolo =
            msg.ruolo === 'docente'
              ? 'Docente'
              : msg.ruolo === 'famiglia'
                ? 'Famiglia'
                : 'Studente';

          return (
            <article
              key={msg.id}
              style={{
                padding: '14px 16px',
                borderRadius: '10px',
                border: isDocente ? '1px solid #2563eb' : '1px solid #94a3b8',
                backgroundColor: isDocente ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '6px',
                  fontSize: '0.85rem',
                }}
              >
                <strong>
                  {msg.autore} ({etichettaRuolo})
                </strong>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ opacity: 0.75 }}>{msg.orario}</span>
                  <button
                    type="button"
                    onClick={() => ascoltaMessaggio(msg)}
                    aria-label={`Ascolta messaggio di ${msg.autore}`}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: '1px solid #059669',
                      backgroundColor: '#059669',
                      color: '#ffffff',
                      fontWeight: 600,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    Ascolta
                  </button>
                </div>
              </div>
              <p style={{ margin: 0 }}>{msg.testo}</p>
            </article>
          );
        })}
      </div>

      <form
        onSubmit={inviaMessaggio}
        aria-label="Scrivi un messaggio in chat"
        style={{ display: 'flex', gap: '10px' }}
      >
        <input
          type="text"
          placeholder={`Scrivi come ${nomeUtente}...`}
          value={nuovoTesto}
          onChange={(e) => setNuovoTesto(e.target.value)}
          style={{
            flex: 1,
            padding: '10px 14px',
            borderRadius: '8px',
            border: '1px solid #94a3b8',
            fontFamily: 'inherit',
          }}
        />
        <button
          type="submit"
          style={{
            padding: '10px 18px',
            borderRadius: '8px',
            border: 'none',
            backgroundColor: '#2563eb',
            color: '#ffffff',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Invia
        </button>
      </form>
    </section>
  );
}