import test from 'node:test';
import assert from 'node:assert/strict';
import { MoneyCounter } from '../src/money/counter.js';
import { formatMoney, normaliseScan, targetOf, valueBuzz } from '../src/money/notes.js';
import { difference, measure } from '../src/money/motion.js';
import { compareLine, moneyReply, notesMessage, totalMessage, undoMessage } from '../src/money/phrases.js';

const note = (value, extra = {}) => ({ currency: 'NPR', value, confidence: 'high', issue: 'none', ...extra });
const scan = (notes, extra = {}) => normaliseScan({ notes, quality: notes.length ? 'ok' : 'none', ...extra });
const EMPTY = scan([]);

/* ---------- Reading Gemini's answer ---------- */

test('a value no real note carries is a misreading, never counted', () => {
  const { notes } = normaliseScan({ notes: [note(300), note(500), { currency: 'INR', value: 200, confidence: 'high' }], quality: 'ok' });
  assert.deepEqual(notes.map((n) => [n.value, n.confidence]), [[null, 'low'], [500, 'high'], [200, 'high']]);
});

test('unknown words from Gemini fall back to the safe choice', () => {
  const s = normaliseScan({ notes: [{ currency: 'XYZ', code: 'eur', value: '10', confidence: 'sure', issue: 'odd' }] });
  assert.deepEqual(s.notes[0], { currency: 'OTHER', code: 'EUR', value: 10, confidence: 'low', issue: 'none' });
  assert.equal(s.quality, 'ok');
  assert.deepEqual(normaliseScan(null), { notes: [], stacked: false, quality: 'none' });
});

/* ---------- Counting ---------- */

test('counts a note once while it stays in view, and again after it is taken away', () => {
  const c = new MoneyCounter();
  assert.equal(c.observe(scan([note(500)])).type, 'notes');
  const same = c.observe(scan([note(500)]));
  assert.equal(same.type, 'same');
  assert.equal(same.quiet, false); // said once: "same note, take it away"
  assert.equal(c.observe(scan([note(500)])).quiet, true);
  assert.equal(c.observe(EMPTY).type, 'empty');
  assert.equal(c.observe(scan([note(500)])).type, 'notes');
  assert.equal(c.snapshot().home, 1000);
});

test('a different note counts straight away, without a gap', () => {
  const c = new MoneyCounter();
  c.observe(scan([note(500)]));
  const next = c.observe(scan([note(100)]));
  assert.deepEqual(next.counted.map((n) => n.value), [100]);
  assert.equal(c.snapshot().home, 600);
});

test('fanning notes out adds only the new one; taking one away adds nothing', () => {
  const c = new MoneyCounter();
  c.observe(scan([note(500)]));
  const fanned = c.observe(scan([note(500), note(100)]));
  assert.deepEqual(fanned.added.map((n) => n.value), [100]);
  assert.equal(c.observe(scan([note(500)])).type, 'same');
  assert.equal(c.snapshot().home, 600);
  assert.equal(c.snapshot().notes, 2);
});

test('a fairly-sure reading must be seen twice in a row before it counts', () => {
  const c = new MoneyCounter();
  const first = c.observe(scan([note(1000, { confidence: 'medium' })]));
  assert.deepEqual([first.type, first.retry], ['confirming', true]);
  assert.equal(c.snapshot().notes, 0);
  assert.equal(c.observe(scan([note(1000, { confidence: 'medium' })])).type, 'notes');
  assert.equal(c.snapshot().home, 1000);
});

test('readings that keep disagreeing end in "hold it closer", not a guess', () => {
  const c = new MoneyCounter();
  assert.equal(c.observe(scan([note(50, { confidence: 'medium' })])).type, 'confirming');
  assert.equal(c.observe(scan([note(500, { confidence: 'medium' })])).type, 'confirming');
  assert.equal(c.observe(scan([note(50, { confidence: 'low' })])).type, 'unsure');
  assert.equal(c.snapshot().notes, 0);
});

test('toy money is named but never counted', () => {
  const c = new MoneyCounter();
  const event = c.observe(scan([note(500, { issue: 'toy' })]));
  assert.equal(event.type, 'notes');
  assert.equal(event.counted.length, 0);
  assert.equal(c.snapshot().notes, 0);
  // A real 500 shown after it is still counted.
  c.observe(EMPTY);
  assert.equal(c.observe(scan([note(500)])).counted.length, 1);
});

test('notes that cannot be read ask the person for help instead of counting', () => {
  const c = new MoneyCounter();
  assert.deepEqual(c.observe(scan([], { quality: 'glare' })), { type: 'guide', quality: 'glare', forced: false });
  assert.equal(c.observe(scan([note(100)], { stacked: true })).type, 'stacked');
  assert.equal(c.snapshot().notes, 0);
});

test('identify-only mode names notes without adding them up', () => {
  const c = new MoneyCounter();
  const event = c.observe(scan([note(20)]), 0, { counting: false });
  assert.deepEqual([event.type, event.counted.length], ['notes', 0]);
  assert.equal(c.snapshot().notes, 0);
});

test('undo, reset, and separate totals for each currency', () => {
  const c = new MoneyCounter();
  c.observe(scan([note(1000)]));
  c.observe(scan([note(100), note(100)]));
  c.observe(scan([{ currency: 'INR', value: 100, confidence: 'high' }]));
  let t = c.snapshot();
  assert.equal(t.home, 1200);
  assert.deepEqual(t.totals.map((p) => [p.code, p.sum, p.count]), [['NPR', 1200, 3], ['INR', 100, 1]]);
  assert.deepEqual(t.totals[0].by, [{ value: 1000, count: 1 }, { value: 100, count: 2 }]);
  assert.equal(c.undo().notes[0].currency, 'INR');
  t = c.snapshot();
  assert.deepEqual([t.home, t.notes, t.totals.length], [1200, 3, 1]);
  c.reset();
  assert.deepEqual([c.snapshot().home, c.snapshot().notes, c.undo()], [0, 0, null]);
});

/* ---------- Change and amounts ---------- */

test('works out the change to expect', () => {
  assert.equal(targetOf({ mode: 'change', price: '340', paid: '1,000' }), 660);
  assert.equal(targetOf({ mode: 'change', price: '500', paid: '500' }), null);
  assert.equal(targetOf({ mode: 'amount', amount: '1500' }), 1500);
  assert.equal(targetOf({ mode: 'amount', amount: 'abc' }), null);
  assert.equal(targetOf({ mode: 'off', amount: '1500' }), null);
});

test('amounts are grouped the Nepali way, in the reader’s digits', () => {
  assert.equal(formatMoney(1600, 'NPR', 'en'), 'Rs 1,600');
  assert.equal(formatMoney(150000, 'NPR', 'ne'), 'रु १,५०,०००');
  assert.equal(formatMoney(100, 'INR', 'ne'), '₹100');
  assert.equal(formatMoney(10, 'OTHER', 'en', 'EUR'), '10 EUR');
});

test('a note’s value can be felt: pulses for the first digit, length for the size', () => {
  assert.deepEqual(valueBuzz(1000), [750]);
  assert.deepEqual(valueBuzz(20), [140, 170, 140]);
  assert.equal(valueBuzz(500).filter((_, i) => i % 2 === 0).length, 5);
  assert.equal(valueBuzz(25), null);
});

/* ---------- What is said ---------- */

test('note phrases name the currency, and warn that Indian notes are not Nepali', () => {
  assert.equal(notesMessage([note(500)]).ne.text, '५०० रुपैयाँको नोट।');
  assert.equal(notesMessage([note(500)]).en.text, '500 rupee note.');
  const indian = notesMessage([{ currency: 'INR', value: 100 }]);
  assert.equal(indian.en.text, 'Indian 100 rupee note, not Nepali. Worth about 160 Nepali rupees.');
  assert.match(indian.ne.text, /^भारतीय १०० रुपैयाँको नोट, नेपाली होइन।/);
  assert.equal(notesMessage([note(100), note(500), note(100)]).en.text, '3 notes: 500, 100 and 100 rupees.');
  assert.equal(notesMessage([note(100), note(500)]).ne.text, '२ वटा नोट: ५०० र १०० रुपैयाँ।');
});

test('comparing the count with the change expected', () => {
  assert.equal(compareLine(600, 660).en.text, '60 short of 660.');
  assert.equal(compareLine(660, 660).ne.text, 'ठ्याक्कै ६६० रुपैयाँ पुग्यो। ठीक छ।');
  assert.equal(compareLine(700, 660).en.text, '40 more than 660.');
  assert.equal(compareLine(700, null), null);
});

test('replies: a counted note, the total after it, and a match', () => {
  const c = new MoneyCounter();
  const first = c.observe(scan([note(500)]));
  let reply = moneyReply(first, { tally: c.snapshot(), target: 660 });
  assert.equal(reply.message.en.text, '500 rupee note. 160 short of 660.');
  assert.equal(reply.earcon, 'note');

  c.observe(EMPTY);
  const second = c.observe(scan([note(100)]));
  c.observe(EMPTY);
  c.observe(scan([note(50)]));
  c.observe(EMPTY);
  const last = c.observe(scan([note(10)]));
  reply = moneyReply(last, { tally: c.snapshot(), target: 660 });
  assert.equal(reply.message.en.text, '10 rupee note. Exactly 660 rupees. That\'s right.');
  assert.deepEqual([reply.earcon, reply.buzz], ['match', 'match']);
  assert.ok(second);
});

test('replies: toy money warns, quiet events say nothing, feel-the-value buzzes', () => {
  const c = new MoneyCounter();
  const toy = moneyReply(c.observe(scan([note(500, { issue: 'toy' })])), { tally: c.snapshot() });
  assert.equal(toy.message.en.text, 'Careful! This looks like toy money, not real. Not counted.');
  assert.deepEqual([toy.urgency, toy.earcon], ['warning', 'warning']);
  assert.equal(moneyReply({ type: 'same', quiet: true, inView: [] }, { tally: c.snapshot() }), null);
  assert.equal(moneyReply({ type: 'empty', forced: false }, { tally: c.snapshot() }), null);
  assert.equal(moneyReply({ type: 'confirming', retry: true }, { tally: c.snapshot() }), null);
  c.observe(EMPTY);
  const felt = moneyReply(c.observe(scan([note(100)])), { tally: c.snapshot(), feelValue: true });
  assert.deepEqual(felt.buzz, [320]);
});

test('asked for the total, or to take the last note back', () => {
  const c = new MoneyCounter();
  assert.equal(totalMessage(c.snapshot(), null).en.text, 'Nothing counted yet.');
  c.observe(scan([note(1000)]));
  c.observe(scan([note(500)]));
  assert.equal(totalMessage(c.snapshot(), 2000).en.text, 'Total 1,500 rupees, in 2 notes. 500 short of 2,000.');
  assert.equal(totalMessage(c.snapshot(), null).ne.text, 'जम्मा १,५०० रुपैयाँ, २ वटा नोट।');
  const entry = c.undo();
  assert.equal(undoMessage(entry, c.snapshot()).en.text, 'Took back 500 rupees. Total 1,000 rupees.');
});

/* ---------- Watching the picture ---------- */

test('picture change ignores exposure but sees a new note', () => {
  const flat = (v) => {
    const rgba = new Uint8ClampedArray(32 * 24 * 4).fill(v);
    return measure(rgba).luma;
  };
  const a = flat(80);
  assert.equal(difference(a, flat(140)), 0); // brighter overall: not a change
  const b = Float32Array.from(a);
  for (let i = 0; i < b.length / 2; i += 1) b[i] = 220; // half the picture is now a bright note
  assert.ok(difference(a, b) > 30);
  assert.equal(difference(a, null), Infinity);
});

test('a foreign note is named without repeating the unchanged rupee total', () => {
  const c = new MoneyCounter();
  c.observe(scan([note(1000)]));
  const indian = c.observe(scan([{ currency: 'INR', value: 100, confidence: 'high' }]));
  const reply = moneyReply(indian, { tally: c.snapshot() });
  assert.equal(reply.message.en.text, 'Indian 100 rupee note, not Nepali. Worth about 160 Nepali rupees.');
  assert.equal(c.snapshot().totals[1].sum, 100); // still counted, in its own pot
});
