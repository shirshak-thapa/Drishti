import { useCallback, useEffect, useRef, useState } from 'react';
import { MoneyCounter } from '../money/counter';
import { normaliseScan, targetOf } from '../money/notes';
import { createSampler, difference } from '../money/motion';
import { lightLevel } from '../vision/light';

const SAMPLE_MS = 200; // the phone checks the picture five times a second; Gemini only when needed
const STILL = 5; // change between two samples below this: the picture is held still
const MOVING = 12; // above this: clearly moving, so show "hold steady"
const CHANGED = 9; // the picture differs this much from the last look: something new may be in view
const STEADY_MS = 400; // held still this long before looking
const MIN_GAP_MS = 1200; // between looks, to spare the Gemini quota
const SHAKY_MS = 4000; // shaky hands may never hold still: look anyway after this long
const RETRY_MS = 500; // a second look, to confirm a reading Gemini was only fairly sure of
const DARK_MS = 1500;
const QUOTA_PAUSE_MS = 60000;
const FAIL_PAUSE_MS = 2500;
const HINT_REPEAT_MS = 7000; // the same advice, at most this often
const HINT_GAP_MS = 3000; // any advice, at most this often

const RESTING = { phase: 'idle', notes: [], quality: null };

const warns = (notes) => notes.some((n) => n.issue === 'toy' || n.issue === 'suspicious');

/** What the lens on screen shows after a look. */
function resultFor(event) {
  switch (event.type) {
    case 'notes':
      return { phase: warns(event.added) ? 'issue' : 'found', notes: event.inView, quality: null };
    case 'same':
      return { phase: warns(event.inView) ? 'issue' : 'found', notes: event.inView, quality: null };
    case 'empty':
      return { phase: 'empty', notes: [], quality: null };
    case 'guide':
      return { phase: 'guide', notes: [], quality: event.quality };
    case 'stacked':
      return { phase: 'guide', notes: [], quality: 'stacked' };
    case 'unsure':
      return { phase: 'unsure', notes: [], quality: null };
    default:
      return { phase: 'reading', notes: [], quality: null }; // confirming: a second look is coming
  }
}

/**
 * Money mode: reads banknotes live, and keeps a running count.
 *
 * The phone watches a tiny copy of the picture. When it changes (a note comes
 * or goes) and is then held still, one frame goes to Gemini, which reads the
 * notes. MoneyCounter decides what that means: a new note, the same one,
 * nothing, or "hold it closer". So counting feels live without sending a
 * picture every second.
 *
 * phase: 'idle' | 'moving' | 'reading' | 'found' | 'issue' | 'empty' | 'guide' | 'unsure' | 'off'
 */
export function useMoney({ videoRef, on, running, ready, ask, settings, onEvent, onDark }) {
  const counter = useRef(null);
  counter.current ??= new MoneyCounter();
  const [tally, setTally] = useState(() => counter.current.snapshot());
  const [view, setView] = useState(RESTING);
  const [compare, setCompare] = useState({ mode: 'off', amount: '', price: '', paid: '' });
  const target = targetOf(compare);
  const asked = useRef(false);

  // Read the latest values without restarting the loop.
  const live = useRef({});
  useEffect(() => {
    live.current = { ask, ready, settings, onEvent, onDark, target };
  });

  // Leaving money mode: whatever is shown next time counts as new.
  useEffect(() => {
    if (on) return;
    counter.current.gap();
    setView(RESTING);
  }, [on]);

  const active = on && running;

  useEffect(() => {
    if (!active) return undefined;
    const sampler = createSampler();
    let timer = 0;
    let stopped = false;
    let busy = false;
    let previous = null; // the last sample, to see movement
    let reference = null; // the picture Gemini last looked at, to see change
    let stillSince = null;
    let lastLook = -Infinity;
    let retryAt = Infinity;
    let retryForced = false;
    let pausedUntil = 0;
    let pauseReason = null;
    let darkSince = null;
    let darkSaid = false;
    let result = RESTING;
    const hints = { at: -Infinity, last: new Map() };

    const emit = (event) => {
      const now = performance.now();
      // Advice is useful once, not every second while someone adjusts the note.
      if ((event.type === 'guide' || event.type === 'unsure' || event.type === 'stacked') && !event.forced) {
        const key = `${event.type}:${event.quality ?? ''}`;
        if (now - hints.at < HINT_GAP_MS || now - (hints.last.get(key) ?? -Infinity) < HINT_REPEAT_MS) {
          event.quiet = true;
        } else {
          hints.at = now;
          hints.last.set(key, now);
        }
      }
      const snapshot = counter.current.snapshot();
      setTally(snapshot);
      live.current.onEvent?.(event, { tally: snapshot, target: live.current.target });
    };

    const show = (next) => {
      result = next;
      setView(next);
    };

    const look = async (forced, picture) => {
      busy = true;
      setView((v) => ({ ...v, phase: 'reading' }));
      try {
        const raw = await live.current.ask('money');
        if (stopped) return;
        const now = performance.now();
        lastLook = now;
        reference = picture;
        const event = counter.current.observe(normaliseScan(raw), Date.now(), {
          counting: live.current.settings.moneyCount,
          forced,
        });
        retryAt = event.retry ? now + RETRY_MS : Infinity;
        retryForced = Boolean(event.retry && forced);
        show(resultFor(event));
        emit(event);
      } catch (err) {
        if (stopped) return;
        lastLook = performance.now();
        reference = picture;
        show(RESTING);
        if (err?.reason === 'quota') {
          if (pauseReason !== 'quota' || forced) emit({ type: 'error', reason: 'quota', forced });
          pausedUntil = lastLook + QUOTA_PAUSE_MS;
          pauseReason = 'quota';
        } else if (err?.reason === 'key' || err?.reason === 'no-key') {
          pausedUntil = Infinity;
          pauseReason = 'off';
          emit({ type: 'error', reason: 'off', forced });
        } else {
          pausedUntil = lastLook + FAIL_PAUSE_MS;
          if (forced) emit({ type: 'error', reason: 'failed', forced });
        }
      } finally {
        busy = false;
      }
    };

    const tick = () => {
      if (stopped) return;
      const now = performance.now();
      const frame = sampler.sample(videoRef.current);

      if (frame) {
        const motion = difference(frame.luma, previous);
        previous = frame.luma;
        const fresh = difference(frame.luma, reference) >= CHANGED;
        stillSince = motion <= STILL ? (stillSince ?? now) : null;

        if (lightLevel(frame) === 'dark') {
          darkSince ??= now;
          if (!darkSaid && now - darkSince >= DARK_MS) {
            darkSaid = true;
            live.current.onDark?.();
          }
        } else {
          darkSince = null;
        }

        if (!busy) {
          const { ready: canAsk } = live.current;
          if (asked.current && (now < pausedUntil || !canAsk)) {
            // Asked while Gemini is resting or off: say why, instead of nothing.
            asked.current = false;
            emit({ type: 'error', reason: !canAsk || pauseReason === 'off' ? 'off' : 'quota', forced: true });
          }

          const steady = stillSince !== null && now - stillSince >= STEADY_MS;
          const retrying = now >= retryAt;
          const wanted = asked.current || retrying || (fresh && (steady || now - lastLook >= SHAKY_MS));
          const gap = retryAt < Infinity ? RETRY_MS : MIN_GAP_MS;
          const allowed = canAsk && now >= pausedUntil && (asked.current || now - lastLook >= gap);

          if (wanted && allowed) {
            const forced = asked.current || (retrying && retryForced);
            asked.current = false;
            retryAt = Infinity;
            look(forced, frame.luma);
          } else {
            const phase = !canAsk ? 'off' : motion >= MOVING ? 'moving' : fresh && retryAt === Infinity ? 'idle' : result.phase;
            setView((v) => (v.phase === phase ? v : { ...result, phase }));
          }
        }
      }

      timer = setTimeout(tick, SAMPLE_MS);
    };

    timer = setTimeout(tick, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [active, videoRef]);

  /** Look now, and say what is in view even if it was already counted. */
  const check = useCallback(() => {
    asked.current = true;
  }, []);

  const undo = useCallback(() => {
    const entry = counter.current.undo();
    const snapshot = counter.current.snapshot();
    setTally(snapshot);
    return { entry, tally: snapshot };
  }, []);

  const reset = useCallback(() => {
    counter.current.reset();
    const snapshot = counter.current.snapshot();
    setTally(snapshot);
    setView(RESTING);
    return snapshot;
  }, []);

  return {
    phase: on ? view.phase : 'idle',
    notes: on ? view.notes : [],
    quality: view.quality,
    tally,
    compare,
    setCompare,
    target,
    check,
    undo,
    reset,
  };
}
