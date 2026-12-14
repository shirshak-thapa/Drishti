import test from 'node:test';
import assert from 'node:assert/strict';
import { HazardMemory, hazardUrgency } from '../src/ai/hazards.js';
import { hazardMessage } from '../src/vision/phrases.js';
import { createVisionApi } from '../server/vision-api.js';

test('hazard urgency follows distance', () => {
  assert.equal(hazardUrgency({ type: 'wall', distance: 'near' }), 'danger');
  assert.equal(hazardUrgency({ type: 'kerb', distance: 'close' }), 'warning');
  assert.equal(hazardUrgency({ type: 'stairs_down', distance: 'far' }), 'info');
  assert.equal(hazardUrgency({ type: 'pole', distance: 'far' }), 'ignore');
});

test('the same hazard is not repeated each scan, but escalation is', () => {
  const memory = new HazardMemory();
  const wall = (distance) => ({ type: 'wall', direction: 'ahead', distance });
  assert.equal(memory.filter([wall('close')], 0).length, 1);
  assert.equal(memory.filter([wall('close')], 5000).length, 0);
  assert.equal(memory.filter([wall('near')], 10000)[0].urgency, 'danger');
  assert.equal(memory.filter([wall('close')], 20000).length, 0);
  assert.equal(memory.filter([wall('close')], 40000).length, 1);
});

test('hazard phrases', () => {
  const m = hazardMessage({ type: 'stairs_down', direction: 'ahead', distance: 'near', urgency: 'danger' });
  assert.equal(m.ne.text, 'रोकिनुहोस्! अगाडि एकदम नजिकै तल जाने भर्‍याङ छ।');
  assert.equal(m.en.text, 'Stop! Stairs going down very close ahead.');
  const other = hazardMessage({ type: 'other', direction: 'left', distance: 'close', urgency: 'warning', note_ne: 'ठेला', note_en: 'cart' });
  assert.equal(other.en.text, 'Cart close on your left.');
});

// The server route, with Gemini replaced by a fake.
function call(api, method, url, body) {
  return new Promise((resolve) => {
    const chunks = body ? [Buffer.from(JSON.stringify(body))] : [];
    const req = { method, url, on(event, fn) { if (event === 'data') chunks.forEach(fn); if (event === 'end') queueMicrotask(fn); return req; }, destroy() {} };
    const res = { setHeader() {}, end(s) { resolve({ status: this.statusCode, body: JSON.parse(s) }); } };
    api(req, res, () => resolve({ status: 'next' }));
  });
}

test('server route: no key means AI is off, and other paths pass through', async () => {
  const api = createVisionApi({ apiKey: '' });
  assert.deepEqual((await call(api, 'GET', '/api/vision/status')).body, { enabled: false, reason: 'no-key' });
  assert.equal((await call(api, 'GET', '/index.html')).status, 'next');
});

test('server route: asks Gemini and retries a busy model on a backup', async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push(url.split('/models')[1]);
    if (url.includes('/models?')) {
      return { ok: true, json: async () => ({ models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'].map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ['generateContent'] })) }) };
    }
    assert.equal(init.headers['x-goog-api-key'], 'k');
    if (url.includes('3.5')) return { ok: false, status: 503, text: async () => 'busy' };
    const text = JSON.stringify({ hazards: [{ type: 'wall', direction: 'ahead', distance: 'close' }] });
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
  };
  const api = createVisionApi({ apiKey: 'k', fetchImpl });
  const res = await call(api, 'POST', '/api/vision', { task: 'hazards', image: 'A'.repeat(200), language: 'ne' });
  assert.equal(res.status, 200);
  assert.equal(res.body.hazards[0].type, 'wall');
  assert.ok(seen.some((u) => u.includes('3.1-flash-lite')), seen.join(', '));
});

test('server route: rejects bad input and maps quota errors', async () => {
  const fetchImpl = async (url) =>
    url.includes('/models?')
      ? { ok: true, json: async () => ({ models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] }) }
      : { ok: false, status: 429, text: async () => 'quota' };
  const api = createVisionApi({ apiKey: 'k', fetchImpl });
  assert.equal((await call(api, 'POST', '/api/vision', { task: 'hack', image: 'A'.repeat(200) })).body.reason, 'bad-task');
  assert.equal((await call(api, 'POST', '/api/vision', { task: 'read', image: '<script>' })).body.reason, 'bad-image');
  const quota = await call(api, 'POST', '/api/vision', { task: 'read', image: 'A'.repeat(200) });
  assert.deepEqual([quota.status, quota.body.reason], [429, 'quota']);
});

test('server route: money is read with more detail, no randomness, and a strict schema', async () => {
  let sent = null;
  const fetchImpl = async (url, init) => {
    if (url.includes('/models?')) {
      return { ok: true, json: async () => ({ models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] }) };
    }
    sent = JSON.parse(init.body);
    const text = JSON.stringify({ notes: [{ currency: 'NPR', value: 500, confidence: 'high', issue: 'none' }], quality: 'ok' });
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
  };
  const api = createVisionApi({ apiKey: 'k', fetchImpl });
  const res = await call(api, 'POST', '/api/vision', { task: 'money', image: 'A'.repeat(200), language: 'ne' });
  assert.equal(res.status, 200);
  assert.equal(res.body.notes[0].value, 500);
  assert.equal(sent.generationConfig.mediaResolution, 'MEDIA_RESOLUTION_MEDIUM');
  assert.equal(sent.generationConfig.temperature, 0);
  assert.deepEqual(sent.generationConfig.responseSchema.properties.notes.items.properties.currency.enum, ['NPR', 'INR', 'USD', 'OTHER']);
  assert.match(sent.contents[0].parts[1].text, /Nepal Rastra Bank/);
});

test('server route: "what is this" reads labels closely and knows today\'s date', async () => {
  let sent = null;
  const fetchImpl = async (url, init) => {
    if (url.includes('/models?')) {
      return { ok: true, json: async () => ({ models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] }) };
    }
    sent = JSON.parse(init.body);
    const text = JSON.stringify({ found: true, ne: 'वाइवाइ चाउचाउ।', roman: 'Waiwai chaauchaau.', en: 'Wai Wai noodles.' });
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
  };
  const api = createVisionApi({ apiKey: 'k', fetchImpl });
  const image = 'A'.repeat(200);
  const reply = await call(api, 'POST', '/api/vision', { task: 'identify', image, language: 'ne' });
  assert.equal(reply.status, 200);
  assert.equal(reply.body.en, 'Wai Wai noodles.');
  assert.equal(sent.generationConfig.mediaResolution, 'MEDIA_RESOLUTION_HIGH');
  const prompt = sent.contents[0].parts[1].text;
  assert.match(prompt, /expiry/);
  assert.match(prompt, new RegExp(`Today's date: ${new Date().toISOString().slice(0, 10)}`));
});

test('server route: a question is passed on cleanly, and an empty one is refused', async () => {
  let prompt = '';
  const fetchImpl = async (url, init) => {
    if (url.includes('/models?')) {
      return { ok: true, json: async () => ({ models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] }) };
    }
    prompt = JSON.parse(init.body).contents[0].parts[1].text;
    const text = JSON.stringify({ ne: 'हो, खुला छ।', roman: 'Ho, khulaa chha.', en: 'Yes, it is open.' });
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
  };
  const api = createVisionApi({ apiKey: 'k', fetchImpl });
  const image = 'A'.repeat(200);
  const ok = await call(api, 'POST', '/api/vision', { task: 'ask', image, language: 'en', question: 'Is the shop\nopen?\u0007' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.en, 'Yes, it is open.');
  assert.match(prompt, /Their question, in their own words: "Is the shop open\?"/);
  assert.match(prompt, /Never judge safety/);

  assert.deepEqual((await call(api, 'POST', '/api/vision', { task: 'ask', image, question: '   ' })).body, { reason: 'bad-question' });
  assert.deepEqual((await call(api, 'POST', '/api/vision', { task: 'ask', image })).body, { reason: 'bad-question' });
  const long = await call(api, 'POST', '/api/vision', { task: 'ask', image, question: 'x '.repeat(400) });
  assert.equal(long.status, 200);
  assert.ok(prompt.length < 2000);
});
