import { useRef, useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Spinner } from '@radix-ui/themes';
import { useStore } from '../store/useStore';
import { sendSceneMessage } from '../services/sceneAI';
import { imageToScene } from '../services/imageToScene';
import { apeGenerateImage, apeGetFileAsBlob } from '../api/ape';
import { useAiPlaceholder } from '../hooks/useAiPlaceholder';
import { AuthImage } from './AuthImage';
import plusIcon from '../icons/plus.svg';
import arrowUpIcon from '../icons/arrow-up.svg';

const SPRING = { type: 'spring', stiffness: 180, damping: 28 };

const isImageRequest = (text) =>
  /\b(generate|create|make|draw|paint|design|render|concept|sketch)\b.*\b(image|picture|art|illustration|icon|sprite|texture|asset|concept)\b/i.test(text) ||
  /\b(image|picture|art|illustration|icon|sprite|texture|concept)\b.*\b(of|for|with)\b/i.test(text);

function ImageCard({ msg, onMake3D }) {
  const [mode, setMode] = useState('draft');

  return (
    <div className="cs-bubble cs-bubble-assistant cs-image-card">
        <AuthImage
          fileId={msg.imageFileId}
          fileType={msg.imageFileType || null}
          alt={msg.content}
          className="cs-image"
          draggable={false}
        />
      <span className="cs-image-caption">{msg.content}</span>
      {onMake3D && (
        <div className="cs-image-actions">
          <div className="cs-mode-toggle">
            <button
              className={`cs-mode-option ${mode === 'draft' ? 'active' : ''}`}
              onClick={() => setMode('draft')}
            >
              Draft
            </button>
            <button
              className={`cs-mode-option ${mode === 'meshgen' ? 'active' : ''}`}
              onClick={() => setMode('meshgen')}
            >
              MeshGen
            </button>
          </div>
          <button
            className="cs-make3d-btn"
            onClick={() => onMake3D(msg.imageFileId, msg.prompt || msg.content, mode, msg.imageFileType)}
          >
            <Make3DIcon />
            Make 3D
          </button>
        </div>
      )}
    </div>
  );
}

function ChatMessage({ msg, onMake3D }) {
  if (msg.role === 'user') {
    return (
      <div className="cs-bubble cs-bubble-user">
        <span>{msg.content}</span>
      </div>
    );
  }

  if (msg.imageFileId) {
    return <ImageCard msg={msg} onMake3D={onMake3D} />;
  }

  return (
    <div className="cs-bubble cs-bubble-assistant">
      <span>{msg.content}</span>
    </div>
  );
}

function Make3DIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l9 4.5v9L12 21l-9-4.5v-9L12 3z" />
      <path d="M12 12l9-4.5" />
      <path d="M12 12v9" />
      <path d="M12 12L3 7.5" />
    </svg>
  );
}

export function LeftSidebar({ onMeshGen }) {
  const messages = useStore((s) => s.chatMessages);
  const isAiThinking = useStore((s) => s.isAiThinking);
  const scrollRef = useRef(null);
  const textareaRef = useRef(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const aiPlaceholder = useAiPlaceholder();

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const fileToDataUrl = useCallback(async (fileId, fileType) => {
    const blobUrl = await apeGetFileAsBlob(fileId, fileType || null);
    const res = await fetch(blobUrl);
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  }, []);

  const handleMake3D = useCallback(async (fileId, prompt, mode, fileType) => {
    const store = useStore.getState();

    try {
      const dataUrl = await fileToDataUrl(fileId, fileType);

      if (mode === 'draft') {
        store.addChatMessage('assistant', `Building draft scene from "${prompt}"...`);
        store.setAiThinking(true, 'vision');
        await imageToScene(dataUrl, (step) => {
          store.setVisionStep(step);
        });
        store.setAiThinking(false);
        store.setVisionStep(null);
      } else {
        if (!onMeshGen) return;
        store.addChatMessage('assistant', `Starting MeshGen for "${prompt}"...`);
        onMeshGen(dataUrl, prompt);
      }
    } catch (err) {
      store.addChatMessage('assistant', `Failed to start 3D generation: ${err.message}`);
      store.setAiThinking(false);
      store.setVisionStep(null);
    }
  }, [onMeshGen, fileToDataUrl]);

  const handleSubmit = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const store = useStore.getState();
    store.addChatMessage('user', text);
    setInput('');
    setLoading(true);

    try {
      if (isImageRequest(text)) {
        store.setAiThinking(true, 'image');

        const meshReadyPrompt = `${text}, 3D render style, simple clean geometry, solid plain white background, centered object, no shadows`;
        const result = await apeGenerateImage({
          prompt: meshReadyPrompt,
          quality: 'low',
        });
        const fileId = result.file_id || result.data?.[0]?.file_id;

        if (fileId) {
          useStore.getState().addChatMessage('assistant', `Generated concept for "${text}"`, undefined, {
            imageFileId: fileId,
            prompt: text,
          });
        } else {
          useStore.getState().addChatMessage('assistant', 'Image generation completed but no image was returned.');
        }
      } else {
        store.setAiThinking(true, 'chat');
        const { displayText, rawContent } = await sendSceneMessage(text);
        useStore.getState().addChatMessage('assistant', displayText, rawContent);
      }
    } catch (err) {
      useStore.getState().addChatMessage('assistant', `Something went wrong: ${err.message}`);
    } finally {
      setLoading(false);
      useStore.getState().setAiThinking(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="sidebar sidebar-left cs-panel">
      <div className="cs-messages" ref={scrollRef}>
        {messages.map((msg) => (
          <ChatMessage key={msg.id} msg={msg} onMake3D={handleMake3D} />
        ))}
        {isAiThinking && (
          <div className="cs-bubble cs-bubble-assistant cs-typing">
            <span /><span /><span />
          </div>
        )}
      </div>

      <motion.div
        className="cs-input-area"
        layoutId="prompt-shell"
        transition={SPRING}
      >
        <textarea
          ref={textareaRef}
          className="prompt-textarea"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={aiPlaceholder}
          disabled={loading}
          rows={1}
        />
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
    </div>
  );
}
