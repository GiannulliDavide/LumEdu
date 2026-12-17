import { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DsaProvider, useDsa } from './context/DsaContext';
import { DidatticaProvider } from './context/DidatticaContext';
import { DsaToolbar } from './components/dsa-tools/DsaToolbar';
import { ReadingRuler } from './components/dsa-tools/ReadingRuler';
import { OnboardingDsaModal } from './components/dsa-tools/OnboardingDsaModal';
import { Navbar } from './components/dsa-tools/Navbar';
import type { SezioneAttiva } from './components/dsa-tools/Navbar';
import { LoginPage } from './pages/LoginPage';
import { LezioniPage } from './pages/LezioniPage';
import { QuizPage } from './pages/QuizPage';
import { ChatPage } from './pages/ChatPage';

function AreaAutenticata() {
  const { istitutoAttivo, figlioAttivo } = useAuth();
  const { fermaLettura } = useDsa();
  const [sezioneAttiva, setSezioneAttiva] = useState<SezioneAttiva>('lezioni');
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
    if (nuovaSezione === sezioneAttiva) return;
    fermaLettura();
    setSezioneAttiva(nuovaSezione);
    window.scrollTo({ top: 0 });
  };

  const chiaveContestoPagina = `${istitutoAttivo?.id ?? ''}-${figlioAttivo?.nome ?? ''}`;

  return (
    <div className="app-shell">
      <a href="#contenuto-principale" className="skip-link">
        Salta al contenuto principale
      </a>
      <Navbar sezioneAttiva={sezioneAttiva} onCambiaSezione={gestisciCambioSezione} />
      <DsaToolbar />
      <ReadingRuler />

      <main
        key={chiaveContestoPagina}
        id="contenuto-principale"
        tabIndex={-1}
        className="main-container"
      >
        {sezioneAttiva === 'lezioni' && <LezioniPage />}
        {sezioneAttiva === 'quiz' && <QuizPage />}
        {sezioneAttiva === 'chat' && <ChatPage />}
      </main>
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
      <div className="app-shell">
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