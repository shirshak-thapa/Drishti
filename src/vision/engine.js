import { CLASSES, sameThing } from './classes.js';
import { analyse, PROXIMITY } from './geometry.js';
import { growthRate } from './tracker.js';
import { approachMessage, objectMessage, OBJECTS_GONE, sceneMessage } from './phrases.js';

/**
 * Decides what is worth saying, and when. It turns tracked objects into
 * observations (where, how far, how urgent) and picks at most one alert per
 * frame, so the walker hears the most important thing first and is not
 * flooded with repeats.
 */

export const URGENCY_RANK = { ignore: 0, info: 1, warning: 2, danger: 3 };

// Objects whose apparent size grows this fast (per second) are coming closer.
const APPROACH_GROWTH = 0.3;

// How long before the same object may be announced again at the same urgency.
const REPEAT_AFTER = { danger: 4000, warning: 12000, info: Infinity };
// A new track for something just announced in the same place is probably the
// same object re-found after a missed frame or two. Kept short: a different
// person stepping in front of you a few seconds later must still be announced.
const RECENT_PLACE = { danger: 1500, warning: 2500, info: 6000 };
// Breathing room between alerts. Danger never waits.
const MIN_GAP = { danger: 0, warning: 900, info: 2200 };
// An object must stay calmer than its last alert this long before it can escalate again.
const SETTLE_MS = 3000;
const GONE_AFTER_MS = 2500;

export function classify({ kind, direction, distance, approaching }) {
  const ahead = direction === 'ahead';

  if (kind === 'sign') return distance <= 15 ? 'info' : 'ignore';

  if (kind === 'vehicle') {
    if ((ahead && distance <= 3) || (approaching && distance <= 5)) return 'danger';
    if (distance <= 6 || (approaching && distance <= 12)) return 'warning';
    return ahead && distance <= 15 ? 'info' : 'ignore';
  }

  if (ahead) {
    if (distance <= 1.5) return 'danger';
    if (distance <= 3) return 'warning';
    if (distance <= 8) return 'info';
    return 'ignore';
  }

  if (distance <= 3 && (kind === 'animal' || approaching)) return 'warning';
  if (distance <= 3) return 'info';
  return 'ignore';
}

/** Which urgencies each talking style speaks. */
export function wanted(observation, verbosity) {
  const { urgency, direction, kind } = observation;
  if (urgency === 'ignore') return false;
  if (urgency !== 'info') return true;
  if (verbosity === 'brief') return false;
  if (verbosity === 'detailed') return true;
  return direction === 'ahead' || kind === 'sign'; // normal: what is in your way, and signs
}

export function observe(track, { portrait = true } = {}) {
  const info = CLASSES[track.label];
  const geo = analyse(track.label, track, { portrait });
  const growth = growthRate(track);
  const movable = info.kind === 'vehicle' || info.kind === 'animal' || info.kind === 'person';
  const approaching = movable && growth >= APPROACH_GROWTH && geo.distance <= 12;
  const observation = {
    id: track.id,
    label: track.label,
    kind: info.kind,
    score: track.score,
    x: track.x,
    y: track.y,
    w: track.w,
    h: track.h,
    visible: track.visible,
    ...geo,
    approaching,
  };
  observation.urgency = classify(observation);
  return observation;
}

const placeKey = (o) => `${o.kind}:${o.direction}`;

export class AlertEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.memory = new Map(); // track id → { urgency, direction, proximity, at, calmSince }
    this.places = new Map(); // kind:direction → { urgency, at }
    this.lastAlertAt = -Infinity;
    this.pathAlerted = false;
    this.clearSince = null;
    this.observations = [];
  }

  /**
   * @param tracks    from Tracker.update
   * @param now       ms timestamp
   * @param options   { verbosity, portrait, announceGone, busy }
   *                  busy: the voice is still speaking something
   * @returns { observations, alert, nearest }
   *   alert:   null or { key, urgency, message, ids }
   *   nearest: the closest thing in the walking path within 3 m, for distance beeps
   */
  step(tracks, now, { verbosity = 'normal', portrait = true, announceGone = true, busy = false } = {}) {
    const observations = tracks
      .filter((t) => t.confirmed && t.misses <= 2 && CLASSES[t.label])
      .map((t) => observe(t, { portrait }));
    this.observations = observations;

    this.#forget(tracks, now);
    this.#settle(observations, now);

    const alert = this.#pickAlert(observations, now, verbosity, busy) ?? this.#objectsGone(observations, now, announceGone);

    const nearest =
      observations
        .filter((o) => o.direction === 'ahead' && o.distance <= 3 && o.visible)
        .sort((a, b) => a.distance - b.distance)[0] ?? null;

    return { observations, alert, nearest };
  }

  /** "What's ahead": everything currently confirmed, ignoring talking style. */
  describe() {
    return sceneMessage(this.observations.filter((o) => o.visible || o.urgency !== 'ignore'));
  }

  #forget(tracks, now) {
    const live = new Set(tracks.map((t) => t.id));
    for (const id of this.memory.keys()) if (!live.has(id)) this.memory.delete(id);
    for (const [key, place] of this.places) if (now - place.at > 30000) this.places.delete(key);
  }

  // Lower an object's remembered urgency once it has been calmer for a while,
  // so a later escalation is announced again.
  #settle(observations, now) {
    for (const o of observations) {
      const mem = this.memory.get(o.id);
      if (!mem) continue;
      if (URGENCY_RANK[o.urgency] < URGENCY_RANK[mem.urgency]) {
        mem.calmSince ??= now;
        if (now - mem.calmSince >= SETTLE_MS) {
          mem.urgency = o.urgency;
          mem.calmSince = null;
        }
      } else {
        mem.calmSince = null;
      }
    }
  }

  #isDue(o, now) {
    const mem = this.memory.get(o.id);
    if (!mem) {
      const place = this.places.get(placeKey(o));
      const recent = place && now - place.at < RECENT_PLACE[o.urgency];
      if (recent && URGENCY_RANK[place.urgency] >= URGENCY_RANK[o.urgency]) {
        // Probably the same object, re-found by the tracker: adopt the memory quietly.
        this.memory.set(o.id, { urgency: o.urgency, direction: o.direction, proximity: o.proximity, at: place.at, calmSince: null });
        return false;
      }
      return true;
    }
    if (URGENCY_RANK[o.urgency] > URGENCY_RANK[mem.urgency]) return true;
    if (o.urgency === 'ignore' || URGENCY_RANK[o.urgency] < URGENCY_RANK[mem.urgency]) return false;
    if (now - mem.at >= REPEAT_AFTER[o.urgency]) return true;
    // It moved to another side of you while still a concern.
    return o.urgency !== 'info' && o.direction !== mem.direction && now - mem.at > 2500;
  }

  #pickAlert(observations, now, verbosity, busy) {
    const due = observations
      .filter((o) => o.visible && wanted(o, verbosity) && this.#isDue(o, now))
      .sort(
        (a, b) =>
          URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency] ||
          Number(b.approaching) - Number(a.approaching) ||
          a.distance - b.distance,
      );
    const best = due[0];
    if (!best) return null;

    if (now - this.lastAlertAt < MIN_GAP[best.urgency]) return null;
    // Do not talk over the voice with a mere notice; it will still be due next frame.
    if (busy && best.urgency === 'info') return null;

    // Everything of the same kind, in the same place and urgency, is said together.
    const group = observations.filter(
      (o) =>
        o.visible &&
        sameThing(o.label, best.label) &&
        o.direction === best.direction &&
        o.urgency === best.urgency,
    );
    const label = best.label;
    const count = best.approaching ? 1 : group.filter((o) => o.label === label || sameThing(o.label, label)).length;
    const closest = group.reduce((a, b) => (b.distance < a.distance ? b : a), best);

    const message = best.approaching
      ? approachMessage({ label, direction: best.direction, urgency: best.urgency })
      : objectMessage(
          { label, kind: best.kind, direction: best.direction, count, distance: closest.distance, proximity: closest.proximity, urgency: best.urgency },
          verbosity,
        );

    const announced = best.approaching ? [best] : group;
    for (const o of announced) {
      this.memory.set(o.id, { urgency: o.urgency, direction: o.direction, proximity: o.proximity, at: now, calmSince: null });
    }
    this.places.set(placeKey(best), { urgency: best.urgency, at: now });
    this.lastAlertAt = now;
    if (best.direction === 'ahead' && URGENCY_RANK[best.urgency] >= URGENCY_RANK.warning) {
      this.pathAlerted = true;
      this.clearSince = null;
    }

    return {
      key: `${best.id}:${best.urgency}:${now}`,
      urgency: best.urgency,
      direction: best.direction,
      label,
      message,
      ids: announced.map((o) => o.id),
    };
  }

  // After a warning about something in the way, say once when nothing at all is seen ahead.
  #objectsGone(observations, now, announceGone) {
    if (!this.pathAlerted) return null;
    const blocked = observations.some((o) => o.direction === 'ahead' && o.urgency !== 'ignore');
    if (blocked) {
      this.clearSince = null;
      return null;
    }
    this.clearSince ??= now;
    if (now - this.clearSince < GONE_AFTER_MS) return null;

    this.pathAlerted = false;
    this.clearSince = null;
    if (!announceGone) return null;
    this.lastAlertAt = now;
    return { key: `gone:${now}`, urgency: 'info', direction: 'ahead', label: null, message: OBJECTS_GONE, ids: [] };
  }
}

export { PROXIMITY };
