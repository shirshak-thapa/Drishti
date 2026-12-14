import { useCallback, useEffect, useRef, useState } from 'react';
import { parseAlternatives } from '../lib/commands';
import { speaker } from '../lib/speaker';

const Recognition =
  typeof window !== 'undefined' ? (window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null) : null;

const RECOGNITION_LANG = { ne: 'ne-NP', en: 'en-IN' };
const FATAL = new Set(['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported']);

/**
 * Listens for spoken commands while `enabled`, restarting itself when the
 * browser ends a session (Chrome stops after silence or about a minute).
 *
 * Anything heard while Drishti itself is speaking is ignored, so it never
 * obeys its own voice ("say resume to continue" must not resume).
 *
 * onHeard, if given, sees every utterance first and returns true to keep it:
 * after "ask", the next thing said is the question, not a command.
 *
 * state: 'off' | 'starting' | 'listening' | 'hearing' | 'error'
 * error: null | 'blocked' | 'no-mic' | 'network' | 'language' | 'unsupported'
 */
export function useVoiceCommands({ enabled, language, onCommand, onUnknown, onHeard }) {
  const supported = Boolean(Recognition);
  const [state, setState] = useState('off');
  const [error, setError] = useState(null);

  const handlers = useRef({ onCommand, onUnknown, onHeard });
  useEffect(() => {
    handlers.current = { onCommand, onUnknown, onHeard };
  });

  useEffect(() => {
    if (!enabled) {
      setState('off');
      return undefined;
    }
    if (!supported) {
      setError('unsupported');
      setState('error');
      return undefined;
    }

    let recognition = null;
    let stopped = false;
    let restartTimer = 0;
    let networkFailures = 0;
    const heardAt = new Map(); // result index → when its first words arrived

    const begin = () => {
      if (stopped) return;
      recognition = new Recognition();
      recognition.lang = RECOGNITION_LANG[language] ?? 'ne-NP';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;
      heardAt.clear();

      recognition.onstart = () => {
        if (stopped) return;
        setError(null);
        setState('listening');
      };
      recognition.onspeechstart = () => !stopped && setState('hearing');
      recognition.onspeechend = () => !stopped && setState('listening');

      recognition.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (!heardAt.has(i)) heardAt.set(i, performance.now());
          if (!result.isFinal) continue;

          const startedAt = heardAt.get(i);
          // Drishti was talking when these words began: it is hearing itself.
          if (speaker.recentlySpoke(startedAt)) continue;

          const alternatives = Array.from(result, (alt) => alt.transcript.trim()).filter(Boolean);
          networkFailures = 0;
          if (alternatives.length && handlers.current.onHeard?.(alternatives)) continue;
          const { command, transcript } = parseAlternatives(alternatives);
          if (command) handlers.current.onCommand?.(command, transcript);
          else if (transcript) handlers.current.onUnknown?.(transcript);
        }
      };

      recognition.onerror = (event) => {
        if (stopped) return;
        if (event.error === 'no-speech' || event.error === 'aborted') return; // routine; onend restarts
        if (FATAL.has(event.error)) {
          stopped = true;
          setError(
            event.error === 'audio-capture' ? 'no-mic' : event.error === 'language-not-supported' ? 'language' : 'blocked',
          );
          setState('error');
          return;
        }
        if (event.error === 'network') {
          networkFailures += 1;
          setError('network');
        }
      };

      recognition.onend = () => {
        if (stopped) return;
        // Restart quickly, but back off if the network keeps failing.
        const delay = networkFailures ? Math.min(15000, 1000 * 2 ** networkFailures) : 250;
        restartTimer = setTimeout(begin, delay);
      };

      try {
        setState((s) => (s === 'listening' || s === 'hearing' ? s : 'starting'));
        recognition.start();
      } catch {
        restartTimer = setTimeout(begin, 500);
      }
    };

    begin();

    return () => {
      stopped = true;
      clearTimeout(restartTimer);
      if (recognition) {
        recognition.onend = null;
        try {
          recognition.abort();
        } catch {
          // already stopped
        }
      }
    };
  }, [enabled, language, supported]);

  const clearError = useCallback(() => setError(null), []);

  return { supported, state: enabled ? state : 'off', error, clearError };
}
