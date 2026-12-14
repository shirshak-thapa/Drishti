import { neNumber } from '../vision/phrases.js';

/**
 * Banknotes Drishti can name. Nepal first: the Nepali rupee is the money the
 * count is in. Indian rupees and US dollars are common in Nepali shops, so they
 * are named too, and kept apart from the Nepali total.
 *
 * notes  the values printed on real notes: a reading outside this list is a
 *        misreading, never something to count
 * perNpr how many Nepali rupees one unit is worth (the rupee is pegged at 1.6)
 */
export const CURRENCIES = {
  NPR: {
    notes: [1, 2, 5, 10, 20, 25, 50, 100, 250, 500, 1000],
    ne: 'रुपैयाँ',
    roman: 'rupaiyaan',
    en: 'rupees',
    enOne: 'rupee',
    name: 'Nepali rupees',
  },
  INR: {
    notes: [1, 2, 5, 10, 20, 50, 100, 200, 500, 2000],
    ne: 'भारतीय रुपैयाँ',
    roman: 'bhaaratiya rupaiyaan',
    en: 'Indian rupees',
    enOne: 'Indian rupee',
    name: 'Indian rupees',
    perNpr: 1.6,
  },
  USD: {
    notes: [1, 2, 5, 10, 20, 50, 100],
    ne: 'अमेरिकी डलर',
    roman: 'amerikii dalar',
    en: 'US dollars',
    enOne: 'US dollar',
    name: 'US dollars',
  },
};

export const HOME = 'NPR';

const CONFIDENCE = ['high', 'medium', 'low'];
const ISSUES = ['none', 'toy', 'suspicious', 'damaged'];
const QUALITY = ['ok', 'blurry', 'dark', 'glare', 'too_far', 'cut_off', 'none'];

/** Where a note's value is added up: its currency, or its own code for other money. */
export const pot = (note) => (note.currency === 'OTHER' ? note.code || 'OTHER' : note.currency);

/**
 * Gemini's answer, checked. A value that is not printed on any real note of
 * that currency is a misreading, so it becomes 'low' confidence and is never
 * counted. Unknown words fall back to the safe choice.
 */
export function normaliseScan(raw) {
  const list = Array.isArray(raw?.notes) ? raw.notes : [];
  const notes = list.map((n) => {
    const currency = CURRENCIES[n?.currency] ? n.currency : 'OTHER';
    const value = Number(n?.value);
    const real =
      Number.isFinite(value) &&
      value > 0 &&
      (currency === 'OTHER' ? value <= 1_000_000 : CURRENCIES[currency].notes.includes(value));
    return {
      currency,
      code: currency === 'OTHER' ? String(n?.code ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) : currency,
      value: real ? value : null,
      confidence: real && CONFIDENCE.includes(n?.confidence) ? n.confidence : 'low',
      issue: ISSUES.includes(n?.issue) ? n.issue : 'none',
    };
  });
  const quality = QUALITY.includes(raw?.quality) ? raw.quality : notes.length ? 'ok' : 'none';
  return { notes, stacked: Boolean(raw?.stacked), quality };
}

/* ---------- Writing amounts ---------- */

/** 1600 → "1,600"; 150000 → "1,50,000" (Nepali and Indian grouping). */
export const groupDigits = (n) => Math.round(n).toLocaleString('en-IN');

/** For the screen: "रु ५००" / "Rs 500" / "₹100" / "$20" / "10 EUR". */
export function formatMoney(value, currency = HOME, language = 'en', code = '') {
  const digits = groupDigits(value);
  if (currency === 'NPR') return language === 'ne' ? `रु ${neNumber(digits)}` : `Rs ${digits}`;
  if (currency === 'INR') return `₹${digits}`;
  if (currency === 'USD') return `$${digits}`;
  return `${digits} ${code || ''}`.trim();
}

/** What the change should be, or the amount to check against; null when not set. */
export function targetOf(compare) {
  if (!compare || compare.mode === 'off') return null;
  const number = (s) => {
    const n = Number(String(s ?? '').replace(/[,\s]/g, ''));
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  };
  if (compare.mode === 'amount') return number(compare.amount);
  const price = number(compare.price);
  const paid = number(compare.paid);
  if (price === null || paid === null || paid <= price) return null;
  return paid - price;
}

/* ---------- Feeling a note's value ---------- */

// Pulse length says the size: ones, tens, hundreds, thousands.
const PULSE = { 1: 60, 10: 140, 100: 320, 1000: 750 };
const GAP = 170;

/**
 * A vibration pattern for a note, so its value can be felt in a noisy market
 * or without anyone hearing: the number of pulses is the first digit (1, 2 or
 * 5), the length of each pulse is the size.
 *   10 one short · 20 two short · 50 five short
 *   100 one medium · 500 five medium · 1000 one long
 * @returns a pattern, or null for values this code cannot express
 */
export function valueBuzz(value) {
  if (!Number.isFinite(value) || value <= 0) return null;
  const size = 10 ** Math.floor(Math.log10(value));
  const pulses = value / size;
  if (!PULSE[size] || ![1, 2, 5].includes(pulses)) return null;
  const pattern = [];
  for (let i = 0; i < pulses; i += 1) pattern.push(PULSE[size], GAP);
  pattern.pop();
  return pattern;
}
