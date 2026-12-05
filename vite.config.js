import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createVisionApi } from './server/vision-api.js';

/**
 * Serves /api/vision from the dev and preview servers. The Gemini key is read
 * here, on your computer, from .env.local. It has no VITE_ prefix, so Vite
 * never puts it into the app the browser downloads.
 */
function visionApi(env) {
  const handler = createVisionApi({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL });
  return {
    name: 'drishti-vision-api',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

// `npm run dev` serves on localhost, where browsers allow camera access.
// `npm run dev:phone` serves over HTTPS on your local network so a phone can
// open the camera too (browsers block cameras on plain-http LAN addresses).
export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ''); // '' = also read variables without the VITE_ prefix
  const plugins = [react(), visionApi(env)];

  if (mode === 'phone') {
    const { default: basicSsl } = await import('@vitejs/plugin-basic-ssl');
    plugins.push(basicSsl());
  }

  return {
    plugins,
    server:
      mode === 'phone'
        ? { host: true, port: 5180 } // fixed port, so the phone link stays the same
        : { host: 'localhost' },
  };
});
