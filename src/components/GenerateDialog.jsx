import { useState, useEffect, useRef } from 'react';

const GLASS = {
  background: 'rgba(255,255,255,0.97)',
  backdropFilter: 'blur(24px)',
  WebkitBackdropFilter: 'blur(24px)',
  border: '1px solid rgba(0,0,0,0.08)',
  boxShadow: '0 12px 48px rgba(0,0,0,0.16), 0 2px 8px rgba(0,0,0,0.07)',
};

const DARK_BTN = {
  background: 'rgba(30,30,40,0.88)',
  color: '#fff',
  border: '1px solid transparent',
};

const CHIP_INACTIVE = {
  background: 'rgba(0,0,0,0.05)',
  color: '#444',
  border: '1px solid rgba(0,0,0,0.08)',
};

const LIGHT_BTN = {
  background: 'rgba(0,0,0,0.05)',
  color: '#444',
  border: '1px solid rgba(0,0,0,0.08)',
};

function Icon({ d, size = 13, spin = false, strokeWidth = '1.75' }) {
  const paths = Array.isArray(d) ? d : [d];
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round"
      style={spin ? { animation: 'spin 1s linear infinite' } : undefined}
    >
      {paths.map((p, i) => <path key={i} d={p} />)}
    </svg>
  );
}

const ICON_PATHS = {
  minimize: 'M4 12h16',
  spinner: 'M21 12a9 9 0 1 1-6.219-8.56',
  sparkles: [
    'm12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z',
    'M5 3v4', 'M19 17v4', 'M3 5h4', 'M17 19h4',
  ],
  box: [
    'M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z',
    'm3.3 7 8.7 5 8.7-5', 'M12 22V12',
  ],
  refresh: [
    'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8',
    'M21 3v5h-5',
    'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16',
    'M8 16H3v5',
  ],
  close: ['M18 6 6 18', 'm6 6 12 12'],
};

export function GenerateDialog({
  state,
  suggestions,
  resultImage,
  onConfirm,
  onCancel,
  onTryAgain,
  onAddToScene,
  onMinimize,
  meshStatus = 'idle',
  meshProgress = 0,
  errorMessage = null,
  genMode = 'draft',
  onGenModeChange,
}) {
  const [selectedChip, setSelectedChip] = useState(0);
  const [customPrompt, setCustomPrompt] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (suggestions.length > 0) {
      setSelectedChip(0);
      setCustomPrompt(suggestions[0]);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [suggestions]);

  const handleChipClick = (idx) => {
    setSelectedChip(idx);
    setCustomPrompt(suggestions[idx]);
    inputRef.current?.focus();
  };

  const handleConfirm = () => {
    const prompt = customPrompt.trim();
    if (!prompt) return;
    onConfirm(prompt);
  };

  if (state === 'idle') return null;

  const headerLabel =
    state === 'error'
      ? 'Something went wrong'
      : state === 'interpreting'
        ? 'Reading your sketch…'
        : state === 'generating'
          ? 'Generating with Nano-Banana…'
          : state === 'result'
            ? 'Generated result'
            : 'What should this become?';

  const showSpinner = state === 'interpreting' || state === 'generating';

  return (
    <div className="generate-dialog" style={{ ...GLASS, width: 300, borderRadius: 12, overflow: 'hidden' }}>
      {/* Header */}
      <div className="generate-dialog-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: '#9ca3af' }}>
            {showSpinner
              ? <Icon d={ICON_PATHS.spinner} size={13} spin strokeWidth="2" />
              : <Icon d={ICON_PATHS.sparkles} size={13} />}
          </span>
          <span style={{ fontSize: 12, fontWeight: 500, color: '#6b7280' }}>{headerLabel}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {onMinimize && (meshStatus === 'generating' || meshStatus === 'loading') && (
            <button
              className="generate-dialog-close"
              onClick={onMinimize}
              aria-label="Minimize"
              title="Continue editing while generating"
            >
              <Icon d={ICON_PATHS.minimize} size={12} strokeWidth="2.5" />
            </button>
          )}
          <button className="generate-dialog-close" onClick={onCancel} aria-label="Close">
            <Icon d={ICON_PATHS.close} size={12} strokeWidth="2" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="generate-dialog-body">
        {state === 'interpreting' && (
          <div className="generate-dialog-spinner">
            <Icon d={ICON_PATHS.spinner} size={18} spin strokeWidth="2" />
            <span>Interpreting sketch…</span>
          </div>
        )}

        {state === 'suggesting' && (
          <>
            {suggestions.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {suggestions.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => handleChipClick(i)}
                    className="generate-chip"
                    style={selectedChip === i ? DARK_BTN : CHIP_INACTIVE}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                ref={inputRef}
                type="text"
                value={customPrompt}
                onChange={(e) => {
                  setCustomPrompt(e.target.value);
                  setSelectedChip(-1);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirm();
                  if (e.key === 'Escape') onCancel();
                }}
                placeholder="Describe what to generate…"
                className="generate-input"
              />
              <button
                onClick={handleConfirm}
                disabled={!customPrompt.trim()}
                className="generate-input-btn"
                style={{ ...DARK_BTN, borderRadius: 4 }}
                aria-label="Generate"
              >
                <Icon d={ICON_PATHS.sparkles} size={13} />
              </button>
            </div>
          </>
        )}

        {state === 'generating' && (
          <div className="generate-dialog-spinner" style={{ paddingTop: 24, paddingBottom: 24 }}>
            <Icon d={ICON_PATHS.spinner} size={28} spin strokeWidth="2" />
            <span>This may take 15–30 seconds…</span>
          </div>
        )}

        {state === 'error' && (
          <div style={{ padding: '16px 0', textAlign: 'center' }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>⚠</div>
            <p style={{ fontSize: 13, color: '#ef4444', marginBottom: 12 }}>
              {errorMessage || 'An unexpected error occurred.'}
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <button onClick={onTryAgain} className="generate-action-btn" style={LIGHT_BTN}>
                <Icon d={ICON_PATHS.refresh} size={13} />
                Retry
              </button>
              <button onClick={onCancel} className="generate-action-btn" style={DARK_BTN}>
                Close
              </button>
            </div>
          </div>
        )}

        {state === 'result' && resultImage && (
          <>
            <div className="vision-gen-toggle">
              <button
                className={`vision-gen-option ${genMode === 'draft' ? 'active' : ''}`}
                onClick={() => onGenModeChange?.('draft')}
                disabled={meshStatus === 'generating' || meshStatus === 'loading'}
              >
                Draft
              </button>
              <button
                className={`vision-gen-option ${genMode === 'meshgen' ? 'active' : ''}`}
                onClick={() => onGenModeChange?.('meshgen')}
                disabled={meshStatus === 'generating' || meshStatus === 'loading'}
              >
                MeshGen
              </button>
            </div>

            <div className="generate-result-image">
              <img src={resultImage} alt="Generated 3D object" />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
              {onAddToScene && meshStatus !== 'done' && (
                <button
                  onClick={onAddToScene}
                  disabled={meshStatus === 'generating' || meshStatus === 'loading'}
                  className="generate-add-scene-btn"
                  style={{
                    background:
                      meshStatus === 'generating' || meshStatus === 'loading'
                        ? 'rgba(30,30,40,0.65)'
                        : 'rgba(30,30,40,0.88)',
                    color: '#fff',
                    border: '1px solid transparent',
                  }}
                >
                  {meshStatus === 'generating' || meshStatus === 'loading' ? (
                    <>
                      <Icon d={ICON_PATHS.spinner} size={14} spin strokeWidth="2" />
                      <span>
                        {meshStatus === 'loading'
                          ? 'Loading model…'
                          : `Generating 3D… ${Math.round(meshProgress * 100)}%`}
                      </span>
                    </>
                  ) : (
                    <>
                      <Icon d={ICON_PATHS.box} size={14} />
                      <span>Add to Scene</span>
                    </>
                  )}
                </button>
              )}

              {meshStatus === 'done' && (
                <div className="generate-added-badge">
                  <Icon d={ICON_PATHS.box} size={14} />
                  <span>Added to scene</span>
                </div>
              )}

              {meshStatus === 'failed' && (
                <div style={{ fontSize: 12, color: '#ef4444', textAlign: 'center', padding: '4px 0' }}>
                  3D generation failed — you can try again or use the 2D result.
                </div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={onTryAgain} className="generate-action-btn" style={LIGHT_BTN}>
                  <Icon d={ICON_PATHS.refresh} size={13} />
                  Try again
                </button>
                <button onClick={onCancel} className="generate-action-btn" style={DARK_BTN}>
                  Done
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
