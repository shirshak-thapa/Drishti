/**
 * Drishti's AI route: the only place the Gemini API key is used.
 *
 * The browser sends a small camera picture to /api/vision; this code adds the
 * key (kept in .env.local on the computer, never in the app) and asks Gemini.
 *
 *   GET  /api/vision/status   → { enabled, model, reason? }
 *   POST /api/vision          { task, image: base64 JPEG, language: 'ne' | 'en', question? }
 *
 * task: 'hazards' | 'describe' | 'read' | 'money' | 'identify' | 'ask' (with the person's question)
 *
 * No dependencies: Node's built-in fetch.
 */
const API = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite'; // Google's low-latency multimodal model
const MAX_BODY = 3 * 1024 * 1024;
// Per attempt. A busy model gets one retry on a backup, so the worst case is twice this.
const TIMEOUT_MS = { hazards: 7000, describe: 9000, read: 12000, money: 8000, identify: 12000, ask: 10000 };
const MAX_QUESTION = 300;

export const CURRENCY_CODES = ['NPR', 'INR', 'USD', 'OTHER'];
export const NOTE_ISSUES = ['none', 'toy', 'suspicious', 'damaged'];
export const NOTE_QUALITY = ['ok', 'blurry', 'dark', 'glare', 'too_far', 'cut_off', 'none'];

export const HAZARD_TYPES = [
  'wall', 'glass', 'door', 'stairs_up', 'stairs_down', 'step', 'kerb', 'drop',
  'hole', 'drain', 'pole', 'head_height', 'wet_floor', 'uneven_ground', 'barrier', 'other',
];

const CAMERA = 'The picture comes from a phone held at chest height by a blind person who is walking, camera facing forward.';
const THREE_WAYS = 'Give the same meaning in Nepali (Devanagari, everyday spoken Nepali), in romanised Nepali, and in English.';

const PROMPTS = {
  hazards: `${CAMERA}
List only hazards that the person could walk into, trip on or fall from within about 6 metres:
walls, glass doors or walls, closed doors, stairs (say if going up or down), single steps, kerbs,
drop-offs, holes or potholes, open drains, poles or posts, things at head height (branches, signs,
open windows), wet or slippery floor, very uneven ground, barriers or fences.
Do NOT list people, vehicles, animals or furniture: another system already reports those.
direction: "ahead" if it is in the middle third of the picture, else "left" or "right".
distance: "near" (under 1.5 m), "close" (1.5 to 3 m) or "far" (3 to 6 m). Ignore anything further.
Only report what you can clearly see. If you are unsure, leave it out. At most 3, most dangerous first.
For type "other", put a very short phrase in note_ne (Nepali, Devanagari) and note_en.
If there is no hazard, return an empty list.`,

  describe: `${CAMERA}
Describe what is in front of them in at most two short spoken sentences, most useful first:
what is in the way (name the main objects, people, steps or walls), then where there is open space,
then one landmark (doorway, crossing, stairs). Use left / ahead / right and rough distances in metres.
Never say the way is completely clear or safe: say what you see. Plain, calm words.
No "I see" or "the image shows".
Give the same meaning in Nepali (Devanagari, everyday spoken Nepali), in romanised Nepali, and in English.`,

  read: `${CAMERA}
Read the most important text visible in the picture (signs, labels, notices, screens), exactly as written,
up to about 25 words, most prominent first. Keep the original language and script of the text.
found: false if there is no readable text.
In "ne", write a Nepali sentence that says what is written, quoting the text. Same for "roman" (romanised Nepali)
and "en" (English, translating the text if it is not English).`,

  money: `The picture comes from a phone camera held by a blind person who is checking banknotes, in their hand
or on a table, often in a shop while getting change. They rely on you so they are not cheated: be exact.
List every banknote you can see. Ignore coins, cards, receipts and price tags.
Most notes are Nepalese rupees (currency "NPR": 5, 10, 20, 50, 100, 500, 1000; rarely 1, 2, 25, 250).
Indian rupees ("INR") and US dollars ("USD") are also common. Any other currency: "OTHER", with its ISO code in "code".
Read the value from the printed numerals and words. Nepalese notes print it in Devanagari digits (like १००)
and Western digits. Use colour and pictures only to confirm. Tell Nepalese and Indian rupees apart with care:
Nepalese notes say "Nepal Rastra Bank" / "नेपाल राष्ट्र बैंक"; Indian notes say "Reserve Bank of India".
confidence: "high" only when the value is clearly readable; "medium" when partly hidden, folded or blurred but you
are fairly sure; "low" when guessing.
issue: "toy" for play or prop money (words like "Children Bank", "Manoranjan", "Full of Fun", "For movie use",
"Specimen", or a photocopy on plain paper); "suspicious" only for clear signs of a fake (wrong colours, smudged
print, missing security thread); "damaged" for torn, taped or badly worn notes; otherwise "none".
Count a folded note once. If notes overlap so much that you cannot count them, set "stacked" true.
quality: "ok" when you could read the notes; otherwise the main problem: "blurry", "dark", "glare", "too_far",
"cut_off", or "none" when there is no banknote in the picture.
Never invent a value you cannot see: leave a note out, or mark it "low", instead.`,

  identify: `The picture comes from a phone camera held by a blind person who is holding up, or pointing at, one thing,
usually close: a packet, bottle, tin, box, medicine, cosmetic, piece of clothing, device or document.
Say what it is in at most two short spoken sentences, most useful first: the brand and product name, what kind
of thing it is, and its flavour, size or variant. For medicine, read the name and strength exactly.
For food or medicine, say the expiry or "best before" date if you can read it, and say plainly if it has passed.
Say the price (MRP) only if it is printed.
found: false if you cannot tell what it is; then say briefly what you can see, and how to turn or move it so the
label shows. Never guess a name, strength or date you cannot read.
No "I see" or "the image shows". ${THREE_WAYS}`,

  ask: `The picture comes from a phone camera held by a blind person, who has asked a question about what is in front of them.
Answer from what you can see in the picture, in at most two short spoken sentences, most useful first.
Read any text exactly. If the picture does not show the answer, say so plainly, and say how to point the camera
(higher, lower, left, right, closer, further away).
Never judge safety: do not say that it is safe to cross a road, or that the way is clear; say what you see instead.
No "I see" or "the image shows". ${THREE_WAYS}`,
};

const SCHEMAS = {
  hazards: {
    type: 'OBJECT',
    properties: {
      hazards: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            type: { type: 'STRING', enum: HAZARD_TYPES },
            direction: { type: 'STRING', enum: ['ahead', 'left', 'right'] },
            distance: { type: 'STRING', enum: ['near', 'close', 'far'] },
            note_ne: { type: 'STRING' },
            note_en: { type: 'STRING' },
          },
          required: ['type', 'direction', 'distance'],
        },
      },
    },
    required: ['hazards'],
  },
  describe: {
    type: 'OBJECT',
    properties: { ne: { type: 'STRING' }, roman: { type: 'STRING' }, en: { type: 'STRING' } },
    required: ['ne', 'roman', 'en'],
  },
  read: {
    type: 'OBJECT',
    properties: {
      found: { type: 'BOOLEAN' },
      text: { type: 'STRING' },
      ne: { type: 'STRING' },
      roman: { type: 'STRING' },
      en: { type: 'STRING' },
    },
    required: ['found'],
  },
  identify: {
    type: 'OBJECT',
    properties: { found: { type: 'BOOLEAN' }, ne: { type: 'STRING' }, roman: { type: 'STRING' }, en: { type: 'STRING' } },
    required: ['found', 'ne', 'roman', 'en'],
  },
  ask: {
    type: 'OBJECT',
    properties: { ne: { type: 'STRING' }, roman: { type: 'STRING' }, en: { type: 'STRING' } },
    required: ['ne', 'roman', 'en'],
  },
  money: {
    type: 'OBJECT',
    properties: {
      notes: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            currency: { type: 'STRING', enum: CURRENCY_CODES },
            code: { type: 'STRING' },
            value: { type: 'NUMBER' },
            confidence: { type: 'STRING', enum: ['high', 'medium', 'low'] },
            issue: { type: 'STRING', enum: NOTE_ISSUES },
          },
          required: ['currency', 'value', 'confidence'],
        },
      },
      stacked: { type: 'BOOLEAN' },
      quality: { type: 'STRING', enum: NOTE_QUALITY },
    },
    required: ['notes', 'quality'],
  },
};

// How closely Gemini looks. Walls and steps need little detail (~4× faster and cheaper);
// small print needs the most; banknote numerals are large, so a middle setting is enough.
const RESOLUTION = {
  read: 'MEDIA_RESOLUTION_HIGH',
  identify: 'MEDIA_RESOLUTION_HIGH', // labels, strengths and expiry dates are small print
  money: 'MEDIA_RESOLUTION_MEDIUM',
  ask: 'MEDIA_RESOLUTION_MEDIUM',
};

/** The person's own words, made safe to put in a prompt: one line, no control characters, not too long. */
export function cleanQuestion(question) {
  if (typeof question !== 'string') return '';
  return question
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_QUESTION);
}

/** What Gemini is told, after the picture. */
function instructions(task, language, question) {
  const lines = [PROMPTS[task]];
  // Expiry dates can only be judged against today.
  if (task === 'identify') lines.push(`Today's date: ${new Date().toISOString().slice(0, 10)}.`);
  if (task === 'ask') lines.push(`Their question, in their own words: ${JSON.stringify(question)}`);
  lines.push(`The listener's preferred language: ${language === 'en' ? 'English' : 'Nepali'}.`);
  return lines.join('\n');
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Picture too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/** Turns a Gemini HTTP failure into something the app can explain. */
function classify(status) {
  if (status === 429) return { status: 429, reason: 'quota' };
  if (status === 400 || status === 401 || status === 403) return { status: 502, reason: 'key' };
  if (status === 404) return { status: 502, reason: 'model' };
  return { status: 502, reason: 'upstream' };
}

export function createVisionApi({ apiKey, model, fetchImpl = globalThis.fetch } = {}) {
  const key = apiKey?.trim();
  let chosenModel = model?.trim() || DEFAULT_MODEL;
  let checked = null; // Promise<{ enabled, model, reason? }>

  // Once per run: is the key valid, and does it have the model? If the model
  // name has been retired, pick the newest Flash-Lite (else Flash) it offers.
  function check() {
    if (!key) return Promise.resolve({ enabled: false, reason: 'no-key' });
    checked ??= (async () => {
      try {
        const res = await fetchImpl(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
        if (!res.ok) return { enabled: false, ...classify(res.status) };
        const { models = [] } = await res.json();
        const usable = models
          .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
          .map((m) => m.name.replace(/^models\//, ''));
        if (!usable.includes(chosenModel)) {
          const stable = usable.filter((n) => /^gemini-[\d.]+-flash(-lite)?$/.test(n)).sort().reverse();
          const pick = stable.find((n) => n.endsWith('-lite')) ?? stable[0];
          if (!pick) return { enabled: false, reason: 'model' };
          console.warn(`[drishti] Gemini model "${chosenModel}" is not available to this key; using "${pick}".`);
          chosenModel = pick;
        }
        // One or two other fast models to fall back on when Google is busy.
        backups = usable
          .filter((n) => n !== chosenModel && /^gemini-[\d.]+-flash(-lite)?$/.test(n))
          .sort((a, b) => Number(b.endsWith('-lite')) - Number(a.endsWith('-lite')) || b.localeCompare(a))
          .slice(0, 1);
        return { enabled: true, model: chosenModel };
      } catch {
        checked = null; // offline: try again next time
        return { enabled: false, reason: 'network' };
      }
    })();
    return checked;
  }

  // Busy or failing models get one retry, on another fast model the key can use.
  let backups = [];

  async function ask(task, image, language, question) {
    let reply = await askModel(chosenModel, task, image, language, question);
    for (const backup of backups) {
      if (!reply.retry) break;
      console.warn(`[drishti] Gemini ${chosenModel} is busy; retrying on ${backup}.`);
      reply = await askModel(backup, task, image, language, question);
      if (reply.result) {
        // Stay on the model that answered until it, in turn, is busy.
        backups = [chosenModel, ...backups.filter((b) => b !== backup)];
        chosenModel = backup;
      }
    }
    return reply;
  }

  async function askModel(modelName, task, image, language, question) {
    const body = {
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType: 'image/jpeg', data: image } },
            { text: instructions(task, language, question) },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: SCHEMAS[task],
        temperature: task === 'money' ? 0 : 0.2,
        maxOutputTokens: 600,
        mediaResolution: RESOLUTION[task] ?? 'MEDIA_RESOLUTION_LOW',
        // Flash-Lite thinks very little by default; ask for the minimum (lowest latency).
        ...(modelName.includes('flash-lite') ? { thinkingConfig: { thinkingLevel: 'MINIMAL' } } : {}),
      },
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS[task]);
    try {
      const res = await fetchImpl(`${API}/models/${modelName}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        console.warn(`[drishti] Gemini ${res.status} (${modelName}): ${detail.slice(0, 200)}`);
        return { error: classify(res.status), retry: res.status === 503 || res.status === 500 };
      }
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      try {
        return { result: JSON.parse(text) };
      } catch {
        return { error: { status: 502, reason: 'upstream' } };
      }
    } catch (err) {
      const timeout = err?.name === 'AbortError';
      return { error: { status: 504, reason: timeout ? 'timeout' : 'network' }, retry: timeout };
    } finally {
      clearTimeout(timer);
    }
  }

  /** Connect-style middleware: (req, res, next). */
  return async function visionApi(req, res, next) {
    const path = (req.originalUrl ?? req.url ?? '').split('?')[0];
    if (!path.startsWith('/api/vision')) return next?.();

    try {
      if (path === '/api/vision/status' && req.method === 'GET') {
        return send(res, 200, await check());
      }
      if (path !== '/api/vision' || req.method !== 'POST') return send(res, 404, { reason: 'not-found' });

      const status = await check();
      if (!status.enabled) return send(res, 503, status);

      const { task, image, language, question: asked } = JSON.parse(await readBody(req));
      if (!PROMPTS[task]) return send(res, 400, { reason: 'bad-task' });
      const question = task === 'ask' ? cleanQuestion(asked) : '';
      if (task === 'ask' && !question) return send(res, 400, { reason: 'bad-question' });
      if (typeof image !== 'string' || image.length < 100 || !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200))) {
        return send(res, 400, { reason: 'bad-image' });
      }

      const { result, error } = await ask(task, image, language, question);
      if (error) return send(res, error.status, { reason: error.reason });
      return send(res, 200, { model: chosenModel, ...result });
    } catch (err) {
      return send(res, err?.status ?? 400, { reason: err?.status === 413 ? 'too-large' : 'bad-request' });
    }
  };
}
