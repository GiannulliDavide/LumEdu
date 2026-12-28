import { authService, mapIstitutoApi } from './authService';
import type { Istituto } from '../types/models';

export interface SuggerimentoEmailIstituzionale {
  id: string;
  emailSuggerita: string;
  istituto: Istituto;
  tipo: 'account_registrato' | 'dominio_istituto';
  completaSoloDominio: boolean;
  nomeContatto?: string;
  ruoloContatto?: 'studente' | 'docente';
}

let cacheIstituti: Istituto[] = [];

export function ottieniCacheIstituti(): Istituto[] {
  return cacheIstituti;
}

export function ottieniIstitutoPerId(istitutoId?: string): Istituto | undefined {
  if (!istitutoId) return undefined;
  return cacheIstituti.find((ist) => ist.id === istitutoId);
}

export function ottieniNomeIstituto(istitutoId?: string): string {
  const trovato = ottieniIstitutoPerId(istitutoId);
  if (trovato) return `${trovato.nome} (${trovato.citta})`;
  return 'Istituto registrato';
}

export function ottieniIstitutoDaEmail(email: string): Istituto | undefined {
  const pulita = email.trim().toLowerCase();
  const parti = pulita.split('@');
  if (parti.length !== 2 || !parti[0] || !parti[1]) return undefined;
  return cacheIstituti.find((ist) => ist.dominio === parti[1]);
}

export function generaIdStudenteDaEmail(email: string): string {
  const emailPulita = email.trim().toLowerCase();
  const slug = emailPulita.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `stu-${slug || 'utente'}`;
}

export function formattaNomeStudenteDaEmail(email: string): string {
  const emailPulita = email.trim().toLowerCase();
  const prefisso = emailPulita.split('@')[0] || '';
  const parole = prefisso
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());
  return parole.length > 0 ? parole.join(' ') : 'Studente';
}

export interface ContattoStudenteLocale {
  id: string;
  nome: string;
  email: string;
}

export function trovaContattoStudentePerNome(_nome: string): ContattoStudenteLocale | undefined {
  return undefined;
}

/**
 * Carica gli istituti registrati dal database (`GET /auth/istituti`).
 */
export async function ottieniIstitutiRegistrati(
  signal?: AbortSignal
): Promise<Istituto[]> {
  try {
    const lista = await authService.elencoIstituti(signal);
    const mappati = lista.map(mapIstitutoApi);
    cacheIstituti = mappati;
    return mappati;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return cacheIstituti;
  }
}

/**
 * Ricerca dinamica dal database per l'autocompletamento delle e-mail istituzionali
 * (`GET /auth/contatti/suggerimenti` e `GET /auth/istituti/suggerimenti`).
 */
export async function cercaSuggerimentiEmailIstituzionale(params: {
  query: string;
  ruolo?: 'studente' | 'docente';
  nomeInserito?: string;
  signal?: AbortSignal;
}): Promise<SuggerimentoEmailIstituzionale[]> {
  const q = params.query.trim();
  const risultati: SuggerimentoEmailIstituzionale[] = [];
  const visti = new Set<string>();

  const aggiungi = (voce: SuggerimentoEmailIstituzionale) => {
    const key = `${voce.tipo}::${voce.emailSuggerita}::${voce.istituto.id}`;
    if (visti.has(key)) return;
    visti.add(key);
    risultati.push(voce);
  };

  try {
    const [contatti, istitutiRaw] = await Promise.all([
      authService.suggerimentiContatti(q, params.ruolo, params.signal),
      authService.suggerimentiIstituti(q, params.signal),
    ]);

    const istituti = istitutiRaw.map(mapIstitutoApi);
    if (istituti.length > 0) {
      const mappa = new Map(cacheIstituti.map((i) => [i.id, i]));
      for (const ist of istituti) mappa.set(ist.id, ist);
      cacheIstituti = Array.from(mappa.values());
    }

    for (const c of contatti) {
      aggiungi({
        id: `acc-${c.email}`,
        emailSuggerita: c.email,
        istituto: mapIstitutoApi(c.istituto),
        tipo: 'account_registrato',
        completaSoloDominio: false,
        nomeContatto: c.nome,
        ruoloContatto: c.ruolo,
      });
    }

    const prefissoLocale = q.includes('@') ? q.split('@')[0].trim() : '';
    for (const ist of istituti) {
      const haPrefisso = prefissoLocale.length > 0;
      aggiungi({
        id: `dom-${ist.id}-${prefissoLocale || 'empty'}`,
        emailSuggerita: haPrefisso
          ? `${prefissoLocale}@${ist.dominio}`
          : `@${ist.dominio}`,
        istituto: ist,
        tipo: 'dominio_istituto',
        completaSoloDominio: !haPrefisso,
      });
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
  }

  return risultati;
}
