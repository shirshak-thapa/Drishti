import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { resolveVoice, speaker, voicesFor } from '../lib/speaker';

/**
 * Connects the shared speaker to React: keeps it configured from settings and
 * re-renders when it starts or stops talking, or when voices change.
 *
 * status: 'unsupported' | 'loading' | 'ready' | 'hindi' (Hindi voice reads Nepali)
 *         | 'fallback' (no Nepali voice: speaks English) | 'missing'
 */
export function useSpeaker(settings) {
  useEffect(() => speaker.init(), []);

  const { language, voices: chosen, rate, pitch, output } = settings;
  useEffect(() => {
    speaker.configure({ language, voices: chosen, rate, pitch, output });
  }, [language, chosen, rate, pitch, output]);

  const state = useSyncExternalStore(speaker.subscribe, speaker.getState);

  const voice = useMemo(
    () => (speaker.supported ? resolveVoice(language, state.voices, chosen) : null),
    [language, state.voices, chosen],
  );
  const options = useMemo(() => voicesFor(language, state.voices), [language, state.voices]);

  let status = 'loading';
  if (!speaker.supported) status = 'unsupported';
  else if (voice) status = voice.fallback ? 'fallback' : voice.kind === 'hi' ? 'hindi' : 'ready';
  else if (state.settled) status = 'missing';

  return { ...state, voice, options, status };
}
