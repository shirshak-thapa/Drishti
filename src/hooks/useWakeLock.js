import { useEffect } from 'react';

/**
 * Keeps the screen awake while `active` is true, so the phone does not lock
 * mid-walk. Silently does nothing where the Wake Lock API is unavailable.
 */
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return undefined;

    let sentinel = null;
    let cancelled = false;

    const request = async () => {
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) lock.release().catch(() => {});
        else sentinel = lock;
      } catch {
        // Denied (battery saver, unfocused tab). Not worth interrupting the user.
      }
    };

    // The browser drops the lock when the page is hidden; take it back on return.
    const onVisibility = () => {
      if (document.visibilityState === 'visible') request();
    };

    request();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      sentinel?.release().catch(() => {});
    };
  }, [active]);
}
