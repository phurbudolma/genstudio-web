import { useRef, useState, useCallback } from 'react';
import { setThumbstick, requestJump } from '../systems/characterInput';

const BASE_SIZE = 120;
const KNOB_SIZE = 48;
const MAX_DIST = (BASE_SIZE - KNOB_SIZE) / 2;
const DEADZONE = 0.1;

function ThumbstickPad() {
  const baseRef = useRef(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const centerRef = useRef({ x: 0, y: 0 });

  const updateFromPointer = useCallback((clientX, clientY) => {
    const center = centerRef.current;
    const dx = clientX - center.x;
    const dy = clientY - center.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const clampedDist = Math.min(dist, MAX_DIST);
    const angle = Math.atan2(dy, dx);

    const clampedX = clampedDist * Math.cos(angle);
    const clampedY = clampedDist * Math.sin(angle);

    setKnobPos({ x: clampedX, y: clampedY });

    let normalX = clampedX / MAX_DIST;
    let normalY = -clampedY / MAX_DIST;

    if (Math.abs(normalX) < DEADZONE) normalX = 0;
    if (Math.abs(normalY) < DEADZONE) normalY = 0;

    setThumbstick(normalX, normalY);
  }, []);

  const handlePointerDown = useCallback((e) => {
    e.preventDefault();
    const rect = baseRef.current.getBoundingClientRect();
    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    if (e.pointerId !== undefined) {
      baseRef.current.setPointerCapture(e.pointerId);
    }
    updateFromPointer(e.clientX, e.clientY);
  }, [updateFromPointer]);

  const handlePointerMove = useCallback((e) => {
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    updateFromPointer(e.clientX, e.clientY);
  }, [updateFromPointer]);

  const handlePointerUp = useCallback(() => {
    setKnobPos({ x: 0, y: 0 });
    setThumbstick(0, 0);
  }, []);

  return (
    <div
      ref={baseRef}
      className="thumbstick-base"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{ touchAction: 'none' }}
    >
      <div
        className="thumbstick-knob"
        style={{
          transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
        }}
      />
    </div>
  );
}

function JumpButton() {
  const handlePointerDown = useCallback((e) => {
    e.preventDefault();
    requestJump();
  }, []);

  return (
    <button
      className="jump-button"
      onPointerDown={handlePointerDown}
      style={{ touchAction: 'none' }}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5" />
        <path d="M5 12l7-7 7 7" />
      </svg>
    </button>
  );
}

export function CharacterControls() {
  return (
    <div className="character-controls">
      <ThumbstickPad />
      <JumpButton />
    </div>
  );
}
