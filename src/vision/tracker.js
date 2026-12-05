import { iou } from './geometry.js';
import { sameThing } from './classes.js';

/**
 * Follows objects from frame to frame so that:
 *  - a one-frame false detection is never announced (an object must be seen
 *    in several frames before it is "confirmed")
 *  - boxes move smoothly instead of jittering
 *  - growth in size over time can be read as "approaching"
 */
const CONFIRM_HITS = 3; // ~0.3 s at 10 detections per second
const MIN_SCORE = 0.45; // smoothed confidence needed to confirm
const MAX_MISSES = 5; // frames an object may vanish before it is dropped
const MATCH_IOU = 0.2;
const SMOOTH = 0.55; // weight of the newest box
const HISTORY_MS = 1500;

export class Tracker {
  constructor() {
    this.tracks = [];
    this.nextId = 1;
  }

  reset() {
    this.tracks = [];
  }

  /** @param detections [{ label, score, x, y, w, h }] normalised 0–1 */
  update(detections, now) {
    const unmatched = new Set(this.tracks);
    const sorted = [...detections].sort((a, b) => b.score - a.score);

    for (const det of sorted) {
      let best = null;
      let bestIou = MATCH_IOU;
      for (const track of unmatched) {
        if (!sameThing(track.label, det.label)) continue;
        const overlap = iou(track, det);
        if (overlap > bestIou) {
          best = track;
          bestIou = overlap;
        }
      }

      if (best) {
        unmatched.delete(best);
        this.#refresh(best, det, now);
      } else {
        this.tracks.push(this.#create(det, now));
      }
    }

    for (const track of unmatched) {
      track.misses += 1;
      track.visible = false;
    }
    this.tracks = this.tracks.filter((t) => t.misses <= MAX_MISSES);
    return this.tracks;
  }

  #create(det, now) {
    return {
      id: this.nextId++,
      label: det.label,
      score: det.score,
      x: det.x,
      y: det.y,
      w: det.w,
      h: det.h,
      hits: 1,
      misses: 0,
      visible: true,
      confirmed: false,
      firstSeen: now,
      lastSeen: now,
      history: [{ t: now, h: det.h, w: det.w }],
    };
  }

  #refresh(track, det, now) {
    const a = SMOOTH;
    track.x = a * det.x + (1 - a) * track.x;
    track.y = a * det.y + (1 - a) * track.y;
    track.w = a * det.w + (1 - a) * track.w;
    track.h = a * det.h + (1 - a) * track.h;
    track.score = 0.6 * det.score + 0.4 * track.score;
    // Keep the more confident label when the detector wavers (car ↔ truck).
    if (det.label !== track.label && det.score > track.score) track.label = det.label;
    track.hits += 1;
    track.misses = 0;
    track.visible = true;
    track.lastSeen = now;
    track.history.push({ t: now, h: track.h, w: track.w });
    while (track.history.length && now - track.history[0].t > HISTORY_MS) track.history.shift();
    if (!track.confirmed && track.hits >= CONFIRM_HITS && track.score >= MIN_SCORE) track.confirmed = true;
  }
}

/**
 * Relative growth in apparent size per second over the recent history.
 * 0.3 means the object looks 30% bigger each second: it is getting closer.
 */
export function growthRate(track) {
  const { history } = track;
  if (history.length < 4) return 0;
  const first = history[0];
  const last = history[history.length - 1];
  const dt = (last.t - first.t) / 1000;
  if (dt < 0.5) return 0;
  const size = (s) => Math.max(s.h, s.w);
  return (size(last) / Math.max(size(first), 0.01) - 1) / dt;
}
