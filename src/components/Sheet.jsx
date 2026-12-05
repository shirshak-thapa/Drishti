import { useEffect, useId, useRef } from 'react';
import { Icon } from './Icon';
import './Sheet.css';

/**
 * A modal bottom sheet built on <dialog>: focus is trapped and returned,
 * Escape closes it, and so does a tap on the dimmed backdrop.
 */
export function Sheet({ open, title, description, onClose, children }) {
  const dialogRef = useRef(null);
  const id = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="sheet"
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onClose={onClose}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet__body">
        <div className="sheet__head">
          <h2 id={`${id}-title`} className="sheet__title">
            {title}
          </h2>
          <button type="button" className="sheet__close" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {description && (
          <p id={`${id}-description`} className="sheet__lede">
            {description}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
}
