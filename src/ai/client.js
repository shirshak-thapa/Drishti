/**
 * Talks to Drishti's own /api/vision route (server/vision-api.js), which holds
 * the Gemini key. The browser never sees the key.
 */
export async function fetchAiStatus() {
  try {
    const res = await fetch('/api/vision/status', { cache: 'no-store' });
    if (!res.ok) return { enabled: false, reason: res.status === 404 ? 'no-server' : 'network' };
    return await res.json();
  } catch {
    return { enabled: false, reason: 'network' };
  }
}

let canvas = null;

/** The current camera frame as base64 JPEG, scaled so its longer side is maxSide. */
export function captureFrame(video, maxSide = 768, quality = 0.72) {
  const w = video?.videoWidth;
  const h = video?.videoHeight;
  if (!w || !h) return null;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  canvas ??= document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality).split(',')[1];
}

/**
 * @param task 'hazards' | 'describe' | 'read' | 'money' | 'identify' | 'ask'
 * @param question for 'ask': the person's question, in their own words
 * @throws Error with .reason: 'quota' | 'key' | 'model' | 'timeout' | 'network' | 'upstream' | 'no-key'
 */
export async function askVision(task, image, language, { timeout = 30000, question } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch('/api/vision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task, image, language, ...(question ? { question } : {}) }),
      signal: controller.signal,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(body.reason ?? 'upstream'), { reason: body.reason ?? 'upstream' });
    return body;
  } catch (err) {
    if (err.reason) throw err;
    throw Object.assign(new Error('network'), { reason: err?.name === 'AbortError' ? 'timeout' : 'network' });
  } finally {
    clearTimeout(timer);
  }
}
