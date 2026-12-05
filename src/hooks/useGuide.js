import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Tracker } from '../vision/tracker';
import { AlertEngine } from '../vision/engine';
import { detectFrame } from '../vision/detector';
import { lightLevel, measureLight } from '../vision/light';
import { createStore } from '../lib/store';
import { speaker } from '../lib/speaker';
import { stopBeeps, updateBeeps } from '../lib/tones';

const FRAME_MS = 100; // aim for ~10 detections per second
const LIGHT_EVERY_MS = 1000;
const LIGHT_PERSIST_MS = 3000;
const LIGHT_REPEAT_MS = 45000;

/**
 * The guide loop: camera frame → detector → tracker → alert engine, about ten
 * times a second while the camera is live. Alerts and notices go out through
 * callbacks; boxes for the screen go into a store that only the overlay reads.
 */
export function useGuide({ videoRef, running, detector, settings, onAlert, onNotice, onLight, onDetectorFailure }) {
  const store = useMemo(() => createStore({ observations: [], vw: 0, vh: 0, nearest: null, light: 'ok' }), []);
  const tracker = useRef(null);
  const engine = useRef(null);
  tracker.current ??= new Tracker();
  engine.current ??= new AlertEngine();

  // Read the latest settings and callbacks without restarting the loop.
  const live = useRef({});
  useEffect(() => {
    live.current = { settings, onAlert, onNotice, onLight, onDetectorFailure };
  });

  useEffect(() => {
    const video = videoRef.current;
    if (!running || !detector || !video) return undefined;

    tracker.current.reset();
    engine.current.reset();

    let timer = 0;
    let stopped = false;
    let failures = 0;
    let lastLightCheck = 0;
    let level = 'ok';
    let levelSince = performance.now();
    const lastNotice = { dark: -Infinity, covered: -Infinity };

    const checkLight = (now) => {
      lastLightCheck = now;
      const reading = measureLight(video);
      if (!reading) return;
      const next = lightLevel(reading);
      if (next !== level) {
        level = next;
        levelSince = now;
        store.set((s) => ({ ...s, light: next }));
        live.current.onLight?.(next);
      }
      if (level !== 'ok' && now - levelSince >= LIGHT_PERSIST_MS && now - lastNotice[level] >= LIGHT_REPEAT_MS) {
        lastNotice[level] = now;
        live.current.onNotice?.(level === 'covered' ? 'covered' : 'tooDark');
      }
    };

    const tick = () => {
      if (stopped) return;
      const started = performance.now();

      if (video.readyState >= 2 && video.videoWidth) {
        let detections = null;
        try {
          detections = detectFrame(detector, video, started);
          failures = 0;
        } catch (error) {
          failures += 1;
          if (failures === 3) {
            console.error('[drishti] detection failed', error);
            live.current.onDetectorFailure?.(error);
          }
        }

        if (detections) {
          const { settings: s } = live.current;
          const tracks = tracker.current.update(detections, started);
          const result = engine.current.step(tracks, started, {
            verbosity: s.verbosity,
            portrait: video.videoHeight >= video.videoWidth,
            announceGone: s.announceGone,
            busy: speaker.busy,
          });

          store.set((prev) => ({
            ...prev,
            observations: result.observations,
            vw: video.videoWidth,
            vh: video.videoHeight,
            nearest: result.nearest,
          }));

          if (result.alert) live.current.onAlert?.(result.alert);

          if (s.beeps && result.nearest) {
            updateBeeps({
              distance: result.nearest.distance,
              cx: result.nearest.cx,
              danger: result.nearest.urgency === 'danger',
              quiet: speaker.busy,
            });
          } else {
            updateBeeps(null);
          }
        }

        if (started - lastLightCheck >= LIGHT_EVERY_MS) checkLight(started);
      }

      const cost = performance.now() - started;
      timer = setTimeout(tick, Math.max(FRAME_MS - cost, 30));
    };

    timer = setTimeout(tick, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
      stopBeeps();
      store.set((s) => ({ ...s, observations: [], nearest: null, light: 'ok' }));
    };
  }, [running, detector, videoRef, store]);

  const describe = useCallback(() => engine.current.describe(), []);

  return { store, describe };
}
