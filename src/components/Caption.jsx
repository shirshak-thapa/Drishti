import { useMemo } from 'react';
import { Icon } from './Icon';
import { VoiceWaves } from './VoiceWaves';
import { VISUAL_NE } from './NeText';
import './Caption.css';

const splitWords = (text) =>
  [...text.matchAll(/\S+/g)].map((match) => ({ text: match[0], start: match.index }));

const LABEL = {
  danger: 'Danger',
  warning: 'Warning',
  info: 'Notice',
  scene: 'What is ahead',
  money: 'Money',
  tool: 'Drishti',
  system: 'Drishti',
  example: 'Example',
};

/**
 * What Drishti last said, set like subtitles over the camera. While the voice
 * speaks, words ahead of it stay dim and light up as they are reached.
 */
export function Caption({ entry, speaking, progress, note, onSpeak, onStopSpeaking, onBrowse }) {
  const words = useMemo(() => splitWords(entry.text), [entry.text]);
  const tracking = speaking && progress !== null;
  // Tools name themselves: "Colour", "Answer", "Battery".
  const label = entry.label ?? LABEL[entry.kind === 'alert' ? entry.urgency : entry.kind] ?? 'Drishti';
  // Answers and the help list run to two or three sentences: they step down further,
  // so the controls below never leave the screen.
  const n = entry.text.length;
  const length = n > 110 ? 'longer' : n > 44 ? 'long' : n > 26 ? 'medium' : 'short';

  return (
    <section
      className="caption"
      aria-label="Latest alert"
      data-speaking={speaking || undefined}
      data-urgency={entry.kind === 'alert' || entry.kind === 'example' || entry.kind === 'money' ? entry.urgency : undefined}
    >
      <button
        type="button"
        className="caption__label"
        aria-haspopup="dialog"
        aria-label={`${label}. Open what Drishti said recently`}
        onClick={onBrowse}
      >
        {speaking ? <VoiceWaves className="caption__waves" /> : <span className="caption__dot" aria-hidden="true" />}
        <span key={`${entry.id}-label`} className="caption__label-text">
          {label}
        </span>
        <Icon name="history" size={18} />
      </button>

      <div className="caption__row">
        <div className="caption__text">
          <p className="caption__main" lang={entry.lang} data-length={length}>
            <span className="visually-hidden">{entry.text}</span>
            <span
              key={entry.id}
              className="caption__words"
              aria-hidden="true"
              lang={entry.lang === 'ne' ? VISUAL_NE : undefined}
            >
              {words.map((word, i) => (
                <span key={word.start}>
                  <span
                    className="caption__word"
                    style={{ '--i': i }}
                    data-ahead={(tracking && word.start > progress) || undefined}
                  >
                    {word.text}
                  </span>
                  {i < words.length - 1 ? ' ' : null}
                </span>
              ))}
            </span>
          </p>
          {entry.roman && (
            <p key={`${entry.id}-roman`} className="caption__roman" lang="ne-Latn">
              {entry.roman}
            </p>
          )}
        </div>

        <button
          type="button"
          className="replay"
          data-speaking={speaking || undefined}
          aria-label={speaking ? 'Stop speaking' : 'Say it again'}
          onClick={speaking ? onStopSpeaking : onSpeak}
        >
          <Icon name={speaking ? 'stop' : 'speaker'} size={26} />
        </button>
      </div>

      <p className="caption__note" role="status">
        {note}
      </p>
    </section>
  );
}
