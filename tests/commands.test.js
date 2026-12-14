import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand, parseAlternatives, questionIn, switchIn } from '../src/lib/commands.js';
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
  money: ['money', 'पैसा', 'पैसा गन', 'नोट', 'read the note', 'count money', 'paisa', 'what note is this'],
  total: ['total', 'जम्मा', 'जम्मा कति', 'कति भयो', 'how much money', 'jamma'],
  undo: ['undo', 'हटाऊ', 'take that back'],
  resetCount: ['new count', 'नयाँ गन्ती', 'count again', 'start over', 'सुरुदेखि गन'],
  walk: ['walk', 'हिँड्ने', 'money off', 'पैसा बन्द', 'done', 'सकियो'],
  identify: ['what is this', "What's this?", 'यो के हो', 'yo ke ho', 'what am I holding', 'identify'],
  ask: ['ask', 'सोध', 'ask is the shop open', 'सोध्नुहोस् यो बस कहाँ जान्छ', 'question'],
  colour: ['colour', 'what color is this', 'रङ', 'कुन रङ हो', 'rang'],
  time: ['time', 'what time is it', 'समय', 'कति बज्यो', 'what day is it', 'आज कति गते'],
  battery: ['battery', 'ब्याट्री कति छ', 'charge'],
  torch: ['torch', 'turn on the light', 'बत्ती बाल', 'torch off', 'flashlight'],
  tools: ['tools', 'menu', 'मेनु खोल'],
  emergency: ['emergency', 'SOS', 'help me', 'बचाउ', 'मलाई बचाऊ', 'आपतकाल'],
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

test('a question is the words around "ask"', () => {
  assert.equal(questionIn('ask is the shop open'), 'is the shop open');
  assert.equal(questionIn('Can I ask, which bus is this?'), 'which bus is this?');
  assert.equal(questionIn('सोध यो बस कहाँ जान्छ'), 'यो बस कहाँ जान्छ');
  assert.equal(questionIn('यो बस कहाँ जान्छ सोध'), 'यो बस कहाँ जान्छ');
  assert.equal(questionIn('सोध्नुहोस्, ढोका खुला छ?'), 'ढोका खुला छ?');
  // Only the trigger: Drishti asks what the question is.
  assert.equal(questionIn('ask'), '');
  assert.equal(questionIn('सोध'), '');
  assert.equal(questionIn('ask please'), '');
});

test('torch on, off, or the other way', () => {
  assert.equal(switchIn('torch off'), false);
  assert.equal(switchIn('बत्ती निभाउ'), false);
  assert.equal(switchIn('turn on the light'), true);
  assert.equal(switchIn('बत्ती बाल'), true);
  assert.equal(switchIn('torch'), null);
});

test('words inside a question do not become other commands', () => {
  // "how much" is the money total and "open" is near "start", but this is a question.
  assert.equal(parseCommand('ask how much does this cost'), 'ask');
  assert.equal(parseCommand('सोध ढोका खोलिएको छ'), 'ask');
  // "help" alone is still the list of commands.
  assert.equal(parseCommand('help'), 'help');
});
