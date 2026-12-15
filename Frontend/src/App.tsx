import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DsaProvider } from './context/DsaContext';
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

function ContenutoApplicazione() {
  const { isAutenticato, ruolo, figlioAttivo } = useAuth();
  const [sezioneAttiva, setSezioneAttiva] = useState<SezioneAttiva>('lezioni');

  if (!isAutenticato) {
    return <LoginPage />;
  }

  if (ruolo === 'studente' && figlioAttivo && !figlioAttivo.onboardingCompletato) {
    return (
      <div className="app-shell">
        <OnboardingDsaModal />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Navbar sezioneAttiva={sezioneAttiva} onCambiaSezione={setSezioneAttiva} />
      <DsaToolbar />
      <ReadingRuler />

      <main className="main-container">
        {sezioneAttiva === 'lezioni' && <LezioniPage />}
        {sezioneAttiva === 'quiz' && <QuizPage />}
        {sezioneAttiva === 'chat' && <ChatPage />}
      </main>
    </div>
  );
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