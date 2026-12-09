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
        <div
          style={{
            minHeight: '100vh',
            backgroundColor: 'var(--bg-primary, #fdf6e3)',
            color: 'var(--text-primary, #1e293b)',
            transition: 'background-color 0.2s ease, color 0.2s ease',
          }}
        >
          <Navbar sezioneAttiva={sezioneAttiva} onCambiaSezione={setSezioneAttiva} />
          <DsaToolbar />
          <ReadingRuler />

          <main style={{ maxWidth: '840px', margin: '32px auto', padding: '0 20px 48px' }}>
            {sezioneAttiva === 'lezioni' && <LezioniPage />}
            {sezioneAttiva === 'quiz' && <QuizPage />}
            {sezioneAttiva === 'chat' && <ChatPage />}
          </main>
        </div>
      </DsaProvider>
    </AuthProvider>
  );
}