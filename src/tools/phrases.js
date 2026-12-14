import { msg, neNumber } from '../vision/phrases.js';
import { COLOURS, SHADES } from './colour.js';

/**
 * What the everyday tools say: what is this, ask, colour, time, battery and
 * emergency. Same shape as every other message: { ne: { text, roman }, en: { text } }.
 */

const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- Colour ---------- */

function colourName({ name, shade }) {
  const c = COLOURS[name];
  const s = shade ? SHADES[shade] : null;
  return {
    ne: s ? `${s.ne} ${c.ne}` : c.ne,
    roman: s ? `${s.roman} ${c.roman}` : c.roman,
    en: s ? `${s.en} ${c.en}` : c.en,
  };
}

/** "निलो र सेतो रङ छ।" / "Blue and white." */
export function colourMessage(result) {
  if (result.dark) return TOOL.tooDarkForColour;
  if (!result.colours?.length) return TOOL.noPicture;
  const names = result.colours.map(colourName);
  const ne = names.map((n) => n.ne).join(' र ');
  const roman = names.map((n) => n.roman).join(' ra ');
  const en = names.map((n) => n.en).join(' and ');
  return msg(`${ne} रङ छ।`, `${capitalise(roman)} rang chha.`, `${capitalise(en)}.`);
}

/* ---------- Time and date ---------- */

const WEEKDAYS = [
  { ne: 'आइतबार', roman: 'aaitabaar', en: 'Sunday' },
  { ne: 'सोमबार', roman: 'sombaar', en: 'Monday' },
  { ne: 'मङ्गलबार', roman: 'mangalbaar', en: 'Tuesday' },
  { ne: 'बुधबार', roman: 'budhabaar', en: 'Wednesday' },
  { ne: 'बिहीबार', roman: 'bihibaar', en: 'Thursday' },
  { ne: 'शुक्रबार', roman: 'shukrabaar', en: 'Friday' },
  { ne: 'शनिबार', roman: 'shanibaar', en: 'Saturday' },
];

const MONTHS = [
  { ne: 'जनवरी', roman: 'janavari', en: 'January' },
  { ne: 'फेब्रुअरी', roman: 'phebruari', en: 'February' },
  { ne: 'मार्च', roman: 'maarch', en: 'March' },
  { ne: 'अप्रिल', roman: 'april', en: 'April' },
  { ne: 'मे', roman: 'me', en: 'May' },
  { ne: 'जुन', roman: 'jun', en: 'June' },
  { ne: 'जुलाई', roman: 'julaai', en: 'July' },
  { ne: 'अगस्ट', roman: 'agast', en: 'August' },
  { ne: 'सेप्टेम्बर', roman: 'septembar', en: 'September' },
  { ne: 'अक्टोबर', roman: 'aktobar', en: 'October' },
  { ne: 'नोभेम्बर', roman: 'nobhembar', en: 'November' },
  { ne: 'डिसेम्बर', roman: 'disembar', en: 'December' },
];

// Parts of the day, as they are said in Nepali.
function partOfDay(hour) {
  if (hour >= 4 && hour < 12) return { ne: 'बिहान', roman: 'bihaana', en: 'in the morning' };
  if (hour >= 12 && hour < 16) return { ne: 'दिउँसो', roman: 'diunso', en: 'in the afternoon' };
  if (hour >= 16 && hour < 20) return { ne: 'बेलुका', roman: 'belukaa', en: 'in the evening' };
  return { ne: 'राति', roman: 'raati', en: 'at night' };
}

/** "अहिले बेलुका ५ बजेर २० मिनेट गयो। आज सोमबार, डिसेम्बर १४।" / "It's 5:20 in the evening. Today is Monday, 14 December." */
export function timeMessage(date = new Date()) {
  const hour = date.getHours();
  const minute = date.getMinutes();
  const h12 = hour % 12 || 12;
  const part = partOfDay(hour);
  const day = WEEKDAYS[date.getDay()];
  const month = MONTHS[date.getMonth()];
  const dom = date.getDate();

  const neTime = minute
    ? `अहिले ${part.ne} ${neNumber(h12)} बजेर ${neNumber(minute)} मिनेट गयो।`
    : `अहिले ${part.ne} ${neNumber(h12)} बज्यो।`;
  const romanTime = minute
    ? `Ahile ${part.roman} ${h12} bajera ${minute} minet gayo.`
    : `Ahile ${part.roman} ${h12} bajyo.`;
  let enTime = `It's ${h12}:${String(minute).padStart(2, '0')} ${part.en}.`;
  if (minute === 0 && hour === 12) enTime = "It's 12 noon.";
  if (minute === 0 && hour === 0) enTime = "It's midnight.";

  return msg(
    `${neTime} आज ${day.ne}, ${month.ne} ${neNumber(dom)}।`,
    `${romanTime} Aaja ${day.roman}, ${month.roman} ${dom}.`,
    `${enTime} Today is ${day.en}, ${dom} ${month.en}.`,
  );
}

/* ---------- Battery ---------- */

const percent = (level) => Math.round(level * 100);

/** "ब्याट्री ६५ प्रतिशत छ, चार्ज हुँदैछ।" / "Battery 65 percent, charging." */
export function batteryMessage(battery) {
  if (!battery?.supported || battery.level === null) return TOOL.batteryUnknown;
  const p = percent(battery.level);
  if (battery.charging) {
    return msg(
      `ब्याट्री ${neNumber(p)} प्रतिशत छ, चार्ज हुँदैछ।`,
      `Byaatri ${p} pratishat chha, chaarj hundaichha.`,
      `Battery ${p} percent, charging.`,
    );
  }
  return msg(`ब्याट्री ${neNumber(p)} प्रतिशत छ।`, `Byaatri ${p} pratishat chha.`, `Battery ${p} percent.`);
}

/** Said once at 20% and once at 10% while the camera runs: a dead phone mid-walk is a danger. */
export function lowBatteryMessage(level) {
  const p = percent(level);
  const urgent = p <= 10;
  return msg(
    `ब्याट्री ${neNumber(p)} प्रतिशत मात्र बाँकी छ। ${urgent ? 'छिट्टै चार्ज गर्नुहोस्।' : 'क्यामेराले धेरै ब्याट्री खान्छ।'}`,
    `Byaatri ${p} pratishat maatra baanki chha. ${urgent ? 'Chhittai chaarj garnuhos.' : 'Kyaameraale dherai byaatri khaanchha.'}`,
    `Battery down to ${p} percent. ${urgent ? 'Charge it soon.' : 'The camera uses a lot of power.'}`,
  );
}

/* ---------- Emergency ---------- */

/** Said when the emergency sheet opens, so it can be used without seeing it. */
export function emergencyMessage(contact) {
  const name = contact?.phone ? contact.name?.trim() || null : null;
  if (!contact?.phone) {
    return msg(
      'आपतकाल। पहिलो बटनले तपाईं भएको ठाउँ सन्देशमा पठाउँछ। तल प्रहरी र एम्बुलेन्सलाई फोन गर्ने बटन छन्।',
      'Aapatkaal. Pahilo batanle tapaain bhaeko thaaun sandeshmaa pathaaunchha. Tala prahari ra embulenslaai phon garne batan chhan.',
      'Emergency. The first button sends where you are in a message. Below it are buttons to call the police and an ambulance.',
    );
  }
  const who = name ?? 'तपाईंको सम्पर्क';
  const whoRoman = name ?? 'tapaainko samparka';
  const whoEn = name ?? 'your contact';
  return msg(
    `आपतकाल। पहिलो बटनले तपाईं भएको ठाउँ ${who}लाई पठाउँछ। दोस्रोले ${who}लाई फोन गर्छ।`,
    `Aapatkaal. Pahilo batanle tapaain bhaeko thaaun ${whoRoman}laai pathaaunchha. Dosrole ${whoRoman}laai phon garchha.`,
    `Emergency. The first button sends where you are to ${whoEn}. The second calls ${whoEn}.`,
  );
}

/** The text message itself, in both languages: whoever gets it can read one of them. */
export function locationText({ latitude, longitude, accuracy }) {
  const lat = latitude.toFixed(5);
  const lng = longitude.toFixed(5);
  const within = Number.isFinite(accuracy) ? ` (within about ${Math.max(5, Math.round(accuracy))} m)` : '';
  return `मलाई सहयोग चाहियो। म यहाँ छु। I need help. I am here${within}:\nhttps://maps.google.com/?q=${lat},${lng}`;
}

/** An sms: link that opens the phone's messages app, ready to send. */
export function smsLink(phone, body) {
  const to = (phone ?? '').replace(/[^\d+]/g, '');
  return `sms:${to}?body=${encodeURIComponent(body)}`;
}

/** A tel: link, keeping only what a dialler understands. */
export const telLink = (phone) => `tel:${(phone ?? '').replace(/[^\d+*#]/g, '')}`;

/* ---------- Everything else ---------- */

export const TOOL = {
  needsAi: msg(
    'यसका लागि Gemini चाहिन्छ। सेटिङ हेर्नुहोस्।',
    'Yasakaa laagi Gemini chaahinchha. Seting hernuhos.',
    'This needs Gemini. See Settings.',
  ),
  aiFailed: msg('AI ले जवाफ दिएन। फेरि प्रयास गर्नुहोस्।', 'AI le javaaph diena. Pheri prayaas garnuhos.', 'Gemini did not answer. Try again.'),
  noPicture: msg('क्यामेराबाट तस्बिर आएन। फेरि प्रयास गर्नुहोस्।', 'Kyaameraabaata tasbir aaena. Pheri prayaas garnuhos.', 'No picture from the camera yet. Try again.'),
  tooDarkForColour: msg(
    'रङ छुट्याउन धेरै अँध्यारो छ। टर्च बाल्नुहोस्।',
    'Rang chhutyaauna dherai andhyaaro chha. Torch baalnuhos.',
    'Too dark to tell the colour. Turn on the torch.',
  ),
  askWhat: msg('के सोध्न चाहनुहुन्छ? अब भन्नुहोस्।', 'Ke sodhna chaahanuhunchha? Aba bhannuhos.', 'What would you like to know? Say it now.'),
  noQuestion: msg('प्रश्न सुनिनँ। फेरि ‘सोध’ भन्नुहोस्।', 'Prashna sunina. Pheri “sodha” bhannuhos.', 'I didn’t hear a question. Say “ask” again.'),
  batteryUnknown: msg(
    'यो ब्राउजरले ब्याट्री बताउँदैन।',
    'Yo braaujarle byaatri bataaundaina.',
    'This browser does not share the battery level.',
  ),
  noTorch: msg('यो फोनमा दृष्टिले टर्च चलाउन मिल्दैन।', 'Yo phonmaa Drishtile torch chalaauna mildaina.', 'This phone does not let Drishti use the torch.'),
  locating: msg('तपाईं कहाँ हुनुहुन्छ, हेर्दैछु…', 'Tapaain kahaan hunuhunchha, herdaichhu…', 'Finding where you are…'),
  located: msg(
    'ठाउँ भेटियो। सन्देश खोल्न उही बटन फेरि थिच्नुहोस्।',
    'Thaaun bhetiyo. Sandesh kholna uhi batan pheri thichnuhos.',
    'Location found. Tap the same button again to open the message.',
  ),
  locationDenied: msg(
    'ठाउँ हेर्ने अनुमति छैन। ब्राउजर सेटिङमा खोल्नुहोस्।',
    'Thaaun herne anumati chhaina. Braaujar setingmaa kholnuhos.',
    'Location access is blocked. Allow it in your browser settings.',
  ),
  locationFailed: msg(
    'ठाउँ भेटिएन। फेरि प्रयास गर्नुहोस्, वा फोन गर्नुहोस्।',
    'Thaaun bhetiena. Pheri prayaas garnuhos, vaa phon garnuhos.',
    'Could not find your location. Try again, or make a call.',
  ),
};
