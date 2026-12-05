/**
 * Nepali text set in Eczar.
 *
 * Under Nepali shaping rules (lang="ne"), Chrome draws Eczar's reph as a bare
 * र् with a visible halant: कुर्सी comes out as कुर्‌सी. Hindi rules shape the
 * same letters correctly. So the visible copy is shaped as Hindi, and screen
 * readers get a hidden copy tagged as Nepali, to keep Nepali pronunciation.
 */
export const VISUAL_NE = 'hi';

export function NeText({ children, className }) {
  return (
    <>
      <span className="visually-hidden" lang="ne">
        {children}
      </span>
      <span className={className} lang={VISUAL_NE} aria-hidden="true">
        {children}
      </span>
    </>
  );
}
