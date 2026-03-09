import { forwardRef } from 'react';
import { SFSymbol } from './SFSymbol';

export const GlassButton = forwardRef(function GlassButton(
  { symbol, children, active, onClick, title, size = 28, style, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      onClick={onClick}
      title={title}
      {...props}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: size,
        height: size,
        padding: '0 5px',
        border: 'none',
        borderRadius: 100,
        cursor: 'pointer',
        color: '#1a1a1a',
        background: active ? 'rgba(0, 0, 0, 0.08)' : 'transparent',
        transition: 'background 0.15s',
        ...style,
      }}
    >
      {symbol ? <SFSymbol name={symbol} size={13} /> : children}
    </button>
  );
});

export function GlassButtonGroup({ children, style }) {
  return (
    <div className="glass-pill" style={style}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: 4, position: 'relative', zIndex: 1 }}>
        {children}
      </div>
    </div>
  );
}
