/**
 * Drishti's AI route: the only place the Gemini API key is used.
 *
 * The browser sends a small camera picture to /api/vision; this code adds the
 * key (kept in .env.local on the computer, never in the app) and asks Gemini.
 *
 *   GET  /api/vision/status   → { enabled, model, reason? }
 *   POST /api/vision          { task: 'hazards' | 'describe' | 'read', image: base64 JPEG, language: 'ne' | 'en' }
 *
 * No dependencies: Node's built-in fetch.
 */
const API = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite'; // Google's low-latency multimodal model
const MAX_BODY = 3 * 1024 * 1024;
// Per attempt. A busy model gets one retry on a backup, so the worst case is twice this.
const TIMEOUT_MS = { hazards: 7000, describe: 9000, read: 12000 };

export const HAZARD_TYPES = [
  'wall', 'glass', 'door', 'stairs_up', 'stairs_down', 'step', 'kerb', 'drop',
  'hole', 'drain', 'pole', 'head_height', 'wet_floor', 'uneven_ground', 'barrier', 'other',
];

const CAMERA = 'The picture comes from a phone held at chest height by a blind person who is walking, camera facing forward.';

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
};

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

  async function ask(task, image, language) {
    let reply = await askModel(chosenModel, task, image, language);
    for (const backup of backups) {
      if (!reply.retry) break;
      console.warn(`[drishti] Gemini ${chosenModel} is busy; retrying on ${backup}.`);
      reply = await askModel(backup, task, image, language);
      if (reply.result) {
        // Stay on the model that answered until it, in turn, is busy.
        backups = [chosenModel, ...backups.filter((b) => b !== backup)];
        chosenModel = backup;
      }
    }
    return reply;
  }

  async function askModel(modelName, task, image, language) {
    const body = {
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType: 'image/jpeg', data: image } },
            { text: `${PROMPTS[task]}\nThe listener's preferred language: ${language === 'en' ? 'English' : 'Nepali'}.` },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: SCHEMAS[task],
        temperature: 0.2,
        maxOutputTokens: 600,
        // A low-resolution picture is plenty for spotting walls and steps, is ~4× faster,
        // and uses ~4× fewer tokens of the daily quota. Reading text needs the detail.
        mediaResolution: task === 'read' ? 'MEDIA_RESOLUTION_HIGH' : 'MEDIA_RESOLUTION_LOW',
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

      const { task, image, language } = JSON.parse(await readBody(req));
      if (!PROMPTS[task]) return send(res, 400, { reason: 'bad-task' });
      if (typeof image !== 'string' || image.length < 100 || !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200))) {
        return send(res, 400, { reason: 'bad-image' });
      }

      const { result, error } = await ask(task, image, language);
      if (error) return send(res, error.status, { reason: error.reason });
      return send(res, 200, { model: chosenModel, ...result });
    } catch (err) {
      return send(res, err?.status ?? 400, { reason: err?.status === 413 ? 'too-large' : 'bad-request' });
    }
  };
}
