import { DETECTABLE } from './classes.js';

/**
 * Loads Google's MediaPipe object detector (EfficientDet-Lite, trained on COCO).
 * It runs entirely on the phone: frames never leave the device.
 *
 * The WebAssembly runtime and models are served from /vision (see
 * scripts/setup-vision.mjs). The library itself is loaded on demand.
 */
const BASE = `${import.meta.env?.BASE_URL ?? '/'}vision`;

export const MODELS = {
  fast: `${BASE}/models/efficientdet_lite0.tflite`,
  accurate: `${BASE}/models/efficientdet_lite2.tflite`,
};

let filesetPromise = null;

async function loadFileset() {
  const vision = await import('@mediapipe/tasks-vision');
  filesetPromise ??= vision.FilesetResolver.forVisionTasks(`${BASE}/wasm`);
  return { vision, fileset: await filesetPromise };
}

/**
 * @returns { detector, delegate: 'GPU' | 'CPU' }
 */
export async function createDetector(model = 'fast', { preferCpu = false } = {}) {
  const { vision, fileset } = await loadFileset();
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MODELS[model] ?? MODELS.fast, delegate },
    runningMode: 'VIDEO',
    scoreThreshold: 0.3, // the tracker asks for more before anything is announced
    maxResults: 15,
    categoryAllowlist: DETECTABLE,
  });

  if (!preferCpu) {
    try {
      return { detector: await vision.ObjectDetector.createFromOptions(fileset, options('GPU')), delegate: 'GPU' };
    } catch {
      // No usable WebGL on this device: fall back to the CPU.
    }
  }
  return { detector: await vision.ObjectDetector.createFromOptions(fileset, options('CPU')), delegate: 'CPU' };
}

/** Runs one frame and returns detections with boxes normalised to 0–1. */
export function detectFrame(detector, video, timestamp) {
  const width = video.videoWidth;
  const height = video.videoHeight;
  const result = detector.detectForVideo(video, timestamp);
  const out = [];
  for (const detection of result.detections) {
    const category = detection.categories[0];
    const box = detection.boundingBox;
    if (!category || !box) continue;
    out.push({
      label: category.categoryName,
      score: category.score,
      x: Math.max(0, box.originX / width),
      y: Math.max(0, box.originY / height),
      w: Math.min(1, box.width / width),
      h: Math.min(1, box.height / height),
    });
  }
  return out;
}
