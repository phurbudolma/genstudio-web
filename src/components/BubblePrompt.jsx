import { useState, useRef, useEffect, useMemo } from 'react';
import { Html } from '@react-three/drei';
import { useStore } from '../store/useStore';
import { useAiPlaceholder } from '../hooks/useAiPlaceholder';
import { sendSceneMessage } from '../services/sceneAI';
import arrowUpIcon from '../icons/arrow-up.svg';

function getDefaultActions(obj) {
  const actions = [];

  if (obj.type === 'npc') {
    if (!obj.npc?.appearance) {
      actions.push({ label: 'Describe look', prefill: 'Make them look like ' });
    } else {
      actions.push({ label: 'Update look', prefill: 'Change their look to ' });
    }
    if (!obj.npc?.personality) {
      actions.push({ label: 'Set personality', prefill: 'Their personality is ' });
    } else {
      actions.push({ label: 'Update personality', prefill: 'Make them more ' });
    }
  }

  actions.push({ label: 'Change color', prefill: 'Change the color to ' });
  actions.push({ label: 'Resize', prefill: 'Make it ' });
  actions.push({ label: 'Move', prefill: 'Move it to ' });

  return actions;
}

export function BubblePrompt({ object, position }) {
  const [input, setInput] = useState('');
  const [showChips, setShowChips] = useState(true);
  const inputRef = useRef(null);
  const isAiThinking = useStore((s) => s.isAiThinking);
  const aiPlaceholder = useAiPlaceholder();

  const aiSuggestions = useStore((s) => s.suggestions[object.id]);
  const quickActions = useMemo(
    () => (aiSuggestions?.length ? aiSuggestions : getDefaultActions(object)),
    [aiSuggestions, object],
  );

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 80);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = async () => {
    const trimmed = input.trim();
    if (!trimmed || isAiThinking) return;

    const contextMessage = `For "${object.name}" (id: "${object.id}"): ${trimmed}`;

    useStore.getState().setAiThinking(true, 'object');
    useStore.getState().addChatMessage('user', contextMessage);

    try {
      const { displayText, rawContent } = await sendSceneMessage(contextMessage);
      useStore.getState().addChatMessage('assistant', displayText, rawContent);
    } catch (err) {
      useStore.getState().addChatMessage('assistant', `Error: ${err.message}`);
    } finally {
      useStore.getState().setAiThinking(false);
    }

    setInput('');
    setShowChips(true);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
    e.stopPropagation();
  };

  const handleChipClick = (prefill) => {
    setInput(prefill);
    setShowChips(false);
    inputRef.current?.focus();
  };

  const bubbleY = (position?.[1] || 0) + 2.5;

  return (
    <Html
      position={[position?.[0] || 0, bubbleY, position?.[2] || 0]}
      center
      transform={false}
      style={{ pointerEvents: 'auto' }}
      zIndexRange={[100, 0]}
    >
      <div
        className="bubble-prompt-container"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="bubble-prompt-card">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (e.target.value && showChips) setShowChips(false);
              if (!e.target.value) setShowChips(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={aiPlaceholder}
            disabled={isAiThinking}
            className="bubble-prompt-input"
          />
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isAiThinking}
            className="bubble-prompt-send"
          >
            {isAiThinking ? (
              <span className="bubble-thinking-dots">
                <span className="bubble-dot" />
                <span className="bubble-dot" style={{ animationDelay: '150ms' }} />
                <span className="bubble-dot" style={{ animationDelay: '300ms' }} />
              </span>
            ) : (
              <img src={arrowUpIcon} alt="" className="bubble-prompt-icon" />
            )}
          </button>
        </div>

        {showChips && !isAiThinking && (
          <div className="bubble-prompt-chips">
            {quickActions.map((action) => (
              <button
                key={action.label}
                onClick={() => handleChipClick(action.prefill)}
                className="bubble-chip"
              >
                {action.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </Html>
  );
}
