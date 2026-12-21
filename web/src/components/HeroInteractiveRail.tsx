import { useEffect, useRef, useState } from 'react';

/**
 * Minimalist kinetic rail grid background with subtle gliding light pulses
 * and gentle pointer-following spotlight reveal.
 */
export function KineticRailBackground() {
  const [pos, setPos] = useState({ x: -400, y: -400 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current?.parentElement;
    if (!el) return;
    const onMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    };
    const onLeave = () => setPos({ x: -400, y: -400 });
    el.addEventListener('mousemove', onMove);
    el.addEventListener('mouseleave', onLeave);
    return () => {
      el.removeEventListener('mousemove', onMove);
      el.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Crisp 1px base geometric rail grid */}
      <div
        className="absolute inset-0 opacity-[0.55] dark:opacity-[0.3]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(113,113,122,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(113,113,122,0.18) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 85% 80% at 50% 42%, black 45%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 80% at 50% 42%, black 45%, transparent 100%)',
        }}
      />

      {/* Pointer-following subtle highlight */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(320px circle at ${pos.x}px ${pos.y}px, rgba(16,185,129,0.13), transparent 75%)`,
        }}
      />

      {/* Calm horizontal & vertical kinetic rail pulses */}
      <div className="animate-rail-beam-x absolute left-0 top-[144px] h-[2px] w-44 bg-gradient-to-r from-transparent via-emerald-500/80 to-transparent" />
      <div
        className="animate-rail-beam-x absolute left-0 top-[336px] h-[2px] w-52 bg-gradient-to-r from-transparent via-blue-500/70 to-transparent"
        style={{ animationDelay: '2.8s' }}
      />
      <div
        className="animate-rail-beam-x absolute left-0 bottom-[144px] h-[2px] w-44 bg-gradient-to-r from-transparent via-emerald-500/70 to-transparent"
        style={{ animationDelay: '5.4s' }}
      />
      <div
        className="animate-rail-beam-y absolute left-[192px] top-0 h-36 w-[2px] bg-gradient-to-b from-transparent via-emerald-500/65 to-transparent"
        style={{ animationDelay: '1.4s' }}
      />
      <div
        className="animate-rail-beam-y absolute right-[192px] top-0 h-36 w-[2px] bg-gradient-to-b from-transparent via-blue-500/60 to-transparent"
        style={{ animationDelay: '4.1s' }}
      />
    </div>
  );
}
