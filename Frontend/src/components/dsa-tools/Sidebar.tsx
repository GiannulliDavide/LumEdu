import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDidattica } from '../../context/DidatticaContext';
import { useDsa } from '../../context/DsaContext';
import type { NotificaDidattica } from '../../types/models';
import type { SezioneAttiva } from './Topbar';

interface SidebarProps {
  aperta: boolean;
  onEspandi: () => void;
  onChiudi: () => void;
  sezioneAttiva: SezioneAttiva;
  onCambiaSezione: (sezione: SezioneAttiva) => void;
  focusProfiloTrigger: number;
  materiaAttiva?: string | null;
  onSelezionaMateria?: (materia: string) => void;
  badgeStudenteAttivi?: boolean;
  onApriBadgeStudente?: () => void;
  archivioPubblicoAttivo?: boolean;
  onApriArchivioPubblico?: () => void;
  profiloStudenteAttivo?: boolean;
  onApriProfiloStudente?: () => void;
  avvisiDocenteAttivi?: boolean;
  onApriAvvisiDocente?: () => void;
  onRiapriOnboarding?: () => void;
}

const OPZIONI_RUOLO = [
  { id: 'studente', etichetta: 'Studente' },
  { id: 'docente', etichetta: 'Docente' },
  { id: 'famiglia', etichetta: 'Famiglia' },
] as const;

const OPZIONI_TEMA = [
  {
    id: 'crema',
    etichetta: 'Crema',
    bg: '#faf7f0',
    accent: '#2856c8',
    ink: '#1a201c',
  },
  {
    id: 'azzurro',
    etichetta: 'Azzurro',
    bg: '#ecf3fb',
    accent: '#1c4f94',
    ink: '#142333',
  },
  {
    id: 'grigio',
    etichetta: 'Grigio',
    bg: '#eff1f4',
    accent: '#365694',
    ink: '#1a1d21',
  },
] as const;

const MATERIE_FALLBACK = ['Italiano', 'Matematica', 'Scienze', 'Informatica'];

function normalizzaTesto(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function ottieniIniziali(nome: string): string {
  const parti = nome.trim().split(/\s+/).filter(Boolean);
  if (parti.length === 0) return 'LE';
  if (parti.length === 1) return parti[0].slice(0, 2).toUpperCase();
  return `${parti[0][0]}${parti[parti.length - 1][0]}`.toUpperCase();
}

function idSlugMateria(materia: string): string {
  return normalizzaTesto(materia).replace(/[^a-z0-9]+/g, '-');
}

function renderIconaMateria(materia: string) {
  const norm = normalizzaTesto(materia);

  if (
    norm.includes('matemat') ||
    norm.includes('geometr') ||
    norm.includes('aritm') ||
    norm.includes('algebr')
  ) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="4" y="2" width="16" height="20" rx="2" />
        <line x1="8" y1="6" x2="16" y2="6" />
        <line x1="8" y1="11" x2="11" y2="11" />
        <line x1="13" y1="11" x2="16" y2="11" />
        <line x1="8" y1="15" x2="11" y2="15" />
        <line x1="13" y1="15" x2="16" y2="18" />
      </svg>
    );
  }

  if (
    norm.includes('scienz') ||
    norm.includes('biolog') ||
    norm.includes('chimic') ||
    norm.includes('fisic')
  ) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 3h6" />
        <path d="M10 3v6.5L4.5 19A1.5 1.5 0 0 0 5.8 21h12.4a1.5 1.5 0 0 0 1.3-2L14 9.5V3" />
        <path d="M7.5 15h9" />
      </svg>
    );
  }

  if (norm.includes('inform') || norm.includes('tecnolog') || norm.includes('coding')) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    );
  }

  if (norm.includes('stori') || norm.includes('filosof') || norm.includes('diritt')) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15.5 14" />
      </svg>
    );
  }

  if (
    norm.includes('geograf') ||
    norm.includes('ingles') ||
    norm.includes('lingu') ||
    norm.includes('frances') ||
    norm.includes('spagnol') ||
    norm.includes('tedesc')
  ) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3a14 14 0 0 1 0 18" />
        <path d="M12 3a14 14 0 0 0 0 18" />
      </svg>
    );
  }

  if (
    norm.includes('italian') ||
    norm.includes('letter') ||
    norm.includes('grammat') ||
    norm.includes('latin')
  ) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }

  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 12 12 17 22 12" />
      <polyline points="2 17 12 22 22 17" />
    </svg>
  );
}

export function Sidebar({
  aperta,
  onEspandi,
  onChiudi,
  sezioneAttiva,
  onCambiaSezione,
  focusProfiloTrigger,
  materiaAttiva,
  onSelezionaMateria,
  badgeStudenteAttivi = false,
  onApriBadgeStudente,
  archivioPubblicoAttivo = false,
  onApriArchivioPubblico,
  profiloStudenteAttivo = false,
  onApriProfiloStudente,
  avvisiDocenteAttivi = false,
  onApriAvvisiDocente,
  onRiapriOnboarding,
}: SidebarProps) {
  const {
    utente,
    ruolo,
    nomeUtente,
    istitutoAttivo,
    materieAttive,
    figlioAttivo,
    cambiaIstitutoAttivo,
    cambiaFiglioAttivo,
    cambiaRuolo,
    esci,
  } = useAuth();

  const {
    notifiche,
    ottieniMaterieStudente,
    ottieniStrumentiGlobaliStudente,
    aggiornaStrumentiGlobaliStudente,
  } = useDidattica();

  const {
    configGlobale,
    haOverrideLocale,
    azzeraOverrideLocale,
    salvaOverrideComeGlobale,
    setTema,
    setDimensioneTesto,
    setSpaziaturaLettere,
    setSpaziaturaParole,
    setInterlinea,
    setRighelloAttivo,
    setBordiAltoContrasto,
    setSupportoNumericoAttivo,
    setTolleranzaOrtografica,
    setSintesiVocaleAutomatica,
    setDettaturaAttiva,
    ripristinaPredefinitiDsa,
    testoInLetturaId,
    fermaLettura,
  } = useDsa();

  const strumentiGlobaliStudente =
    ruolo === 'studente' && utente?.id
      ? ottieniStrumentiGlobaliStudente(utente.id)
      : null;

  const vociMaterieDaContext =
    ruolo === 'studente' && istitutoAttivo?.id && utente?.classe
      ? ottieniMaterieStudente({
          istitutoId: istitutoAttivo.id,
          classe: utente.classe,
        })
      : [];

  const mappaVociMaterie = new Map(
    vociMaterieDaContext.map((voce) => [voce.materia, voce])
  );

  const materieStudente =
    vociMaterieDaContext.length > 0
      ? vociMaterieDaContext.map((voce) => voce.materia)
      : materieAttive.length > 0
        ? materieAttive
        : MATERIE_FALLBACK;

  const [mostraImpostazioni, setMostraImpostazioni] = useState(false);
  const [materiaSelezionataInterna, setMateriaSelezionataInterna] = useState<string>(
    materieStudente[0]
  );
  const [materiaEspansa, setMateriaEspansa] = useState<string | null>(materieStudente[0]);
  const [ultimoFocusTrigger, setUltimoFocusTrigger] = useState(focusProfiloTrigger);

  const impostazioniHeadRef = useRef<HTMLButtonElement>(null);
  const letturaAttiva = Boolean(testoInLetturaId);

  const pannelloImpostazioniVisibile = aperta && mostraImpostazioni;
  const isBadgeAttivo = badgeStudenteAttivi || sezioneAttiva === 'badge';
  const isArchivioPubblicoAttivo =
    archivioPubblicoAttivo || sezioneAttiva === 'archivio_pubblico';
  const vistaEsternaStudenteAttiva =
    profiloStudenteAttivo || isBadgeAttivo || isArchivioPubblicoAttivo;

  if (focusProfiloTrigger !== ultimoFocusTrigger) {
    setUltimoFocusTrigger(focusProfiloTrigger);
    if (focusProfiloTrigger) {
      setMostraImpostazioni(true);
    }
  }

  const materiaCorrente =
    materiaAttiva && materieStudente.includes(materiaAttiva)
      ? materiaAttiva
      : materieStudente.includes(materiaSelezionataInterna)
        ? materiaSelezionataInterna
        : materieStudente[0];

  const materiaEspansaEffettiva =
    materiaEspansa && materieStudente.includes(materiaEspansa) ? materiaEspansa : null;

  useEffect(() => {
    const gestisciKeyDown = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      if (window.innerWidth <= 960 && aperta) {
        onChiudi();
      } else if (pannelloImpostazioniVisibile) {
        setMostraImpostazioni(false);
      }
    };

    window.addEventListener('keydown', gestisciKeyDown);
    return () => window.removeEventListener('keydown', gestisciKeyDown);
  }, [aperta, pannelloImpostazioniVisibile, onChiudi]);

  useEffect(() => {
    if (!focusProfiloTrigger) return;
    const timer = window.setTimeout(() => {
      impostazioniHeadRef.current?.focus({ preventScroll: true });
    }, 60);

    return () => window.clearTimeout(timer);
  }, [focusProfiloTrigger]);

  const etichettaRuolo =
    ruolo === 'docente' ? 'Docente' : ruolo === 'famiglia' ? 'Famiglia' : 'Studente';

  const nomeFiglioNorm = figlioAttivo ? normalizzaTesto(figlioAttivo.nome) : '';
  const nomeStudenteNorm = normalizzaTesto(nomeUtente);
  const classeStudenteUpper = utente?.classe?.trim().toUpperCase() ?? '';

  const notificaVisibilePerStudente = (n: NotificaDidattica): boolean => {
    if (n.letta) return false;
    if (n.destinatarioRuolo !== 'studente' && n.destinatarioRuolo !== 'tutti') {
      return false;
    }
    if (n.istitutoId && istitutoAttivo?.id && n.istitutoId !== istitutoAttivo.id) {
      return false;
    }
    if (
      n.classeId &&
      classeStudenteUpper &&
      n.classeId.trim().toUpperCase() !== classeStudenteUpper
    ) {
      return false;
    }
    if (n.studenteId && utente?.id) {
      return n.studenteId === utente.id;
    }
    if (n.studenteRiferimento) {
      return normalizzaTesto(n.studenteRiferimento) === nomeStudenteNorm;
    }
    return true;
  };

  const matchMateriaNotifica = (n: NotificaDidattica, materia: string): boolean => {
    if (n.materia) {
      return normalizzaTesto(n.materia) === normalizzaTesto(materia);
    }
    if (n.materiaId) {
      return idSlugMateria(n.materiaId) === idSlugMateria(materia);
    }
    return false;
  };

  const haNuoviMaterialiMateria = (materia: string): boolean =>
    notifiche.some(
      (n) =>
        n.tipo === 'nuovo_materiale' &&
        !n.quizId &&
        notificaVisibilePerStudente(n) &&
        matchMateriaNotifica(n, materia)
    );

  const haNovitaQuizMateria = (materia: string): boolean =>
    notifiche.some(
      (n) =>
        (n.tipo === 'revisione_quiz' ||
          (n.tipo === 'nuovo_materiale' && Boolean(n.quizId))) &&
        notificaVisibilePerStudente(n) &&
        matchMateriaNotifica(n, materia)
    );

  const haComunicazioniNonLetteMateria = (materia: string): boolean =>
    notifiche.some(
      (n) =>
        n.tipo === 'comunicazione' &&
        notificaVisibilePerStudente(n) &&
        matchMateriaNotifica(n, materia)
    );

  const haNuoviBadgeStudente = notifiche.some(
    (n) => n.tipo === 'traguardo_raggiunto' && notificaVisibilePerStudente(n)
  );

  const comunicazioniNonLette = notifiche.some((n) => {
    if (n.letta || n.tipo !== 'comunicazione') return false;
    const matchRuolo = n.destinatarioRuolo === ruolo || n.destinatarioRuolo === 'tutti';
    if (!matchRuolo) return false;
    if (ruolo === 'docente') {
      if (n.istitutoId && istitutoAttivo?.id && n.istitutoId !== istitutoAttivo.id) {
        return false;
      }
      if (n.docenteId && utente?.id && n.docenteId !== utente.id) {
        return false;
      }
      return true;
    }
    if (ruolo === 'famiglia') {
      if (n.studenteRiferimento && nomeFiglioNorm) {
        return normalizzaTesto(n.studenteRiferimento) === nomeFiglioNorm;
      }
      if (n.istitutoId && istitutoAttivo?.id && n.istitutoId !== istitutoAttivo.id) {
        return false;
      }
      return true;
    }
    return notificaVisibilePerStudente(n);
  });

  const allerteNonLetteDocente =
    ruolo === 'docente'
      ? notifiche.filter((n) => {
          if (n.letta || n.tipo === 'comunicazione') return false;
          if (n.destinatarioRuolo !== 'docente' && n.destinatarioRuolo !== 'tutti') {
            return false;
          }
          if (n.istitutoId && istitutoAttivo?.id && n.istitutoId !== istitutoAttivo.id) {
            return false;
          }
          if (n.docenteId && utente?.id && n.docenteId !== utente.id) {
            return false;
          }
          return true;
        }).length
      : 0;

  const classeStudente = utente?.classe || figlioAttivo?.classe;

  const sottotitoloCompatto =
    ruolo === 'famiglia' && figlioAttivo
      ? `${etichettaRuolo} · ${figlioAttivo.nome} (${figlioAttivo.classe})`
      : ruolo === 'studente' && classeStudente
        ? `${etichettaRuolo} · Classe ${classeStudente}`
        : istitutoAttivo
          ? `${etichettaRuolo} · ${istitutoAttivo.nome}`
          : etichettaRuolo;

  const dettaglioIstituto =
    ruolo === 'famiglia' && figlioAttivo
      ? `${figlioAttivo.nome} · Classe ${figlioAttivo.classe}`
      : (istitutoAttivo?.dominio ?? istitutoAttivo?.nome ?? etichettaRuolo);

  const apriImpostazioni = () => {
    if (!aperta) {
      onEspandi();
    }
    setMostraImpostazioni(true);
  };

  const gestisciComprimi = () => {
    setMostraImpostazioni(false);
    onChiudi();
  };

  const gestisciNav = (sezione: SezioneAttiva) => {
    if (window.innerWidth <= 960) {
      setMostraImpostazioni(false);
    }
    onCambiaSezione(sezione);
  };

  const gestisciClickMateria = (materia: string) => {
    setMateriaSelezionataInterna(materia);
    onSelezionaMateria?.(materia);

    if (!aperta) {
      setMateriaEspansa(materia);
      onEspandi();
      onCambiaSezione('lezioni');
      return;
    }

    if (materiaEspansaEffettiva === materia && !vistaEsternaStudenteAttiva) {
      setMateriaEspansa(null);
      return;
    }

    setMateriaEspansa(materia);
    if (vistaEsternaStudenteAttiva || materiaCorrente !== materia) {
      onCambiaSezione('lezioni');
    }
  };

  const gestisciNavSezioneMateria = (materia: string, sezione: SezioneAttiva) => {
    setMateriaSelezionataInterna(materia);
    setMateriaEspansa(materia);
    onSelezionaMateria?.(materia);
    gestisciNav(sezione);
  };

  const gestisciClickBadgeStudente = () => {
    if (window.innerWidth <= 960) {
      setMostraImpostazioni(false);
    }
    if (onApriBadgeStudente) {
      onApriBadgeStudente();
      return;
    }
    gestisciNav('badge');
  };

  const gestisciClickArchivioPubblico = () => {
    if (window.innerWidth <= 960) {
      setMostraImpostazioni(false);
    }
    if (onApriArchivioPubblico) {
      onApriArchivioPubblico();
      return;
    }
    gestisciNav('archivio_pubblico');
  };

  const gestisciClickProfiloStudente = () => {
    if (onApriProfiloStudente) {
      if (window.innerWidth <= 960) {
        setMostraImpostazioni(false);
      }
      onApriProfiloStudente();
      return;
    }
    apriImpostazioni();
  };

  const gestisciClickAvvisiDocente = () => {
    if (onApriAvvisiDocente) {
      if (window.innerWidth <= 960) {
        setMostraImpostazioni(false);
      }
      onApriAvvisiDocente();
      return;
    }
    gestisciNav('quiz');
  };

  const gestisciRiapriOnboarding = () => {
    setMostraImpostazioni(false);
    onRiapriOnboarding?.();
  };

  const etichettaDimensione = Number.isInteger(configGlobale.dimensioneTesto)
    ? `${configGlobale.dimensioneTesto}px`
    : `${configGlobale.dimensioneTesto.toFixed(1)}px`;

  return (
    <>
      <div
        className={`sidebar-backdrop ${aperta ? 'open' : ''}`}
        aria-hidden="true"
        onClick={gestisciComprimi}
      />

      <aside
        id="sidebar-principale"
        className={`sidebar ${aperta ? 'open' : 'collapsed'} ${pannelloImpostazioniVisibile ? 'show-settings' : ''}`}
        aria-label="Menu laterale e impostazioni"
      >
        <div className="sidebar-viewport">
          <div className="sidebar-track">
            {/* PANNELLO 1: MENU PRINCIPALE */}
            <div
              className="sidebar-pane sidebar-pane--menu"
              aria-hidden={pannelloImpostazioniVisibile}
            >
              <div className="sidebar-head">
                <a
                  href="#contenuto-principale"
                  className="brand"
                  aria-label="LumEdu Home"
                  onClick={(e) => {
                    e.preventDefault();
                    if (ruolo === 'studente') {
                      gestisciNavSezioneMateria(materiaCorrente, 'lezioni');
                    } else {
                      gestisciNav('lezioni');
                    }
                  }}
                >
                  <span className="brand-logo" aria-hidden="true">
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M2 6.5A2.5 2.5 0 0 1 4.5 4H11v16H4.5A2.5 2.5 0 0 1 2 17.5z" />
                      <path d="M22 6.5A2.5 2.5 0 0 0 19.5 4H13v16h6.5a2.5 2.5 0 0 0 2.5-2.5z" />
                      <path d="M12 1v2.5" />
                    </svg>
                  </span>
                  <span className="hide-on-collapse">LumEdu</span>
                </a>

                <button
                  type="button"
                  className="icon-btn hide-on-collapse"
                  aria-label="Comprimi barra laterale"
                  title="Comprimi barra laterale"
                  onClick={gestisciComprimi}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="11 17 6 12 11 7" />
                    <polyline points="18 17 13 12 18 7" />
                  </svg>
                </button>
              </div>

              {ruolo === 'studente' ? (
                <>
                  <p className="sidebar-section-label hide-on-collapse">Le tue materie</p>
                  <nav className="sidebar-nav" aria-label="Materie e sezioni studente">
                    {materieStudente.map((materia) => {
                      const voceMateria = mappaVociMaterie.get(materia);
                      const selezionata =
                        !vistaEsternaStudenteAttiva && materiaCorrente === materia;
                      const espansa = aperta && materiaEspansaEffettiva === materia;
                      const idSottomenu = `sottomenu-materia-${idSlugMateria(materia)}`;
                      const nuoviMateriali = haNuoviMaterialiMateria(materia);
                      const novitaQuiz = haNovitaQuizMateria(materia);
                      const nuoviMessaggi = haComunicazioniNonLetteMateria(materia);
                      const haNovita = nuoviMateriali || novitaQuiz || nuoviMessaggi;
                      const tooltipMateria = voceMateria?.docenteNome
                        ? `${materia} — ${voceMateria.docenteNome}`
                        : materia;

                      return (
                        <div key={materia} style={{ display: 'grid', gap: '2px' }}>
                          <button
                            type="button"
                            className={`nav-item ${selezionata ? 'active' : ''}`}
                            aria-expanded={espansa}
                            aria-controls={idSottomenu}
                            aria-label={materia}
                            title={tooltipMateria}
                            onClick={() => gestisciClickMateria(materia)}
                          >
                            <span className="nav-item-left" style={{ minWidth: 0 }}>
                              {renderIconaMateria(materia)}
                              <span
                                className="hide-on-collapse"
                                style={{
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {materia}
                              </span>
                            </span>
                            <span
                              className="hide-on-collapse"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                flexShrink: 0,
                              }}
                            >
                              {!espansa && haNovita && (
                                <span
                                  className="dot-unread"
                                  aria-label={`Novità non lette in ${materia}`}
                                />
                              )}
                              <svg
                                width="15"
                                height="15"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                                style={{
                                  transform: espansa ? 'rotate(180deg)' : 'rotate(0deg)',
                                  transition: 'transform 0.16s ease',
                                }}
                              >
                                <polyline points="6 9 12 15 18 9" />
                              </svg>
                            </span>
                          </button>

                          {espansa && (
                            <div
                              id={idSottomenu}
                              role="group"
                              aria-label={`Sezioni di ${materia}`}
                              style={{
                                display: 'grid',
                                gap: '2px',
                                marginLeft: '18px',
                                paddingLeft: '10px',
                                borderLeft: '2px solid var(--border-color)',
                              }}
                            >
                              <button
                                type="button"
                                className={`nav-item ${
                                  selezionata && sezioneAttiva === 'lezioni' ? 'active' : ''
                                }`}
                                aria-current={
                                  selezionata && sezioneAttiva === 'lezioni'
                                    ? 'page'
                                    : undefined
                                }
                                onClick={() => gestisciNavSezioneMateria(materia, 'lezioni')}
                                style={{
                                  minHeight: '36px',
                                  padding: '6px 10px',
                                  fontSize: '0.88em',
                                }}
                              >
                                <span className="nav-item-left">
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
                                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                                  </svg>
                                  <span>Lezioni</span>
                                </span>
                                {nuoviMateriali && (
                                  <span
                                    className="dot-unread"
                                    aria-label={`Nuove lezioni in ${materia}`}
                                  />
                                )}
                              </button>

                              <button
                                type="button"
                                className={`nav-item ${
                                  selezionata && sezioneAttiva === 'quiz' ? 'active' : ''
                                }`}
                                aria-current={
                                  selezionata && sezioneAttiva === 'quiz' ? 'page' : undefined
                                }
                                onClick={() => gestisciNavSezioneMateria(materia, 'quiz')}
                                style={{
                                  minHeight: '36px',
                                  padding: '6px 10px',
                                  fontSize: '0.88em',
                                }}
                              >
                                <span className="nav-item-left">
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
                                    <circle cx="12" cy="12" r="10" />
                                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                                    <line x1="12" y1="17" x2="12.01" y2="17" />
                                  </svg>
                                  <span>Quiz</span>
                                </span>
                                {novitaQuiz && (
                                  <span
                                    className="dot-unread"
                                    aria-label={`Nuovi quiz o revisioni in ${materia}`}
                                  />
                                )}
                              </button>

                              <button
                                type="button"
                                className={`nav-item ${
                                  selezionata && sezioneAttiva === 'chat' ? 'active' : ''
                                }`}
                                aria-current={
                                  selezionata && sezioneAttiva === 'chat' ? 'page' : undefined
                                }
                                onClick={() => gestisciNavSezioneMateria(materia, 'chat')}
                                style={{
                                  minHeight: '36px',
                                  padding: '6px 10px',
                                  fontSize: '0.88em',
                                }}
                              >
                                <span className="nav-item-left">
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
                                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                  </svg>
                                  <span>Chat</span>
                                </span>
                                {nuoviMessaggi && (
                                  <span
                                    className="dot-unread"
                                    aria-label={`Messaggi non letti in ${materia}`}
                                  />
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    <p
                      className="sidebar-section-label hide-on-collapse"
                      style={{ marginTop: '8px' }}
                    >
                      Archivio
                    </p>

                    <button
                      type="button"
                      className={`nav-item ${isArchivioPubblicoAttivo ? 'active' : ''}`}
                      aria-current={isArchivioPubblicoAttivo ? 'page' : undefined}
                      aria-label="Archivio Pubblico quiz di ripasso"
                      title="Archivio Pubblico — Quiz condivisi per ripasso"
                      onClick={gestisciClickArchivioPubblico}
                    >
                      <span className="nav-item-left">
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <rect x="3" y="4" width="18" height="4" rx="1" />
                          <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
                          <path d="M10 12h4" />
                        </svg>
                        <span className="hide-on-collapse">Archivio Pubblico</span>
                      </span>
                    </button>

                    <p
                      className="sidebar-section-label hide-on-collapse"
                      style={{ marginTop: '8px' }}
                    >
                      Percorso
                    </p>

                    <button
                      type="button"
                      className={`nav-item ${isBadgeAttivo ? 'active' : ''}`}
                      aria-current={isBadgeAttivo ? 'page' : undefined}
                      aria-label="Badge individuali e cooperativi"
                      title="Badge individuali e cooperativi"
                      onClick={gestisciClickBadgeStudente}
                    >
                      <span className="nav-item-left">
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="8" r="6" />
                          <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
                        </svg>
                        <span className="hide-on-collapse">Badge</span>
                      </span>
                      {haNuoviBadgeStudente && (
                        <span
                          className="dot-unread hide-on-collapse"
                          aria-label="Nuovi badge ottenuti"
                        />
                      )}
                    </button>

                    <button
                      type="button"
                      className={`nav-item ${profiloStudenteAttivo ? 'active' : ''}`}
                      aria-current={profiloStudenteAttivo ? 'page' : undefined}
                      aria-label="Il mio profilo e progressi"
                      title="Il mio profilo e progressi"
                      onClick={gestisciClickProfiloStudente}
                    >
                      <span className="nav-item-left">
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="8" r="4" />
                          <path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" />
                        </svg>
                        <span className="hide-on-collapse">Il mio profilo</span>
                      </span>
                    </button>
                  </nav>
                </>
              ) : (
                <nav className="sidebar-nav" aria-label="Sezioni piattaforma">
                  <button
                    type="button"
                    className={`nav-item ${
                      !avvisiDocenteAttivi && sezioneAttiva === 'lezioni' ? 'active' : ''
                    }`}
                    aria-current={
                      !avvisiDocenteAttivi && sezioneAttiva === 'lezioni' ? 'page' : undefined
                    }
                    aria-label={ruolo === 'famiglia' ? 'Progressi' : 'Lezioni'}
                    title={ruolo === 'famiglia' ? 'Progressi' : 'Lezioni'}
                    onClick={() => gestisciNav('lezioni')}
                  >
                    <span className="nav-item-left">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                      </svg>
                      <span className="hide-on-collapse">
                        {ruolo === 'famiglia' ? 'Progressi' : 'Lezioni'}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className={`nav-item ${
                      !avvisiDocenteAttivi && sezioneAttiva === 'quiz' ? 'active' : ''
                    }`}
                    aria-current={
                      !avvisiDocenteAttivi && sezioneAttiva === 'quiz' ? 'page' : undefined
                    }
                    aria-label="Quiz"
                    title="Quiz"
                    onClick={() => gestisciNav('quiz')}
                  >
                    <span className="nav-item-left">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                        <line x1="12" y1="17" x2="12.01" y2="17" />
                      </svg>
                      <span className="hide-on-collapse">Quiz</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className={`nav-item ${
                      !avvisiDocenteAttivi && sezioneAttiva === 'chat' ? 'active' : ''
                    }`}
                    aria-current={
                      !avvisiDocenteAttivi && sezioneAttiva === 'chat' ? 'page' : undefined
                    }
                    aria-label="Chat"
                    title="Chat"
                    onClick={() => gestisciNav('chat')}
                  >
                    <span className="nav-item-left">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                      <span className="hide-on-collapse">Chat</span>
                    </span>
                    {comunicazioniNonLette && (
                      <span
                        className="dot-unread hide-on-collapse"
                        aria-label="Messaggi non letti"
                      />
                    )}
                  </button>

                  {ruolo === 'docente' && (
                    <button
                      type="button"
                      className={`nav-item ${avvisiDocenteAttivi ? 'active' : ''}`}
                      aria-current={avvisiDocenteAttivi ? 'page' : undefined}
                      aria-label={
                        allerteNonLetteDocente > 0
                          ? `Avvisi (${allerteNonLetteDocente} non letti)`
                          : 'Avvisi'
                      }
                      title="Avvisi e allerte studenti"
                      onClick={gestisciClickAvvisiDocente}
                    >
                      <span className="nav-item-left">
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                        <span className="hide-on-collapse">Avvisi</span>
                      </span>
                      {allerteNonLetteDocente > 0 && (
                        <span
                          className="hide-on-collapse mono-num"
                          aria-label={`${allerteNonLetteDocente} avvisi non letti`}
                          style={{
                            minWidth: '20px',
                            height: '20px',
                            padding: '0 6px',
                            borderRadius: '999px',
                            backgroundColor: 'var(--accent-warning-soft)',
                            border: '1px solid var(--accent-warning-border)',
                            color: 'var(--accent-warning-text)',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {allerteNonLetteDocente}
                        </span>
                      )}
                    </button>
                  )}
                </nav>
              )}

              <p className="sidebar-section-label hide-on-collapse">Tema rapido</p>
              <div className="quick-theme-row hide-on-collapse">
                <span
                  style={{
                    fontSize: '0.8em',
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Sfondo
                </span>
                <div className="swatch-group" role="group" aria-label="Cambio rapido tema">
                  {OPZIONI_TEMA.map((opzione) => (
                    <button
                      key={opzione.id}
                      type="button"
                      className={`theme-swatch-btn ${configGlobale.tema === opzione.id ? 'active' : ''}`}
                      aria-label={`Tema globale ${opzione.etichetta}`}
                      aria-pressed={configGlobale.tema === opzione.id}
                      style={{ backgroundColor: opzione.bg }}
                      onClick={() => setTema(opzione.id)}
                    />
                  ))}
                </div>
              </div>

              <div className="sidebar-footer">
                <button
                  type="button"
                  className="profile-card-btn"
                  aria-label="Apri Profilo e Impostazioni"
                  title={`${nomeUtente} — Impostazioni`}
                  onClick={apriImpostazioni}
                >
                  <span className="avatar">
                    <span>{ottieniIniziali(nomeUtente)}</span>
                    <span className="avatar-status" aria-hidden="true" />
                  </span>
                  <span className="profile-card-info hide-on-collapse">
                    <span className="profile-card-name">{nomeUtente}</span>
                    <span className="profile-card-meta" title={sottotitoloCompatto}>
                      {sottotitoloCompatto}
                    </span>
                  </span>
                  <svg
                    className="hide-on-collapse"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.2.6.76 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.75 0-1.31.4-1.51 1z" />
                  </svg>
                </button>
              </div>
            </div>

            {/* PANNELLO 2: PROFILO & IMPOSTAZIONI GLOBALI */}
            <div
              id="profilo-impostazioni-sidebar"
              className="sidebar-pane sidebar-pane--settings"
              aria-label="Profilo e impostazioni globali"
              aria-hidden={!pannelloImpostazioniVisibile}
            >
              <div className="settings-pane-head">
                <button
                  ref={impostazioniHeadRef}
                  type="button"
                  className="back-btn"
                  onClick={() => setMostraImpostazioni(false)}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="19" y1="12" x2="5" y2="12" />
                    <polyline points="12 19 5 12 12 5" />
                  </svg>
                  <span>Torna al menu</span>
                </button>
              </div>

              <div className="settings-body">
                <div className="settings-profile-hero">
                  <span className="avatar avatar-lg" aria-hidden="true">
                    {ottieniIniziali(nomeUtente)}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <strong
                      style={{
                        display: 'block',
                        fontSize: '0.95em',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {nomeUtente}
                    </strong>
                    <span
                      style={{
                        display: 'block',
                        fontSize: '0.74em',
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {dettaglioIstituto}
                    </span>
                    <span className="tag tag-mate" style={{ marginTop: '4px' }}>
                      {etichettaRuolo}
                    </span>
                  </div>
                </div>

                {haOverrideLocale && (
                  <div
                    role="status"
                    aria-live="polite"
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--accent-warning-soft)',
                      border: '1px solid var(--accent-warning-border)',
                      color: 'var(--accent-warning-text)',
                      display: 'grid',
                      gap: '8px',
                      fontSize: '0.8em',
                      lineHeight: 1.4,
                    }}
                  >
                    <span>
                      Nel quiz aperto sono attive modifiche locali temporanee. I controlli qui
                      sotto aggiornano il profilo <strong>globale</strong>.
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        style={{ fontSize: '0.78em' }}
                        onClick={azzeraOverrideLocale}
                      >
                        Ripristina globale
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        style={{ fontSize: '0.78em' }}
                        onClick={salvaOverrideComeGlobale}
                      >
                        Salva locali come globali
                      </button>
                    </div>
                  </div>
                )}

                <div className="settings-group" role="group" aria-label="Cambio ruolo demo">
                  <p className="settings-group-title">Cambio Ruolo Demo</p>
                  <div className="segmented">
                    {OPZIONI_RUOLO.map((opzione) => (
                      <button
                        key={opzione.id}
                        type="button"
                        className={`seg-btn ${ruolo === opzione.id ? 'active' : ''}`}
                        aria-pressed={ruolo === opzione.id}
                        onClick={() => {
                          if (ruolo !== opzione.id) cambiaRuolo(opzione.id);
                        }}
                      >
                        {opzione.etichetta}
                      </button>
                    ))}
                  </div>
                </div>

                {utente && ruolo !== 'famiglia' && utente.istitutiCollegati.length > 1 && (
                  <div className="settings-group">
                    <label
                      className="settings-group-title"
                      htmlFor="selettore-istituto-sidebar"
                    >
                      Istituto attivo
                    </label>
                    <select
                      id="selettore-istituto-sidebar"
                      className="modern-select"
                      value={utente.istitutoAttivoId}
                      onChange={(e) => cambiaIstitutoAttivo(e.target.value)}
                    >
                      {utente.istitutiCollegati.map((ist) => (
                        <option key={ist.id} value={ist.id}>
                          {ist.nome} ({ist.citta})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {ruolo === 'famiglia' &&
                  utente?.figliAssociati &&
                  utente.figliAssociati.length > 1 && (
                    <div className="settings-group">
                      <label
                        className="settings-group-title"
                        htmlFor="selettore-figlio-sidebar"
                      >
                        Figlio visualizzato
                      </label>
                      <select
                        id="selettore-figlio-sidebar"
                        className="modern-select"
                        value={utente.figlioAttivoId ?? ''}
                        onChange={(e) => cambiaFiglioAttivo(e.target.value)}
                      >
                        {utente.figliAssociati.map((figlio) => (
                          <option key={figlio.id} value={figlio.id}>
                            {figlio.nome} ({figlio.classe})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                <div className="settings-group">
                  <p className="settings-group-title">Temi visivi anti-abbagliamento</p>
                  <div className="theme-cards-grid">
                    {OPZIONI_TEMA.map((opzione) => (
                      <button
                        key={opzione.id}
                        type="button"
                        className={`theme-card ${configGlobale.tema === opzione.id ? 'active' : ''}`}
                        aria-pressed={configGlobale.tema === opzione.id}
                        onClick={() => setTema(opzione.id)}
                      >
                        <span
                          className="theme-preview"
                          style={{ backgroundColor: opzione.bg }}
                          aria-hidden="true"
                        >
                          <span style={{ backgroundColor: opzione.accent }} />
                          <span style={{ backgroundColor: opzione.ink }} />
                        </span>
                        <span>{opzione.etichetta}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="settings-group">
                  <p className="settings-group-title">Tipografia &amp; Lettura DSA (Globale)</p>

                  <div className="slider-row">
                    <label className="slider-label" htmlFor="slider-dimensione-testo">
                      <span>Dimensione testo</span>
                      <span className="mono-num">{etichettaDimensione}</span>
                    </label>
                    <input
                      id="slider-dimensione-testo"
                      type="range"
                      min="15"
                      max="24"
                      step="0.5"
                      value={configGlobale.dimensioneTesto}
                      aria-valuetext={etichettaDimensione}
                      onChange={(e) => setDimensioneTesto(Number(e.target.value))}
                    />
                  </div>

                  <div className="slider-row">
                    <label className="slider-label" htmlFor="slider-spaziatura-lettere">
                      <span>Spaziatura lettere</span>
                      <span className="mono-num">
                        {configGlobale.spaziaturaLettere.toFixed(2)}em
                      </span>
                    </label>
                    <input
                      id="slider-spaziatura-lettere"
                      type="range"
                      min="0"
                      max="0.4"
                      step="0.01"
                      value={configGlobale.spaziaturaLettere}
                      aria-valuetext={`${configGlobale.spaziaturaLettere.toFixed(2)} em`}
                      onChange={(e) => setSpaziaturaLettere(Number(e.target.value))}
                    />
                  </div>

                  <div className="slider-row">
                    <label className="slider-label" htmlFor="slider-spaziatura-parole">
                      <span>Spaziatura parole</span>
                      <span className="mono-num">
                        {configGlobale.spaziaturaParole.toFixed(2)}em
                      </span>
                    </label>
                    <input
                      id="slider-spaziatura-parole"
                      type="range"
                      min="0"
                      max="0.8"
                      step="0.02"
                      value={configGlobale.spaziaturaParole}
                      aria-valuetext={`${configGlobale.spaziaturaParole.toFixed(2)} em`}
                      onChange={(e) => setSpaziaturaParole(Number(e.target.value))}
                    />
                  </div>

                  <div className="slider-row">
                    <label className="slider-label" htmlFor="slider-interlinea">
                      <span>Interlinea</span>
                      <span className="mono-num">{configGlobale.interlinea.toFixed(2)}</span>
                    </label>
                    <input
                      id="slider-interlinea"
                      type="range"
                      min="1.0"
                      max="3.0"
                      step="0.05"
                      value={configGlobale.interlinea}
                      aria-valuetext={configGlobale.interlinea.toFixed(2)}
                      onChange={(e) => setInterlinea(Number(e.target.value))}
                    />
                  </div>

                  <label className="toggle-row">
                    <span className="toggle-text">Righello guida di lettura</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={configGlobale.righelloAttivo}
                        onChange={(e) => {
                          const attivo = e.target.checked;
                          setRighelloAttivo(attivo);
                          if (ruolo === 'studente' && utente?.id) {
                            aggiornaStrumentiGlobaliStudente(utente.id, {
                              evidenziazioneRigaAttiva: attivo,
                            });
                          }
                        }}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  <label className="toggle-row">
                    <span className="toggle-text">Bordi alto contrasto</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={configGlobale.bordiAltoContrasto}
                        onChange={(e) => setBordiAltoContrasto(e.target.checked)}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  <label className="toggle-row">
                    <span className="toggle-text">Aiuti calcolo (linea dei numeri)</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={configGlobale.supportoNumericoAttivo}
                        onChange={(e) => {
                          const attivo = e.target.checked;
                          setSupportoNumericoAttivo(attivo);
                          if (ruolo === 'studente' && utente?.id) {
                            aggiornaStrumentiGlobaliStudente(utente.id, {
                              lineaDeiNumeriAttiva: attivo,
                            });
                          }
                        }}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  <label className="toggle-row">
                    <span className="toggle-text">Tolleranza ortografica quiz</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={configGlobale.tolleranzaOrtografica}
                        onChange={(e) => {
                          const attivo = e.target.checked;
                          setTolleranzaOrtografica(attivo);
                          if (ruolo === 'studente' && utente?.id) {
                            aggiornaStrumentiGlobaliStudente(utente.id, {
                              tolleranzaOrtograficaAttiva: attivo,
                            });
                          }
                        }}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  <label className="toggle-row">
                    <span className="toggle-text">Sintesi vocale automatica</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={configGlobale.sintesiVocaleAutomatica}
                        onChange={(e) => {
                          const attivo = e.target.checked;
                          setSintesiVocaleAutomatica(attivo);
                          if (ruolo === 'studente' && utente?.id) {
                            aggiornaStrumentiGlobaliStudente(utente.id, {
                              sintesiVocaleAttiva: attivo,
                            });
                          }
                        }}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  <label className="toggle-row">
                    <span className="toggle-text">Dettatura vocale</span>
                    <span className="switch">
                      <input
                        type="checkbox"
                        checked={
                          strumentiGlobaliStudente
                            ? strumentiGlobaliStudente.dettaturaVocaleAttiva
                            : Boolean(configGlobale.dettaturaAttiva)
                        }
                        onChange={(e) => {
                          const attivo = e.target.checked;
                          setDettaturaAttiva(attivo);
                          if (ruolo === 'studente' && utente?.id) {
                            aggiornaStrumentiGlobaliStudente(utente.id, {
                              dettaturaVocaleAttiva: attivo,
                            });
                          }
                        }}
                      />
                      <span className="switch-slider" />
                    </span>
                  </label>

                  {ruolo === 'studente' && utente?.id && strumentiGlobaliStudente && (
                    <>
                      <label className="toggle-row">
                        <span className="toggle-text">Testo semplificato predefinito</span>
                        <span className="switch">
                          <input
                            type="checkbox"
                            checked={strumentiGlobaliStudente.modalitaTestoSemplificato}
                            onChange={(e) =>
                              aggiornaStrumentiGlobaliStudente(utente.id, {
                                modalitaTestoSemplificato: e.target.checked,
                              })
                            }
                          />
                          <span className="switch-slider" />
                        </span>
                      </label>

                      <label className="toggle-row">
                        <span className="toggle-text">Mappa concettuale rapida</span>
                        <span className="switch">
                          <input
                            type="checkbox"
                            checked={strumentiGlobaliStudente.mappaConcettualeRapida}
                            onChange={(e) =>
                              aggiornaStrumentiGlobaliStudente(utente.id, {
                                mappaConcettualeRapida: e.target.checked,
                              })
                            }
                          />
                          <span className="switch-slider" />
                        </span>
                      </label>

                      <label className="toggle-row">
                        <span className="toggle-text">Calcolatrice di supporto</span>
                        <span className="switch">
                          <input
                            type="checkbox"
                            checked={strumentiGlobaliStudente.calcolatriceSupporto}
                            onChange={(e) =>
                              aggiornaStrumentiGlobaliStudente(utente.id, {
                                calcolatriceSupporto: e.target.checked,
                              })
                            }
                          />
                          <span className="switch-slider" />
                        </span>
                      </label>
                    </>
                  )}

                  {ruolo === 'studente' && onRiapriOnboarding && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      style={{ width: '100%', fontSize: '0.84em' }}
                      onClick={gestisciRiapriOnboarding}
                    >
                      Rifai mini quiz iniziale
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: '100%', fontSize: '0.84em' }}
                    onClick={ripristinaPredefinitiDsa}
                  >
                    Ripristina predefiniti DSA
                  </button>

                  {letturaAttiva && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      style={{ width: '100%', fontSize: '0.84em' }}
                      onClick={fermaLettura}
                    >
                      Ferma lettura
                    </button>
                  )}
                </div>

                <div className="settings-group">
                  <button type="button" className="btn btn-logout" onClick={esci}>
                    Esci dall&apos;account
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}