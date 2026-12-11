import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useDsa } from '../context/DsaContext';

export interface MessaggioChat {
  id: string;
  autore: string;
  ruolo: 'studente' | 'docente';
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
    <section className="page-section" aria-labelledby="titolo-sez-chat">
      <div className="page-header">
        <h1 id="titolo-sez-chat" className="page-title">
          Chat di Supporto Didattico
        </h1>
      </div>

      <div className="chat-log" role="log" aria-label="Cronologia messaggi">
        {messaggi.map((msg) => {
          const isDocente = msg.ruolo === 'docente';
          return (
            <article
              key={msg.id}
              className={`chat-bubble ${isDocente ? 'docente' : ''}`}
            >
              <div className="chat-meta">
                <strong>
                  {msg.autore} ({isDocente ? 'Docente' : 'Studente'})
                </strong>

                <div className="dsa-group">
                  <span>{msg.orario}</span>
                  <button
                    type="button"
                    className="btn btn-sm btn-audio"
                    onClick={() => ascoltaMessaggio(msg)}
                    aria-label={`Ascolta messaggio di ${msg.autore}`}
                  >
                    Ascolta
                  </button>
                </div>
              </div>
              <p>{msg.testo}</p>
            </article>
          );
        })}
      </div>

      <form
        className="chat-form"
        onSubmit={inviaMessaggio}
        aria-label="Scrivi un messaggio in chat"
      >
        <input
          type="text"
          className="form-input"
          placeholder={`Scrivi come ${nomeUtente}...`}
          value={nuovoTesto}
          onChange={(e) => setNuovoTesto(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          Invia
        </button>
      </form>
    </section>
  );
}