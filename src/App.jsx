import { useState, useCallback, useRef, useEffect } from 'react';
import { Theme } from '@radix-ui/themes';
import { motion, AnimatePresence } from 'framer-motion';
import { useSync } from './hooks/useSync';
import { useProject } from './hooks/useProject';
import { useSceneObjects } from './hooks/useSceneObjects';
import { useStore } from './store/useStore';
import { apeInterpretDrawing, apeGenerateFromDrawing } from './api/ape';
import { generateMesh, pollMeshStatus, fetchMeshAsset } from './api/metaWand';
import { imageToScene } from './services/imageToScene';
import { SceneCanvas } from './components/SceneCanvas';
import { LeftSidebar } from './components/LeftSidebar';
import { RightSidebar } from './components/RightSidebar';
import { FloatingPrompt } from './components/FloatingPrompt';
import { LandingView } from './components/LandingView';
import { GameDetailChat } from './components/GameDetailChat';
import { GameDetailView } from './components/GameDetailView';
import { DrawingCanvas } from './components/DrawingCanvas';
import { GlassPanel } from './components/GlassPanel';
import { GenerateDialog } from './components/GenerateDialog';
import { GlassButton, GlassButtonGroup } from './components/GlassButton';
import { SyncIndicator } from './components/SyncIndicator';
import { CharacterControls } from './components/CharacterControls';
import { installTestHarness } from './services/sceneTestHarness';

function MoveIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 9l-3 3 3 3" /><path d="M9 5l3-3 3 3" /><path d="M15 19l-3 3-3-3" /><path d="M19 9l3 3-3 3" />
      <line x1="2" y1="12" x2="22" y2="12" /><line x1="12" y1="2" x2="12" y2="22" />
    </svg>
  );
}

function ChatBubbleIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
    </svg>
  );
}

function BackArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="10" height="6" viewBox="0 0 10 6" fill="none">
      <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SidebarCollapseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <rect x="1.5" y="2.5" width="13" height="11" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <line x1="6" y1="2.5" x2="6" y2="13.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function MeshProgressPill({ status, progress }) {
  const isActive = status === 'generating' || status === 'loading';
  const isDone = status === 'done';
  const isFailed = status === 'failed';

  return (
    <div className="glass-pill mesh-progress-pill-wrapper">
      <div className="mesh-progress-pill">
        {isActive && (
          <>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1s linear infinite' }}>
              <path d="M21 12a9 9 0 1 1-6.219-8.56" />
            </svg>
            <span>
              {status === 'loading' ? 'Loading model…' : `3D ${Math.round(progress * 100)}%`}
            </span>
          </>
        )}
        {isDone && (
          <>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            <span style={{ color: '#22c55e' }}>Added to scene</span>
          </>
        )}
        {isFailed && (
          <>
            <span style={{ fontSize: 13 }}>⚠</span>
            <span style={{ color: '#ef4444' }}>3D failed</span>
          </>
        )}
      </div>
    </div>
  );
}

function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <path d="M6 4l15 8-15 8V4z" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <rect x="5" y="5" width="14" height="14" rx="2" />
    </svg>
  );
}

function InteractionModeToggle() {
  const interactionMode = useStore((s) => s.interactionMode);
  const toggle = useStore((s) => s.toggleInteractionMode);
  const isTransform = interactionMode === 'transform';

  return (
    <GlassButtonGroup>
      <GlassButton
        active={isTransform}
        onClick={() => useStore.getState().setInteractionMode('transform')}
        title="Transform mode (G/R/S)"
      >
        <MoveIcon />
      </GlassButton>
      <GlassButton
        active={!isTransform}
        onClick={() => useStore.getState().setInteractionMode('edit')}
        title="AI Edit mode"
      >
        <ChatBubbleIcon />
      </GlassButton>
    </GlassButtonGroup>
  );
}

function HeroMorphImage({ src, sourceRect }) {
  const [targetRect, setTargetRect] = useState(null);

  useEffect(() => {
    let rafId;
    let attempts = 0;
    const find = () => {
      const el = document.querySelector('.gd-hero');
      if (el) {
        const r = el.getBoundingClientRect();
        setTargetRect({ top: r.top, left: r.left, width: r.width, height: r.height });
      } else if (attempts++ < 30) {
        rafId = requestAnimationFrame(find);
      }
    };
    rafId = requestAnimationFrame(find);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <motion.img
      src={src}
      alt=""
      style={{
        position: 'fixed',
        objectFit: 'cover',
        zIndex: 9999,
        pointerEvents: 'none',
      }}
      initial={{
        top: sourceRect.top,
        left: sourceRect.left,
        width: sourceRect.width,
        height: sourceRect.height,
        borderRadius: 200,
      }}
      animate={targetRect ? {
        top: targetRect.top,
        left: targetRect.left,
        width: targetRect.width,
        height: targetRect.height,
        borderRadius: 24,
      } : undefined}
      transition={{ type: 'spring', stiffness: 120, damping: 24, mass: 0.8 }}
      onAnimationComplete={() => {
        if (targetRect) {
          useStore.getState().clearHeroMorphRect();
        }
      }}
    />
  );
}

function HeroMorphOverlay() {
  const heroMorphRect = useStore((s) => s.heroMorphRect);
  const activeTemplate = useStore((s) => s.activeTemplate);
  const appView = useStore((s) => s.appView);

  if (!heroMorphRect || !activeTemplate || appView !== 'gameDetail') return null;

  return <HeroMorphImage src={activeTemplate.gif || activeTemplate.image} sourceRect={heroMorphRect} />;
}

export default function App() {
  const [projectId, setProjectId] = useState(null);
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(false);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false);
  const [messages, setMessages] = useState([]);

  // Magic Marker state
  const [drawMode, setDrawMode] = useState(false);
  const [subtool, setSubtool] = useState('draw');
  const [brushSize, setBrushSize] = useState(0);
  const [canvasHasContent, setCanvasHasContent] = useState(false);
  const canvasRef = useRef(null);

  // Generation pipeline state (owned here so we can render dialog at viewport level)
  const [dialogState, setDialogState] = useState('idle');
  const [suggestions, setSuggestions] = useState([]);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [meshStatus, setMeshStatus] = useState('idle');
  const [meshProgress, setMeshProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isGeneratingInBackground, setIsGeneratingInBackground] = useState(false);
  const [drawGenMode, setDrawGenMode] = useState('draft');
  const capturedDrawingRef = useRef(null);
  const lastPromptRef = useRef('');
  const activeSceneObjectRef = useRef(null);

  const { project, setProject, syncing, error, refresh } = useSync(projectId);
  const { addAsset, createAssetRecord } = useProject(project, setProject, refresh);
  const sceneObjects = useSceneObjects();

  useEffect(() => { installTestHarness(); }, []);

  const handleSceneBind = useCallback((scene, camera) => {
    sceneObjects.bindScene(scene, camera);
  }, [sceneObjects]);

  const handleAssetCreated = useCallback(
    async (assetInfo) => {
      const asset = createAssetRecord(assetInfo);
      await addAsset(asset);
    },
    [createAssetRecord, addAsset],
  );

  const handleMessagesUpdate = useCallback((msg) => {
    setMessages((prev) => [...prev, msg]);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.contentEditable === 'true';

      if (e.key === 'Escape') {
        const store = useStore.getState();
        if (dialogState !== 'idle') {
          handleDialogCancel();
        } else if (store.visionMode) {
          store.resetVision();
        } else if (store.insideGroupId) {
          store.exitGroup();
        } else if (store.selectedGroupId) {
          store.deselectPrimitive();
        } else if (store.selectedPrimitiveId) {
          store.deselectPrimitive();
        } else if (sceneObjects.selectedId) {
          sceneObjects.deselectAll();
        } else if (drawMode) {
          setDrawMode(false);
        }
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && !isTyping) {
        const store = useStore.getState();
        if (store.selectedGroupId) {
          e.preventDefault();
          store.removeGroup(store.selectedGroupId);
        } else if (store.selectedPrimitiveId) {
          e.preventDefault();
          store.removeObject(store.selectedPrimitiveId);
        } else if (sceneObjects.selectedId) {
          e.preventDefault();
          sceneObjects.deleteObject(sceneObjects.selectedId);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawMode, dialogState, sceneObjects.selectedId]);

  // Suppress right-click context menu in draw mode
  useEffect(() => {
    if (!drawMode) return;
    const suppress = (e) => e.preventDefault();
    const suppressRight = (e) => { if (e.button !== 0) e.preventDefault(); };
    window.addEventListener('contextmenu', suppress);
    window.addEventListener('mousedown', suppressRight, { capture: true });
    return () => {
      window.removeEventListener('contextmenu', suppress);
      window.removeEventListener('mousedown', suppressRight, { capture: true });
    };
  }, [drawMode]);

  // --- Generation pipeline handlers ---
  const handleSparklesClick = async () => {
    const dataUrl = canvasRef.current?.captureDrawing();
    if (!dataUrl) return;
    capturedDrawingRef.current = dataUrl;
    setGeneratedImage(null);
    setDialogState('interpreting');

    try {
      const sug = await apeInterpretDrawing({ drawingDataUrl: dataUrl });
      setSuggestions(sug);
      setDialogState('suggesting');
    } catch (err) {
      console.error('Sketch interpretation failed:', err);
      setErrorMessage('Failed to interpret sketch. Check your network connection.');
      setDialogState('error');
    }
  };

  const handleDialogConfirm = async (prompt) => {
    const dataUrl = capturedDrawingRef.current;
    if (!dataUrl) return;
    lastPromptRef.current = prompt;
    setDialogState('generating');

    try {
      const result = await apeGenerateFromDrawing({ drawingDataUrl: dataUrl, prompt });
      setGeneratedImage(result.data);
      setDialogState('result');
    } catch (err) {
      console.error('Generation failed:', err);
      setErrorMessage('Image generation failed. Please try again.');
      setDialogState('error');
    }
  };

  const handleTryAgain = async () => {
    const dataUrl = capturedDrawingRef.current;
    if (!dataUrl) return;
    setGeneratedImage(null);
    setDialogState('generating');

    try {
      const result = await apeGenerateFromDrawing({ drawingDataUrl: dataUrl, prompt: lastPromptRef.current });
      setGeneratedImage(result.data);
      setDialogState('result');
    } catch (err) {
      console.error('Generation retry failed:', err);
      setErrorMessage('Image generation failed on retry. Please try again.');
      setDialogState('error');
    }
  };

  const runMeshPipeline = useCallback(async (imageDataUrl, prompt) => {
    const objId = sceneObjects.addObject(imageDataUrl, prompt);
    if (!objId) return;
    activeSceneObjectRef.current = objId;
    setMeshStatus('generating');
    setMeshProgress(0);
    setIsGeneratingInBackground(true);

    try {
      const { taskId } = await generateMesh({ imageDataUrl, prompt });

      const POLL_INTERVAL = 5000;
      const MAX_POLLS = 120;
      let polls = 0;

      while (polls < MAX_POLLS) {
        await new Promise((r) => setTimeout(r, POLL_INTERVAL));
        polls++;

        const result = await pollMeshStatus({ taskId });
        sceneObjects.updateProgress(objId, result.progress);
        setMeshProgress(result.progress);

        if (result.status === 'completed' && result.success) break;
        if (result.status === 'failed') {
          const reason = result.message ? ` (${result.message})` : '';
          throw new Error(`3D generation failed on Meta Wand${reason}`);
        }
      }

      if (polls >= MAX_POLLS) throw new Error('3D generation timed out (>10 min).');

      setMeshStatus('loading');
      const asset = await fetchMeshAsset({ taskId });

      await sceneObjects.loadMesh(objId, asset.meshBase64, asset.format);
      setMeshStatus('done');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Mesh generation failed';
      sceneObjects.markFailed(objId, msg);
      setMeshStatus('failed');
      console.error('Mesh pipeline failed:', msg);
    }
  }, [sceneObjects]);

  const handleAddToScene = useCallback(async () => {
    const imageDataUrl = generatedImage;
    const prompt = lastPromptRef.current;
    if (!imageDataUrl) return;

    if (drawGenMode === 'draft') {
      const store = useStore.getState();
      store.setAiThinking(true, 'vision');
      store.addChatMessage('user', `Build 3D scene from sketch: ${prompt}`);
      try {
        await imageToScene(imageDataUrl, (step) => {
          store.setVisionStep(step);
        });
      } catch (err) {
        console.error('Draft scene build failed:', err);
        store.addChatMessage('assistant', `Failed to build scene: ${err.message}`);
      } finally {
        store.setAiThinking(false);
        store.setVisionStep(null);
      }
      setDialogState('idle');
      setSuggestions([]);
      setGeneratedImage(null);
      setErrorMessage(null);
      capturedDrawingRef.current = null;
      lastPromptRef.current = '';
      setDrawMode(false);
    } else {
      await runMeshPipeline(imageDataUrl, prompt);
    }
  }, [generatedImage, drawGenMode, runMeshPipeline]);

  const handleVisionMeshGen = useCallback(async (imageDataUrl, prompt) => {
    await runMeshPipeline(imageDataUrl, prompt || '3D object from image');
  }, [runMeshPipeline]);

  const handleDialogCancel = () => {
    setDialogState('idle');
    setSuggestions([]);
    setGeneratedImage(null);
    setMeshStatus('idle');
    setMeshProgress(0);
    setErrorMessage(null);
    activeSceneObjectRef.current = null;
    capturedDrawingRef.current = null;
    lastPromptRef.current = '';
  };

  const handleErrorRetry = async () => {
    setErrorMessage(null);
    if (capturedDrawingRef.current) {
      handleSparklesClick();
    }
  };

  const handleMinimize = useCallback(() => {
    setIsGeneratingInBackground(true);
    setDialogState('idle');
    setSuggestions([]);
    setGeneratedImage(null);
    setErrorMessage(null);
    capturedDrawingRef.current = null;
    lastPromptRef.current = '';
    setDrawMode(false);
  }, []);

  useEffect(() => {
    if (!isGeneratingInBackground) return;
    if (meshStatus === 'done' || meshStatus === 'failed') {
      const timer = setTimeout(() => {
        setIsGeneratingInBackground(false);
        setMeshStatus('idle');
        setMeshProgress(0);
        activeSceneObjectRef.current = null;
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isGeneratingInBackground, meshStatus]);

  const isDialogActive = dialogState !== 'idle';
  const isSparklesBusy = dialogState === 'interpreting' || dialogState === 'generating';

  const appView = useStore((s) => s.appView);
  const activeProjectName = useStore((s) => s.activeProjectName);
  const characterMode = useStore((s) => s.characterMode);
  const isLanding = appView === 'landing';
  const isGameDetail = appView === 'gameDetail';
  const isEditor = appView === 'editor';
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    if (isLanding) setSceneReady(false);
  }, [isLanding]);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  return (
    <Theme appearance="light" accentColor="blue" grayColor="slate" radius="medium" panelBackground="translucent">
      <div className={`app-shell ${isLanding ? 'app-shell-landing' : 'app-shell-editor'}`}>
        {/* Left sidebar — only in editor */}
        {isEditor && (
          <div className={`sidebar-slot sidebar-slot-left ${leftSidebarOpen ? 'open' : ''}`}>
            {leftSidebarOpen && <LeftSidebar onMeshGen={handleVisionMeshGen} />}
          </div>
        )}

        {/* Main viewport area */}
        <div className="viewport-container" style={(isLanding || isGameDetail) ? { background: '#f5f5f5' } : undefined}>

          {/* Placeholder — visible during container morph, fades out when 3D scene is ready */}
          <AnimatePresence>
            {isEditor && !sceneReady && (
              <motion.div
                className="scene-placeholder"
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              />
            )}
          </AnimatePresence>

          {/* Editor layers — staggered fade-in so container morph is visible first */}
          <AnimatePresence>
            {isEditor && (
              <motion.div
                className="editor-content"
                initial={{ opacity: 0 }}
                animate={{ opacity: sceneReady ? 1 : 0 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="scene-wrapper" style={{ left: leftSidebarOpen ? -328 : 0 }}>
                  <SceneCanvas
                    drawMode={drawMode}
                    onTick={sceneObjects.tick}
                    onSceneBind={handleSceneBind}
                    sceneObjects={sceneObjects}
                    onReady={handleSceneReady}
                  />
                </div>

                <GlassPanel visible={drawMode} />
                <DrawingCanvas
                  ref={canvasRef}
                  active={drawMode}
                  subtool={subtool}
                  brushSize={brushSize}
                  onContentChange={setCanvasHasContent}
                />

                <div className="viewport-overlay">
                  <div className="overlay-top-left">
                    <GlassButtonGroup>
                      <GlassButton
                        onClick={() => setLeftSidebarOpen((v) => !v)}
                        title="Toggle sidebar"
                      >
                        <SidebarCollapseIcon />
                      </GlassButton>
                      <GlassButton
                        onClick={() => useStore.getState().setAppView('landing')}
                        title="Back to home"
                      >
                        <BackArrowIcon />
                      </GlassButton>
                      <span className="editor-project-name">{activeProjectName || 'Untitled'}</span>
                    </GlassButtonGroup>
                  </div>

                  <div className="overlay-top-right">
                    {isGeneratingInBackground && meshStatus !== 'idle' && (
                      <MeshProgressPill status={meshStatus} progress={meshProgress} />
                    )}
                    {projectId && (
                      <SyncIndicator syncing={syncing} error={error} onRefresh={refresh} />
                    )}
                    <InteractionModeToggle />
                    <GlassButtonGroup>
                      <GlassButton
                        active={characterMode}
                        onClick={() => useStore.getState().toggleCharacterMode()}
                        title={characterMode ? 'Stop preview' : 'Play preview (WASD + Space)'}
                      >
                        {characterMode ? <StopIcon /> : <PlayIcon />}
                      </GlassButton>
                    </GlassButtonGroup>
                    <GlassButtonGroup>
                      <GlassButton
                        symbol="􀅴"
                        active={rightSidebarOpen}
                        onClick={() => setRightSidebarOpen((v) => !v)}
                        title="Toggle inspector"
                      />
                    </GlassButtonGroup>
                  </div>
                </div>

                <AnimatePresence>
                  {characterMode && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <CharacterControls />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Landing view overlay */}
          <AnimatePresence>
            {isLanding && <LandingView />}
          </AnimatePresence>

          {/* Game detail view */}
          <AnimatePresence>
            {isGameDetail && (
              <motion.div
                className="gd-layout"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
              >
                <div className="gd-top-bar">
                  <div className="gd-top-bar-left">
                    <button
                      className="editor-back-btn"
                      onClick={() => {
                        useStore.getState().setAppView('landing');
                        useStore.getState().clearGameDetailMessages();
                      }}
                      title="Back to home"
                    >
                      <BackArrowIcon />
                    </button>
                    <GlassButtonGroup>
                      <button className="editor-project-name-btn" title="Project">
                        <span className="editor-project-name">{activeProjectName || 'Untitled'}</span>
                        <ChevronDownIcon />
                      </button>
                    </GlassButtonGroup>
                  </div>
                </div>
                <div className="gd-main">
                  <GameDetailChat />
                  <GameDetailView />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Hero morph overlay — animates pill image to hero position */}
          <HeroMorphOverlay />

          {/* Floating prompt — hidden when left sidebar is open, in game detail, or in play mode */}
          <AnimatePresence>
            {!isGameDetail && !(isEditor && leftSidebarOpen) && !characterMode && (
              <motion.div
                className={isLanding ? 'landing-prompt-position' : 'overlay-bottom-center'}
                style={{ zIndex: 70 }}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 40 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="fp-bottom-stack">
                  {drawMode && isDialogActive && (
                    <GenerateDialog
                      state={dialogState}
                      suggestions={suggestions}
                      resultImage={generatedImage}
                      onConfirm={handleDialogConfirm}
                      onCancel={handleDialogCancel}
                      onTryAgain={dialogState === 'error' ? handleErrorRetry : handleTryAgain}
                      onAddToScene={handleAddToScene}
                      onMinimize={handleMinimize}
                      meshStatus={meshStatus}
                      meshProgress={meshProgress}
                      errorMessage={errorMessage}
                      genMode={drawGenMode}
                      onGenModeChange={setDrawGenMode}
                    />
                  )}
                  <FloatingPrompt
                    project={project}
                    onAssetCreated={handleAssetCreated}
                    onMessagesUpdate={handleMessagesUpdate}
                    drawMode={drawMode}
                    setDrawMode={setDrawMode}
                    subtool={subtool}
                    setSubtool={setSubtool}
                    brushSize={brushSize}
                    setBrushSize={setBrushSize}
                    onMeshGen={handleVisionMeshGen}
                    onGenerateClick={handleSparklesClick}
                    generateDisabled={isSparklesBusy || !canvasHasContent || isDialogActive}
                    generateBusy={isSparklesBusy}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right sidebar — only in editor */}
        {isEditor && (
          <div className={`sidebar-slot sidebar-slot-right ${rightSidebarOpen ? 'open' : ''}`}>
            {rightSidebarOpen && (
              <RightSidebar
                sceneObjects={sceneObjects}
              />
            )}
          </div>
        )}
      </div>
    </Theme>
  );
}
