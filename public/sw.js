/**
 * Drishti's service worker: after the first visit, Drishti opens and detects
 * objects with no internet at all. Only Gemini (/api/) and speech
 * recognition still need a connection.
 *
 *  - The page: network first (so updates arrive), the saved copy when offline.
 *  - Build files, the detection model and runtime, fonts: saved on first use.
 *    Their names change when their contents do, so a saved copy is never stale.
 *  - Everything else from Drishti (icons, manifest): saved copy now, refreshed behind.
 */
const CACHE = 'drishti-v1';
const SHELL = ['/', '/manifest.webmanifest', '/brand/logo.png', '/brand/icon-192.png', '/brand/favicon.png'];
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
// On a weak connection, wait this long for a fresh page before opening the saved one.
const PAGE_WAIT_MS = 3500;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const local = url.origin === self.location.origin;
  if (local && url.pathname.startsWith('/api/')) return; // Gemini is always asked live
  if (!local && !FONTS.test(request.url)) return;

  if (request.mode === 'navigate') {
    event.respondWith(page(request));
  } else if (!local || url.pathname.startsWith('/assets/') || url.pathname.startsWith('/vision/')) {
    event.respondWith(savedFirst(request));
  } else {
    event.respondWith(savedThenRefreshed(request));
  }
});

async function keep(request, response) {
  // A host that answers a missing file with its index page must not have that page
  // saved as the file: the detection model would then stay broken after it is added.
  const htmlForFile = request.destination !== 'document' && (response.headers.get('content-type') ?? '').includes('text/html');
  if ((response.ok || response.type === 'opaque') && !htmlForFile) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

async function page(request) {
  const saved = caches.match('/');
  const fresh = fetch(request).then((response) => {
    if (response.ok) caches.open(CACHE).then((cache) => cache.put('/', response.clone()));
    return response;
  });
  const slow = new Promise((resolve) => setTimeout(resolve, PAGE_WAIT_MS, null));
  try {
    const first = await Promise.race([fresh, slow]);
    if (first) return first;
    return (await saved) ?? (await fresh);
  } catch {
    return (await saved) ?? Response.error();
  }
}

async function savedFirst(request) {
  const saved = await caches.match(request);
  if (saved) return saved;
  return keep(request, await fetch(request));
}

async function savedThenRefreshed(request) {
  const saved = await caches.match(request);
  const fresh = fetch(request)
    .then((response) => keep(request, response))
    .catch(() => saved ?? Response.error());
  return saved ?? fresh;
}
