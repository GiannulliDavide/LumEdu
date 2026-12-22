import { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DsaProvider, useDsa } from './context/DsaContext';
import { DidatticaProvider } from './context/DidatticaContext';
import { Sidebar } from './components/dsa-tools/Sidebar';
import { ReadingRuler } from './components/dsa-tools/ReadingRuler';
import { OnboardingDsaModal } from './components/dsa-tools/OnboardingDsaModal';
import { Topbar } from './components/dsa-tools/Topbar';
import type { SezioneAttiva } from './components/dsa-tools/Topbar';
import { LoginPage } from './pages/LoginPage';
import { LezioniPage } from './pages/LezioniPage';
import { QuizPage } from './pages/QuizPage';
import { ChatPage } from './pages/ChatPage';

function AreaAutenticata() {
  const { istitutoAttivo, figlioAttivo } = useAuth();
  const { fermaLettura } = useDsa();
  const [sezioneAttiva, setSezioneAttiva] = useState<SezioneAttiva>('lezioni');
  const [sidebarAperta, setSidebarAperta] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > 960 : true
  );
  const [focusProfiloTrigger, setFocusProfiloTrigger] = useState(0);
  const fermaLetturaRef = useRef(fermaLettura);

  useEffect(() => {
    fermaLetturaRef.current = fermaLettura;
  }, [fermaLettura]);

  useEffect(() => {
    return () => {
      fermaLetturaRef.current();
    };
  }, []);

  const gestisciCambioSezione = (nuovaSezione: SezioneAttiva) => {
    if (window.innerWidth <= 960) {
      setSidebarAperta(false);
    }
    if (nuovaSezione === sezioneAttiva) return;
    fermaLettura();
    setSezioneAttiva(nuovaSezione);
    window.scrollTo({ top: 0 });
  };

  const gestisciApriImpostazioni = () => {
    setSidebarAperta(true);
    setFocusProfiloTrigger((prev) => prev + 1);
  };

  const chiaveContestoPagina = `${istitutoAttivo?.id ?? ''}-${figlioAttivo?.nome ?? ''}`;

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
      />

      <div className="content-column">
        <Topbar
          sezioneAttiva={sezioneAttiva}
          sidebarAperta={sidebarAperta}
          onToggleSidebar={() => setSidebarAperta((prev) => !prev)}
          onApriImpostazioni={gestisciApriImpostazioni}
        />
        <ReadingRuler />

        <main
          key={chiaveContestoPagina}
          id="contenuto-principale"
          tabIndex={-1}
          className="bento-main"
        >
          {sezioneAttiva === 'lezioni' && <LezioniPage />}
          {sezioneAttiva === 'quiz' && <QuizPage />}
          {sezioneAttiva === 'chat' && <ChatPage />}
        </main>
      </div>
    </div>
  );
}

function ContenutoApplicazione() {
  const { isAutenticato, ruolo, utente, figlioAttivo } = useAuth();

  if (!isAutenticato) {
    return <LoginPage />;
  }

  if (ruolo === 'studente' && figlioAttivo && !figlioAttivo.onboardingCompletato) {
    return (
      <div className="bento-shell onboarding-shell">
        <main id="contenuto-principale" tabIndex={-1}>
          <OnboardingDsaModal />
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