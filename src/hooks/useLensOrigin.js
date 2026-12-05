import { useLayoutEffect } from 'react';

/**
 * Publishes the iris centre, relative to the frame, as --lens-x / --lens-y so
 * the camera feed can open out of (and close back into) the logo's eye.
 */
export function useLensOrigin(frameRef, lensRef) {
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const lens = lensRef.current;
    if (!frame || !lens) return undefined;

    const measure = () => {
      const f = frame.getBoundingClientRect();
      const l = lens.getBoundingClientRect();
      const x = l.left - f.left + l.width / 2;
      const y = l.top - f.top + l.height / 2;
      // Exactly far enough to reach the farthest corner, so the whole
      // animation is visible instead of finishing off-screen.
      const reach = Math.hypot(Math.max(x, f.width - x), Math.max(y, f.height - y));
      frame.style.setProperty('--lens-x', `${x}px`);
      frame.style.setProperty('--lens-y', `${y}px`);
      frame.style.setProperty('--reveal-r', `${Math.ceil(reach) + 2}px`);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    // The stage changes size when the caption grows or shrinks, which moves the eye.
    const stage = lens.closest('.viewfinder__stage');
    if (stage) observer.observe(stage);
    return () => observer.disconnect();
  }, [frameRef, lensRef]);
}
