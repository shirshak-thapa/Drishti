import { useEffect, useRef } from 'react';

const HOLD_MS = 2500;
const REPEAT_MS = 20000;

/**
 * Warns when the phone points at the ground or the sky while walking.
 * Upright in portrait, the device's beta angle is about 90°; flat on a table,
 * camera down, it is 0°; camera pointing up, it passes 130°.
 */
export function useTilt(active, onNotice) {
  const callback = useRef(onNotice);
  useEffect(() => {
    callback.current = onNotice;
  });

  useEffect(() => {
    if (!active || typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return undefined;

    let state = 'ok';
    let since = 0;
    const lastSaid = { tiltDown: -Infinity, tiltUp: -Infinity };

    const onOrientation = (event) => {
      if (event.beta == null) return;
      const landscape = window.screen?.orientation?.type?.startsWith('landscape');
      if (landscape) return; // the angles mean something else sideways

      const now = performance.now();
      const next = event.beta < 35 ? 'tiltDown' : event.beta > 135 ? 'tiltUp' : 'ok';
      if (next !== state) {
        state = next;
        since = now;
        return;
      }
      if (state !== 'ok' && now - since >= HOLD_MS && now - lastSaid[state] >= REPEAT_MS) {
        lastSaid[state] = now;
        callback.current?.(state);
      }
    };

    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [active]);
}

/** iPhones ask permission for motion sensors; this must run inside a tap. */
export function requestTiltPermission() {
  const ask = window.DeviceOrientationEvent?.requestPermission;
  if (typeof ask === 'function') ask.call(window.DeviceOrientationEvent).catch(() => {});
}
