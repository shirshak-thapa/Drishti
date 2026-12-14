import { useRef, useState } from 'react';
import { Icon } from './Icon';
import { DetectionLayer } from './DetectionLayer';
import { useLensOrigin } from '../hooks/useLensOrigin';
import './Viewfinder.css';

function chipLabel(status, facing, detector, light) {
  switch (status) {
    case 'starting':
      return 'Opening camera';
    case 'live':
      if (light === 'covered') return 'Camera covered';
      if (light === 'dark') return 'Too dark to see';
      if (detector === 'loading' || detector === 'idle') return 'Loading detection';
      if (detector === 'error') return 'Detection unavailable';
      return facing === 'user' ? 'Watching (front camera)' : 'Watching ahead';
    case 'paused':
      return 'Camera paused';
    case 'error':
      return 'Camera unavailable';
    default:
      return 'Camera off';
  }
}

const HINT = {
  off: 'Point the back camera ahead',
  starting: 'Allow camera access if asked',
};

/**
 * The frame. When idle it shows the eye from the Drishti logo; on Start the
 * live feed opens out of its iris, and on Stop it closes back into it.
 * While live, a tap anywhere on the picture describes what is ahead, or in
 * money mode, reads the note in view again.
 */
export function Viewfinder({
  videoRef,
  stillRef,
  status,
  error,
  facing,
  detector,
  light,
  store,
  language,
  torch,
  onTorch,
  ai,
  mode = 'walk',
  moneyHud,
  onMoney,
  onTools,
  onRetry,
  onTap,
  children,
}) {
  const frameRef = useRef(null);
  const irisRef = useRef(null);
  const [ripple, setRipple] = useState(null);
  useLensOrigin(frameRef, irisRef);

  const open = status === 'live' || status === 'paused';
  const hint = HINT[status];
  const money = mode === 'money';
  const live = status === 'live';
  const watching = live && (money || detector === 'ready');
  const chipTone = live && !money && (light !== 'ok' || detector === 'error') ? 'warn' : undefined;

  let chip = chipLabel(status, facing, detector, light);
  if (live && money) chip = ai.thinking ? 'Reading the note' : 'Counting money';
  else if (live && ai.thinking) chip = 'Gemini is looking';

  const tapLabel = status === 'paused' ? 'Resume' : money ? 'Read the note again' : 'Describe what is ahead';

  return (
    <div
      ref={frameRef}
      className="viewfinder"
      data-state={status}
      data-mode={mode}
      data-open={open || undefined}
      data-mirrored={facing === 'user' || undefined}
    >
      <div className="viewfinder__feed" aria-hidden="true">
        <canvas ref={stillRef} className="viewfinder__media viewfinder__still" />
        <video ref={videoRef} className="viewfinder__media viewfinder__video" playsInline muted />
        {!money && <DetectionLayer store={store} language={language} mirrored={facing === 'user'} />}
      </div>

      {open && (
        <button
          type="button"
          className="viewfinder__tap"
          aria-label={tapLabel}
          onPointerDown={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setRipple({ x: event.clientX - rect.left, y: event.clientY - rect.top, key: event.timeStamp });
          }}
          onClick={onTap}
        >
          {ripple && (
            <span
              key={ripple.key}
              className="viewfinder__ripple"
              style={{ left: `${ripple.x}px`, top: `${ripple.y}px` }}
              onAnimationEnd={() => setRipple(null)}
            />
          )}
        </button>
      )}

      <div className="viewfinder__top">
        <p className="chip" data-tone={chipTone} data-watching={watching || undefined}>
          <span className="chip__dot" aria-hidden="true" />
          {chip}
          {ai.ready && live && (
            <span
              className="chip__spark"
              data-thinking={ai.thinking || undefined}
              title={ai.scanning ? 'Gemini is watching too' : 'Gemini is ready'}
              aria-hidden="true"
            />
          )}
        </p>

        <div className="viewfinder__tools">
          {((live && !money) || status === 'off') && onTools && (
            <button type="button" className="tool" aria-label="Tools" aria-haspopup="dialog" onClick={onTools}>
              <Icon name="tools" size={22} />
            </button>
          )}
          {(live || status === 'off') && onMoney && (
            <button
              type="button"
              className="tool money-tool"
              data-labelled={!live || undefined}
              aria-pressed={money && live}
              aria-label="Money mode"
              onClick={onMoney}
            >
              <Icon name="money" size={24} />
              {/* Before starting, say what it is; while live, the icon alone keeps the picture clear. */}
              {!live && <span aria-hidden="true">Money</span>}
            </button>
          )}
          {torch.supported && status === 'live' && (
          <button
            type="button"
            className="tool torch"
            aria-pressed={torch.on}
            aria-label="Torch"
            onClick={onTorch}
          >
            <Icon name={torch.on ? 'torchOn' : 'torch'} size={22} />
          </button>
          )}
        </div>
      </div>

      <div className="viewfinder__stage">
        <div className="eye-group" aria-hidden={!hint || undefined}>
          <div className="eye">
            <span ref={irisRef} className="eye__iris" />
          </div>
          <p className="eye-group__hint">{hint ?? HINT.off}</p>
        </div>

        <div className="paused-mark" aria-hidden="true">
          <span className="paused-mark__ring">
            <Icon name="pause" size={26} />
          </span>
          Paused
          <span className="paused-mark__hint">Tap to resume</span>
        </div>

        {watching && !money && (
          <p className="tap-hint" aria-hidden="true">
            Tap the picture to hear what is ahead
          </p>
        )}

        {live && money && moneyHud}

        {status === 'error' && error && (
          <div className="camera-error" role="alert">
            <Icon name="lensOff" size={40} className="camera-error__icon" />
            <p className="camera-error__title">{error.title}</p>
            <p className="camera-error__body">{error.body}</p>
            {error.kind !== 'insecure' && error.kind !== 'unsupported' && (
              <button type="button" className="camera-error__retry" onClick={onRetry}>
                Try again
              </button>
            )}
          </div>
        )}
      </div>

      {children}
    </div>
  );
}
