/**
 * Small sounds made on the fly with Web Audio, no audio files:
 *  - earcons: short cues for start, pause, stop, listening and danger
 *  - distance beeps: like a parking sensor, faster as something in the way
 *    gets closer, and panned to the side it is on
 */
let ctx = null;

function context() {
  if (ctx) return ctx;
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return null;
  ctx = new AudioContext();
  return ctx;
}

/** Browsers only allow sound after a tap: call this from one. */
export function unlockAudio() {
  const audio = context();
  if (audio?.state === 'suspended') audio.resume().catch(() => {});
}

function tone({ freq, at = 0, length = 0.12, gain = 0.14, type = 'sine', pan = 0, glide = null }) {
  const audio = context();
  if (!audio || audio.state !== 'running') return;
  const start = audio.currentTime + at;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (glide) osc.frequency.exponentialRampToValueAtTime(glide, start + length);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  let node = osc.connect(amp);
  if (pan && audio.createStereoPanner) {
    const panner = audio.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    node = node.connect(panner);
  }
  node.connect(audio.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

const EARCONS = {
  start: () => {
    tone({ freq: 523.25, length: 0.14 });
    tone({ freq: 783.99, at: 0.11, length: 0.2 });
  },
  resume: () => tone({ freq: 659.25, length: 0.16 }),
  pause: () => tone({ freq: 440, length: 0.18, gain: 0.11 }),
  stop: () => {
    tone({ freq: 783.99, length: 0.14 });
    tone({ freq: 523.25, at: 0.11, length: 0.22 });
  },
  listen: () => tone({ freq: 880, length: 0.12, gain: 0.09, glide: 1320 }),
  listenOff: () => tone({ freq: 1100, length: 0.12, gain: 0.08, glide: 700 }),
  heard: () => tone({ freq: 1320, length: 0.06, gain: 0.07 }),
  danger: () => {
    tone({ freq: 1175, length: 0.09, gain: 0.2, type: 'triangle' });
    tone({ freq: 1175, at: 0.13, length: 0.09, gain: 0.2, type: 'triangle' });
  },
  warning: () => tone({ freq: 988, length: 0.1, gain: 0.13, type: 'triangle' }),
  // Money mode: a bright two-note chime in, a falling one out.
  money: () => {
    tone({ freq: 1318.5, length: 0.09, gain: 0.08 });
    tone({ freq: 1760, at: 0.08, length: 0.16, gain: 0.08 });
  },
  moneyOff: () => {
    tone({ freq: 1760, length: 0.09, gain: 0.07 });
    tone({ freq: 1318.5, at: 0.08, length: 0.14, gain: 0.07 });
  },
  // A note was read: one soft, short ping, so counting has a rhythm.
  note: () => tone({ freq: 1567.98, length: 0.07, gain: 0.07 }),
  // The count matches what was expected: a rising major chord.
  match: () => {
    tone({ freq: 1046.5, length: 0.12, gain: 0.09 });
    tone({ freq: 1318.5, at: 0.1, length: 0.12, gain: 0.09 });
    tone({ freq: 1568, at: 0.2, length: 0.24, gain: 0.09 });
  },
};

export function earcon(name) {
  EARCONS[name]?.();
}

/* ---------- Distance beeps ---------- */

let beepTimer = 0;
let target = null; // { distance, pan, danger, at }

function beepInterval(distance) {
  // 3 m → every 0.9 s; 0.5 m and closer → every 0.14 s.
  const t = Math.min(1, Math.max(0, (distance - 0.5) / 2.5));
  return 140 + t * 760;
}

function beepLoop() {
  beepTimer = 0;
  if (!target || performance.now() - target.at > 700) {
    target = null;
    return; // nothing fresh: stay quiet
  }
  tone({
    freq: target.danger ? 1046.5 : 784,
    length: 0.055,
    gain: target.quiet ? 0.05 : 0.1,
    pan: target.pan,
  });
  beepTimer = setTimeout(beepLoop, beepInterval(target.distance));
}

/**
 * Call on every detection frame. Pass null when nothing is in the way.
 * @param next { distance (m), cx (0–1 across the view), danger, quiet }
 */
export function updateBeeps(next) {
  if (!next) {
    target = null;
    return;
  }
  target = { distance: next.distance, pan: (next.cx - 0.5) * 1.8, danger: next.danger, quiet: next.quiet, at: performance.now() };
  if (!beepTimer) beepLoop();
}

export function stopBeeps() {
  target = null;
  clearTimeout(beepTimer);
  beepTimer = 0;
}
