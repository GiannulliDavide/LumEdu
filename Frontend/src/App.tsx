import { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DsaProvider, useDsa } from './context/DsaContext';
import { DidatticaProvider, useDidattica } from './context/DidatticaContext';
import { Sidebar } from './components/dsa-tools/Sidebar';
import { ReadingRuler } from './components/dsa-tools/ReadingRuler';
import { OnboardingDsaModal } from './components/dsa-tools/OnboardingDsaModal';
import { Topbar } from './components/dsa-tools/Topbar';
import type { SezioneAttiva } from './components/dsa-tools/Topbar';
import { BadgeView } from './components/dsa-tools/BadgeView';
import { ArchivioPubblicoView } from './components/dsa-tools/ArchivioPubblicoView';
import { ProfiloStudenteView } from './components/dsa-tools/ProfiloStudenteView';
import { AvvisiDocenteView } from './components/dsa-tools/AvvisiDocenteView';
import { LoginPage } from './pages/LoginPage';
import { LezioniPage } from './pages/LezioniPage';
import { QuizPage } from './pages/QuizPage';
import { ChatPage } from './pages/ChatPage';
import type {
  ConfigurazioneStrumentiDsa,
  EsitoConfigurazioneOnboarding,
} from './data/quizOnboarding';

function AreaAutenticata() {
  const {
    utente,
    ruolo,
    istitutoAttivo,
    classeAttiva,
    materieAttive,
    figlioAttivo,
    riapriOnboardingStudente,
  } = useAuth();
  const { ottieniMaterieStudente } = useDidattica();
  const { fermaLettura } = useDsa();

  const vociMaterieStudente =
    ruolo === 'studente' && istitutoAttivo?.id && (classeAttiva ?? utente?.classe)
      ? ottieniMaterieStudente({
          istitutoId: istitutoAttivo.id,
          classe: (classeAttiva ?? utente?.classe ?? '2A'),
        })
      : [];

  const listaMaterieStudente =
    vociMaterieStudente.length > 0
      ? vociMaterieStudente.map((v) => v.materia)
      : materieAttive.length > 0
        ? materieAttive
        : ['Scienze', 'Matematica', 'Italiano', 'Inglese'];

  const [sezioneAttiva, setSezioneAttiva] = useState<SezioneAttiva>('lezioni');
  const [materiaSelezionata, setMateriaSelezionata] = useState<string>(
    listaMaterieStudente[0]
  );
  const [badgeStudenteAttivi, setBadgeStudenteAttivi] = useState(false);
  const [archivioPubblicoAttivo, setArchivioPubblicoAttivo] = useState(false);
  const [profiloStudenteAttivo, setProfiloStudenteAttivo] = useState(false);
  const [avvisiDocenteAttivi, setAvvisiDocenteAttivi] = useState(false);
  const [tabDocenteQuizRichiesto, setTabDocenteQuizRichiesto] = useState<
    'consegne' | null
  >(null);
  const [sidebarAperta, setSidebarAperta] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > 960 : true
  );
  const [focusProfiloTrigger, setFocusProfiloTrigger] = useState(0);
  const fermaLetturaRef = useRef(fermaLettura);

  const materiaAttiva = listaMaterieStudente.includes(materiaSelezionata)
    ? materiaSelezionata
    : listaMaterieStudente[0];

  useEffect(() => {
    fermaLetturaRef.current = fermaLettura;
  }, [fermaLettura]);

  useEffect(() => {
    return () => {
      fermaLetturaRef.current();
    };
  }, []);

  const chiudiSidebarSuMobile = () => {
    if (window.innerWidth <= 960) {
      setSidebarAperta(false);
    }
  };

  const gestisciCambioSezione = (nuovaSezione: SezioneAttiva) => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(nuovaSezione === 'badge');
    setArchivioPubblicoAttivo(nuovaSezione === 'archivio_pubblico');
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(false);
    if (nuovaSezione !== 'quiz') {
      setTabDocenteQuizRichiesto(null);
    }
    setSezioneAttiva(nuovaSezione);
    window.scrollTo({ top: 0 });
  };

  const gestisciSelezionaMateria = (materia: string) => {
    setMateriaSelezionata(materia);
    setBadgeStudenteAttivi(false);
    setArchivioPubblicoAttivo(false);
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(false);
  };

  const gestisciApriBadgeStudente = () => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(true);
    setArchivioPubblicoAttivo(false);
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(false);
    setSezioneAttiva('badge');
    window.scrollTo({ top: 0 });
  };

  const gestisciApriArchivioPubblico = () => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(false);
    setArchivioPubblicoAttivo(true);
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(false);
    setSezioneAttiva('archivio_pubblico');
    window.scrollTo({ top: 0 });
  };

  const gestisciApriProfiloStudente = () => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(false);
    setArchivioPubblicoAttivo(false);
    setProfiloStudenteAttivo(true);
    setAvvisiDocenteAttivi(false);
    window.scrollTo({ top: 0 });
  };

  const gestisciApriAvvisiDocente = () => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(false);
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(true);
    window.scrollTo({ top: 0 });
  };

  const gestisciApriConsegneQuizDocente = () => {
    fermaLettura();
    setAvvisiDocenteAttivi(false);
    setTabDocenteQuizRichiesto('consegne');
    setSezioneAttiva('quiz');
    window.scrollTo({ top: 0 });
  };

  const gestisciApriImpostazioni = () => {
    setSidebarAperta(true);
    setFocusProfiloTrigger((prev) => prev + 1);
  };

  const chiaveContestoPagina = `${istitutoAttivo?.id ?? ''}-${figlioAttivo?.nome ?? ''}-${utente?.id ?? ''}`;

  const renderContenutoPrincipale = () => {
    if (ruolo === 'studente' && profiloStudenteAttivo) {
      return (
        <ProfiloStudenteView
          onApriBadge={gestisciApriBadgeStudente}
          onRiapriOnboarding={riapriOnboardingStudente}
        />
      );
    }

    if (
      ruolo === 'studente' &&
      (archivioPubblicoAttivo || sezioneAttiva === 'archivio_pubblico')
    ) {
      return <ArchivioPubblicoView />;
    }

    if (ruolo === 'studente' && (badgeStudenteAttivi || sezioneAttiva === 'badge')) {
      return <BadgeView onApriProfilo={gestisciApriProfiloStudente} />;
    }

    if (ruolo === 'docente' && avvisiDocenteAttivi) {
      return (
        <AvvisiDocenteView onApriConsegneQuiz={gestisciApriConsegneQuizDocente} />
      );
    }

    if (sezioneAttiva === 'quiz') {
      return (
        <QuizPage
          materiaAttiva={ruolo === 'studente' ? materiaAttiva : undefined}
          tabDocenteIniziale={tabDocenteQuizRichiesto ?? undefined}
          onConsumaTabDocente={() => setTabDocenteQuizRichiesto(null)}
          onApriBadge={gestisciApriBadgeStudente}
        />
      );
    }

    if (sezioneAttiva === 'chat') {
      return (
        <ChatPage
          materiaAttiva={ruolo === 'studente' ? materiaAttiva : undefined}
        />
      );
    }

    return (
      <LezioniPage
        materiaAttiva={ruolo === 'studente' ? materiaAttiva : undefined}
      />
    );
  };

  return (
    <div className="bento-shell">
      <a href="#contenuto-principale" className="skip-link">
        Salta al contenuto principale
      </a>

      <Sidebar
        aperta={sidebarAperta}
        onEspandi={() => setSidebarAperta(true)}
        onChiudi={() => setSidebarAperta(false)}
        sezioneAttiva={sezioneAttiva}
        onCambiaSezione={gestisciCambioSezione}
        focusProfiloTrigger={focusProfiloTrigger}
        materiaAttiva={ruolo === 'studente' ? materiaAttiva : null}
        onSelezionaMateria={gestisciSelezionaMateria}
        badgeStudenteAttivi={badgeStudenteAttivi}
        onApriBadgeStudente={gestisciApriBadgeStudente}
        archivioPubblicoAttivo={archivioPubblicoAttivo}
        onApriArchivioPubblico={gestisciApriArchivioPubblico}
        profiloStudenteAttivo={profiloStudenteAttivo}
        onApriProfiloStudente={gestisciApriProfiloStudente}
        avvisiDocenteAttivi={avvisiDocenteAttivi}
        onApriAvvisiDocente={gestisciApriAvvisiDocente}
        onRiapriOnboarding={
          ruolo === 'studente' ? riapriOnboardingStudente : undefined
        }
      />

      <div className="content-column">
        <Topbar
          sezioneAttiva={sezioneAttiva}
          sidebarAperta={sidebarAperta}
          onToggleSidebar={() => setSidebarAperta((prev) => !prev)}
          onApriImpostazioni={gestisciApriImpostazioni}
          materiaAttiva={ruolo === 'studente' ? materiaAttiva : null}
          badgeStudenteAttivi={badgeStudenteAttivi}
          archivioPubblicoAttivo={archivioPubblicoAttivo}
          profiloStudenteAttivo={profiloStudenteAttivo}
          onApriProfiloStudente={
            ruolo === 'studente' ? gestisciApriProfiloStudente : undefined
          }
          avvisiDocenteAttivi={avvisiDocenteAttivi}
          onApriAvvisiDocente={
            ruolo === 'docente' ? gestisciApriAvvisiDocente : undefined
          }
        />
        <ReadingRuler />

        <main
          key={chiaveContestoPagina}
          id="contenuto-principale"
          tabIndex={-1}
          className="bento-main"
        >
          {renderContenutoPrincipale()}
        </main>
      </div>
    </div>
  );
}

function ContenutoApplicazione() {
  const { isAutenticato, ruolo, utente, figlioAttivo } = useAuth();
  const { impostaUtenteDsaAttivo } = useDsa();
  const { aggiornaStrumentiGlobaliStudente } = useDidattica();

  useEffect(() => {
    if (!isAutenticato || !utente) {
      impostaUtenteDsaAttivo(null);
      return;
    }
    const idTarget = ruolo === 'famiglia' ? (figlioAttivo?.id ?? utente.id) : utente.id;
    impostaUtenteDsaAttivo(idTarget, figlioAttivo?.onboardingCompletato);
  }, [
    isAutenticato,
    utente,
    ruolo,
    figlioAttivo?.id,
    figlioAttivo?.onboardingCompletato,
    impostaUtenteDsaAttivo,
  ]);

  if (!isAutenticato) {
    return <LoginPage />;
  }

  if (ruolo === 'studente' && figlioAttivo && !figlioAttivo.onboardingCompletato) {
    const gestisciSalvaStrumenti = (
      _esito: EsitoConfigurazioneOnboarding,
      strumentiFinali: ConfigurazioneStrumentiDsa
    ) => {
      if (utente?.id) {
        aggiornaStrumentiGlobaliStudente(utente.id, strumentiFinali);
      }
    };

    return (
      <div className="bento-shell onboarding-shell">
        <main id="contenuto-principale" tabIndex={-1}>
          <OnboardingDsaModal onSalvaStrumenti={gestisciSalvaStrumenti} />
        </main>
      </div>
    );
  }

  const chiaveSessione = `${utente?.id ?? ''}-${ruolo}`;
  return <AreaAutenticata key={chiaveSessione} />;
}

export default function App() {
  return (
    <AuthProvider>
      <DsaProvider>
        <DidatticaProvider>
          <ContenutoApplicazione />
        </DidatticaProvider>
      </DsaProvider>
    </AuthProvider>
  );
}
