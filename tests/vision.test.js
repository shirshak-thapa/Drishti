import test from 'node:test';
import assert from 'node:assert/strict';
import { Tracker } from '../src/vision/tracker.js';
import { AlertEngine, classify } from '../src/vision/engine.js';
import { analyse } from '../src/vision/geometry.js';
import { objectMessage, approachMessage, sceneMessage, neNumber } from '../src/vision/phrases.js';

const FRAME_MS = 100;

/**
 * Plays a scene through the tracker and engine at 10 frames per second.
 * `frames(i)` returns the detections for frame i.
 */
function play(frameCount, frames, options = {}) {
  const tracker = new Tracker();
  const engine = new AlertEngine();
  const alerts = [];
  let last;
  for (let i = 0; i < frameCount; i += 1) {
    const now = i * FRAME_MS;
    const tracks = tracker.update(frames(i), now);
    last = engine.step(tracks, now, options);
    if (last.alert) alerts.push({ at: now, ...last.alert });
  }
  return { alerts, last, engine };
}

// A box of the given height (0–1), centred horizontally at cx, standing on the ground.
const standing = (label, h, cx = 0.5, score = 0.8, aspect = 0.6) => {
  const w = Math.min(0.95, h * aspect);
  return { label, score, x: cx - w / 2, y: Math.min(0.5, 1 - h), w, h };
};

test('distance estimates are in the right range', () => {
  // A 1.65 m person filling half the portrait frame is about 2.4 m away.
  const near = analyse('person', { x: 0.4, y: 0.3, w: 0.2, h: 0.5 }, { portrait: true });
  assert.ok(near.distance > 2 && near.distance < 3, `got ${near.distance}`);
  assert.equal(near.direction, 'ahead');

  const left = analyse('chair', { x: 0.02, y: 0.5, w: 0.2, h: 0.2 }, { portrait: true });
  assert.equal(left.direction, 'left');

  const right = analyse('car', { x: 0.75, y: 0.4, w: 0.2, h: 0.1 }, { portrait: true });
  assert.equal(right.direction, 'right');

  // Cut off at both the top and bottom: it is right in front of the camera.
  const filling = analyse('person', { x: 0.2, y: 0.01, w: 0.6, h: 0.98 }, { portrait: true });
  assert.ok(filling.distance <= 1, `got ${filling.distance}`);
  assert.equal(filling.proximity, 'near');
});

test('a wide object overlapping the middle counts as ahead', () => {
  const bench = analyse('bench', { x: 0.05, y: 0.5, w: 0.5, h: 0.2 });
  assert.equal(bench.direction, 'ahead');
});

test('urgency rules', () => {
  assert.equal(classify({ kind: 'obstacle', direction: 'ahead', distance: 1.2, approaching: false }), 'danger');
  assert.equal(classify({ kind: 'obstacle', direction: 'ahead', distance: 2.5, approaching: false }), 'warning');
  assert.equal(classify({ kind: 'obstacle', direction: 'ahead', distance: 5, approaching: false }), 'info');
  assert.equal(classify({ kind: 'obstacle', direction: 'left', distance: 5, approaching: false }), 'ignore');
  assert.equal(classify({ kind: 'vehicle', direction: 'right', distance: 4, approaching: true }), 'danger');
  assert.equal(classify({ kind: 'vehicle', direction: 'left', distance: 5, approaching: false }), 'warning');
  assert.equal(classify({ kind: 'animal', direction: 'left', distance: 2, approaching: false }), 'warning');
  assert.equal(classify({ kind: 'sign', direction: 'right', distance: 8, approaching: false }), 'info');
});

test('a single-frame false detection is never announced', () => {
  const { alerts } = play(30, (i) => (i === 5 ? [standing('chair', 0.5)] : []));
  assert.equal(alerts.length, 0);
});

test('walking towards a chair escalates: notice, warning, then stop', () => {
  // The chair's apparent height grows from 0.15 to 0.9 of the frame over 6 seconds.
  const { alerts } = play(60, (i) => [standing('chair', 0.15 + (0.75 * i) / 59)]);
  const urgencies = alerts.map((a) => a.urgency);
  assert.deepEqual(urgencies, ['info', 'warning', 'danger']);
  assert.match(alerts[0].message.en.text, /^Chair .*ahead\.$/);
  assert.match(alerts[2].message.en.text, /^Stop! Chair very close ahead\.$/);
  assert.match(alerts[2].message.ne.text, /^रोकिनुहोस्! अगाडि एकदम नजिकै कुर्सी छ।$/);
});

test('a steady obstacle is not repeated, but danger is repeated every few seconds', () => {
  const steadyWarning = play(150, () => [standing('chair', 0.4)]);
  assert.equal(steadyWarning.alerts.length, 2, 'warning, then one reminder after 12 s');

  const steadyDanger = play(100, () => [standing('chair', 0.75)]);
  assert.ok(steadyDanger.alerts.length >= 2 && steadyDanger.alerts.length <= 3);
  assert.ok(steadyDanger.alerts.every((a) => a.urgency === 'danger'));
});

test('flickering detections do not cause repeated alerts', () => {
  // Seen 4 frames, missed 1, over and over: realistic detector noise.
  const { alerts } = play(80, (i) => (i % 5 === 4 ? [] : [standing('chair', 0.4, 0.5, 0.7 + (i % 3) * 0.05)]));
  assert.equal(alerts.length, 1);
});

test('a group of people is announced once, with a count', () => {
  const crowd = (i) => [
    standing('person', 0.55, 0.42, 0.8),
    standing('person', 0.5, 0.52, 0.75),
    standing('person', 0.52, 0.6, 0.7),
  ].map((d) => ({ ...d, x: d.x + (i % 2) * 0.002 }));
  const { alerts } = play(40, crowd);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].ids.length, 3);
  assert.match(alerts[0].message.en.text, /^3 people .*ahead\.$/);
  assert.match(alerts[0].message.ne.text, /३ जना मान्छे छन्।$/);
});

test('a car growing quickly on the right is announced as approaching', () => {
  // Height grows from 0.12 to 0.4 over 3 s: well over 30% per second.
  const { alerts } = play(30, (i) => [{ label: 'car', score: 0.85, x: 0.72, y: 0.45, w: 0.26, h: 0.12 + (0.28 * i) / 29 }]);
  const approach = alerts.find((a) => /approaching/.test(a.message.en.text));
  assert.ok(approach, `alerts were: ${alerts.map((a) => a.message.en.text).join(' | ')}`);
  assert.match(approach.message.en.text, /approaching from your right/);
  assert.match(approach.message.ne.text, /दायाँबाट गाडी आउँदैछ/);
});

test('after a warning ahead, the engine says once that nothing is seen ahead', () => {
  const { alerts } = play(80, (i) => (i < 30 ? [standing('chair', 0.4)] : []));
  assert.equal(alerts.at(-1).message.en.text, 'No objects seen ahead now.');
  assert.equal(alerts.filter((a) => a.key.startsWith('gone')).length, 1);
});

test('the gone message waits while anything is still seen ahead', () => {
  // A chair warning, then the chair is replaced by a far-off sign straight ahead.
  const { alerts } = play(80, (i) => (i < 30 ? [standing('chair', 0.4)] : [standing('stop sign', 0.12, 0.5, 0.8, 1)]));
  assert.ok(!alerts.some((a) => a.key.startsWith('gone')), alerts.map((a) => a.message.en.text).join(' | '));
});

test('a different person stepping in ahead a few seconds later is announced', () => {
  // Person A ahead for 2 s, nobody for 1 s, then person B in the same place.
  const { alerts } = play(70, (i) => {
    if (i < 20) return [standing('person', 0.55, 0.45)];
    if (i < 30) return [];
    return [standing('person', 0.5, 0.55)];
  });
  const people = alerts.filter((a) => a.label === 'person');
  assert.equal(people.length, 2, alerts.map((a) => a.message.en.text).join(' | '));
});

test('brief style stays silent for notices; detailed reports metres', () => {
  const far = () => [standing('chair', 0.18)];
  assert.equal(play(30, far, { verbosity: 'brief' }).alerts.length, 0);

  const detailed = play(30, () => [standing('chair', 0.4)], { verbosity: 'detailed' });
  assert.match(detailed.alerts[0].message.en.text, /^Chair about \d+ metres? ahead\.$/);
  assert.match(detailed.alerts[0].message.ne.text, /^अगाडि करिब [०-९]+ मिटरमा कुर्सी छ।$/);
});

test('a notice waits while the voice is busy instead of being lost', () => {
  const tracker = new Tracker();
  const engine = new AlertEngine();
  const said = [];
  for (let i = 0; i < 40; i += 1) {
    const now = i * FRAME_MS;
    const { alert } = engine.step(tracker.update([standing('chair', 0.2)], now), now, { busy: i < 25 });
    if (alert) said.push(i);
  }
  assert.deepEqual(said.length, 1);
  assert.ok(said[0] >= 25);
});

test('the nearest thing in the path is reported for distance beeps', () => {
  const { last } = play(10, () => [standing('chair', 0.6, 0.5), standing('person', 0.3, 0.1)]);
  assert.equal(last.nearest?.label, 'chair');
});

test('phrases read naturally in both languages', () => {
  const person = objectMessage({ label: 'person', kind: 'person', direction: 'left', proximity: 'close', distance: 2.4, urgency: 'warning' });
  assert.equal(person.en.text, 'Person close on your left.');
  assert.equal(person.ne.text, 'बायाँतिर नजिकै मान्छे छ।');
  assert.equal(person.ne.roman, 'Baayaantira najikai maanchhe chha.');

  const car = approachMessage({ label: 'car', direction: 'right', urgency: 'danger' });
  assert.equal(car.en.text, 'Careful! Car approaching from your right.');
  assert.equal(car.ne.text, 'सावधान! दायाँबाट गाडी आउँदैछ।');

  const scene = sceneMessage([
    { label: 'chair', direction: 'ahead', distance: 2, proximity: 'close' },
    { label: 'person', direction: 'ahead', distance: 4, proximity: 'mid' },
    { label: 'person', direction: 'ahead', distance: 5, proximity: 'mid' },
    { label: 'dog', direction: 'left', distance: 3, proximity: 'close' },
  ]);
  assert.equal(scene.ne.text, 'अगाडि नजिकै कुर्सी र २ जना मान्छे छन्। बायाँतिर नजिकै कुकुर छ।');
  assert.equal(scene.en.text, 'Ahead: chair close, 2 people. On your left: dog close.');
  assert.equal(neNumber(2025), '२०२५');
});
