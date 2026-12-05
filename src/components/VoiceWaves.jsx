import './VoiceWaves.css';

/**
 * The three sound waves from the Drishti logo. They light up one after
 * another, only while speech is actually playing.
 */
export function VoiceWaves({ className = '' }) {
  return (
    <svg className={`voice-waves ${className}`} viewBox="0 0 18 24" aria-hidden="true" focusable="false">
      <path d="M3 9a4 4 0 0 1 0 6" />
      <path d="M7.5 5.5a9 9 0 0 1 0 13" />
      <path d="M12 2a13.5 13.5 0 0 1 0 20" />
    </svg>
  );
}
