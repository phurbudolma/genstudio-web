import { useEffect, useRef } from 'react';

export function GlassPanel({ visible }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (visible) {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = 'glassScaleIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) forwards';
    } else {
      el.style.animation = 'glassFadeOut 0.2s ease-in forwards';
    }
  }, [visible]);

  return (
    <div
      ref={ref}
      className="glass-panel-overlay"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 42,
        borderRadius: 'inherit',
        opacity: 0,
        pointerEvents: 'none',
        userSelect: 'none',
        boxShadow: [
          '0 -1px 0 0 rgba(255,255,255,0.85)',
          '-1px 0 0 0 rgba(255,255,255,0.85)',
          '0 1px 0 0 rgba(0,0,0,0.18)',
          '1px 0 0 0 rgba(0,0,0,0.18)',
          'inset 1px 1px 0 0 rgba(255,255,255,0.6)',
          'inset 2px 2px 3px 0 rgba(255,255,255,0.25)',
          'inset -1px -1px 0 0 rgba(0,0,0,0.10)',
          'inset -2px -2px 3px 0 rgba(0,0,0,0.07)',
          '0 0 0 1px rgba(200,220,255,0.35)',
          '0 8px 32px 0 rgba(80,120,200,0.10)',
        ].join(', '),
        background: 'rgba(255,255,255,0.08)',
        backdropFilter: 'blur(0.5px)',
        WebkitBackdropFilter: 'blur(0.5px)',
      }}
    />
  );
}
