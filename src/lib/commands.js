/**
 * Turns what the microphone heard into a command. Understands Nepali (as the
 * Nepali recogniser writes it, in Devanagari), romanised Nepali, and English.
 *
 * Order matters: more specific phrases come first, so "pheri suru" (start
 * again) resumes instead of starting, and "stop listening" turns the mic off
 * instead of stopping Drishti.
 */
const COMMANDS = [
  ['micOff', ['stop listening', 'mic off', 'microphone off', 'माइक बन्द', 'maaik banda', 'mike band']],
  ['help', ['help', 'what can i say', 'commands', 'हेल्प', 'मद्दत', 'maddat', 'के भन्ने']],
  [
    'read',
    ['read', 'read text', 'read this', 'what does it say', 'पढ', 'के लेखिएको छ', 'के लेखेको छ', 'padha', 'padh', 'ke lekhieko chha'],
  ],
  [
    'describe',
    [
      "what's ahead", 'whats ahead', 'what is ahead', "what's in front", 'what is in front', 'what do you see',
      'describe', 'look', 'अगाडि के छ', 'के छ', 'के देख्यौ', 'के देखियो', 'के देख्छौ', 'aagadi ke chha',
      'agadi ke cha', 'agadi ke chha', 'ke chha', 'ke cha',
    ],
  ],
  [
    'repeat',
    ['repeat', 'say again', 'say that again', 'again', 'रिपिट', 'फेरि भन', 'फेरी भन', 'दोहोर्‍याउ', 'दोहोर्याउ', 'pheri bhana', 'feri bhana', 'pheri bhan'],
  ],
  ['quiet', ['be quiet', 'quiet', 'silence', 'mute', 'चुप', 'chup']],
  ['faster', ['faster', 'speed up', 'छिटो', 'chhito', 'chito']],
  ['slower', ['slower', 'slow down', 'बिस्तारै', 'बिस्तारो', 'ढिलो', 'bistaarai', 'bistarai', 'dhilo']],
  ['english', ['english', 'अङ्ग्रेजी', 'अंग्रेजी', 'इंग्लिस', 'इङ्ग्लिस', 'angreji', 'angrezi']],
  ['nepali', ['nepali', 'नेपाली', 'nepaali']],
  ['resume', ['resume', 'continue', 'unpause', 'जारी', 'फेरि सुरु', 'फेरी सुरु', 'jaari', 'jari', 'pheri suru', 'feri suru']],
  ['pause', ['pause', 'wait', 'hold on', 'रोक', 'पर्ख', 'पज', 'roka', 'rok', 'parkha']],
  ['stop', ['stop', 'turn off', 'switch off', 'close', 'बन्द', 'बंद', 'स्टप', 'banda', 'band']],
  ['start', ['start', 'begin', 'turn on', 'switch on', "let's go", 'सुरु', 'सुरू', 'शुरु', 'शुरू', 'स्टार्ट', 'चालु', 'चलाऊ', 'चलाउ', 'खोल', 'suru', 'shuru', 'khola']],
];

const DEVANAGARI = /[ऀ-ॿ]/;

export function normalise(text) {
  return text
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[.,!?।॥"“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matches(text, phrase) {
  // Devanagari has no \b in JS regexes; a substring is precise enough for these phrases.
  if (DEVANAGARI.test(phrase)) return text.includes(phrase);
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z'])${escaped}($|[^a-z'])`).test(text);
}

/** @returns the command name, or null when nothing matched */
export function parseCommand(transcript) {
  const text = normalise(transcript ?? '');
  if (!text) return null;
  for (const [name, phrases] of COMMANDS) {
    if (phrases.some((phrase) => matches(text, phrase))) return name;
  }
  return null;
}

/** Tries each alternative the recogniser offered, best first. */
export function parseAlternatives(alternatives) {
  for (const transcript of alternatives) {
    const command = parseCommand(transcript);
    if (command) return { command, transcript };
  }
  return { command: null, transcript: alternatives[0] ?? '' };
}
