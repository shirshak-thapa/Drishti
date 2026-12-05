import { CLASSES } from './classes.js';

/**
 * Where an object is and roughly how far, from a normalised bounding box
 * (x, y, w, h all 0–1 of the camera image).
 */

// The walking corridor: the middle third of the view, a little wider.
const CORRIDOR = [0.33, 0.67];

// Vertical field of view of a phone's main camera, as 2·tan(fov/2).
// Portrait video uses the sensor's long side (~68°), landscape its short side (~43°).
const FOV_FACTOR = { portrait: 1.35, landscape: 0.79 };

// At chest height the camera cannot see the ground nearer than ~1.9 m, so a
// standing object whose base is cut off by the bottom edge is closer than that.
const BASE_HIDDEN_DISTANCE = 1.9;

export const PROXIMITY = ['near', 'close', 'mid', 'far']; // index = rank, lower is closer

export function proximityOf(distance) {
  if (distance <= 1.5) return 'near';
  if (distance <= 3) return 'close';
  if (distance <= 6) return 'mid';
  return 'far';
}

export function analyse(label, box, { portrait = true } = {}) {
  const { x, y, w, h } = box;
  const cx = x + w / 2;

  const overlap = Math.max(0, Math.min(x + w, CORRIDOR[1]) - Math.max(x, CORRIDOR[0]));
  const inPath = (cx >= CORRIDOR[0] && cx <= CORRIDOR[1]) || overlap >= 0.35 * (CORRIDOR[1] - CORRIDOR[0]);
  const direction = inPath ? 'ahead' : cx < 0.5 ? 'left' : 'right';

  const realHeight = CLASSES[label]?.height ?? 1;
  const k = portrait ? FOV_FACTOR.portrait : FOV_FACTOR.landscape;
  let distance = realHeight / (k * Math.max(h, 0.02));

  const touchesBottom = y + h > 0.97;
  const touchesTop = y < 0.03;
  if (touchesBottom && touchesTop) distance = Math.min(distance, 1.0);
  else if (touchesBottom && h > 0.25) distance = Math.min(distance, BASE_HIDDEN_DISTANCE);

  distance = Math.max(0.3, Math.round(distance * 10) / 10);
  return { cx, inPath, direction, distance, proximity: proximityOf(distance) };
}

export function iou(a, b) {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = ix * iy;
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 0 ? inter / union : 0;
}
