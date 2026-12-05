/**
 * Drishti's voice. One queue for everything it says, with priorities:
 *
 *   danger   interrupts anything
 *   system   answers to the user (start, describe, repeat…): interrupts all but danger
 *   warning  interrupts a notice, otherwise waits its turn
 *   info     never interrupts; dropped if the voice is busy (the alert engine
 *            holds it back and tries again while it is still relevant)
 *
 * Nepali uses a Nepali voice, else a Hindi voice (same script, close
 * pronunciation), else speaks the English sentence so nothing is lost.
 */
const RANK = { info: 1, warning: 2, system: 3, danger: 4 };

const lower = (lang = '') => lang.replace('_', '-').toLowerCase();
const isNe = (v) => lower(v.lang).startsWith('ne') || /nepali/i.test(v.name);
const isHi = (v) => lower(v.lang).startsWith('hi') || /hindi/i.test(v.name);
const isEn = (v) => lower(v.lang).startsWith('en');

// Prefer natural/online voices, then Indian and British English, which suit Nepali listeners.
const quality = (v) =>
  (/natural|neural|online|google|premium|enhanced/i.test(v.name) ? 4 : 0) +
  (lower(v.lang) === 'ne-np' || lower(v.lang) === 'hi-in' ? 2 : 0) +
  (lower(v.lang) === 'en-in' ? 2 : lower(v.lang) === 'en-gb' ? 1 : 0) +
  (v.localService ? 1 : 0);

const best = (voices) => [...voices].sort((a, b) => quality(b) - quality(a))[0] ?? null;

export function voicesFor(language, voices) {
  if (language === 'ne') {
    return [
      ...voices.filter(isNe).map((voice) => ({ voice, kind: 'ne' })),
      ...voices.filter((v) => isHi(v) && !isNe(v)).map((voice) => ({ voice, kind: 'hi' })),
    ];
  }
  return voices.filter(isEn).map((voice) => ({ voice, kind: 'en' }));
}

/**
 * The voice for a language: the user's choice if it still exists, else the best
 * native voice, else (Nepali) a Hindi voice, else the English sentence.
 * @returns { voice, kind: 'ne'|'hi'|'en', language, fallback? } or null
 */
export function resolveVoice(language, voices, chosen = {}) {
  const options = voicesFor(language, voices);
  const picked = options.find((o) => o.voice.voiceURI === chosen?.[language]);
  if (picked) return { ...picked, language };

  const native = options.filter((o) => o.kind === language);
  if (native.length) return { voice: best(native.map((o) => o.voice)), kind: language, language };
  if (options.length) return { voice: best(options.map((o) => o.voice)), kind: options[0].kind, language };

  if (language === 'ne') {
    const english = resolveVoice('en', voices, chosen);
    if (english) return { ...english, fallback: true };
  }
  if (language === 'en' && voices.length) return { voice: null, kind: 'en', language: 'en' }; // browser default
  return null;
}

class Speaker {
  constructor() {
    this.supported =
      typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
    this.voices = [];
    this.voicesSettled = false;
    this.settings = { language: 'ne', voices: { ne: null, en: null }, rate: 1, pitch: 1, output: 'voice' };
    this.current = null; // { item, utterance }
    this.pending = null;
    this.blocked = false; // the browser refused to speak before a tap
    this.listeners = new Set();
    this.state = { speaking: null, progress: null, voices: [], settled: false, blocked: false };
    this.lastSpokenAt = 0;
    this.watchdog = 0;
    this.announce = null; // fallback to the screen reader live region
  }

  init() {
    if (!this.supported || this.initialised) return;
    this.initialised = true;
    const synth = window.speechSynthesis;
    const load = () => {
      const list = synth.getVoices();
      this.voices = list;
      if (list.length) this.voicesSettled = true;
      this.#emit();
    };
    load();
    synth.addEventListener?.('voiceschanged', load);
    // Some browsers never fire voiceschanged when they have no voices at all.
    setTimeout(() => {
      this.voicesSettled = true;
      this.#emit();
    }, 2000);
  }

  configure(settings) {
    this.settings = { ...this.settings, ...settings };
  }

  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = () => this.state;

  #emit(patch = {}) {
    this.state = {
      ...this.state,
      ...patch,
      voices: this.voices,
      settled: this.voicesSettled,
      blocked: this.blocked,
    };
    for (const listener of this.listeners) listener();
  }

  /** The voice that will be used for a language, and how it relates to it. */
  resolve(language = this.settings.language) {
    if (!this.supported) return null;
    return resolveVoice(language, this.voices, this.settings.voices);
  }

  /** What would be said for this message, in which language. */
  render(message, language = this.settings.language) {
    // A screen reader reads the chosen language; Drishti's voice may have to fall back.
    const target = this.settings.output === 'voice' ? this.resolve(language) : null;
    const lang = target?.language ?? language;
    if (lang === 'ne') return { lang: 'ne', text: message.ne.text, roman: message.ne.roman };
    return { lang: 'en', text: message.en.text, roman: null };
  }

  get busy() {
    return Boolean(this.current || this.pending);
  }

  /** True for a moment after speaking, so the microphone does not obey Drishti's own voice. */
  recentlySpoke(at = performance.now(), margin = 700) {
    return Boolean(this.current) || at - this.lastSpokenAt < margin;
  }

  /**
   * @param item { id, message, priority, ...anything the UI wants back }
   * @returns 'spoken' | 'queued' | 'dropped' | 'announced'
   */
  say(item) {
    const priority = item.priority ?? 'system';
    const rank = RANK[priority];
    const entry = { ...item, priority, rank, ...this.render(item.message) };

    if (this.settings.output === 'screenreader' || !this.supported || !this.resolve()) {
      this.announce?.(entry.text, priority === 'danger' ? 'assertive' : 'polite');
      this.#emit({ speaking: null, progress: null, last: entry });
      return 'announced';
    }

    if (this.current) {
      if (rank > this.current.item.rank || priority === 'danger') {
        this.#interrupt(entry);
        return 'spoken';
      }
      if (rank === RANK.info) return 'dropped';
      if (!this.pending || rank >= this.pending.rank) this.pending = entry;
      return 'queued';
    }

    this.#speak(entry);
    return 'spoken';
  }

  #interrupt(entry) {
    this.pending = null;
    this.current = null;
    window.speechSynthesis.cancel();
    // Chrome can drop an utterance queued in the same tick as cancel().
    setTimeout(() => {
      if (!this.current) this.#speak(entry);
      else this.pending = entry;
    }, 60);
  }

  #speak(entry) {
    const synth = window.speechSynthesis;
    const target = this.resolve();
    const utterance = new SpeechSynthesisUtterance(entry.text);
    if (target?.voice) {
      utterance.voice = target.voice;
      utterance.lang = target.voice.lang;
    } else {
      utterance.lang = entry.lang === 'ne' ? 'ne-NP' : 'en-IN';
    }
    utterance.rate = this.settings.rate;
    utterance.pitch = this.settings.pitch;

    const current = { item: entry, utterance };
    this.current = current;

    const finish = (event) => {
      if (this.current !== current) return;
      clearTimeout(this.watchdog);
      this.current = null;
      this.lastSpokenAt = performance.now();
      if (event?.error === 'not-allowed') {
        // Chrome will not speak until the page has been touched once.
        this.blocked = true;
        this.pending = null;
        this.announce?.(entry.text, entry.priority === 'danger' ? 'assertive' : 'polite');
      }
      this.#emit({ speaking: null, progress: null });
      const next = this.pending;
      this.pending = null;
      if (next) this.#speak(next);
    };

    utterance.onstart = () => {
      if (this.current !== current) return;
      if (this.blocked) {
        this.blocked = false;
        this.#emit();
      }
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    utterance.onboundary = (event) => {
      if (this.current === current && event.name !== 'sentence') this.#emit({ progress: event.charIndex });
    };

    // Some engines never fire onend. Never let the queue stall.
    clearTimeout(this.watchdog);
    this.watchdog = setTimeout(finish, 5000 + (entry.text.length * 110) / this.settings.rate);

    this.#emit({ speaking: entry, progress: null, last: entry });
    synth.speak(utterance);
  }

  cancel() {
    if (!this.supported) return;
    this.pending = null;
    this.current = null;
    clearTimeout(this.watchdog);
    this.lastSpokenAt = performance.now();
    window.speechSynthesis.cancel();
    this.#emit({ speaking: null, progress: null });
  }

  /** Call from a tap: lets Chrome speak again after it refused. */
  unlock() {
    if (!this.blocked) return;
    this.blocked = false;
    this.#emit();
  }
}

export const speaker = new Speaker();
