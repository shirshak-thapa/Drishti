import { CLASSES } from './classes.js';

/**
 * Everything Drishti says, in Nepali (Devanagari, with a romanised line for
 * display) and English. Sentences are short: they are heard while walking.
 *
 * A message is { ne: { text, roman }, en: { text } }.
 */

const NE_DIGITS = '०१२३४५६७८९';
export const neNumber = (n) => String(n).replace(/\d/g, (d) => NE_DIGITS[d]);

export const msg = (neText, roman, enText) => ({ ne: { text: neText, roman }, en: { text: enText } });

/** Several messages said as one. */
export const join = (...messages) =>
  msg(
    messages.map((m) => m.ne.text).join(' '),
    messages.map((m) => m.ne.roman).join(' '),
    messages.map((m) => m.en.text).join(' '),
  );

const DIR = {
  ahead: { ne: 'अगाडि', roman: 'Aagadi', en: 'ahead' },
  left: { ne: 'बायाँतिर', roman: 'Baayaantira', en: 'on your left' },
  right: { ne: 'दायाँतिर', roman: 'Daayaantira', en: 'on your right' },
};

const FROM = {
  ahead: { ne: 'अगाडिबाट', roman: 'Aagadibaata', en: 'from ahead' },
  left: { ne: 'बायाँबाट', roman: 'Baayaanbaata', en: 'from your left' },
  right: { ne: 'दायाँबाट', roman: 'Daayaanbaata', en: 'from your right' },
};

const PROX = {
  near: { ne: 'एकदम नजिकै ', roman: 'ekdam najikai ', en: 'very close ' },
  close: { ne: 'नजिकै ', roman: 'najikai ', en: 'close ' },
  mid: { ne: '', roman: '', en: '' },
  far: { ne: 'अलि टाढा ', roman: 'ali taadhaa ', en: 'in the distance ' },
};

const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const roundMetres = (d) => Math.max(1, Math.round(d));

function names(label, count) {
  const c = CLASSES[label];
  const en = count > 1 ? `${count} ${c.enPlural ?? `${c.en}s`}` : c.en;
  if (count <= 1) return { ne: c.ne, roman: c.roman, en };
  const counter = c.people ? { ne: 'जना', roman: 'jana' } : { ne: 'वटा', roman: 'vataa' };
  return {
    ne: `${neNumber(count)} ${counter.ne} ${c.ne}`,
    roman: `${count} ${counter.roman} ${c.roman}`,
    en,
  };
}

/** "Chair close ahead." / "अगाडि नजिकै कुर्सी छ।" */
export function objectMessage({ label, direction, count = 1, distance, proximity, urgency, kind }, verbosity = 'normal') {
  const n = names(label, count);
  const d = DIR[direction];
  const plural = count > 1;

  // Brief keeps only the one distance word that matters: "very close".
  let prox = verbosity === 'brief' && proximity !== 'near' ? PROX.mid : PROX[proximity];
  if (verbosity === 'detailed' && kind !== 'sign') {
    const m = roundMetres(distance);
    prox = {
      ne: `करिब ${neNumber(m)} मिटरमा `,
      roman: `karib ${m} mitarmaa `,
      en: `about ${m} ${m === 1 ? 'metre' : 'metres'} `,
    };
  }

  const stop = urgency === 'danger';
  const prefix = stop
    ? kind === 'vehicle'
      ? { ne: 'सावधान! ', roman: 'Saavdhaan! ', en: 'Careful! ' }
      : { ne: 'रोकिनुहोस्! ', roman: 'Rokinuhos! ', en: 'Stop! ' }
    : { ne: '', roman: '', en: '' };

  const verb = plural ? { ne: 'छन्', roman: 'chhan' } : { ne: 'छ', roman: 'chha' };
  return msg(
    `${prefix.ne}${d.ne} ${prox.ne}${n.ne} ${verb.ne}।`,
    `${prefix.roman}${d.roman} ${prox.roman}${n.roman} ${verb.roman}.`,
    `${prefix.en}${capitalise(n.en)} ${prox.en}${d.en}.`,
  );
}

/** "Careful! Car approaching from your right." */
export function approachMessage({ label, direction, count = 1, urgency }) {
  const n = names(label, count);
  const f = FROM[direction];
  const careful = urgency === 'danger';
  const verb = count > 1 ? { ne: 'आउँदैछन्', roman: 'aaundaichhan' } : { ne: 'आउँदैछ', roman: 'aaundaichha' };
  return msg(
    `${careful ? 'सावधान! ' : ''}${f.ne} ${n.ne} ${verb.ne}।`,
    `${careful ? 'Saavdhaan! ' : ''}${f.roman} ${n.roman} ${verb.roman}.`,
    `${careful ? 'Careful! ' : ''}${capitalise(n.en)} approaching ${f.en}.`,
  );
}

/**
 * Said once after a warning when the object is no longer seen. Deliberately not
 * "the path is clear": the detector cannot see walls, steps or holes.
 */
export const OBJECTS_GONE = msg(
  'अब अगाडि कुनै वस्तु देखिएन।',
  'Aba aagadi kunai vastu dekhiena.',
  'No objects seen ahead now.',
);

/** "What's ahead": every confirmed object, grouped by direction. */
export function sceneMessage(observations) {
  if (!observations.length) {
    return msg(
      'अहिले चिनेको कुनै वस्तु देखिएन।',
      'Ahile chineko kunai vastu dekhiena.',
      "I don't see any objects I know right now.",
    );
  }

  const parts = { ne: [], roman: [], en: [] };
  for (const direction of ['ahead', 'left', 'right']) {
    const here = observations.filter((o) => o.direction === direction);
    if (!here.length) continue;

    const byLabel = new Map();
    for (const o of here) {
      const g = byLabel.get(o.label) ?? { label: o.label, count: 0, distance: Infinity, proximity: 'far' };
      g.count += 1;
      if (o.distance < g.distance) Object.assign(g, { distance: o.distance, proximity: o.proximity });
      byLabel.set(o.label, g);
    }
    const groups = [...byLabel.values()].sort((a, b) => a.distance - b.distance).slice(0, 3);
    const items = groups.map((g) => {
      const n = names(g.label, g.count);
      const p = PROX[g.proximity];
      return { ne: `${p.ne}${n.ne}`, roman: `${p.roman}${n.roman}`, en: `${n.en} ${p.en}`.trim() };
    });
    const many = groups.length > 1 || groups[0].count > 1;
    const d = DIR[direction];
    parts.ne.push(`${d.ne} ${items.map((i) => i.ne).join(' र ')} ${many ? 'छन्' : 'छ'}।`);
    parts.roman.push(`${d.roman} ${items.map((i) => i.roman).join(' ra ')} ${many ? 'chhan' : 'chha'}.`);
    parts.en.push(`${capitalise(d.en)}: ${items.map((i) => i.en).join(', ')}.`);
  }
  return msg(parts.ne.join(' '), parts.roman.join(' '), parts.en.join(' '));
}

/* ---------- System messages ---------- */

export const SAY = {
  welcome: msg(
    'तलको ठूलो बटन थिच्नुहोस्, वा माइक खोलेर ‘सुरु’ भन्नुहोस्।',
    'Talako thulo baton thichnuhos, vaa maaik kholera “suru” bhannuhos.',
    'Press the big button below, or turn on the mic and say “start”.',
  ),
  started: msg('दृष्टि सुरु भयो। अगाडि हेर्दैछु।', 'Drishti suru bhayo. Aagadi herdaichhu.', 'Drishti is on. Looking ahead.'),
  alreadyOn: msg('दृष्टि चलिरहेको छ।', 'Drishti chaliraheko chha.', 'Drishti is already on.'),
  paused: msg('रोकियो। फेरि सुरु गर्न ‘जारी’ भन्नुहोस्।', 'Rokiyo. Pheri suru garna “jaari” bhannuhos.', 'Paused. Say “resume” to continue.'),
  pausedBackground: msg(
    'दृष्टि पछाडि गएकोले रोकियो।',
    'Drishti pachhaadi gaekole rokiyo.',
    'Paused because Drishti left the screen.',
  ),
  resumed: msg('फेरि सुरु भयो।', 'Pheri suru bhayo.', 'Resumed.'),
  stopped: msg('दृष्टि बन्द भयो।', 'Drishti banda bhayo.', 'Drishti is off.'),
  notRunning: msg('दृष्टि बन्द छ। ‘सुरु’ भन्नुहोस्।', 'Drishti banda chha. “Suru” bhannuhos.', 'Drishti is off. Say “start”.'),
  loadingDetector: msg(
    'वस्तु चिन्ने प्रणाली तयार हुँदैछ।',
    'Vastu chinne pranaali tayaar hundaichha.',
    'Getting object detection ready.',
  ),
  detectorReady: msg('अब वस्तु चिन्न तयार।', 'Aba vastu chinna tayaar.', 'Object detection is ready.'),
  torchOn: msg('टर्च बालेँ।', 'Torch baalen.', 'Torch on.'),
  torchOff: msg('टर्च निभाएँ।', 'Torch nibhaaen.', 'Torch off.'),
  heardUnknown: msg('बुझिनँ। ‘मद्दत’ भन्नुहोस्।', 'Bujhina. “Maddat” bhannuhos.', 'Sorry, say “help” to hear the commands.'),
  detectorFailed: msg(
    'वस्तु चिन्ने प्रणाली चलेन। एप फेरि खोल्नुहोस्।',
    'Vastu chinne pranaali chalena. Ep pheri kholnuhos.',
    'Object detection could not start. Reopen the app.',
  ),
  tooDark: msg('धेरै अँध्यारो छ। राम्ररी देख्न सकिँदैन।', 'Dherai andhyaaro chha. Raamrari dekhna sakindaina.', "It's too dark to see well."),
  covered: msg('क्यामेरा छोपिएको छ।', 'Kyaameraa chhopieko chha.', 'The camera is covered.'),
  tiltDown: msg('फोन अलि माथि उठाउनुहोस्।', 'Phon ali maathi uthaaunuhos.', 'Raise the phone a little.'),
  tiltUp: msg('फोन अलि तल झुकाउनुहोस्।', 'Phon ali tala jhukaaunuhos.', 'Tilt the phone down a little.'),
  listening: msg('म सुन्दैछु।', 'Ma sundaichhu.', "I'm listening."),
  notListening: msg('माइक बन्द भयो।', 'Maaik banda bhayo.', 'Mic is off.'),
  micBlocked: msg(
    'माइक प्रयोग गर्ने अनुमति छैन।',
    'Maaik prayog garne anumati chhaina.',
    'Microphone access is blocked.',
  ),
  faster: msg('अब छिटो बोल्छु।', 'Aba chhito bolchhu.', "I'll speak faster."),
  slower: msg('अब बिस्तारै बोल्छु।', 'Aba bistaarai bolchhu.', "I'll speak slower."),
  fastest: msg('यो सबैभन्दा छिटो हो।', 'Yo sabaibhandaa chhito ho.', 'This is the fastest speed.'),
  slowest: msg('यो सबैभन्दा बिस्तारै हो।', 'Yo sabaibhandaa bistaarai ho.', 'This is the slowest speed.'),
  nothingToRepeat: msg('अहिलेसम्म केही भनिएको छैन।', 'Ahilesamma kehi bhanieko chhaina.', 'Nothing has been said yet.'),
  languageNe: msg('अब नेपालीमा बोल्छु।', 'Aba Nepaalimaa bolchhu.', "I'll speak Nepali now."),
  languageEn: msg('अब अङ्ग्रेजीमा बोल्छु।', 'Aba angrejimaa bolchhu.', "I'll speak English now."),
  voiceTest: msg('नमस्ते, म दृष्टि हुँ। अगाडि नजिकै कुर्सी छ।', 'Namaste, ma Drishti hun. Aagadi najikai kursi chha.', "Hello, I'm Drishti. Chair close ahead."),
  help: msg(
    'भन्नुहोस्: सुरु, रोक, बन्द, अगाडि के छ, यो के हो, पढ, सोध, रङ, पैसा, जम्मा, समय, ब्याट्री, बत्ती, फेरि भन, मेनु। आपतकालमा: बचाउ।',
    'Bhannuhos: suru, roka, banda, aagadi ke chha, yo ke ho, padha, sodha, rang, paisaa, jammaa, samay, byaatri, batti, pheri bhana, menu. Aapatkaalmaa: bachaau.',
    'You can say: start, pause, stop, what’s ahead, what is this, read, ask, colour, money, total, time, battery, torch, repeat, tools. In an emergency: emergency.',
  ),
};

export const CAMERA_ERROR = {
  denied: msg('क्यामेरा अनुमति छैन। सेटिङमा क्यामेरा खोल्नुहोस्।', 'Kyaameraa anumati chhaina. Setingmaa kyaameraa kholnuhos.', 'Camera access is blocked. Allow it in your browser settings.'),
  notFound: msg('क्यामेरा भेटिएन।', 'Kyaameraa bhetiena.', 'No camera found.'),
  busy: msg('क्यामेरा अर्को एपले चलाइरहेको छ।', 'Kyaameraa arko epale chalaairaheko chha.', 'Another app is using the camera.'),
  insecure: msg('सुरक्षित लिङ्क चाहिन्छ।', 'Surakshit link chaahinchha.', 'A secure https link is needed.'),
  unsupported: msg('यो ब्राउजरमा क्यामेरा चल्दैन।', 'Yo braaujarmaa kyaameraa chaldaina.', 'This browser cannot open the camera.'),
  ended: msg('क्यामेरा बन्द भयो। फेरि सुरु गर्नुहोस्।', 'Kyaameraa banda bhayo. Pheri suru garnuhos.', 'The camera stopped. Start again.'),
  unknown: msg('क्यामेरा खुलेन। फेरि प्रयास गर्नुहोस्।', 'Kyaameraa khulena. Pheri prayaas garnuhos.', 'The camera did not open. Try again.'),
};

/** What alerts sound like, for trying voices before walking. Not from the camera. */
export const EXAMPLES = [
  {
    id: 'example-chair',
    urgency: 'warning',
    message: objectMessage({ label: 'chair', kind: 'obstacle', direction: 'ahead', proximity: 'close', distance: 2.2, urgency: 'warning' }),
  },
  {
    id: 'example-car',
    urgency: 'danger',
    message: approachMessage({ label: 'car', direction: 'right', urgency: 'danger' }),
  },
  {
    id: 'example-stop',
    urgency: 'danger',
    message: objectMessage({ label: 'person', kind: 'person', direction: 'ahead', proximity: 'near', distance: 1.2, urgency: 'danger' }),
  },
  {
    id: 'example-dog',
    urgency: 'warning',
    message: objectMessage({ label: 'dog', kind: 'animal', direction: 'left', proximity: 'close', distance: 2, urgency: 'warning' }),
  },
  {
    id: 'example-people',
    urgency: 'info',
    message: objectMessage({ label: 'person', kind: 'person', direction: 'ahead', count: 3, proximity: 'mid', distance: 5, urgency: 'info' }),
  },
  {
    id: 'example-light',
    urgency: 'info',
    message: objectMessage({ label: 'traffic light', kind: 'sign', direction: 'ahead', proximity: 'mid', distance: 6, urgency: 'info' }),
  },
  { id: 'example-gone', urgency: 'info', message: OBJECTS_GONE },
];

/* ---------- Gemini: surfaces and drops the on-device detector cannot see ---------- */

export const HAZARDS = {
  wall: { ne: 'भित्ता', roman: 'bhittaa', en: 'wall' },
  glass: { ne: 'सिसा', roman: 'sisaa', en: 'glass' },
  door: { ne: 'ढोका', roman: 'dhokaa', en: 'door' },
  stairs_up: { ne: 'माथि जाने भर्‍याङ', roman: 'maathi jaane bharyaang', en: 'stairs going up' },
  stairs_down: { ne: 'तल जाने भर्‍याङ', roman: 'tala jaane bharyaang', en: 'stairs going down' },
  step: { ne: 'खुड्किलो', roman: 'khudkilo', en: 'step' },
  kerb: { ne: 'पेटीको डिल', roman: 'petiko dil', en: 'kerb' },
  drop: { ne: 'अग्लो डिल', roman: 'aglo dil', en: 'drop-off' },
  hole: { ne: 'खाल्डो', roman: 'khaaldo', en: 'hole' },
  drain: { ne: 'खुला ढल', roman: 'khulaa dhal', en: 'open drain' },
  pole: { ne: 'खम्बा', roman: 'khambaa', en: 'pole' },
  head_height: { ne: 'टाउको ठोक्किने वस्तु', roman: 'tauko thokkine vastu', en: 'something at head height' },
  wet_floor: { ne: 'चिप्लो भुइँ', roman: 'chiplo bhuin', en: 'slippery floor' },
  uneven_ground: { ne: 'खाल्डाखुल्डी बाटो', roman: 'khaaldaakhuldi baato', en: 'uneven ground' },
  barrier: { ne: 'बार', roman: 'baar', en: 'barrier' },
};

const DISTANCE_TO_PROX = { near: 'near', close: 'close', far: 'mid' };

/** "Stop! Stairs going down very close ahead." */
export function hazardMessage({ type, direction, distance, urgency, note_ne, note_en }) {
  const name = HAZARDS[type] ?? { ne: note_ne || 'अवरोध', roman: '', en: note_en || 'obstacle' };
  const d = DIR[direction] ?? DIR.ahead;
  const prox = PROX[DISTANCE_TO_PROX[distance] ?? 'mid'];
  const stop = urgency === 'danger';
  const prefix = stop ? { ne: 'रोकिनुहोस्! ', roman: 'Rokinuhos! ', en: 'Stop! ' } : { ne: '', roman: '', en: '' };
  return msg(
    `${prefix.ne}${d.ne} ${prox.ne}${name.ne} छ।`,
    name.roman ? `${prefix.roman}${d.roman} ${prox.roman}${name.roman} chha.` : '',
    `${prefix.en}${capitalise(name.en)} ${prox.en}${d.en}.`,
  );
}

/** A free-form answer from Gemini, shaped like every other message. */
export const aiMessage = ({ ne, roman, en }) => msg(ne || en || '', roman || '', en || ne || '');

Object.assign(SAY, {
  asking: msg('हेर्दैछु…', 'Herdaichhu…', 'Looking…'),
  aiFailed: msg(
    'AI ले जवाफ दिएन। फोनकै प्रणालीले भन्छु।',
    'AI le javaaph diena. Phonkai pranaaliile bhanchhu.',
    'Gemini did not answer. Using the phone’s own detection.',
  ),
  aiQuota: msg('अहिलेको AI सीमा सकियो। केही बेरपछि फेरि चल्छ।', 'Ahileko AI simaa sakiyo. Kehi berpachhi pheri chalchha.', 'The Gemini limit is used up for now. It will resume later.'),
  aiNeeded: msg('अक्षर पढ्न Gemini चाहिन्छ। सेटिङ हेर्नुहोस्।', 'Akshar padhna Gemini chaahinchha. Seting hernuhos.', 'Reading text needs Gemini. See Settings.'),
  noText: msg('पढ्ने अक्षर देखिएन।', 'Padhne akshar dekhiena.', 'I can’t see any text to read.'),
});
