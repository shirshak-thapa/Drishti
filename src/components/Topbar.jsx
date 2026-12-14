import { Icon } from './Icon';
import './Topbar.css';

const STATUS_LABEL = {
  off: 'Ready',
  starting: 'Starting',
  live: 'Active',
  paused: 'Paused',
  error: 'Not ready',
};

export function Topbar({ status, mode = 'walk', onSettings, onEmergency }) {
  const label = status === 'live' && mode === 'money' ? 'Money' : STATUS_LABEL[status];
  return (
    <header className="topbar">
      <h1 className="wordmark">
        <span className="wordmark__logo" aria-hidden="true" />
        <span className="visually-hidden">Drishti</span>
      </h1>

      <div className="topbar__end">
        <p className="status" data-tone={status}>
          <span className="status__dot" aria-hidden="true" />
          <span className="visually-hidden">Status: </span>
          {label}
        </p>
        {/* Always in the same corner, on every screen: help is never hidden in a menu. */}
        <button type="button" className="topbar__sos" aria-haspopup="dialog" onClick={onEmergency}>
          <span aria-hidden="true">SOS</span>
          <span className="visually-hidden">Emergency</span>
        </button>
        <button type="button" className="topbar__settings" aria-haspopup="dialog" onClick={onSettings}>
          <Icon name="tune" size={24} />
          <span className="visually-hidden">Settings</span>
        </button>
      </div>
    </header>
  );
}
