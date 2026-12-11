import { useState } from 'react';
import { DsaProvider } from './context/DsaContext';
import { AuthProvider } from './context/AuthContext';
import { DsaToolbar } from './components/dsa-tools/DsaToolbar';
import { ReadingRuler } from './components/dsa-tools/ReadingRuler';
import { Navbar } from './components/dsa-tools/Navbar';
import type { SezioneAttiva } from './components/dsa-tools/Navbar';
import { LezioniPage } from './pages/LezioniPage';
import { QuizPage } from './pages/QuizPage';
import { ChatPage } from './pages/ChatPage';

export default function App() {
  const [sezioneAttiva, setSezioneAttiva] = useState<SezioneAttiva>('lezioni');

  return (
    <AuthProvider>
      <DsaProvider>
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
      </DsaProvider>
    </AuthProvider>
  );
}