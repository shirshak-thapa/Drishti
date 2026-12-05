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
