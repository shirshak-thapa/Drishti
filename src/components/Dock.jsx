import { Icon } from './Icon';
import './Dock.css';

const MIC_LABEL = {
  off: 'Voice commands',
  starting: 'Voice commands, starting',
  listening: 'Voice commands, listening',
  hearing: 'Voice commands, hearing you',
  error: 'Voice commands, not working',
};

/**
 *   Idle:   ( mic ) [         Start          ]
 *   Active: ( mic ) [      Pause      ] ( ■ )
 *
 * One main button changes job (Start, Pause, Resume) so focus never jumps.
 * While active, a round Stop button grows out beside it. The mic toggles
 * hands-free listening, so Drishti can also be started by talking.
 */
export function Dock({ status, mainRef, mic, onMic, onStart, onPause, onResume, onStop }) {
  const active = status === 'live' || status === 'paused';
  const starting = status === 'starting';

  let main;
  if (status === 'live') {
    main = { label: 'Pause', icon: 'pause', variant: 'pause', onClick: onPause };
  } else if (status === 'paused') {
    main = { label: 'Resume', icon: 'play', variant: 'resume', onClick: onResume };
  } else {
    main = {
      label: starting ? 'Starting' : 'Start',
      variant: 'start',
      onClick: starting ? undefined : onStart,
    };
  }

  return (
    <div className="dock" data-active={active || undefined} role="group" aria-label="Controls">
      {mic.supported && (
        <button
          type="button"
          className="mic"
          data-state={mic.state}
          aria-pressed={mic.on}
          aria-label={MIC_LABEL[mic.state] ?? MIC_LABEL.off}
          onClick={onMic}
        >
          <span className="mic__rings" aria-hidden="true" />
          <Icon name={mic.state === 'error' ? 'micOff' : 'mic'} size={26} />
        </button>
      )}

      <button
        ref={mainRef}
        type="button"
        className="dock__main"
        data-variant={main.variant}
        aria-disabled={starting || undefined}
        onClick={main.onClick}
      >
        <span key={main.label} className="dock__label">
          {main.icon && <Icon name={main.icon} size={22} />}
          {main.label}
        </span>
      </button>

      <button type="button" className="dock__stop" inert={!active} onClick={onStop}>
        <Icon name="stop" size={26} />
        <span className="visually-hidden">Stop</span>
      </button>
    </div>
  );
}
