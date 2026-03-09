import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Spinner } from '@radix-ui/themes';
import { apeGenerateImage, apeFileUrl } from '../api/ape';
import { syncMessages } from '../api/sync';
import { useStore } from '../store/useStore';
import { sendSceneMessage } from '../services/sceneAI';
import { imageToScene } from '../services/imageToScene';
import { useAiPlaceholder } from '../hooks/useAiPlaceholder';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import { VoiceVisualizer } from './VoiceVisualizer';

import imgRedCar from '../assets/sample-photos/photo-of-a-red-car.jpeg';
import imgCabin from '../assets/sample-photos/photo-of-a-cabin.jpeg';
import imgTree from '../assets/sample-photos/photo-of-a-lush-green-tree-in-a-serene-and-joyful-.jpeg';
import imgRobot from '../assets/sample-photos/photo-of-a-robot.jpeg';
import imgCastle from '../assets/sample-photos/photo-of-a-castle.jpeg';
import imgLego from '../assets/sample-photos/photo-of-a-messy-lego-building-colorful.jpeg';
import plusIcon from '../icons/plus.svg';
import arrowUpIcon from '../icons/arrow-up.svg';

const PILL_STYLE = {
  background: 'rgba(255,255,255,0.92)',
  backdropFilter: 'blur(16px)',
  WebkitBackdropFilter: 'blur(16px)',
  border: '1px solid rgba(0,0,0,0.08)',
  boxShadow: '0 4px 20px rgba(0,0,0,0.12), 0 1px 4px rgba(0,0,0,0.06)',
};

const PILL_ACTIVE = {
  background: 'rgba(30, 30, 40, 0.90)',
  backdropFilter: 'blur(16px)',
  WebkitBackdropFilter: 'blur(16px)',
  border: '1px solid rgba(255,255,255,0.15)',
  boxShadow: '0 4px 20px rgba(0,0,0,0.25), 0 1px 4px rgba(0,0,0,0.15)',
};

const SPRING = { type: 'spring', stiffness: 200, damping: 26 };
const CONTENT_ANIM = { duration: 0.35, ease: 'easeInOut' };

const VISION_PRESETS = [
  { id: 'car', label: 'Red Car', url: imgRedCar },
  { id: 'cabin', label: 'Cabin', url: imgCabin },
  { id: 'tree', label: 'Tree', url: imgTree },
  { id: 'robot', label: 'Robot', url: imgRobot },
  { id: 'castle', label: 'Castle', url: imgCastle },
  { id: 'lego', label: 'Lego', url: imgLego },
];

function PenIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
    </svg>
  );
}

function EraserIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
      <path d="M22 21H7" />
      <path d="m5 11 9 9" />
    </svg>
  );
}

function ImageIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

function UploadIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function CameraIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

function MicIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <line x1="12" y1="20" x2="12" y2="22" />
    </svg>
  );
}

function SparklesIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    </svg>
  );
}

function SpinnerSmallIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}
      style={{ animation: 'spin 1s linear infinite' }}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

export { PenIcon };

async function urlToDataUrl(url) {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

async function fileToDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function WebcamPopover({ onCapture, onClose, anchorRef }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const popoverRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [pos, setPos] = useState(null);

  useEffect(() => {
    if (!anchorRef?.current) return;
    const update = () => {
      const rect = anchorRef.current.getBoundingClientRect();
      const popoverWidth = 320;
      let left = rect.left + rect.width / 2 - popoverWidth / 2;
      left = Math.max(12, Math.min(left, window.innerWidth - popoverWidth - 12));
      setPos({ bottom: window.innerHeight - rect.top + 12, left });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [anchorRef]);

  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } })
      .then((stream) => {
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => { if (!cancelled) setReady(true); };
        }
      })
      .catch(() => {
        if (!cancelled) setError('Camera access denied');
      });

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) onClose();
    };
    const handleEscape = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  const capture = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    onCapture(dataUrl);
  };

  if (!pos) return null;

  return createPortal(
    <div
      className="webcam-popover"
      ref={popoverRef}
      style={{ position: 'fixed', bottom: pos.bottom, left: pos.left }}
    >
      {error ? (
        <div className="webcam-error">
          <span>{error}</span>
          <button className="webcam-close-btn" onClick={onClose}>Close</button>
        </div>
      ) : (
        <>
          <video ref={videoRef} autoPlay playsInline muted className="webcam-video" />
          {!ready && (
            <div className="webcam-loading">
              <Spinner size="2" />
            </div>
          )}
          <div className="webcam-controls">
            <button className="webcam-capture-btn" onClick={capture} disabled={!ready} title="Take photo">
              <div className="webcam-shutter" />
            </button>
          </div>
          <button className="webcam-dismiss-btn" onClick={onClose} title="Cancel">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </>
      )}
    </div>,
    document.body
  );
}

export function FloatingPrompt({
  project,
  onAssetCreated,
  onMessagesUpdate,
  drawMode,
  setDrawMode,
  subtool,
  setSubtool,
  brushSize,
  setBrushSize,
  onMeshGen,
  onGenerateClick,
  generateDisabled,
  generateBusy,
}) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState(project?.conversationId || null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraBtnRef = useRef(null);
  const [showWebcam, setShowWebcam] = useState(false);
  const isAiThinking = useStore((s) => s.isAiThinking);

  const visionMode = useStore((s) => s.visionMode);
  const visionImage = useStore((s) => s.visionImage);
  const visionProcessing = useStore((s) => s.visionProcessing);
  const visionStep = useStore((s) => s.visionStep);
  const visionGenMode = useStore((s) => s.visionGenMode);
  const voiceMode = useStore((s) => s.voiceMode);
  const voiceTranscriptVisible = useStore((s) => s.voiceTranscriptVisible);

  const appView = useStore((s) => s.appView);
  const aiPlaceholder = useAiPlaceholder();

  const handleVoiceCommand = useCallback(async (text) => {
    const store = useStore.getState();
    store.setAiThinking(true, 'voice');
    store.addChatMessage('user', text);

    try {
      const { displayText, rawContent } = await sendSceneMessage(text);
      store.addChatMessage('assistant', displayText, rawContent);
    } catch (err) {
      console.error('[Voice] Command failed:', err);
      store.addChatMessage('assistant', `Voice command failed: ${err.message}`);
    } finally {
      store.setAiThinking(false);
    }
  }, []);

  const {
    isListening,
    transcript,
    interimTranscript,
    supported: voiceSupported,
    start: startListening,
    stop: stopListening,
    analyserRef,
  } = useVoiceRecognition({ onCommand: handleVoiceCommand, silenceMs: 1200 });

  const handleVoiceClick = useCallback(() => {
    if (drawMode) setDrawMode(false);
    if (visionMode) useStore.getState().resetVision();
    const store = useStore.getState();

    if (voiceMode) {
      stopListening();
      store.setVoiceMode(false);
    } else {
      store.setVoiceMode(true);
      startListening();
    }
  }, [drawMode, setDrawMode, visionMode, voiceMode, startListening, stopListening]);

  const mode = voiceMode ? 'voice' : visionMode ? 'vision' : drawMode ? 'draw' : 'text';

  useEffect(() => {
    if (appView !== 'editor') return;
    const pending = useStore.getState().consumePendingPrompt();
    if (!pending) return;

    const timer = setTimeout(async () => {
      setLoading(true);
      const store = useStore.getState();
      store.setAiThinking(true, 'chat');
      store.addChatMessage('user', pending);

      try {
        const { displayText, rawContent } = await sendSceneMessage(pending);
        useStore.getState().addChatMessage('assistant', displayText, rawContent);
      } catch (err) {
        console.error('[PendingPrompt] Failed:', err);
        useStore.getState().addChatMessage('assistant', `Something went wrong: ${err.message}`);
      } finally {
        setLoading(false);
        useStore.getState().setAiThinking(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [appView]);

  useEffect(() => {
    if (project?.conversationId && !conversationId) {
      setConversationId(project.conversationId);
    }
  }, [project?.conversationId, conversationId]);


  const persistMessages = async (msgs) => {
    if (!project?.id) return;
    try {
      await syncMessages(project.id, msgs);
    } catch (err) {
      console.error('Failed to sync messages:', err);
    }
  };

  const isSceneRequest = (text) => {
    return /\b(add|place|put|create|spawn|insert|remove|delete|move|resize|scale|rename|color|change|make|bigger|smaller|taller|wider)\b.*\b(cube|box|sphere|ball|cylinder|cone|object|npc|character|person|guard|wall|floor|tree|house|building|tower|table|chair|it|them|him|her)\b/i.test(text) ||
      /\b(cube|box|sphere|ball|cylinder|cone|npc|character|person|guard)\b/i.test(text) && /\b(add|place|put|create|make)\b/i.test(text);
  };

  const isImageRequest = (text) => {
    return (
      /\b(generate|create|make|draw|paint|design|render)\b.*\b(image|picture|art|illustration|icon|sprite|texture|asset)\b/i.test(text) ||
      /\b(image|picture|art|illustration|icon|sprite|texture)\b.*\b(of|for|with)\b/i.test(text)
    );
  };

  const handleSubmit = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const store = useStore.getState();
    if (store.appView === 'landing') {
      store.setPendingPrompt(text);
      setInput('');
      store.setAppView('editor');
      return;
    }

    const now = Date.now();
    const userMsg = {
      id: `msg_${now}_user`,
      role: 'user',
      content: text,
      timestamp: now / 1000,
      imageURL: null,
      sentBy: 'web',
    };

    setInput('');
    setLoading(true);
    if (onMessagesUpdate) onMessagesUpdate(userMsg);

    try {
      if (isImageRequest(text)) {
        const result = await apeGenerateImage({
          prompt: text,
          model: project?.settings?.imageModel || 'gpt-image-1',
        });

        const fileId = result.file_id || result.data?.[0]?.file_id;
        if (fileId && onAssetCreated) {
          onAssetCreated({
            fileId,
            source: 'generated',
            prompt: text,
            format: 'png',
            fileType: 'web_generated',
          });
        }

        const imageURL = fileId ? apeFileUrl(fileId, 'web_generated') : null;
        const imgNow = Date.now();
        const assistMsg = {
          id: `msg_${imgNow}_imggen`,
          role: 'assistant',
          content: `Image generated for: "${text}"`,
          timestamp: imgNow / 1000,
          imageURL,
          sentBy: 'web',
        };

        if (onMessagesUpdate) onMessagesUpdate(assistMsg);
        await persistMessages([userMsg, assistMsg]);
      } else if (isSceneRequest(text)) {
        useStore.getState().setAiThinking(true, 'scene');
        useStore.getState().addChatMessage('user', text);

        const { displayText, rawContent } = await sendSceneMessage(text);

        useStore.getState().addChatMessage('assistant', displayText, rawContent);

        const assistNow = Date.now();
        const assistMsg = {
          id: `msg_${assistNow}_assistant`,
          role: 'assistant',
          content: displayText,
          timestamp: assistNow / 1000,
          imageURL: null,
          sentBy: 'web',
        };
        if (onMessagesUpdate) onMessagesUpdate(assistMsg);
      } else {
        useStore.getState().setAiThinking(true, 'chat');
        useStore.getState().addChatMessage('user', text);

        const { displayText, rawContent } = await sendSceneMessage(text);

        useStore.getState().addChatMessage('assistant', displayText, rawContent);

        const assistNow = Date.now();
        const assistMsg = {
          id: `msg_${assistNow}_assistant`,
          role: 'assistant',
          content: displayText,
          timestamp: assistNow / 1000,
          imageURL: null,
          sentBy: 'web',
        };
        if (onMessagesUpdate) onMessagesUpdate(assistMsg);
      }
    } catch (err) {
      const errMsg = {
        role: 'error',
        content: `Error: ${err.message}`,
        timestamp: Date.now() / 1000,
      };
      if (onMessagesUpdate) onMessagesUpdate(errMsg);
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

  const handlePenClick = () => {
    if (visionMode) useStore.getState().resetVision();
    if (voiceMode) { stopListening(); useStore.getState().setVoiceMode(false); }
    if (mode === 'draw') {
      if (subtool !== 'draw') {
        setSubtool('draw');
      } else {
        setDrawMode(false);
      }
    } else {
      setDrawMode(true);
      setSubtool('draw');
    }
  };

  const handleVisionClick = () => {
    if (drawMode) setDrawMode(false);
    if (voiceMode) { stopListening(); useStore.getState().setVoiceMode(false); }
    const store = useStore.getState();
    if (visionMode) {
      store.resetVision();
    } else {
      store.setVisionMode(true);
    }
  };

  const runVisionPipeline = async (dataUrl, label) => {
    const store = useStore.getState();
    const genMode = store.visionGenMode;

    if (genMode === 'meshgen') {
      store.addChatMessage('user', `Generate 3D mesh from image: ${label}`);
      store.setVisionProcessing(false);
      store.setAiThinking(false);
      store.resetVision();
      if (onMeshGen) onMeshGen(dataUrl, label);
      return;
    }

    store.addChatMessage('user', `Build a 3D scene from image: ${label}`);
    await imageToScene(dataUrl, (step) => {
      store.setVisionStep(step);
    });
  };

  const handlePresetSelect = async (preset) => {
    if (visionProcessing) return;
    const store = useStore.getState();
    store.setVisionProcessing(true);
    store.setVisionImage(preset.url);
    store.setAiThinking(true, 'vision');

    try {
      const dataUrl = await urlToDataUrl(preset.url);
      await runVisionPipeline(dataUrl, preset.label);
    } catch (err) {
      console.error('Vision pipeline failed:', err);
      store.addChatMessage('assistant', `Failed to process image: ${err.message}`);
    } finally {
      store.setVisionProcessing(false);
      store.setAiThinking(false);
      store.setVisionStep(null);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/') || visionProcessing) return;

    const store = useStore.getState();
    store.setVisionProcessing(true);
    store.setAiThinking(true, 'vision');

    try {
      const dataUrl = await fileToDataUrl(file);
      store.setVisionImage(dataUrl);
      await runVisionPipeline(dataUrl, file.name);
    } catch (err) {
      console.error('Vision pipeline failed:', err);
      store.addChatMessage('assistant', `Failed to process image: ${err.message}`);
    } finally {
      store.setVisionProcessing(false);
      store.setAiThinking(false);
      store.setVisionStep(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleWebcamCapture = async (dataUrl) => {
    setShowWebcam(false);
    if (visionProcessing) return;

    const store = useStore.getState();
    store.setVisionProcessing(true);
    store.setAiThinking(true, 'vision');

    try {
      store.setVisionImage(dataUrl);
      await runVisionPipeline(dataUrl, 'webcam photo');
    } catch (err) {
      console.error('Vision pipeline failed:', err);
      store.addChatMessage('assistant', `Failed to process image: ${err.message}`);
    } finally {
      store.setVisionProcessing(false);
      store.setAiThinking(false);
      store.setVisionStep(null);
    }
  };

  const stepLabel = visionStep === 'analyzing'
    ? 'Analyzing image...'
    : visionStep === 'building'
      ? 'Building scene...'
      : null;

  return (
    <div className={`fp-wrapper fp-wrapper-${mode} ${(isAiThinking || mode === 'voice') ? 'ai-active' : ''}`}>
      <motion.div
        className={`floating-prompt fp-mode-${mode}`}
        layout
        layoutId="prompt-shell"
        transition={SPRING}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {mode === 'voice' ? (
            <motion.div
              key="voice"
              className="fp-voice-section"
              initial={{ opacity: 0, filter: 'blur(4px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, filter: 'blur(4px)' }}
              transition={CONTENT_ANIM}
            >
              <VoiceVisualizer analyserRef={analyserRef} isListening={isListening} />

              {voiceTranscriptVisible && (transcript || interimTranscript) && (
                <div className="voice-transcript">
                  {transcript && <span className="voice-transcript-final">{transcript}</span>}
                  {interimTranscript && <span className="voice-transcript-interim">{interimTranscript}</span>}
                </div>
              )}

              <button
                className="voice-transcript-toggle"
                onClick={() => useStore.getState().setVoiceTranscriptVisible(!voiceTranscriptVisible)}
                title={voiceTranscriptVisible ? 'Hide transcript' : 'Show transcript'}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </button>

              <button
                onClick={handleVoiceClick}
                className="fp-close-btn"
                title="Exit voice mode"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </motion.div>
          ) : mode === 'vision' ? (
            <motion.div
              key="vision"
              className="fp-vision-section"
              initial={{ opacity: 0, filter: 'blur(4px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, filter: 'blur(4px)' }}
              transition={CONTENT_ANIM}
            >
              <div className="vision-gen-toggle">
                <button
                  className={`vision-gen-option ${visionGenMode === 'draft' ? 'active' : ''}`}
                  onClick={() => useStore.getState().setVisionGenMode('draft')}
                  disabled={visionProcessing}
                >
                  Draft
                </button>
                <button
                  className={`vision-gen-option ${visionGenMode === 'meshgen' ? 'active' : ''}`}
                  onClick={() => useStore.getState().setVisionGenMode('meshgen')}
                  disabled={visionProcessing}
                >
                  MeshGen
                </button>
              </div>

              <div className="vision-row">
                {visionProcessing ? (
                  <div className="vision-processing">
                    <Spinner size="2" />
                    <span className="vision-step-label">{stepLabel}</span>
                  </div>
                ) : (
                  <>
                    <div className="vision-gallery">
                      {VISION_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          className={`vision-preset-btn ${visionImage === preset.url ? 'active' : ''}`}
                          onClick={() => handlePresetSelect(preset)}
                          title={preset.label}
                        >
                          <img
                            src={preset.url}
                            alt={preset.label}
                            className="vision-preset-thumb"
                            draggable={false}
                          />
                        </button>
                      ))}
                      <button
                        className="vision-preset-btn vision-upload-btn"
                        onClick={() => fileInputRef.current?.click()}
                        title="Upload image"
                      >
                        <UploadIcon size={18} />
                      </button>
                      <button
                        ref={cameraBtnRef}
                        className="vision-preset-btn vision-camera-btn"
                        onClick={() => setShowWebcam((v) => !v)}
                        title="Take photo with webcam"
                      >
                        <CameraIcon size={18} />
                      </button>
                      {showWebcam && (
                        <WebcamPopover
                          anchorRef={cameraBtnRef}
                          onCapture={handleWebcamCapture}
                          onClose={() => setShowWebcam(false)}
                        />
                      )}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleFileUpload}
                    />
                  </>
                )}

                <button
                  onClick={handleVisionClick}
                  className="fp-close-btn"
                  title="Exit vision mode"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </motion.div>
          ) : mode === 'text' ? (
            <motion.div
              key="text"
              className="fp-text-section"
              initial={{ opacity: 0, filter: 'blur(4px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, filter: 'blur(4px)' }}
              transition={CONTENT_ANIM}
            >
              <textarea
                ref={textareaRef}
                className="prompt-textarea"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={appView === 'landing' ? 'Describe your idea...' : aiPlaceholder}
                disabled={loading}
                rows={1}
              />
              <div className="prompt-actions">
                <div className="prompt-actions-left">
                  <button
                    className="prompt-icon-btn"
                    title="Add tool"
                    disabled={loading}
                  >
                    <img src={plusIcon} alt="" className="prompt-icon-img" />
                  </button>

                  {appView !== 'landing' && (
                    <button
                      className="prompt-icon-btn"
                      onClick={handlePenClick}
                      title="Magic Marker"
                    >
                      <PenIcon size={16} className="icon-dark" />
                    </button>
                  )}

                  {appView !== 'landing' && (
                    <button
                      className="prompt-icon-btn"
                      onClick={handleVisionClick}
                      title="Vision — build scene from image"
                    >
                      <ImageIcon size={16} className="icon-dark" />
                    </button>
                  )}

                  {appView !== 'landing' && voiceSupported && (
                    <button
                      className="prompt-icon-btn"
                      onClick={handleVoiceClick}
                      title="Voice of God — speak to shape the scene"
                    >
                      <MicIcon size={16} className="icon-dark" />
                    </button>
                  )}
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
          ) : (
            <motion.div
              key="draw"
              className="fp-draw-section"
              initial={{ opacity: 0, filter: 'blur(4px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, filter: 'blur(4px)' }}
              transition={CONTENT_ANIM}
            >
              <button
                onClick={handlePenClick}
                className="subtool-btn"
                style={subtool === 'draw' ? PILL_ACTIVE : PILL_STYLE}
                title="Draw (click again to exit)"
                aria-label="Draw tool"
                aria-pressed={subtool === 'draw'}
              >
                <PenIcon size={18} className={subtool === 'draw' ? 'icon-white' : 'icon-dark'} />
              </button>

              <button
                onClick={() => setSubtool(subtool === 'erase' ? 'draw' : 'erase')}
                className="subtool-btn"
                style={subtool === 'erase' ? PILL_ACTIVE : PILL_STYLE}
                title="Eraser"
                aria-label="Eraser tool"
                aria-pressed={subtool === 'erase'}
              >
                <EraserIcon size={18} className={subtool === 'erase' ? 'icon-white' : 'icon-dark'} />
              </button>

              <div className="brush-size-pill" style={PILL_STYLE}>
                <span className="brush-size-label">Brush</span>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={1}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="brush-slider"
                  style={{ width: 72 }}
                  aria-label="Brush size"
                />
              </div>

              <div className="fp-draw-divider" />

              <button
                onClick={onGenerateClick}
                disabled={generateDisabled}
                className="fp-draw-generate"
                title="Generate with AI"
                aria-label="Interpret drawing and generate"
              >
                {generateBusy ? (
                  <SpinnerSmallIcon size={14} className="icon-white" />
                ) : (
                  <SparklesIcon size={14} className="icon-white" />
                )}
                <span>Generate</span>
              </button>

              <button
                onClick={() => setDrawMode(false)}
                className="fp-close-btn"
                title="Exit draw mode"
                aria-label="Exit draw mode"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
