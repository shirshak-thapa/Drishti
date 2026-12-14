/**
 * User preferences, kept on the device between visits.
 */
const KEY = 'drishti:settings:v1';

export const RATES = [
  { value: 0.8, label: 'Slow' },
  { value: 1, label: 'Normal' },
  { value: 1.25, label: 'Fast' },
  { value: 1.5, label: 'Faster' },
];

export const PITCHES = [
  { value: 0.8, label: 'Low' },
  { value: 1, label: 'Normal' },
  { value: 1.2, label: 'High' },
];

export const DEFAULTS = {
  language: 'ne', // 'ne' | 'en'
  output: 'voice', // 'voice': Drishti speaks | 'screenreader': the user's screen reader speaks
  voices: { ne: null, en: null }, // chosen voiceURI per language; null = best available
  rate: 1,
  pitch: 1,
  verbosity: 'normal', // 'brief' | 'normal' | 'detailed'
  vibration: true,
  beeps: true, // distance beeps for things in the way
  announceGone: true,
  autoTorch: true,
  model: 'fast', // 'fast' | 'accurate'
  handsFree: false, // keep listening for voice commands
  ai: true, // use Gemini when the server has a key
  aiHazards: true, // scan for walls, steps, holes… every few seconds
  aiEvery: 5, // seconds between scans
  moneyCount: true, // money mode adds notes up as they are shown
  moneyTotal: true, // say the running total after each note
  moneyFeel: false, // vibrate a code for each note's value
  emergency: { name: '', phone: '' }, // who the emergency button texts and calls; kept on this phone
};

export const AI_INTERVALS = [
  { value: 3, label: '3 s' },
  { value: 5, label: '5 s' },
  { value: 10, label: '10 s' },
];

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return DEFAULTS;
    return {
      ...DEFAULTS,
      ...saved,
      voices: { ...DEFAULTS.voices, ...saved.voices },
      emergency: { ...DEFAULTS.emergency, ...saved.emergency },
    };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private mode or full storage: preferences last for this visit only.
  }
}

export function stepRate(current, direction) {
  const index = RATES.findIndex((r) => r.value === current);
  const next = (index < 0 ? 1 : index) + direction;
  if (next < 0 || next >= RATES.length) return null;
  return RATES[next].value;
}
