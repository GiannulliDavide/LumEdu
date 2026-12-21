export type GradoScolastico = 'elementari' | 'medie' | 'superiori';

export interface RisultatoGradoEmail {
  grado: GradoScolastico | null;
  fonte: 'anagrafica_dominio' | 'tag_email' | 'pattern_dominio' | 'non_determinato';
}

const ETICHETTE_GRADO: Record<GradoScolastico, string> = {
  elementari: 'Scuola Primaria (Elementari)',
  medie: 'Scuola Secondaria di I grado (Medie)',
  superiori: 'Scuola Secondaria di II grado (Superiori)',
};

const TOKEN_ELEMENTARI = new Set([
  'elementare',
  'elementari',
  'primaria',
  'primarie',
  'scuolaprimaria',
  'circolodidattico',
]);

const TOKEN_MEDIE = new Set([
  'media',
  'medie',
  'sms',
  'scuolamedia',
  'secondaria1',
  'primogrado',
]);

const TOKEN_SUPERIORI = new Set([
  'superiore',
  'superiori',
  'secondaria2',
  'secondogrado',
  'liceo',
  'itis',
  'itc',
  'ite',
  'itt',
  'ipsia',
  'ipssar',
  'iiss',
  'isiss',
  'iis',
  'istitutosuperiore',
]);

function estraiToken(valore: string): string[] {
  return valore
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function cercaGradoNeiToken(tokens: string[]): GradoScolastico | null {
  if (tokens.some((t) => TOKEN_SUPERIORI.has(t))) return 'superiori';
  if (tokens.some((t) => TOKEN_MEDIE.has(t))) return 'medie';
  if (tokens.some((t) => TOKEN_ELEMENTARI.has(t))) return 'elementari';

  const unito = tokens.join('');
  if (unito.includes('secondogrado') || unito.includes('secondariaii')) {
    return 'superiori';
  }
  if (unito.includes('primogrado') || unito.includes('secondariai')) {
    return 'medie';
  }

  return null;
}

export function isEmailIstituzionale(email: string): boolean {
  const pulita = email.trim().toLowerCase();
  const parti = pulita.split('@');
  if (parti.length !== 2) return false;
  const [locale, dominio] = parti;
  if (!locale || !dominio || !dominio.includes('.')) return false;
  return (
    dominio.endsWith('.edu.it') ||
    dominio.endsWith('.istruzione.it') ||
    dominio.endsWith('.gov.it')
  );
}

export function ottieniGradoDaEmailIstituzionale(
  email: string,
  mappaDomini?: Record<string, GradoScolastico>
): RisultatoGradoEmail {
  const pulita = email.trim().toLowerCase();
  const parti = pulita.split('@');
  if (parti.length !== 2) {
    return { grado: null, fonte: 'non_determinato' };
  }

  const [locale, dominio] = parti;
  if (!locale || !dominio) {
    return { grado: null, fonte: 'non_determinato' };
  }

  // 1. Priorità all'anagrafica istituti registrati (es. AuthContext / backend)
  if (mappaDomini) {
    const chiaveEsatta = Object.keys(mappaDomini).find(
      (d) => d.trim().toLowerCase() === dominio
    );
    if (chiaveEsatta) {
      return { grado: mappaDomini[chiaveEsatta], fonte: 'anagrafica_dominio' };
    }
  }

  // 2. Tag nella parte locale o nei sottodomini (utile negli Istituti Comprensivi)
  const gradoLocale = cercaGradoNeiToken(estraiToken(locale));
  if (gradoLocale) {
    return { grado: gradoLocale, fonte: 'tag_email' };
  }

  // 3. Pattern nei token del dominio istituzionale
  const gradoDominio = cercaGradoNeiToken(estraiToken(dominio));
  if (gradoDominio) {
    return { grado: gradoDominio, fonte: 'pattern_dominio' };
  }

  // 4. Prefissi compatti nei domini scolastici italiani (es. liceofermi.edu.it)
  for (const label of dominio.split('.')) {
    if (/^(liceo|itis|ipsia|ipssar|isiss|iiss|superiori)/.test(label)) {
      return { grado: 'superiori', fonte: 'pattern_dominio' };
    }
    if (/^(scuolamedia|sms|medie)/.test(label)) {
      return { grado: 'medie', fonte: 'pattern_dominio' };
    }
    if (/^(primaria|elementar)/.test(label)) {
      return { grado: 'elementari', fonte: 'pattern_dominio' };
    }
  }

  return { grado: null, fonte: 'non_determinato' };
}

export function etichettaGradoScolastico(grado: GradoScolastico | null): string {
  if (!grado) return 'Da verificare con la scuola';
  return ETICHETTE_GRADO[grado];
}