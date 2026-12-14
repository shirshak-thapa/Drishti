/**
 * Vibration patterns, so an alert can be felt before it is heard.
 * Each urgency has a distinct rhythm:
 *   danger   three long buzzes
 *   warning  two medium buzzes
 *   info     one short tap
 */
export const PATTERNS = {
  danger: [320, 90, 320, 90, 320],
  warning: [170, 100, 170],
  info: [60],
  start: [40, 60, 90],
  pause: [30, 80, 30],
  stop: [120],
  tick: [18],
  match: [50, 70, 50, 70, 220], // the count is exactly what was expected
};

let enabled = true;

export function setHaptics(on) {
  enabled = on;
  if (!on) vibrate(0);
}

export function vibrate(pattern) {
  if (!enabled && pattern !== 0) return;
  try {
    navigator.vibrate?.(typeof pattern === 'string' ? PATTERNS[pattern] : pattern);
  } catch {
    // Vibration is a courtesy; some browsers refuse it.
  }
}

export const canVibrate = () => typeof navigator !== 'undefined' && 'vibrate' in navigator;
