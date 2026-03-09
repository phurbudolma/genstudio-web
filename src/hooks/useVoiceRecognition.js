import { useState, useRef, useCallback, useEffect } from 'react';

const SpeechRecognition =
  typeof window !== 'undefined' &&
  (window.SpeechRecognition || window.webkitSpeechRecognition);

/**
 * Continuous speech recognition with debounced command dispatch.
 * Uses Web Speech API for streaming interim results, and fires
 * onCommand() after a configurable silence gap.
 */
export function useVoiceRecognition({ onCommand, silenceMs = 1200 }) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [supported] = useState(() => !!SpeechRecognition);

  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const streamRef = useRef(null);
  const pendingFinalRef = useRef('');
  const restartingRef = useRef(false);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const dispatchCommand = useCallback(
    (text) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setTranscript('');
      setInterimTranscript('');
      pendingFinalRef.current = '';
      onCommand(trimmed);
    },
    [onCommand]
  );

  const startSilenceTimer = useCallback(() => {
    clearSilenceTimer();
    silenceTimerRef.current = setTimeout(() => {
      if (pendingFinalRef.current.trim()) {
        dispatchCommand(pendingFinalRef.current);
      }
    }, silenceMs);
  }, [clearSilenceTimer, dispatchCommand, silenceMs]);

  const setupAudioAnalyser = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      audioContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      analyserRef.current = analyser;
    } catch (err) {
      console.warn('[useVoiceRecognition] Mic access denied:', err);
    }
  }, []);

  const teardownAudio = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
  }, []);

  const stop = useCallback(() => {
    restartingRef.current = false;
    setIsListening(false);
    clearSilenceTimer();

    if (pendingFinalRef.current.trim()) {
      dispatchCommand(pendingFinalRef.current);
    }

    if (recognitionRef.current) {
      recognitionRef.current.onend = null;
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }

    teardownAudio();
    setTranscript('');
    setInterimTranscript('');
    pendingFinalRef.current = '';
  }, [clearSilenceTimer, dispatchCommand, teardownAudio]);

  const start = useCallback(async () => {
    if (!SpeechRecognition) return;

    if (recognitionRef.current) {
      stop();
      await new Promise((r) => setTimeout(r, 100));
    }

    await setupAudioAnalyser();

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onresult = (event) => {
      let interim = '';
      let finalText = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += result[0].transcript;
        } else {
          interim += result[0].transcript;
        }
      }

      if (finalText) {
        pendingFinalRef.current += finalText;
        setTranscript(pendingFinalRef.current);
        setInterimTranscript('');
        startSilenceTimer();
      }

      if (interim) {
        setInterimTranscript(interim);
        clearSilenceTimer();
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      console.warn('[useVoiceRecognition] error:', event.error);
      if (event.error === 'not-allowed') {
        stop();
      }
    };

    recognition.onend = () => {
      if (restartingRef.current) return;
      if (recognitionRef.current && isListeningRef.current) {
        restartingRef.current = true;
        try {
          recognition.start();
        } catch {
          // already started
        }
        restartingRef.current = false;
      }
    };

    const isListeningRef = { current: true };
    setIsListening(true);
    pendingFinalRef.current = '';
    setTranscript('');
    setInterimTranscript('');

    try {
      recognition.start();
    } catch {
      // already started
    }

    recognitionRef.current._isListeningRef = isListeningRef;

    return () => {
      isListeningRef.current = false;
      stop();
    };
  }, [setupAudioAnalyser, stop, startSilenceTimer, clearSilenceTimer]);

  useEffect(() => {
    return () => {
      clearSilenceTimer();
      if (recognitionRef.current) {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      }
      teardownAudio();
    };
  }, [clearSilenceTimer, teardownAudio]);

  return {
    isListening,
    transcript,
    interimTranscript,
    supported,
    start,
    stop,
    analyserRef,
  };
}
