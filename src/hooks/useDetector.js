import { useCallback, useEffect, useState } from 'react';
import { createDetector } from '../vision/detector';

// One detector per model for the life of the page: loading one takes seconds.
const cache = new Map(); // key → Promise<{ detector, delegate }>

function load(model, preferCpu) {
  const key = `${model}:${preferCpu ? 'cpu' : 'auto'}`;
  if (!cache.has(key)) {
    const promise = createDetector(model, { preferCpu });
    promise.catch(() => cache.delete(key)); // allow a retry after a failure
    cache.set(key, promise);
  }
  return cache.get(key);
}

function release(keep) {
  for (const [key, promise] of cache) {
    if (key === keep) continue;
    cache.delete(key);
    promise.then(({ detector }) => detector.close()).catch(() => {});
  }
}

/**
 * Loads the object detector once `wanted` is true, and keeps it.
 * status: 'idle' | 'loading' | 'ready' | 'error'
 */
export function useDetector(model, wanted) {
  const [preferCpu, setPreferCpu] = useState(false);
  const [state, setState] = useState({ status: 'idle', detector: null, delegate: null, key: null });
  const key = `${model}:${preferCpu ? 'cpu' : 'auto'}`;

  useEffect(() => {
    if (!wanted) return undefined;
    let cancelled = false;
    setState((s) => (s.key === key && s.status === 'ready' ? s : { status: 'loading', detector: null, delegate: null, key }));
    load(model, preferCpu)
      .then(({ detector, delegate }) => {
        if (cancelled) return;
        release(key);
        setState({ status: 'ready', detector, delegate, key });
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('[drishti] object detector failed to load', error);
        setState({ status: 'error', detector: null, delegate: null, key, error });
      });
    return () => {
      cancelled = true;
    };
  }, [key, model, preferCpu, wanted]);

  // The GPU path failed while running: rebuild on the CPU.
  const fallBackToCpu = useCallback(() => setPreferCpu(true), []);

  return { ...state, fallBackToCpu };
}
