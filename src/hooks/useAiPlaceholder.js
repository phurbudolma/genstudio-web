import { useState, useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';

const PHRASES = {
  scene: [
    'Sculpting your world\u2026',
    'Arranging the stage\u2026',
    'Placing objects in space\u2026',
    'Shaping your scene\u2026',
    'Building something great\u2026',
  ],
  vision: [
    'Reading the image\u2026',
    'Translating pixels to polygons\u2026',
    'Recreating what it sees\u2026',
    'Interpreting the scene\u2026',
    'Turning vision into 3D\u2026',
  ],
  object: [
    'Tweaking the details\u2026',
    'Reshaping your object\u2026',
    'Applying your changes\u2026',
    'Fine-tuning the look\u2026',
  ],
  chat: [
    'Thinking creatively\u2026',
    'Dreaming in 3D\u2026',
    'Conjuring ideas\u2026',
    'Mixing light and shadow\u2026',
    'Imagining possibilities\u2026',
  ],
};

const ROTATE_MS = 3000;
const DEFAULT_PLACEHOLDER = 'Ask anything\u2026';

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function useAiPlaceholder() {
  const isAiThinking = useStore((s) => s.isAiThinking);
  const context = useStore((s) => s.aiThinkingContext);
  const [phrase, setPhrase] = useState(DEFAULT_PLACEHOLDER);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (!isAiThinking) {
      setPhrase(DEFAULT_PLACEHOLDER);
      clearInterval(intervalRef.current);
      return;
    }

    const pool = PHRASES[context] || PHRASES.chat;
    setPhrase(pickRandom(pool));

    intervalRef.current = setInterval(() => {
      setPhrase((prev) => {
        let next = pickRandom(pool);
        while (next === prev && pool.length > 1) next = pickRandom(pool);
        return next;
      });
    }, ROTATE_MS);

    return () => clearInterval(intervalRef.current);
  }, [isAiThinking, context]);

  return phrase;
}
