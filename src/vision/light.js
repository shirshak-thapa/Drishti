/**
 * How bright the camera picture is, from a tiny downscaled copy.
 * Used to warn when it is too dark to see, or the lens is covered.
 */
let canvas = null;
let ctx = null;

export function measureLight(video) {
  if (!video.videoWidth) return null;
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 24;
    ctx = canvas.getContext('2d', { willReadFrequently: true });
  }
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let sum = 0;
  let sumSq = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    sum += luma;
    sumSq += luma * luma;
  }
  const mean = sum / n;
  const spread = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  return { mean, spread };
}

/** 'covered' | 'dark' | 'ok' */
export function lightLevel({ mean, spread }) {
  if (mean < 14 && spread < 6) return 'covered';
  if (mean < 38) return 'dark';
  return 'ok';
}
