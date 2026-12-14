import { Sheet } from './Sheet';
import { Icon } from './Icon';
import { VoiceWaves } from './VoiceWaves';
import { NeText } from './NeText';
import { EXAMPLES } from '../vision/phrases';
import './HistorySheet.css';

const URGENCY_NAME = { danger: 'Danger', warning: 'Warning', info: 'Notice' };

function ago(at, now) {
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 10) return 'Just now';
  if (seconds < 60) return `${seconds} seconds ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
  return new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function Row({ item, language, speaking, meta, onSpeak }) {
  const lines = item.message[language === 'en' ? 'en' : 'ne'];
  return (
    <li>
      <button
        type="button"
        className="history-row"
        data-urgency={item.urgency}
        data-speaking={speaking || undefined}
        onClick={() => onSpeak(item)}
      >
        <span className="history-row__text">
          <span className="visually-hidden">Speak: </span>
          {language === 'en' ? (
            <span className="history-row__main" lang="en">
              {lines.text}
            </span>
          ) : (
            <NeText className="history-row__main">{lines.text}</NeText>
          )}
          {language !== 'en' && (
            <span className="history-row__roman" lang="ne-Latn">
              {lines.roman}
            </span>
          )}
          <span className="history-row__meta">
            {item.label ?? (item.kind === 'scene' ? 'What is ahead' : URGENCY_NAME[item.urgency] ?? 'Notice')}
            {meta ? <span aria-hidden="true"> – </span> : null}
            {meta}
          </span>
        </span>
        <span className="history-row__action" aria-hidden="true">
          {speaking ? <VoiceWaves /> : <Icon name="speaker" size={22} />}
        </span>
      </button>
    </li>
  );
}

/**
 * What Drishti has said this session, newest first, each one replayable.
 * Before anything has been said, it offers examples to try the voice with.
 */
export function HistorySheet({ open, history, language, speakingId, onSpeak, onClose }) {
  const now = Date.now();
  const empty = history.length === 0;

  return (
    <Sheet
      open={open}
      title={empty ? 'Example alerts' : 'Recently said'}
      description={
        empty
          ? 'Nothing has been said yet. Try these to hear how alerts sound. They are not from your camera.'
          : 'Alerts, descriptions and answers, newest first. Tap one to hear it again.'
      }
      onClose={onClose}
    >
      <ul className="history-list">
        {(empty ? EXAMPLES : history).map((item) => (
          <Row
            key={item.id}
            item={item}
            language={language}
            speaking={speakingId === item.id}
            meta={empty ? 'example' : ago(item.at, now)}
            onSpeak={onSpeak}
          />
        ))}
      </ul>
    </Sheet>
  );
}
