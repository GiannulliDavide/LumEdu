import type { Istituto } from '../types/models';

export const ISTITUTI_REGISTRATI: Istituto[] = [
  {
    id: 'ist-salvemini',
    nome: 'Liceo Scientifico G. Salvemini',
    citta: 'Bari',
    dominio: 'salvemini.edu.it',
  },
  {
    id: 'ist-panetti',
    nome: 'I.I.S.S. Panetti-Pitagora',
    citta: 'Bari',
    dominio: 'panettipitagora.edu.it',
  },
  {
    id: 'ist-duni',
    nome: 'Liceo Classico E. Duni',
    citta: 'Matera',
    dominio: 'liceoduni.edu.it',
  },
  {
    id: 'ist-fermi',
    nome: 'I.T.I.S. E. Fermi',
    citta: 'Roma',
    dominio: 'fermiroma.edu.it',
  },
  {
    id: 'ist-galilei',
    nome: 'Liceo Scientifico G. Galilei',
    citta: 'Napoli',
    dominio: 'galileinapoli.edu.it',
  },
  {
    id: 'ist-volta',
    nome: 'I.I.S. A. Volta',
    citta: 'Milano',
    dominio: 'volta-milano.edu.it',
  },
];

interface ContattoIstituzionaleSeed {
  email: string;
  nome: string;
  ruolo: 'studente' | 'docente';
  istitutoId: string;
}

const CONTATTI_ISTITUZIONALI_SEED: ContattoIstituzionaleSeed[] = [
  {
    email: 'marco.rossi@salvemini.edu.it',
    nome: 'Marco Rossi',
    ruolo: 'studente',
    istitutoId: 'ist-salvemini',
  },
  {
    email: 'sara.neri@salvemini.edu.it',
    nome: 'Sara Neri',
    ruolo: 'studente',
    istitutoId: 'ist-salvemini',
  },
  {
    email: 'luca.verdi@salvemini.edu.it',
    nome: 'Luca Verdi',
    ruolo: 'studente',
    istitutoId: 'ist-salvemini',
  },
  {
    email: 'giulia.rossi@panettipitagora.edu.it',
    nome: 'Giulia Rossi',
    ruolo: 'studente',
    istitutoId: 'ist-panetti',
  },
  {
    email: 'davide.blu@panettipitagora.edu.it',
    nome: 'Davide Blu',
    ruolo: 'studente',
    istitutoId: 'ist-panetti',
  },
  {
    email: 'elena.bianchi@salvemini.edu.it',
    nome: 'Prof.ssa Elena Bianchi',
    ruolo: 'docente',
    istitutoId: 'ist-salvemini',
  },
  {
    email: 'lorenzo.conti@salvemini.edu.it',
    nome: 'Prof. Lorenzo Conti',
    ruolo: 'docente',
    istitutoId: 'ist-salvemini',
  },
  {
    email: 'giulia.ferri@salvemini.edu.it',
    nome: 'Prof.ssa Giulia Ferri',
    ruolo: 'docente',
    istitutoId: 'ist-salvemini',
  },
  {
    email: 'paolo.nardi@panettipitagora.edu.it',
    nome: 'Prof. Paolo Nardi',
    ruolo: 'docente',
    istitutoId: 'ist-panetti',
  },
  {
    email: 'chiara.greco@liceoduni.edu.it',
    nome: 'Prof.ssa Chiara Greco',
    ruolo: 'docente',
    istitutoId: 'ist-duni',
  },
  {
    email: 'matteo.pellegrini@liceoduni.edu.it',
    nome: 'Prof. Matteo Pellegrini',
    ruolo: 'docente',
    istitutoId: 'ist-duni',
  },
  {
    email: 'laura.santoro@fermiroma.edu.it',
    nome: 'Prof.ssa Laura Santoro',
    ruolo: 'docente',
    istitutoId: 'ist-fermi',
  },
  {
    email: 'elena.moretti@galileinapoli.edu.it',
    nome: 'Prof.ssa Elena Moretti',
    ruolo: 'docente',
    istitutoId: 'ist-galilei',
  },
];

export interface SuggerimentoEmailIstituzionale {
  id: string;
  emailSuggerita: string;
  istituto: Istituto;
  tipo: 'account_registrato' | 'dominio_istituto';
  completaSoloDominio: boolean;
  nomeContatto?: string;
  ruoloContatto?: 'studente' | 'docente';
}

function normalizzaRicerca(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function costruisciPrefissoDaNome(nomeInserito?: string): string {
  if (!nomeInserito) return '';
  const pulito = normalizzaRicerca(nomeInserito)
    .replace(/^(prof\.?ssa|prof\.?)\s+/i, '')
    .replace(/[^a-z0-9\s._-]/g, '')
    .trim()
    .replace(/\s+/g, '.');
  return pulito;
}

export function ottieniIstitutoPerId(istitutoId?: string): Istituto | undefined {
  if (!istitutoId) return undefined;
  return ISTITUTI_REGISTRATI.find((ist) => ist.id === istitutoId);
}

export function ottieniNomeIstituto(istitutoId?: string): string {
  const trovato = ottieniIstitutoPerId(istitutoId);
  if (trovato) return `${trovato.nome} (${trovato.citta})`;
  if (istitutoId === 'ist-esterno') return 'Altro istituto registrato';
  return 'Istituto registrato';
}

export function ottieniIstitutoDaEmail(email: string): Istituto | undefined {
  const pulita = email.trim().toLowerCase();
  const parti = pulita.split('@');
  if (parti.length !== 2 || !parti[0] || !parti[1]) return undefined;
  return ISTITUTI_REGISTRATI.find((ist) => ist.dominio === parti[1]);
}

export function generaIdStudenteDaEmail(email: string): string {
  const emailPulita = email.trim().toLowerCase();
  const match = CONTATTI_ISTITUZIONALI_SEED.find(
    (c) => c.ruolo === 'studente' && c.email.toLowerCase() === emailPulita
  );
  if (match) {
    if (match.email === 'marco.rossi@salvemini.edu.it') return 'stu-marco';
    if (match.email === 'sara.neri@salvemini.edu.it') return 'stu-sara';
    if (match.email === 'luca.verdi@salvemini.edu.it') return 'stu-luca';
    if (match.email === 'giulia.rossi@panettipitagora.edu.it') return 'stu-giulia';
    if (match.email === 'davide.blu@panettipitagora.edu.it') return 'stu-davide';
  }
  const slug = emailPulita.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `stu-${slug || 'utente'}`;
}

export function formattaNomeStudenteDaEmail(email: string): string {
  const emailPulita = email.trim().toLowerCase();
  const match = CONTATTI_ISTITUZIONALI_SEED.find(
    (c) => c.ruolo === 'studente' && c.email.toLowerCase() === emailPulita
  );
  if (match) return match.nome;
  const prefisso = emailPulita.split('@')[0] || '';
  const parole = prefisso
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());
  return parole.length > 0 ? parole.join(' ') : 'Studente';
}

export function trovaContattoStudentePerNome(nome: string): {
  id: string;
  nome: string;
  email: string;
  istitutoId: string;
} | undefined {
  const target = normalizzaRicerca(nome);
  const match = CONTATTI_ISTITUZIONALI_SEED.find(
    (c) => c.ruolo === 'studente' && normalizzaRicerca(c.nome) === target
  );
  if (!match) return undefined;
  return {
    id: generaIdStudenteDaEmail(match.email),
    nome: match.nome,
    email: match.email,
    istitutoId: match.istitutoId,
  };
}

/**
 * Sorgente pronta per essere collegata al backend DB (`GET /api/istituti`).
 * Attualmente restituisce il catalogo degli istituti registrati in piattaforma.
 */
export async function ottieniIstitutiRegistrati(
  signal?: AbortSignal
): Promise<Istituto[]> {
  if (signal?.aborted) {
    throw new DOMException('Richiesta annullata', 'AbortError');
  }
  return ISTITUTI_REGISTRATI;
}

/**
 * Ricerca dinamica asincrona per l'autocompletamento degli indirizzi e-mail istituzionali.
 * Strutturata per essere sostituita con una chiamata API al DB (`GET /api/istituti/suggerimenti?q=...`).
 */
export async function cercaSuggerimentiEmailIstituzionale(params: {
  query: string;
  ruolo?: 'studente' | 'docente';
  nomeInserito?: string;
  signal?: AbortSignal;
}): Promise<SuggerimentoEmailIstituzionale[]> {
  if (params.signal?.aborted) {
    throw new DOMException('Richiesta annullata', 'AbortError');
  }

  const istituti = await ottieniIstitutiRegistrati(params.signal);
  const queryNorm = normalizzaRicerca(params.query);
  const prefissoDaNome = costruisciPrefissoDaNome(params.nomeInserito);
  const mappaIstituti = new Map(istituti.map((i) => [i.id, i]));

  const risultati: SuggerimentoEmailIstituzionale[] = [];
  const emailGiaAggiunte = new Set<string>();

  const aggiungiRisultato = (voce: SuggerimentoEmailIstituzionale) => {
    const chiave = `${voce.tipo}::${voce.emailSuggerita}::${voce.istituto.id}`;
    if (emailGiaAggiunte.has(chiave)) return;
    emailGiaAggiunte.add(chiave);
    risultati.push(voce);
  };

  if (!queryNorm) {
    for (const ist of istituti) {
      const haPrefisso = prefissoDaNome.length > 0;
      aggiungiRisultato({
        id: `dom-${ist.id}`,
        emailSuggerita: haPrefisso
          ? `${prefissoDaNome}@${ist.dominio}`
          : `@${ist.dominio}`,
        istituto: ist,
        tipo: 'dominio_istituto',
        completaSoloDominio: !haPrefisso,
      });
    }
    return risultati;
  }

  const indiceChiocciola = queryNorm.indexOf('@');
  if (indiceChiocciola !== -1) {
    const parteLocaleRaw = queryNorm.slice(0, indiceChiocciola).replace(/\s+/g, '');
    const filtroDominio = queryNorm.slice(indiceChiocciola + 1).trim();

    const istitutiFiltrati = istituti.filter((ist) => {
      if (!filtroDominio) return true;
      return (
        normalizzaRicerca(ist.dominio).includes(filtroDominio) ||
        normalizzaRicerca(ist.nome).includes(filtroDominio) ||
        normalizzaRicerca(ist.citta).includes(filtroDominio)
      );
    });

    for (const contatto of CONTATTI_ISTITUZIONALI_SEED) {
      if (params.ruolo && contatto.ruolo !== params.ruolo) continue;
      const ist = mappaIstituti.get(contatto.istitutoId);
      if (!ist) continue;
      const emailNorm = normalizzaRicerca(contatto.email);
      if (
        emailNorm.includes(queryNorm) ||
        (parteLocaleRaw &&
          emailNorm.startsWith(parteLocaleRaw) &&
          (!filtroDominio || normalizzaRicerca(ist.dominio).includes(filtroDominio)))
      ) {
        aggiungiRisultato({
          id: `acc-${contatto.email}`,
          emailSuggerita: contatto.email,
          istituto: ist,
          tipo: 'account_registrato',
          completaSoloDominio: false,
          nomeContatto: contatto.nome,
          ruoloContatto: contatto.ruolo,
        });
      }
    }

    const parteLocaleEffettiva = parteLocaleRaw || prefissoDaNome;
    for (const ist of istitutiFiltrati) {
      const haPrefisso = parteLocaleEffettiva.length > 0;
      aggiungiRisultato({
        id: `dom-${ist.id}-${parteLocaleEffettiva || 'empty'}`,
        emailSuggerita: haPrefisso
          ? `${parteLocaleEffettiva}@${ist.dominio}`
          : `@${ist.dominio}`,
        istituto: ist,
        tipo: 'dominio_istituto',
        completaSoloDominio: !haPrefisso,
      });
    }

    return risultati;
  }

  for (const contatto of CONTATTI_ISTITUZIONALI_SEED) {
    if (params.ruolo && contatto.ruolo !== params.ruolo) continue;
    const ist = mappaIstituti.get(contatto.istitutoId);
    if (!ist) continue;
    const matchContatto =
      normalizzaRicerca(contatto.email).includes(queryNorm) ||
      normalizzaRicerca(contatto.nome).includes(queryNorm) ||
      normalizzaRicerca(ist.nome).includes(queryNorm) ||
      normalizzaRicerca(ist.citta).includes(queryNorm) ||
      normalizzaRicerca(ist.dominio).includes(queryNorm);

    if (matchContatto) {
      aggiungiRisultato({
        id: `acc-${contatto.email}`,
        emailSuggerita: contatto.email,
        istituto: ist,
        tipo: 'account_registrato',
        completaSoloDominio: false,
        nomeContatto: contatto.nome,
        ruoloContatto: contatto.ruolo,
      });
    }
  }

  const istitutiCorrispondenti = istituti.filter(
    (ist) =>
      normalizzaRicerca(ist.nome).includes(queryNorm) ||
      normalizzaRicerca(ist.citta).includes(queryNorm) ||
      normalizzaRicerca(ist.dominio).includes(queryNorm)
  );

  const parteLocaleValida = queryNorm.replace(/\s+/g, '');
  const sembraUsername = /^[a-z0-9._-]+$/.test(parteLocaleValida);

  if (istitutiCorrispondenti.length > 0) {
    for (const ist of istitutiCorrispondenti) {
      const haPrefisso = prefissoDaNome.length > 0;
      aggiungiRisultato({
        id: `ist-${ist.id}`,
        emailSuggerita: haPrefisso
          ? `${prefissoDaNome}@${ist.dominio}`
          : `@${ist.dominio}`,
        istituto: ist,
        tipo: 'dominio_istituto',
        completaSoloDominio: !haPrefisso,
      });
    }
  }

  if (
    (istitutiCorrispondenti.length === 0 || queryNorm.includes('.')) &&
    sembraUsername
  ) {
    for (const ist of istituti) {
      aggiungiRisultato({
        id: `usr-${parteLocaleValida}-${ist.id}`,
        emailSuggerita: `${parteLocaleValida}@${ist.dominio}`,
        istituto: ist,
        tipo: 'dominio_istituto',
        completaSoloDominio: false,
      });
    }
  }

  return risultati;
}
