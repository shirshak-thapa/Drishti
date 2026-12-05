import { URGENCY_RANK } from '../vision/engine.js';

/**
 * Gemini reports hazards with a rough distance. Anything within 1.5 m is a
 * danger; 1.5–3 m a warning; further away a notice (stairs and doors are
 * worth knowing about early).
 */
export function hazardUrgency({ type, distance }) {
  if (distance === 'near') return 'danger';
  if (distance === 'close') return 'warning';
  return type === 'stairs_up' || type === 'stairs_down' || type === 'door' || type === 'drop' ? 'info' : 'ignore';
}

// Gemini sees a frame every few seconds and its distances are rough, so it repeats less
// often than the on-device detector (which repeats a danger every 4 s).
const REPEAT_AFTER = { danger: 12000, warning: 25000, info: 45000 };

/** Remembers what Gemini already reported, so a wall is not announced every scan. */
export class HazardMemory {
  constructor() {
    this.seen = new Map(); // type:direction → { urgency, at }
  }

  reset() {
    this.seen.clear();
  }

  /** @returns the hazards worth saying now, most urgent first */
  filter(hazards, now, verbosity = 'normal') {
    const due = [];
    for (const hazard of hazards) {
      const urgency = hazardUrgency(hazard);
      if (urgency === 'ignore') continue;
      if (urgency === 'info' && verbosity === 'brief') continue;
      const key = `${hazard.type}:${hazard.direction}`;
      const last = this.seen.get(key);
      const fresh =
        !last || URGENCY_RANK[urgency] > URGENCY_RANK[last.urgency] || now - last.at >= REPEAT_AFTER[urgency];
      if (!fresh) continue;
      this.seen.set(key, { urgency, at: now });
      due.push({ ...hazard, urgency });
    }
    return due.sort((a, b) => URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency]);
  }
}
