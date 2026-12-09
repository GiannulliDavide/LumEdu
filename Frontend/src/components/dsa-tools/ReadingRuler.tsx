import { useEffect, useState } from 'react';
import { useDsa } from '../../context/DsaContext';

export function ReadingRuler() {
  const { righelloAttivo } = useDsa();
  const [posizioneY, setPosizioneY] = useState<number>(200);

  useEffect(() => {
    if (!righelloAttivo) return;

    const aggiornaPosizione = (evento: MouseEvent) => {
      setPosizioneY(evento.clientY);
    };

    window.addEventListener('mousemove', aggiornaPosizione);
    return () => {
      window.removeEventListener('mousemove', aggiornaPosizione);
    };
  }, [righelloAttivo]);

  if (!righelloAttivo) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        top: `${posizioneY - 22}px`,
        height: '44px',
        backgroundColor: 'rgba(255, 235, 59, 0.25)',
        borderTop: '2px solid rgba(217, 119, 6, 0.45)',
        borderBottom: '2px solid rgba(217, 119, 6, 0.45)',
        pointerEvents: 'none',
        zIndex: 9999,
      }}
    />
  );
}