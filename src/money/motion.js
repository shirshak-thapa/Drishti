/**
 * Watches the picture on the phone, cheaply, to know when to ask Gemini about
 * money: when the picture has changed (a note came or went) and is held still
 * long enough to read. Nothing here leaves the device.
 */
const W = 32;
const H = 24;

export function createSampler() {
  let canvas = null;
  let ctx = null;
  return {
    /** @returns { luma: Float32Array, mean, spread } or null */
    sample(video) {
      if (!video?.videoWidth) return null;
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        ctx = canvas.getContext('2d', { willReadFrequently: true });
      }
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, W, H);
      return measure(ctx.getImageData(0, 0, W, H).data);
    },
  };
}

/** Brightness of each pixel, with its mean and spread (for the dark check). */
export function measure(rgba) {
  const n = rgba.length / 4;
  const luma = new Float32Array(n);
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i += 1) {
    const y = 0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2];
    luma[i] = y;
    sum += y;
    sumSq += y * y;
  }
  const mean = sum / n;
  return { luma, mean, spread: Math.sqrt(Math.max(0, sumSq / n - mean * mean)) };
}

/**
 * How different two pictures are, 0–255. The overall brightness is taken out
 * first, so the camera adjusting its exposure does not count as a change.
 */
export function difference(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  let meanA = 0;
  let meanB = 0;
  for (let i = 0; i < a.length; i += 1) {
    meanA += a[i];
    meanB += b[i];
  }
  meanA /= a.length;
  meanB /= b.length;
  let total = 0;
  for (let i = 0; i < a.length; i += 1) total += Math.abs(a[i] - meanA - (b[i] - meanB));
  return total / a.length;
}
