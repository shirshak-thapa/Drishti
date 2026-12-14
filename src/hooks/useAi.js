import { useCallback, useEffect, useRef, useState } from 'react';
import { askVision, captureFrame, fetchAiStatus } from '../ai/client';
import { HazardMemory } from '../ai/hazards';

const QUOTA_PAUSE_MS = 60000;

// How big a picture each question needs: reading print needs the most detail,
// banknote numerals less, the rest very little. Money is asked live, so it gives up sooner.
const FRAME = {
  read: { side: 1280, quality: 0.85 },
  identify: { side: 1280, quality: 0.85 },
  money: { side: 1024, quality: 0.8, timeout: 12000 },
  ask: { side: 1024, quality: 0.8 },
  describe: { side: 768, quality: 0.72 },
};

/**
 * Gemini, through Drishti's own server route.
 *
 *  - status: 'checking' | 'ready' | 'off' (with reason)
 *  - While the camera is live, scans every few seconds for what the on-device
 *    detector cannot see: walls, steps, stairs, kerbs, holes, poles.
 *  - ask('describe' | 'read' | 'identify' | 'money' | 'ask', { question }) answers on demand.
 */
export function useAi({ videoRef, running, settings, onHazards, onTrouble }) {
  const [status, setStatus] = useState({ state: 'checking' });
  const [thinking, setThinking] = useState(false);
  const memory = useRef(new HazardMemory());
  const live = useRef({});
  useEffect(() => {
    live.current = { settings, onHazards, onTrouble };
  });

  const check = useCallback(async () => {
    const result = await fetchAiStatus();
    setStatus(result.enabled ? { state: 'ready', model: result.model } : { state: 'off', reason: result.reason });
    return result.enabled;
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  // Look again when the camera starts, in case the server or network came back.
  useEffect(() => {
    if (running && status.state !== 'ready') check();
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = status.state === 'ready' && settings.ai;
  const scanning = ready && running && settings.aiHazards;

  useEffect(() => {
    if (!scanning) return undefined;
    memory.current.reset();
    let timer = 0;
    let stopped = false;
    let quotaSaid = false;

    const scan = async () => {
      if (stopped) return;
      const { settings: s } = live.current;
      let delay = s.aiEvery * 1000;
      const image = captureFrame(videoRef.current, 640, 0.68);
      if (image && document.visibilityState === 'visible') {
        try {
          const { hazards = [] } = await askVision('hazards', image, s.language);
          if (stopped) return;
          const due = memory.current.filter(hazards, performance.now(), s.verbosity);
          if (due.length) live.current.onHazards?.(due);
        } catch (err) {
          if (stopped) return;
          if (err.reason === 'quota') {
            delay = QUOTA_PAUSE_MS;
            if (!quotaSaid) live.current.onTrouble?.('quota');
            quotaSaid = true;
          } else if (err.reason === 'key' || err.reason === 'no-key') {
            setStatus({ state: 'off', reason: err.reason });
            return;
          } else {
            delay *= 2; // busy or offline: back off a little
          }
        }
      }
      timer = setTimeout(scan, delay);
    };

    timer = setTimeout(scan, 1500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [scanning, videoRef]);

  const ask = useCallback(
    async (task, { question } = {}) => {
      const frame = FRAME[task] ?? FRAME.describe;
      const image = captureFrame(videoRef.current, frame.side, frame.quality);
      if (!image) throw Object.assign(new Error('no-frame'), { reason: 'no-frame' });
      setThinking(true);
      try {
        return await askVision(task, image, live.current.settings.language, { timeout: frame.timeout, question });
      } finally {
        setThinking(false);
      }
    },
    [videoRef],
  );

  return { status, ready, scanning, thinking, ask, recheck: check };
}
