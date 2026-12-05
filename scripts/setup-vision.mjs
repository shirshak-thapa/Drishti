/**
 * Puts the on-device object detector's files where the app can serve them:
 *  - MediaPipe's WebAssembly runtime, copied from node_modules
 *  - EfficientDet-Lite models (COCO, 80 classes), downloaded once from Google
 *
 * Runs automatically before `dev`, `dev:phone` and `build`. Safe to re-run:
 * files that are already present and complete are skipped.
 */
import { copyFile, mkdir, stat, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'vision');
const wasmSrc = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');

const WASM_FILES = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm'];
const MODELS = {
  'efficientdet_lite0.tflite':
    'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/latest/efficientdet_lite0.tflite',
  'efficientdet_lite2.tflite':
    'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite2/float16/latest/efficientdet_lite2.tflite',
};

const sizeOf = async (path) => {
  try {
    return (await stat(path)).size;
  } catch {
    return -1;
  }
};

async function copyWasm() {
  await mkdir(join(outDir, 'wasm'), { recursive: true });
  for (const file of WASM_FILES) {
    const from = join(wasmSrc, file);
    const to = join(outDir, 'wasm', file);
    const srcSize = await sizeOf(from);
    if (srcSize < 0) throw new Error(`Missing ${from}. Run npm install first.`);
    if ((await sizeOf(to)) === srcSize) continue;
    await copyFile(from, to);
    console.log(`[vision] copied ${file}`);
  }
}

async function downloadModels() {
  await mkdir(join(outDir, 'models'), { recursive: true });
  for (const [file, url] of Object.entries(MODELS)) {
    const to = join(outDir, 'models', file);
    if ((await sizeOf(to)) > 1_000_000) continue;
    console.log(`[vision] downloading ${file}…`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Download failed (${res.status}) for ${url}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    // Write to a temp name first so an interrupted download is never mistaken for a model.
    await writeFile(`${to}.part`, bytes);
    await rename(`${to}.part`, to);
    console.log(`[vision] saved ${file} (${(bytes.length / 1e6).toFixed(1)} MB)`);
  }
}

try {
  await copyWasm();
  await downloadModels();
} catch (err) {
  console.error(`[vision] setup failed: ${err.message}`);
  console.error('[vision] Object detection will not work until this succeeds. Check your internet connection and run: npm run setup:vision');
  process.exitCode = 1;
}
