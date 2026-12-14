const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

const ICONS = {
  pause: (
    <>
      <rect x="6.5" y="5" width="4" height="14" rx="1.25" fill="currentColor" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.25" fill="currentColor" />
    </>
  ),
  play: (
    <path
      d="M8 5.7v12.6a1 1 0 0 0 1.53.85l10-6.3a1 1 0 0 0 0-1.7l-10-6.3A1 1 0 0 0 8 5.7Z"
      fill="currentColor"
    />
  ),
  stop: <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />,
  // Speaker with the three sound waves of the Drishti logo.
  speaker: (
    <>
      <path
        d="M3.5 9.25h2.75L10.5 5.5v13l-4.25-3.75H3.5a1 1 0 0 1-1-1v-3.5a1 1 0 0 1 1-1Z"
        fill="currentColor"
      />
      <path
        d="M13.6 10.1a2.7 2.7 0 0 1 0 3.8M16.4 7.7a6.1 6.1 0 0 1 0 8.6M19.2 5.3a9.5 9.5 0 0 1 0 13.4"
        {...stroke}
      />
    </>
  ),
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" {...stroke} strokeWidth={2.25} />,
  chevron: <path d="M7 10l5 5 5-5" {...stroke} strokeWidth={2.25} />,
  lensOff: (
    <>
      <circle cx="12" cy="12" r="9" {...stroke} strokeWidth={1.75} />
      <path d="M5.6 5.6l12.8 12.8" {...stroke} strokeWidth={1.75} />
    </>
  ),
  mic: (
    <>
      <rect x="8.75" y="2.75" width="6.5" height="11.5" rx="3.25" fill="currentColor" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3.25" {...stroke} strokeWidth={2.1} />
    </>
  ),
  micOff: (
    <>
      <path d="M15.25 9.5V6a3.25 3.25 0 0 0-6.2-1.36M8.75 8.75V11a3.25 3.25 0 0 0 5.2 2.6" {...stroke} strokeWidth={2.1} />
      <path d="M5.5 11a6.5 6.5 0 0 0 10.4 5.2M18.4 12.4c.07-.45.1-.92.1-1.4M12 17.5v3.25M4 4l16 16" {...stroke} strokeWidth={2.1} />
    </>
  ),
  // Three sliders: settings.
  tune: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" {...stroke} />
      <circle cx="15" cy="7" r="2.25" {...stroke} />
      <circle cx="9" cy="17" r="2.25" {...stroke} />
    </>
  ),
  torch: (
    <>
      <path d="M8 2.75h8v3.5l-2 3V20a1.25 1.25 0 0 1-1.25 1.25h-1.5A1.25 1.25 0 0 1 10 20V9.25l-2-3Z" {...stroke} strokeWidth={1.9} />
      <path d="M12 12.5v2.5" {...stroke} strokeWidth={1.9} />
    </>
  ),
  torchOn: (
    <>
      <path d="M8 2.75h8v3.5l-2 3V20a1.25 1.25 0 0 1-1.25 1.25h-1.5A1.25 1.25 0 0 1 10 20V9.25l-2-3Z" fill="currentColor" />
      <path d="M12 12.5v2.5" stroke="var(--canvas, #20221f)" strokeWidth={1.9} strokeLinecap="round" />
    </>
  ),
  history: (
    <>
      <path d="M3.75 12a8.25 8.25 0 1 0 2.4-5.82M3.75 4.5v4h4" {...stroke} />
      <path d="M12 8v4.25l2.75 1.75" {...stroke} />
    </>
  ),
  // A page with lines: read text.
  text: (
    <>
      <path d="M6.5 3.75h7.75l3.25 3.25v12a1.25 1.25 0 0 1-1.25 1.25H6.5A1.25 1.25 0 0 1 5.25 19V5a1.25 1.25 0 0 1 1.25-1.25Z" {...stroke} strokeWidth={1.9} />
      <path d="M8.75 10.5h6.5M8.75 13.75h6.5M8.75 17h4" {...stroke} strokeWidth={1.9} />
    </>
  ),
  check: <path d="M5 12.5l4.25 4.25L19 7" {...stroke} strokeWidth={2.4} />,
  // A banknote: money mode.
  money: (
    <>
      <rect x="2.75" y="6.25" width="18.5" height="11.5" rx="2.25" {...stroke} strokeWidth={1.9} />
      <circle cx="12" cy="12" r="2.6" {...stroke} strokeWidth={1.9} />
      <path d="M6.25 9.75v4.5M17.75 9.75v4.5" {...stroke} strokeWidth={1.9} />
    </>
  ),
  undo: (
    <>
      <path d="M8.5 14.25 4.25 10 8.5 5.75" {...stroke} strokeWidth={2.1} />
      <path d="M4.5 10h9.25a5.25 5.25 0 0 1 0 10.5H10.5" {...stroke} strokeWidth={2.1} />
    </>
  ),
  // Three squares and a circle: the tools menu.
  tools: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.75" {...stroke} strokeWidth={1.9} />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.75" {...stroke} strokeWidth={1.9} />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.75" {...stroke} strokeWidth={1.9} />
      <circle cx="16.75" cy="16.75" r="3.25" {...stroke} strokeWidth={1.9} />
    </>
  ),
  // Camera corners around a question mark: what is this?
  identify: (
    <>
      <path
        d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5"
        {...stroke}
        strokeWidth={1.9}
      />
      <path d="M9.75 10a2.25 2.25 0 1 1 3.1 2.08c-.5.2-.85.68-.85 1.22v.45" {...stroke} strokeWidth={1.9} />
      <circle cx="12" cy="16.6" r="1.05" fill="currentColor" />
    </>
  ),
  colour: (
    <>
      <path d="M12 3.5s-6 6.3-6 10.75a6 6 0 0 0 12 0C18 9.8 12 3.5 12 3.5Z" {...stroke} strokeWidth={1.9} />
      <path d="M9.25 14.5a2.9 2.9 0 0 0 2.4 2.75" {...stroke} strokeWidth={1.9} />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" {...stroke} strokeWidth={1.9} />
      <path d="M12 7.5V12l3 2" {...stroke} strokeWidth={1.9} />
    </>
  ),
  battery: (
    <>
      <rect x="2.75" y="7.25" width="16.5" height="9.5" rx="2.25" {...stroke} strokeWidth={1.9} />
      <path d="M21.5 10.5v3" {...stroke} strokeWidth={2.2} />
      <rect x="5.25" y="9.75" width="7" height="4.5" rx="0.75" fill="currentColor" />
    </>
  ),
  // A speech bubble with a question mark: ask about the picture.
  ask: (
    <>
      <path
        d="M5.5 4.75h13a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H11l-4.25 3.25v-3.25H5.5a2 2 0 0 1-2-2v-8.5a2 2 0 0 1 2-2Z"
        {...stroke}
        strokeWidth={1.9}
      />
      <path d="M10 9.4a2 2 0 1 1 2.75 1.86c-.45.18-.75.6-.75 1.08v.4" {...stroke} strokeWidth={1.8} />
      <circle cx="12" cy="14.75" r="0.95" fill="currentColor" />
    </>
  ),
  phone: (
    <path
      d="M6.6 3.75h2.1a1 1 0 0 1 .97.76l.83 3.3a1 1 0 0 1-.36 1.04L8.6 10.03a11.5 11.5 0 0 0 5.37 5.37l1.18-1.54a1 1 0 0 1 1.04-.36l3.3.83a1 1 0 0 1 .76.97v2.1a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4.6 5.75a2 2 0 0 1 2-2Z"
      {...stroke}
      strokeWidth={1.9}
    />
  ),
  pin: (
    <>
      <path d="M12 21s-6.75-6.1-6.75-11.25a6.75 6.75 0 0 1 13.5 0C18.75 14.9 12 21 12 21Z" {...stroke} strokeWidth={1.9} />
      <circle cx="12" cy="9.75" r="2.5" {...stroke} strokeWidth={1.9} />
    </>
  ),
};

export function Icon({ name, size = 24, className }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}
