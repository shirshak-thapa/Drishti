import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CLASSES } from '../vision/classes';
import { URGENCY_RANK } from '../vision/engine';
import { VISUAL_NE } from './NeText';
import './DetectionLayer.css';

const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const TAG_CLEARANCE = 40; // px above a box needed to draw its tag outside

/**
 * Draws what the detector sees over the camera picture: a box per object in
 * its urgency colour, the walking lane (the middle of the view that counts as
 * "ahead"), and a glow on the side of the most urgent thing.
 *
 * Purely visual (aria-hidden): everything here is also spoken.
 */
export function DetectionLayer({ store, language, mirrored }) {
  const ref = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { observations, vw, vh } = useSyncExternalStore(store.subscribe, store.get);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ w: width, h: height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The video fills the frame with object-fit: cover; map image coordinates the same way.
  const ready = vw > 0 && size.w > 0;
  const scale = ready ? Math.max(size.w / vw, size.h / vh) : 1;
  const dw = vw * scale;
  const dh = vh * scale;
  const ox = (size.w - dw) / 2;
  const oy = (size.h - dh) / 2;

  const place = (o) => {
    const w = o.w * dw;
    let x = ox + o.x * dw;
    if (mirrored) x = size.w - x - w;
    return { x, y: oy + o.y * dh, w, h: o.h * dh };
  };

  const shown = ready ? observations : [];
  const threat = shown
    .filter((o) => o.visible && URGENCY_RANK[o.urgency] >= URGENCY_RANK.warning)
    .sort((a, b) => URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency] || a.distance - b.distance)[0];
  const laneThreat = shown
    .filter((o) => o.visible && o.direction === 'ahead' && URGENCY_RANK[o.urgency] >= URGENCY_RANK.warning)
    .sort((a, b) => URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency])[0];

  let side = threat?.direction;
  if (mirrored && side === 'left') side = 'right';
  else if (mirrored && side === 'right') side = 'left';

  return (
    <div ref={ref} className="detections" aria-hidden="true" data-ready={ready || undefined}>
      <div
        className="lane"
        data-level={laneThreat?.urgency}
        style={{ '--lane-l': `${ox + 0.33 * dw}px`, '--lane-r': `${ox + 0.67 * dw}px` }}
      />

      {shown.map((o) => {
        const { x, y, w, h } = place(o);
        const name = language === 'en' ? capitalise(CLASSES[o.label].en) : CLASSES[o.label].ne;
        return (
          <div
            key={o.id}
            className="box"
            data-urgency={o.urgency}
            data-stale={!o.visible || undefined}
            data-approaching={o.approaching || undefined}
            style={{ transform: `translate3d(${x}px, ${y}px, 0)`, width: `${w}px`, height: `${h}px` }}
          >
            <span
              className="box__tag"
              data-inside={y < TAG_CLEARANCE || undefined}
              // Keep a tag drawn inside a tall box clear of the camera chip at the top.
              style={y < TAG_CLEARANCE ? { top: `${Math.max(8, TAG_CLEARANCE + 24 - y)}px` } : undefined}
            >
              <span className="box__name" lang={language === 'en' ? 'en' : VISUAL_NE}>
                {name}
              </span>
              <span className="box__distance">{Math.max(1, Math.round(o.distance))} m</span>
            </span>
          </div>
        );
      })}

      <div className="glow" data-level={threat?.urgency} data-side={side} />
    </div>
  );
}
