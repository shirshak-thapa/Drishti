import { useEffect } from 'react';
import './Toast.css';

/**
 * A short line above the dock: what the microphone heard, or why the voice
 * is waiting. Visual only: anything that matters is also spoken or announced.
 */
export function Toast({ toast, onDone }) {
  useEffect(() => {
    if (!toast || toast.sticky) return undefined;
    const timer = setTimeout(onDone, toast.duration ?? 2600);
    return () => clearTimeout(timer);
  }, [toast, onDone]);

  return (
    <div className="toast-slot" aria-hidden="true">
      {toast && (
        <p key={toast.id} className="toast" data-tone={toast.tone}>
          {toast.heard && (
            <span className="toast__heard" lang={toast.lang}>
              “{toast.heard}”
            </span>
          )}
          <span className="toast__text">{toast.text}</span>
        </p>
      )}
    </div>
  );
}
