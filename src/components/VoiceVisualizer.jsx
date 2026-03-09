import { useRef, useEffect } from 'react';

const BAR_COUNT = 32;
const MIN_HEIGHT = 2;
const MAX_HEIGHT = 40;

/**
 * Animated frequency bars driven by a Web Audio AnalyserNode.
 * Falls back to gentle idle animation when no analyser is connected.
 */
export function VoiceVisualizer({ analyserRef, isListening }) {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const dataArrayRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    };
    resize();

    const gradient = ctx.createLinearGradient(0, 0, canvas.getBoundingClientRect().width, 0);
    gradient.addColorStop(0, '#6366f1');
    gradient.addColorStop(0.2, '#3b82f6');
    gradient.addColorStop(0.4, '#06b6d4');
    gradient.addColorStop(0.6, '#10b981');
    gradient.addColorStop(0.8, '#a855f7');
    gradient.addColorStop(1, '#ec4899');

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;

      ctx.clearRect(0, 0, width, height);

      const analyser = analyserRef?.current;
      let heights = new Array(BAR_COUNT).fill(MIN_HEIGHT);

      if (analyser && isListening) {
        const bufferLength = analyser.frequencyBinCount;
        if (!dataArrayRef.current || dataArrayRef.current.length !== bufferLength) {
          dataArrayRef.current = new Uint8Array(bufferLength);
        }
        analyser.getByteFrequencyData(dataArrayRef.current);

        const step = Math.max(1, Math.floor(bufferLength / BAR_COUNT));
        for (let i = 0; i < BAR_COUNT; i++) {
          const idx = Math.min(i * step, bufferLength - 1);
          const value = dataArrayRef.current[idx] / 255;
          heights[i] = MIN_HEIGHT + value * (MAX_HEIGHT - MIN_HEIGHT);
        }
      } else if (isListening) {
        const t = Date.now() / 1000;
        for (let i = 0; i < BAR_COUNT; i++) {
          heights[i] = MIN_HEIGHT + Math.sin(t * 2 + i * 0.3) * 3 + 3;
        }
      }

      const totalGap = (BAR_COUNT - 1) * 3;
      const barWidth = Math.max(1.5, (width - totalGap) / BAR_COUNT);

      for (let i = 0; i < BAR_COUNT; i++) {
        const x = i * (barWidth + 3);
        const barH = heights[i];
        const y = (height - barH) / 2;

        ctx.beginPath();
        const radius = Math.min(barWidth / 2, barH / 2, 2);
        ctx.roundRect(x, y, barWidth, barH, radius);
        ctx.fillStyle = gradient;
        ctx.fill();
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [analyserRef, isListening]);

  return (
    <canvas
      ref={canvasRef}
      className="voice-visualizer-canvas"
    />
  );
}
