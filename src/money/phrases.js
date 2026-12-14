import { SAY, join, msg, neNumber } from '../vision/phrases.js';
import { CURRENCIES, HOME, groupDigits, valueBuzz } from './notes.js';

/**
 * What Drishti says about money, in Nepali (with a romanised line) and English.
 * Amounts are written in digits: every voice reads them in its own language.
 */

const N = (n) => neNumber(groupDigits(n));
const E = (n) => groupDigits(n);

const andList = (items, and) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;

/** "500 rupee note." / "Indian 100 rupee note, not Nepali. Worth about 160 Nepali rupees." */
function oneNote({ currency, value, code }) {
  if (currency === 'NPR') return msg(`${N(value)} रुपैयाँको नोट।`, `${E(value)} rupaiyaanko not.`, `${E(value)} rupee note.`);
  if (currency === 'INR') {
    const worth = Math.round(value * CURRENCIES.INR.perNpr);
    return msg(
      `भारतीय ${N(value)} रुपैयाँको नोट, नेपाली होइन। नेपाली ${N(worth)} रुपैयाँ बराबर।`,
      `Bhaaratiya ${E(value)} rupaiyaanko not, nepaali hoina. Nepaali ${E(worth)} rupaiyaan baraabar.`,
      `Indian ${E(value)} rupee note, not Nepali. Worth about ${E(worth)} Nepali rupees.`,
    );
  }
  if (currency === 'USD') return msg(`अमेरिकी ${N(value)} डलरको नोट।`, `Amerikii ${E(value)} dalarko not.`, `${E(value)} US dollar note.`);
  const name = code ? ` ${code}` : '';
  return msg(`विदेशी नोट: ${N(value)}${name}।`, `Bideshi not: ${E(value)}${name}.`, `Foreign note: ${E(value)}${name}.`);
}

/** "500, 100 and 100 rupees" or "500 rupees and Indian 100". */
function itemList(notes) {
  const sorted = [...notes].sort((a, b) => Number(b.currency === HOME) - Number(a.currency === HOME) || b.value - a.value);
  const allHome = sorted.every((n) => n.currency === HOME);
  const items = sorted.map(({ currency, value, code }) => {
    if (currency === 'NPR') return { ne: N(value), roman: E(value), en: E(value) };
    if (currency === 'INR') return { ne: `भारतीय ${N(value)}`, roman: `bhaaratiya ${E(value)}`, en: `Indian ${E(value)}` };
    if (currency === 'USD') return { ne: `${N(value)} डलर`, roman: `${E(value)} dalar`, en: `${E(value)} dollars` };
    return { ne: `${N(value)} ${code}`, roman: `${E(value)} ${code}`, en: `${E(value)} ${code}` };
  });
  return {
    ne: andList(items.map((i) => i.ne), 'र') + (allHome ? ' रुपैयाँ' : ''),
    roman: andList(items.map((i) => i.roman), 'ra') + (allHome ? ' rupaiyaan' : ''),
    en: andList(items.map((i) => i.en), 'and') + (allHome ? ' rupees' : ''),
  };
}

/** One note, or "3 notes: 500, 100 and 100 rupees." */
export function notesMessage(notes) {
  if (notes.length === 1) return oneNote(notes[0]);
  const list = itemList(notes);
  const k = notes.length;
  const base = msg(`${neNumber(k)} वटा नोट: ${list.ne}।`, `${k} vataa not: ${list.roman}.`, `${k} notes: ${list.en}.`);
  return notes.some((n) => n.currency === 'INR') ? join(base, MONEY.indianNotNepali) : base;
}

/** "1,600 rupees and 100 Indian rupees" */
function amounts(totals) {
  const parts = totals.map(({ currency, code, sum }) => {
    if (currency === 'NPR') return { ne: `${N(sum)} रुपैयाँ`, roman: `${E(sum)} rupaiyaan`, en: `${E(sum)} ${sum === 1 ? 'rupee' : 'rupees'}` };
    if (currency === 'INR') return { ne: `भारतीय ${N(sum)} रुपैयाँ`, roman: `bhaaratiya ${E(sum)} rupaiyaan`, en: `${E(sum)} Indian ${sum === 1 ? 'rupee' : 'rupees'}` };
    if (currency === 'USD') return { ne: `${N(sum)} अमेरिकी डलर`, roman: `${E(sum)} amerikii dalar`, en: `${E(sum)} US ${sum === 1 ? 'dollar' : 'dollars'}` };
    return { ne: `${N(sum)} ${code}`, roman: `${E(sum)} ${code}`, en: `${E(sum)} ${code}` };
  });
  return {
    ne: andList(parts.map((p) => p.ne), 'र'),
    roman: andList(parts.map((p) => p.roman), 'ra'),
    en: andList(parts.map((p) => p.en), 'and'),
  };
}

/** "Total 1,600 rupees." */
export function totalLine(tally) {
  const a = amounts(tally.totals);
  return msg(`जम्मा ${a.ne}।`, `Jammaa ${a.roman}.`, `Total ${a.en}.`);
}

/** Against what the person should get: "60 short of 660." / "Exactly 660 rupees. That's right." */
export function compareLine(home, target) {
  if (target === null || target === undefined) return null;
  const d = Math.abs(home - target);
  if (d === 0) {
    return msg(`ठ्याक्कै ${N(target)} रुपैयाँ पुग्यो। ठीक छ।`, `Thyaakkai ${E(target)} rupaiyaan pugyo. Thik chha.`, `Exactly ${E(target)} rupees. That's right.`);
  }
  if (home < target) {
    return msg(`${N(target)} पुग्न अझै ${N(d)} रुपैयाँ कम।`, `${E(target)} pugna ajhai ${E(d)} rupaiyaan kam.`, `${E(d)} short of ${E(target)}.`);
  }
  return msg(`${N(target)} भन्दा ${N(d)} रुपैयाँ बढी।`, `${E(target)} bhandaa ${E(d)} rupaiyaan badhi.`, `${E(d)} more than ${E(target)}.`);
}

/** Asked for the total: "Total 1,600 rupees, in 4 notes. 60 short of 660." */
export function totalMessage(tally, target) {
  if (!tally.notes) {
    const compare = target ? msg(`${N(target)} रुपैयाँ पर्खिँदैछु।`, `${E(target)} rupaiyaan parkhindaichhu.`, `Expecting ${E(target)} rupees.`) : null;
    return compare ? join(MONEY.nothingCounted, compare) : MONEY.nothingCounted;
  }
  const a = amounts(tally.totals);
  const k = tally.notes;
  const total = msg(
    `जम्मा ${a.ne}, ${neNumber(k)} वटा नोट।`,
    `Jammaa ${a.roman}, ${k} vataa not.`,
    `Total ${a.en}, in ${k} ${k === 1 ? 'note' : 'notes'}.`,
  );
  const compare = compareLine(tally.home, target);
  return compare ? join(total, compare) : total;
}

/** After Undo: "Took back 500 rupees. Total 1,100 rupees." */
export function undoMessage(entry, tally) {
  if (!entry) return MONEY.nothingCounted;
  const list = itemList(entry.notes);
  const back = msg(`${list.ne} हटाइयो।`, `${list.roman} hataaiyo.`, `Took back ${list.en}.`);
  return join(back, tally.notes ? totalLine(tally) : MONEY.nothingCounted);
}

export const MONEY = {
  on: msg(
    'पैसा गन्ने मोड। एक पटकमा एउटा नोट क्यामेराको अगाडि देखाउनुहोस्।',
    'Paisaa ganne mod. Ek patakmaa euta not kyaameraako aagadi dekhaaunuhos.',
    'Money mode. Show one note at a time in front of the camera.',
  ),
  off: msg('पैसा गन्ने मोड बन्द। फेरि बाटो हेर्दैछु।', 'Paisaa ganne mod banda. Pheri baato herdaichhu.', 'Money mode off. Watching the way again.'),
  needsAi: msg('पैसा चिन्न Gemini चाहिन्छ। सेटिङ हेर्नुहोस्।', 'Paisaa chinna Gemini chaahinchha. Seting hernuhos.', 'Reading money needs Gemini. See Settings.'),
  aiChecking: msg('Gemini जोडिँदैछ। एकछिनपछि फेरि प्रयास गर्नुहोस्।', 'Gemini jodindaichha. Ekchhinpachhi pheri prayaas garnuhos.', 'Connecting to Gemini. Try again in a moment.'),
  failed: msg('नोट पढ्न सकिएन। फेरि प्रयास गर्नुहोस्।', 'Not padhna sakiena. Pheri prayaas garnuhos.', 'Could not read the note. Try again.'),
  noMoney: msg(
    'कुनै नोट देखिएन। नोटलाई क्यामेराको अगाडि समात्नुहोस्।',
    'Kunai not dekhiena. Notlaai kyaameraako aagadi samaatnuhos.',
    'No money seen. Hold a note in front of the camera.',
  ),
  same: msg('उही नोट। अर्को गन्न यो हटाउनुहोस्।', 'Uhi not. Arko ganna yo hataaunuhos.', 'Same note. Take it away to count the next one.'),
  unsure: msg(
    'नोट प्रस्ट देखिएन। समतल राखेर, अलि नजिक देखाउनुहोस्।',
    'Not prast dekhiena. Samatal raakhera, ali najik dekhaaunuhos.',
    "Can't read the note clearly. Hold it flat, a little closer.",
  ),
  stacked: msg('नोटहरू खप्टिएका छन्। एक-एक गरेर देखाउनुहोस्।', 'Notharu khaptiekaa chhan. Ek-ek garera dekhaaunuhos.', 'The notes overlap. Show them one at a time.'),
  toy: msg(
    'सावधान! यो खेलौना नोट जस्तो छ, साँचो पैसा होइन। गनिएन।',
    'Saavdhaan! Yo khelaunaa not jasto chha, saancho paisaa hoina. Ganiena.',
    'Careful! This looks like toy money, not real. Not counted.',
  ),
  suspicious: msg(
    'सावधान! यो नोट नक्कली हुन सक्छ। भरोसाको मान्छेलाई जाँच गराउनुहोस्।',
    'Saavdhaan! Yo not nakkali huna sakchha. Bharosaako maanchhelaai jaanch garaaunuhos.',
    'Careful! This note may be fake. Ask someone you trust to check it.',
  ),
  damaged: msg(
    'यो नोट च्यातिएको वा बिग्रेको छ। कतिपय पसलले नलिन सक्छन्।',
    'Yo not chyaatieko vaa bigreko chha. Katipaya pasalle nalina sakchhan.',
    'This note is torn or damaged. Some shops may refuse it.',
  ),
  indianNotNepali: msg('भारतीय नोट नेपाली पैसा होइन।', 'Bhaaratiya not nepaali paisaa hoina.', 'Indian notes are not Nepali money.'),
  nothingCounted: msg('अहिलेसम्म केही गनिएको छैन।', 'Ahilesamma kehi ganieko chhaina.', 'Nothing counted yet.'),
  cleared: msg('गन्ती मेटियो। नयाँ गन्ती सुरु।', 'Ganti metiyo. Nayaa ganti suru.', 'Count cleared. Starting a new count.'),
  notInMoney: msg('पैसा गन्ने मोड बन्द छ।', 'Paisaa ganne mod banda chha.', 'Money mode is already off.'),
};

/** When Gemini could not read the notes, what the person can do about it. */
export const GUIDE = {
  blurry: msg('स्थिर राख्नुहोस्।', 'Sthir raakhnuhos.', 'Hold still.'),
  dark: msg('अँध्यारो छ। उज्यालोमा राख्नुहोस्।', 'Andhyaaro chha. Ujyaalomaa raakhnuhos.', 'Too dark. Move to more light.'),
  glare: msg('टल्किएको छ। नोट अलिकति ढल्काउनुहोस्।', 'Talkieko chha. Not alikati dhalkaaunuhos.', 'Too much shine. Tilt the note a little.'),
  too_far: msg('नोट अलि नजिक ल्याउनुहोस्।', 'Not ali najik lyaaunuhos.', 'Bring the note closer.'),
  cut_off: msg('पूरै नोट देखाउनुहोस्।', 'Purai not dekhaaunuhos.', 'Show the whole note.'),
};

/**
 * What to say, and how it should feel and sound, for an event from the money
 * counter (see counter.js). Returns null when nothing should be said.
 *
 * @param context { tally, target, sayTotal, feelValue }
 */
export function moneyReply(event, { tally, target = null, sayTotal = true, feelValue = false }) {
  const asked = event.forced;
  switch (event.type) {
    case 'notes': {
      const real = event.added.filter((n) => n.issue !== 'toy');
      const toys = event.added.length - real.length;
      const fakes = real.some((n) => n.issue === 'suspicious');
      const parts = [];
      if (real.length) parts.push(notesMessage(real));
      if (toys) parts.push(MONEY.toy);
      if (fakes) parts.push(MONEY.suspicious);
      if (real.some((n) => n.issue === 'damaged')) parts.push(MONEY.damaged);

      // The rupee total changes only when a Nepali note is added.
      const counted = event.counted.some((n) => n.currency === HOME);
      const compare = counted ? compareLine(tally.home, target) : null;
      const right = compare !== null && tally.home === target;
      // Not when it is the note just named, nor when "exactly 660" says it already.
      if (counted && sayTotal && tally.entries.length > 1 && !right) parts.push(totalLine(tally));
      if (compare) parts.push(compare);

      const warn = toys > 0 || fakes;
      const single = real.length === 1 && real[0].currency === HOME ? valueBuzz(real[0].value) : null;
      return {
        message: join(...parts),
        priority: 'system',
        urgency: warn ? 'warning' : 'info',
        earcon: warn ? 'warning' : right ? 'match' : 'note',
        buzz: warn ? 'warning' : right ? 'match' : feelValue && single ? single : 'tick',
      };
    }
    case 'same': {
      if (event.quiet) return null;
      if (!asked) return { message: MONEY.same, priority: 'info', urgency: 'info' };
      const parts = [notesMessage(event.inView)];
      if (tally.notes) parts.push(totalLine(tally));
      const compare = tally.notes ? compareLine(tally.home, target) : null;
      if (compare) parts.push(compare);
      return { message: join(...parts), priority: 'system', urgency: 'info', earcon: 'note' };
    }
    case 'empty':
      return asked ? { message: MONEY.noMoney, priority: 'system', urgency: 'info' } : null;
    case 'guide':
      if (event.quiet) return null;
      return { message: GUIDE[event.quality] ?? MONEY.unsure, priority: asked ? 'system' : 'info', urgency: 'info' };
    case 'stacked':
      return event.quiet ? null : { message: MONEY.stacked, priority: asked ? 'system' : 'info', urgency: 'info' };
    case 'unsure':
      return event.quiet ? null : { message: MONEY.unsure, priority: asked ? 'system' : 'info', urgency: 'info' };
    case 'error':
      if (event.reason === 'quota') return { message: SAY.aiQuota, priority: 'warning', urgency: 'warning' };
      if (event.reason === 'off') return { message: MONEY.needsAi, priority: 'warning', urgency: 'warning' };
      return asked ? { message: MONEY.failed, priority: 'system', urgency: 'info' } : null;
    default:
      return null; // 'confirming': a second look is on its way
  }
}
