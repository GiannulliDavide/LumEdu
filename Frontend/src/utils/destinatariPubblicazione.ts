import type { GruppoClasse, LivelloVisibilitaMateriale } from '../types/models';
import { generaIdStudenteDaEmail } from '../services/istitutiService';

export interface ValoreDestinatariPubblicazione {
  visibilita: LivelloVisibilitaMateriale;
  classeSingola: string;
  classiMultiple: string[];
  studentiSelezionati: string[];
  condividiArchivioPubblico: boolean;
}

function normalizza(valore: string): string {
  return valore.trim().toLowerCase();
}

export function creaDestinatariIniziali(
  gruppiMateria: GruppoClasse[],
  options?: {
    classePredefinita?: string;
    condividiArchivio?: boolean;
  }
): ValoreDestinatariPubblicazione {
  const primaClasse =
    options?.classePredefinita ?? gruppiMateria[0]?.nome ?? '';
  return {
    visibilita: 'singola_classe',
    classeSingola: primaClasse,
    classiMultiple: primaClasse ? [primaClasse] : [],
    studentiSelezionati: [],
    condividiArchivioPubblico: options?.condividiArchivio ?? true,
  };
}

export function risolviClasseSingola(
  classeSingola: string,
  gruppiMateria: GruppoClasse[]
): string {
  const classiDisponibili = Array.from(
    new Set(gruppiMateria.map((g) => g.nome.trim().toUpperCase()).filter(Boolean))
  );
  const pulita = classeSingola.trim().toUpperCase();
  if (pulita && classiDisponibili.includes(pulita)) return pulita;
  return classiDisponibili[0] ?? pulita;
}

export function validaDestinatariPubblicazione(
  valore: ValoreDestinatariPubblicazione,
  gruppiMateria: GruppoClasse[] = []
): string | null {
  if (valore.visibilita === 'singola_classe') {
    const classeEff =
      gruppiMateria.length > 0
        ? risolviClasseSingola(valore.classeSingola, gruppiMateria)
        : valore.classeSingola.trim();
    if (!classeEff) {
      return 'Seleziona o crea prima una classe destinataria.';
    }
  }
  if (valore.visibilita === 'piu_classi' && valore.classiMultiple.length === 0) {
    return 'Seleziona almeno una classe prima di pubblicare.';
  }
  if (
    (valore.visibilita === 'alunni_specifici' ||
      valore.visibilita === 'singolo_studente') &&
    valore.studentiSelezionati.length === 0
  ) {
    return 'Seleziona almeno uno studente destinatario prima di pubblicare.';
  }
  return null;
}

export function risolviIdsStudentiSelezionati(
  nomi: string[],
  gruppiMateria: GruppoClasse[]
): string[] {
  const mappa = new Map<string, string>();
  for (const g of gruppiMateria) {
    for (const p of g.partecipanti ?? []) {
      mappa.set(
        normalizza(p.nome),
        p.id ?? generaIdStudenteDaEmail(p.email)
      );
    }
  }
  return nomi
    .map((n) => mappa.get(normalizza(n)))
    .filter((id): id is string => Boolean(id));
}
