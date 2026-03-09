import { useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';

const STROKE_COLOR = 'rgba(30, 30, 40, 0.85)';
const LINE_CAP = 'round';
const LINE_JOIN = 'round';

const DRAW_SIZES = [3, 6, 10, 16, 24];
const ERASE_SIZES = [24, 36, 52, 72, 96];
const MAX_UNDO = 30;

export const DrawingCanvas = forwardRef(function DrawingCanvas(
  { active, subtool, brushSize, onContentChange },
  ref,
) {
  const canvasRef = useRef(null);
  const isDrawing = useRef(false);
  const lastPoint = useRef(null);
  const hasStrokes = useRef(false);
  const undoStack = useRef([]);

  const strokeWidth = DRAW_SIZES[brushSize] ?? DRAW_SIZES[0];
  const eraserWidth = ERASE_SIZES[brushSize] ?? ERASE_SIZES[0];

  const notifyContentChange = useCallback(
    (next) => {
      if (next !== hasStrokes.current) {
        hasStrokes.current = next;
        onContentChange?.(next);
      }
    },
    [onContentChange],
  );

  const undo = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (undoStack.current.length === 0) return;
    undoStack.current.pop();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (undoStack.current.length > 0) {
      ctx.putImageData(undoStack.current[undoStack.current.length - 1], 0, 0);
      notifyContentChange(true);
    } else {
      notifyContentChange(false);
    }
  }, [notifyContentChange]);

  useImperativeHandle(
    ref,
    () => ({
      captureDrawing: () => {
        const canvas = canvasRef.current;
        if (!canvas || !hasStrokes.current) return null;
        return canvas.toDataURL('image/png');
      },
      hasContent: () => hasStrokes.current,
      undo,
    }),
    [undo],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const resize = () => {
      const w = parent.clientWidth;
      const h = parent.clientHeight;

      const prevWidth = canvas.width;
      const prevHeight = canvas.height;

      if (prevWidth > 0 && prevHeight > 0) {
        const temp = document.createElement('canvas');
        temp.width = prevWidth;
        temp.height = prevHeight;
        temp.getContext('2d')?.drawImage(canvas, 0, 0);
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d')?.drawImage(temp, 0, 0);
      } else {
        canvas.width = w;
        canvas.height = h;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!active) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      isDrawing.current = false;
      lastPoint.current = null;
      hasStrokes.current = false;
      undoStack.current = [];
      onContentChange?.(false);
    }
  }, [active, onContentChange]);

  const getPoint = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startDrawing = useCallback(
    (e) => {
      if (!active) return;
      if (e.button !== 0) return;
      isDrawing.current = true;
      lastPoint.current = getPoint(e);

      if (subtool === 'draw') {
        const ctx = canvasRef.current?.getContext('2d');
        if (!ctx) return;
        ctx.beginPath();
        ctx.arc(lastPoint.current.x, lastPoint.current.y, strokeWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = STROKE_COLOR;
        ctx.fill();
        notifyContentChange(true);
      }
    },
    [active, subtool, strokeWidth, notifyContentChange],
  );

  const draw = useCallback(
    (e) => {
      if (!active || !isDrawing.current || !lastPoint.current) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const current = getPoint(e);

      if (subtool === 'draw') {
        ctx.beginPath();
        ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
        ctx.lineTo(current.x, current.y);
        ctx.strokeStyle = STROKE_COLOR;
        ctx.lineWidth = strokeWidth;
        ctx.lineCap = LINE_CAP;
        ctx.lineJoin = LINE_JOIN;
        ctx.stroke();
        notifyContentChange(true);
      } else if (subtool === 'erase') {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
        ctx.lineTo(current.x, current.y);
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = eraserWidth;
        ctx.lineCap = LINE_CAP;
        ctx.lineJoin = LINE_JOIN;
        ctx.stroke();
        ctx.restore();
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const isEmpty = !data.some((v, i) => i % 4 === 3 && v > 0);
        notifyContentChange(!isEmpty);
      }

      lastPoint.current = current;
    },
    [active, subtool, strokeWidth, eraserWidth, notifyContentChange],
  );

  const stopDrawing = useCallback(() => {
    if (isDrawing.current) {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
          undoStack.current.push(snapshot);
          if (undoStack.current.length > MAX_UNDO) {
            undoStack.current.shift();
          }
        }
      }
    }
    isDrawing.current = false;
    lastPoint.current = null;
  }, []);

  useEffect(() => {
    if (!active) return;
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [active, undo]);

  const cursorRef = useRef(null);
  const cursorRadius = subtool === 'erase' ? eraserWidth / 2 : strokeWidth / 2 + 3;

  const handleMouseMove = useCallback(
    (e) => {
      const el = cursorRef.current;
      if (el) {
        el.style.transform = `translate(${e.clientX - cursorRadius}px, ${e.clientY - cursorRadius}px)`;
      }
      draw(e);
    },
    [draw, cursorRadius],
  );

  const handleMouseLeave = useCallback(() => {
    const el = cursorRef.current;
    if (el) el.style.opacity = '0';
    stopDrawing();
  }, [stopDrawing]);

  const handleMouseEnter = useCallback(() => {
    const el = cursorRef.current;
    if (el) el.style.opacity = '1';
  }, []);

  return (
    <>
      {active && (
        <div
          ref={cursorRef}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: cursorRadius * 2,
            height: cursorRadius * 2,
            borderRadius: '50%',
            opacity: 0,
            willChange: 'transform',
            pointerEvents: 'none',
            zIndex: 100,
            border:
              subtool === 'erase'
                ? '1.5px solid rgba(100,100,120,0.6)'
                : '1.5px solid rgba(30,30,40,0.7)',
            background:
              subtool === 'erase' ? 'rgba(255,255,255,0.15)' : 'rgba(30,30,40,0.12)',
            boxShadow:
              subtool === 'erase'
                ? '0 0 0 0.5px rgba(255,255,255,0.3)'
                : '0 0 0 0.5px rgba(0,0,0,0.15)',
          }}
        />
      )}
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          zIndex: 43,
          pointerEvents: active ? 'all' : 'none',
          cursor: active ? 'none' : 'default',
          touchAction: 'none',
          borderRadius: 'inherit',
        }}
        onMouseDown={startDrawing}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDrawing}
        onMouseLeave={handleMouseLeave}
        onMouseEnter={handleMouseEnter}
      />
    </>
  );
});
