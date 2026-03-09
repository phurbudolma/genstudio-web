import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Spinner } from '@radix-ui/themes';
import { useStore } from '../store/useStore';
import plusIcon from '../icons/plus.svg';
import arrowUpIcon from '../icons/arrow-up.svg';

function HorizonIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path
        d="M2.12 10.44A10 10 0 0 1 21.88 10.44L18.42 10.98A6.5 6.5 0 0 0 5.58 10.98Z"
        fill="#202020"
      />
      <path
        d="M21.88 13.56A10 10 0 0 1 2.12 13.56L5.58 13.02A6.5 6.5 0 0 0 18.42 13.02Z"
        fill="#202020"
      />
    </svg>
  );
}

const CAPABILITIES = [
  { verb: 'Retheme', rest: ' this game (try "retheme as sci-fi)' },
  { verb: 'Add or modify sections', rest: ', weapons, enemies, etc.' },
  { verb: 'Adjust', rest: ' tuning controls and game balance' },
  { verb: 'Ask', rest: ' questions about any aspect of the design' },
];

export function GameDetailChat() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const messages = useStore((s) => s.gameDetailMessages);
  const addMessage = useStore((s) => s.addGameDetailMessage);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = async () => {
    const text = input.trim();
    if (!text || loading) return;

    addMessage('user', text);
    setInput('');
    setLoading(true);

    setTimeout(() => {
      addMessage('assistant', `I'd be happy to help with that! Let me work on "${text}" for you.`);
      setLoading(false);
    }, 1200);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <motion.div
      className="gd-chat-panel"
      initial={{ opacity: 0, x: -30 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
    >
      <div className="gd-chat-header">
        <HorizonIcon />
      </div>

      <div className="gd-chat-body">
        <div className="gd-chat-welcome">
          <h2 className="gd-welcome-title">
            Welcome to{' '}
            <span className="gd-accent">Game Design Studio!</span>
          </h2>

          <p className="gd-welcome-subtitle">
            Hi! I am your AI assistant! You can:
          </p>

          <ul className="gd-capabilities">
            {CAPABILITIES.map((cap) => (
              <li key={cap.verb}>
                <strong className="gd-accent">{cap.verb}</strong>
                {cap.rest}
              </li>
            ))}
          </ul>

          <p className="gd-welcome-hint">
            Click a section tab on the right to explore the document
          </p>
        </div>

        {messages.length > 0 && (
          <div className="gd-chat-messages">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`gd-chat-bubble gd-chat-bubble-${msg.role}`}
              >
                {msg.content}
              </div>
            ))}
            {loading && (
              <div className="gd-chat-bubble gd-chat-bubble-assistant gd-typing">
                <span /><span /><span />
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      <motion.div
        className="gd-chat-input-area"
        layoutId="prompt-shell"
        transition={{ type: 'spring', stiffness: 180, damping: 28 }}
      >
        <div className="gd-chat-input-row">
          <textarea
            ref={textareaRef}
            className="gd-chat-textarea"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe what you'd like to change..."
            disabled={loading}
            rows={1}
          />
        </div>
        <div className="prompt-actions">
          <div className="prompt-actions-left">
            <button className="prompt-icon-btn" title="Add tool" disabled={loading}>
              <img src={plusIcon} alt="" className="prompt-icon-img" />
            </button>
          </div>
          {loading ? (
            <Spinner size="1" />
          ) : (
            <button
              className="prompt-icon-btn"
              onClick={handleSubmit}
              title="Send"
              disabled={!input.trim()}
            >
              <img src={arrowUpIcon} alt="" className="prompt-icon-img" />
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
