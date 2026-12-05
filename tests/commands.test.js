import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand, parseAlternatives } from '../src/lib/commands.js';
import { stepRate } from '../src/lib/settings.js';

const cases = {
  start: ['suru', 'सुरु', 'सुरु गर', 'शुरू गर्नुहोस्', 'Start', 'start please', 'स्टार्ट', 'turn on'],
  pause: ['roka', 'रोक', 'रोक्नुहोस्', 'pause', 'wait'],
  resume: ['jaari', 'जारी राख', 'resume', 'pheri suru', 'फेरि सुरु गर', 'continue'],
  stop: ['banda', 'बन्द गर', 'stop', 'Stop.', 'turn off'],
  describe: ["what's ahead", 'What is ahead?', 'अगाडि के छ', 'aagadi ke chha', 'describe', 'what do you see'],
  repeat: ['repeat', 'फेरि भन', 'pheri bhana', 'say that again'],
  faster: ['faster', 'छिटो बोल', 'speed up'],
  slower: ['slower', 'बिस्तारै', 'slow down'],
  english: ['english', 'अङ्ग्रेजी'],
  nepali: ['nepali', 'नेपाली'],
  help: ['help', 'मद्दत', 'what can I say'],
  quiet: ['quiet', 'चुप'],
  micOff: ['stop listening', 'माइक बन्द'],
  read: ['read', 'पढ', 'के लेखिएको छ', 'what does it say', 'padha'],
};

for (const [command, phrases] of Object.entries(cases)) {
  test(`recognises "${command}"`, () => {
    for (const phrase of phrases) assert.equal(parseCommand(phrase), command, phrase);
  });
}

test('ignores ordinary speech and partial words', () => {
  for (const phrase of ['hello there', 'my name is Sita', 'restart the bus stopwatch', 'startled', '']) {
    assert.equal(parseCommand(phrase), null, phrase);
  }
});

test('uses the first alternative that is a command', () => {
  assert.deepEqual(parseAlternatives(['sorry', 'suru']), { command: 'start', transcript: 'suru' });
  assert.deepEqual(parseAlternatives(['hmm']), { command: null, transcript: 'hmm' });
});

test('speech rate steps stop at the ends', () => {
  assert.equal(stepRate(1, 1), 1.25);
  assert.equal(stepRate(1, -1), 0.8);
  assert.equal(stepRate(0.8, -1), null);
  assert.equal(stepRate(1.5, 1), null);
});
