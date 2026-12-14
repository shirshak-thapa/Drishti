import { useEffect, useId, useRef, useState } from 'react';
import { Sheet } from './Sheet';
import { Icon } from './Icon';
import { TOOL, locationText, smsLink, telLink } from '../tools/phrases';
import './SettingsSheet.css';
import './EmergencySheet.css';

// Nepal's national numbers.
const SERVICES = [
  { number: '100', label: 'Police' },
  { number: '102', label: 'Ambulance' },
];

const STATUS = {
  locating: 'Finding where you are…',
  denied: 'Location access is blocked. Allow it in your browser settings, or make a call below.',
  failed: 'Could not find your location. Try again outside or near a window, or make a call below.',
};

/**
 * Help in two taps: find where you are and open a ready-to-send text message
 * (to your contact, or any app), or call. The location goes only where you
 * send it; Drishti keeps nothing and uploads nothing.
 *
 * The big button stays in one place: the first tap finds the location, the
 * second opens the message, so it can be used without seeing the screen.
 */
export function EmergencySheet({ open, contact, onContact, onSay, onClose }) {
  const [state, setState] = useState({ step: 'idle' });
  const sendRef = useRef(null);
  const id = useId();
  const phone = contact.phone.trim();
  const name = contact.name.trim();
  const hasContact = (phone.match(/\d/g) ?? []).length >= 3;
  const who = name || 'your contact';

  useEffect(() => {
    if (!open) setState({ step: 'idle' });
  }, [open]);

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setState({ step: 'failed' });
      onSay(TOOL.locationFailed);
      return;
    }
    setState({ step: 'locating' });
    onSay(TOOL.locating);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const body = locationText(coords);
        setState({ step: 'ready', body, href: smsLink(hasContact ? phone : '', body), accuracy: coords.accuracy });
        onSay(TOOL.located);
        requestAnimationFrame(() => sendRef.current?.focus());
      },
      (error) => {
        const denied = error.code === 1;
        setState({ step: denied ? 'denied' : 'failed' });
        onSay(denied ? TOOL.locationDenied : TOOL.locationFailed);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  const share = async () => {
    try {
      await navigator.share({ text: state.body });
    } catch {
      // Closed without sharing.
    }
  };

  const ready = state.step === 'ready';
  const within = ready && Number.isFinite(state.accuracy) ? `, within about ${Math.max(5, Math.round(state.accuracy))}\u00a0m` : '';

  return (
    <Sheet
      open={open}
      title="Emergency"
      description="Your location goes only to whoever you send it to. Drishti does not keep it."
      onClose={onClose}
    >
      <div className="sos">
        {ready ? (
          <a ref={sendRef} className="sos-main" href={state.href}>
            <Icon name="pin" size={28} />
            <span className="sos-main__text">
              <span className="sos-main__label">Open the message</span>
              <span className="sos-main__sub">
                Location found{within}. {hasContact ? `To ${who}.` : 'Choose who gets it.'}
              </span>
            </span>
          </a>
        ) : (
          <button type="button" className="sos-main" aria-busy={state.step === 'locating' || undefined} onClick={locate}>
            <Icon name="pin" size={28} />
            <span className="sos-main__text">
              <span className="sos-main__label">{state.step === 'locating' ? 'Finding you…' : 'Send my location'}</span>
              <span className="sos-main__sub">{hasContact ? `To ${who}, by text message.` : 'By text message.'}</span>
            </span>
          </button>
        )}

        <p className="sos-status" role="status">
          {STATUS[state.step] ?? ''}
        </p>

        {ready && typeof navigator.share === 'function' && (
          <button type="button" className="sos-call" onClick={share}>
            Share another way
          </button>
        )}

        {hasContact && (
          <a className="sos-call" href={telLink(phone)}>
            <Icon name="phone" size={22} />
            Call {who}
          </a>
        )}

        <div className="sos-services">
          {SERVICES.map((s) => (
            <a key={s.number} className="sos-call sos-service" href={telLink(s.number)}>
              <span className="sos-service__label">Call {s.label.toLowerCase()}</span>
              <span className="sos-service__number">{s.number}</span>
            </a>
          ))}
        </div>
      </div>

      <section className="settings-group" aria-labelledby={`${id}-contact`}>
        <h3 id={`${id}-contact`} className="settings-group__title">
          Emergency contact
        </h3>
        <div className="sos-fields">
          <div className="field">
            <label className="field__label" htmlFor={`${id}-name`}>
              Name
            </label>
            <input
              id={`${id}-name`}
              className="sos-input"
              type="text"
              autoComplete="off"
              placeholder="Aama"
              value={contact.name}
              onChange={(event) => onContact({ name: event.target.value.slice(0, 40) })}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-phone`}>
              Phone number
            </label>
            <input
              id={`${id}-phone`}
              className="sos-input"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="98XXXXXXXX"
              value={contact.phone}
              onChange={(event) => onContact({ phone: event.target.value.replace(/[^\d+\s-]/g, '').slice(0, 20) })}
            />
          </div>
        </div>
        <p className="settings-note">
          Kept on this phone only. Say “emergency” or “बचाउ” at any time to open this, or tap SOS at the top.
        </p>
      </section>
    </Sheet>
  );
}
