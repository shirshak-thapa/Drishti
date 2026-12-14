import { useEffect, useState } from 'react';

const UNKNOWN = { supported: false, level: null, charging: false };

/**
 * The phone's battery, where the browser shares it (Chrome on Android does;
 * Safari and Firefox do not). level is 0–1.
 */
export function useBattery() {
  const [battery, setBattery] = useState(UNKNOWN);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.getBattery) return undefined;
    let manager = null;
    let gone = false;
    const read = () => {
      if (!gone && manager) setBattery({ supported: true, level: manager.level, charging: manager.charging });
    };
    navigator
      .getBattery()
      .then((m) => {
        manager = m;
        read();
        m.addEventListener('levelchange', read);
        m.addEventListener('chargingchange', read);
      })
      .catch(() => {});
    return () => {
      gone = true;
      manager?.removeEventListener('levelchange', read);
      manager?.removeEventListener('chargingchange', read);
    };
  }, []);

  return battery;
}

/** Warn once at each of these levels while the camera runs, until the phone is charged again. */
export const LOW_LEVELS = [0.2, 0.1];

/** Which warning, if any, a new reading calls for. warned: levels already warned this charge. */
export function lowBatteryDue(battery, warned) {
  if (!battery.supported || battery.charging || battery.level === null) return null;
  const due = LOW_LEVELS.filter((l) => battery.level <= l + 1e-9 && !warned.has(l));
  return due.length ? Math.min(...due) : null;
}
