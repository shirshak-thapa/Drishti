import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Feeds two live regions for screen readers: polite for most things, assertive
 * for danger. Clearing first lets the same sentence be announced twice in a row.
 */
export function useAnnouncer() {
  const [messages, setMessages] = useState({ polite: '', assertive: '' });
  const timer = useRef(0);

  const announce = useCallback((text, politeness = 'polite') => {
    const key = politeness === 'assertive' ? 'assertive' : 'polite';
    setMessages((m) => ({ ...m, [key]: '' }));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessages((m) => ({ ...m, [key]: text })), 80);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return [messages, announce];
}
