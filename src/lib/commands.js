/**
 * Turns what the microphone heard into a command. Understands Nepali (as the
 * Nepali recogniser writes it, in Devanagari), romanised Nepali, and English.
 *
 * Order matters: more specific phrases come first, so "pheri suru" (start
 * again) resumes instead of starting, "stop listening" turns the mic off
 * instead of stopping Drishti, "read the note" reads money, not text, and
 * "help me" is an emergency, not the list of commands.
 */
const ASK = ['ask', 'question', 'सोध', 'प्रश्न', 'sodha', 'sodh', 'prashna', 'prasna'];

const COMMANDS = [
  ['micOff', ['stop listening', 'mic off', 'microphone off', 'माइक बन्द', 'maaik banda', 'mike band']],
  // A question can hold any words ("ask: is the shop closed?"), so it comes before every other command.
  ['ask', ASK],
  [
    'emergency',
    ['emergency', 'sos', 's o s', 'help me', 'बचाउ', 'बचाऊ', 'आपतकाल', 'आपत्काल', 'आपत', 'इमर्जेन्सी', 'bachau', 'bachaau', 'aapat', 'aapatkaal'],
  ],
  ['help', ['help', 'what can i say', 'commands', 'हेल्प', 'मद्दत', 'maddat', 'के भन्ने']],
  ['tools', ['tools', 'menu', 'मेनु', 'मेन्यु', 'उपकरण', 'menu kholnu']],
  // Money. "count again" before repeat, "start over" before start, "how much money" is the total.
  [
    'resetCount',
    ['new count', 'count again', 'start over', 'reset', 'clear', 'नयाँ गन्ती', 'नया गन्ती', 'फेरि गन', 'सुरुदेखि', 'मेटाउ', 'मेटाऊ', 'naya ganti', 'nayaa ganti', 'suru dekhi'],
  ],
  ['undo', ['undo', 'take back', 'take that back', 'remove last', 'हटाउ', 'हटाऊ', 'hatau', 'hataau']],
  ['total', ['total', 'how much', 'sum', 'जम्मा', 'कति भयो', 'कति पैसा', 'jamma', 'jammaa', 'kati bhayo']],
  [
    'walk',
    [
      'money off', 'money mode off', 'stop money', 'exit money', 'walk', 'walking', 'navigate', 'navigation', 'done',
      'पैसा बन्द', 'हिँड', 'हिड', 'बाटो', 'सकियो', 'hind', 'hinda', 'baato', 'bato', 'sakiyo',
    ],
  ],
  [
    'money',
    ['money', 'cash', 'banknote', 'banknotes', 'note', 'notes', 'rupee', 'rupees', 'पैसा', 'नोट', 'रुपैयाँ', 'रुपैया', 'paisa', 'paisaa', 'rupaiya'],
  ],
  // "What colour is this" before "what is this".
  ['colour', ['colour', 'color', 'what colour', 'रङ', 'रंग', 'कुन रङ', 'rang', 'kun rang']],
  [
    'identify',
    ["what is this", "what's this", 'whats this', 'what am i holding', 'identify', 'यो के हो', 'के हो यो', 'के हो', 'yo ke ho', 'ke ho'],
  ],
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
  // After repeat, so "say that one more time" repeats.
  ['time', ['time', 'what time', 'date', 'what day', 'समय', 'कति बज्यो', 'बज्यो', 'गते', 'कुन बार', 'samay', 'kati bajyo', 'bajyo']],
  ['battery', ['battery', 'charge', 'ब्याट्री', 'ब्याट्रि', 'ब्याट्टरी', 'चार्ज', 'byatri', 'byaatri']],
  // Before start and stop, so "turn on the light" is the torch, not Drishti.
  ['torch', ['torch', 'flashlight', 'flash light', 'light', 'lights', 'टर्च', 'बत्ती', 'torch baala', 'batti']],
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

/**
 * The question in "ask, is the shop open?" or "यो बस कहाँ जान्छ, सोध": the words
 * around the trigger. Empty when only the trigger was said.
 */
export function questionIn(transcript) {
  const words = (transcript ?? '').trim().split(/\s+/).filter(Boolean);
  const at = words.findIndex((word) => {
    const w = normalise(word);
    return ASK.some((a) => (DEVANAGARI.test(a) ? w.startsWith(a) : w === a));
  });
  if (at < 0) return '';
  // "Can I ask, …": a trigger near the start drops the words before it too.
  const rest = at <= 2 ? words.slice(at + 1) : [...words.slice(0, at), ...words.slice(at + 1)];
  const question = rest.join(' ').replace(/^[\s,.:;–-]+/, '').trim();
  return question.split(/\s+/).length >= 2 ? question : '';
}

/** "torch off" / "बत्ती निभाउ" → false, "torch on" / "बत्ती बाल" → true, just "torch" → null (toggle). */
export function switchIn(transcript) {
  const text = normalise(transcript ?? '');
  if (/(^|\s)(off)(\s|$)|निभाउ|निभाऊ|बन्द|nibhau|banda/.test(text)) return false;
  if (/(^|\s)(on)(\s|$)|बाल|baala|baal/.test(text)) return true;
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
