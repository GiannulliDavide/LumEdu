import { useEffect, useRef, useState } from 'react';
import { useDsa } from '../../context/DsaContext';

export function ReadingRuler() {
  const { righelloAttivo, interlinea } = useDsa();
  const [posizioneY, setPosizioneY] = useState<number>(200);

  const rafIdRef = useRef<number | null>(null);
  const ultimaYRef = useRef<number>(200);

  const altezzaRighello = Math.max(54, Math.round(interlinea * 34));

  useEffect(() => {
    if (!righelloAttivo || typeof window === 'undefined') return;

    const limitaY = (y: number): number => {
      const meta = altezzaRighello / 2;
      const massimo = Math.max(meta, window.innerHeight - meta);
      return Math.max(meta, Math.min(y, massimo));
    };

    const pianificaAggiornamento = (y: number) => {
      ultimaYRef.current = limitaY(y);
      if (rafIdRef.current !== null) return;

      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        setPosizioneY(ultimaYRef.current);
      });
    };

    const gestisciPointerMove = (evento: PointerEvent) => {
      pianificaAggiornamento(evento.clientY);
    };

    const gestisciTouch = (evento: TouchEvent) => {
      const tocco = evento.touches[0];
      if (!tocco) return;
      pianificaAggiornamento(tocco.clientY);
    };

    const gestisciFocusIn = (evento: FocusEvent) => {
      const target = evento.target;
      if (!(target instanceof HTMLElement)) return;
      const rect = target.getBoundingClientRect();
      if (rect.height === 0 && rect.width === 0) return;
      pianificaAggiornamento(rect.top + rect.height / 2);
    };

    const gestisciResize = () => {
      pianificaAggiornamento(ultimaYRef.current);
    };

    pianificaAggiornamento(ultimaYRef.current);

    window.addEventListener('pointermove', gestisciPointerMove, { passive: true });
    window.addEventListener('touchstart', gestisciTouch, { passive: true });
    window.addEventListener('touchmove', gestisciTouch, { passive: true });
    window.addEventListener('focusin', gestisciFocusIn);
    window.addEventListener('resize', gestisciResize);

    return () => {
      window.removeEventListener('pointermove', gestisciPointerMove);
      window.removeEventListener('touchstart', gestisciTouch);
      window.removeEventListener('touchmove', gestisciTouch);
      window.removeEventListener('focusin', gestisciFocusIn);
      window.removeEventListener('resize', gestisciResize);

      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [righelloAttivo, altezzaRighello]);

  if (!righelloAttivo) return null;

  const topRighello = Math.max(0, Math.round(posizioneY - altezzaRighello / 2));

  return (
    <div
      id="reading-ruler"
      className="reading-ruler"
      aria-hidden="true"
      style={{
        top: 0,
        height: `${altezzaRighello}px`,
        transform: `translateY(${topRighello}px)`,
        willChange: 'transform',
        pointerEvents: 'none',
      }}
    />
  );
}