import { HOME, pot } from './notes.js';

/**
 * Turns each look at the camera into what to tell the person, and keeps the
 * running count. Counting money for someone who cannot check it must never
 * guess, so:
 *
 *  - a note counts only when its value is read clearly; a "fairly sure"
 *    reading has to be seen twice in a row before it counts
 *  - a note stays counted while it stays in view: holding it longer, or
 *    moving it, never counts it twice. Take it away (an empty look), or show
 *    a different note, and the next one counts
 *  - when a note joins others already in view (fanning notes out), only the
 *    new one is added
 *  - toy money is named and never counted
 *
 * Events:
 *   notes      new notes in view: { added, counted, inView }
 *   same       the notes in view were already counted: { inView, quiet }
 *   empty      no banknote in the picture
 *   guide      notes may be there, but could not be read: { quality }
 *   stacked    notes overlap too much to count
 *   confirming a fairly-sure reading, waiting for a second look (retry)
 *   unsure     still could not read it after a few looks: { notes }
 */
const LOOKS_BEFORE_UNSURE = 3;

const noteKey = (n) => `${n.issue === 'toy' ? 'toy:' : ''}${pot(n)}:${n.value}`;
const signature = (notes) => notes.map(noteKey).sort().join('|');

/** The notes in `now` that are not in `before` (a multiset difference). */
function newNotes(now, before) {
  const left = new Map();
  for (const key of before) left.set(key, (left.get(key) ?? 0) + 1);
  return now.filter((note) => {
    const key = noteKey(note);
    const n = left.get(key) ?? 0;
    if (n > 0) {
      left.set(key, n - 1);
      return false;
    }
    return true;
  });
}

let entryId = 0;

export class MoneyCounter {
  constructor() {
    this.entries = [];
    this.gap();
  }

  /** Start a new count. */
  reset() {
    this.entries = [];
    this.gap();
  }

  /** Forget what is in view, so whatever is shown next counts as new. */
  gap() {
    this.shown = []; // keys of the notes in view that are already counted
    this.pending = undefined; // signature of a fairly-sure reading waiting for a second look
    this.looks = 0;
    this.sameSaid = false;
  }

  /**
   * @param scan     from normaliseScan()
   * @param options  { counting: add to the total?, forced: the person asked }
   */
  observe(scan, now = Date.now(), { counting = true, forced = false } = {}) {
    const { notes, stacked, quality } = scan;

    if (!notes.length) {
      this.pending = undefined;
      this.looks = 0;
      if (quality === 'none' || quality === 'ok') {
        this.gap();
        return { type: 'empty', forced };
      }
      return { type: 'guide', quality, forced };
    }

    if (stacked) {
      this.pending = undefined;
      this.looks = 0;
      return { type: 'stacked', forced };
    }

    const readable = notes.filter((n) => n.confidence !== 'low');
    const clear = readable.length === notes.length;
    const key = clear ? signature(readable) : null;
    const sure = clear && readable.every((n) => n.confidence === 'high');

    if (!sure) {
      const agreed = key !== null && this.pending === key;
      if (!agreed) {
        this.pending = key;
        this.looks += 1;
        if (this.looks < LOOKS_BEFORE_UNSURE) return { type: 'confirming', retry: true, forced };
        this.looks = 0;
        this.pending = undefined;
        return { type: 'unsure', notes: readable, quality, forced };
      }
    }
    this.pending = undefined;
    this.looks = 0;

    const added = newNotes(readable, this.shown);
    this.shown = readable.map(noteKey);

    if (!added.length) {
      const quiet = !forced && this.sameSaid;
      this.sameSaid = true;
      return { type: 'same', inView: readable, quiet, forced };
    }
    this.sameSaid = false;

    const counted = counting ? added.filter((n) => n.issue !== 'toy') : [];
    if (counted.length) this.entries.push({ id: (entryId += 1), at: now, notes: counted });
    return { type: 'notes', added, counted, inView: readable, forced };
  }

  /** Takes back the last notes counted. @returns the entry removed, or null */
  undo() {
    return this.entries.pop() ?? null;
  }

  /** Totals per currency, Nepali rupees first, each with a breakdown by note. */
  totals() {
    const pots = new Map();
    for (const entry of this.entries) {
      for (const note of entry.notes) {
        const id = pot(note);
        const t = pots.get(id) ?? { currency: note.currency, code: id, sum: 0, count: 0, by: new Map() };
        t.sum += note.value;
        t.count += 1;
        t.by.set(note.value, (t.by.get(note.value) ?? 0) + 1);
        pots.set(id, t);
      }
    }
    return [...pots.values()]
      .sort((a, b) => Number(b.code === HOME) - Number(a.code === HOME) || b.sum - a.sum)
      .map((t) => ({
        ...t,
        by: [...t.by].sort((a, b) => b[0] - a[0]).map(([value, count]) => ({ value, count })),
      }));
  }

  snapshot() {
    const totals = this.totals();
    return {
      entries: [...this.entries],
      totals,
      home: totals.find((t) => t.code === HOME)?.sum ?? 0,
      notes: totals.reduce((n, t) => n + t.count, 0),
    };
  }
}
