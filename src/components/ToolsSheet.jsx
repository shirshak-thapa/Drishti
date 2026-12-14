import { useId, useState } from 'react';
import { Sheet } from './Sheet';
import { Icon } from './Icon';
import './SettingsSheet.css';
import './ToolsSheet.css';

function ToolRow({ icon, label, hint, value, ai, tone, disabled, onClick }) {
  return (
    <li>
      <button type="button" className="tool-row" data-tone={tone} disabled={disabled} onClick={onClick}>
        <span className="tool-row__icon" aria-hidden="true">
          <Icon name={icon} size={24} />
        </span>
        <span className="tool-row__text">
          <span className="tool-row__label">{label}</span>
          {hint && <span className="tool-row__hint">{hint}</span>}
        </span>
        {value && <span className="tool-row__value">{value}</span>}
        {/* The same four-point spark as on the camera chip: this one asks Gemini. */}
        {ai && !value && <span className="tool-row__spark" aria-hidden="true" />}
      </button>
    </li>
  );
}

/**
 * Everything Drishti can do besides walking guidance, each one tap away and
 * named in words. Tools that need the camera start it when it is off.
 */
export function ToolsSheet({ open, aiReady, battery, onAction, onAsk, onClose }) {
  const [question, setQuestion] = useState('');
  const id = useId();
  const needsAi = aiReady ? null : 'Needs Gemini. See Settings.';
  const time = open ? new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '';
  const charge = battery.supported && battery.level !== null ? `${Math.round(battery.level * 100)}%` : null;

  const ask = (event) => {
    event.preventDefault();
    const q = question.trim();
    if (!q || !aiReady) return;
    setQuestion('');
    onAsk(q);
  };

  return (
    <Sheet
      open={open}
      title="Tools"
      description="Hold the thing in front of the camera, then choose. Drishti says what it finds."
      onClose={onClose}
    >
      <ul className="tool-list">
        <ToolRow
          icon="identify"
          label="What is this?"
          hint={needsAi ?? 'Packets, bottles and medicine, with their dates. Uses Gemini.'}
          ai
          disabled={!aiReady}
          onClick={() => onAction('identify')}
        />
        <ToolRow
          icon="text"
          label="Read text"
          hint={needsAi ?? 'Signs, labels, letters and screens. Uses Gemini.'}
          ai
          disabled={!aiReady}
          onClick={() => onAction('read')}
        />
        <ToolRow
          icon="colour"
          label="Colour"
          hint="Of what is in the middle of the picture. Works without internet."
          onClick={() => onAction('colour')}
        />
        <ToolRow
          icon="money"
          label="Count money"
          hint={needsAi ?? 'Nepali notes, and checking your change. Uses Gemini.'}
          ai
          disabled={!aiReady}
          onClick={() => onAction('money')}
        />
      </ul>

      <section className="settings-group" aria-labelledby={`${id}-ask`}>
        <h3 id={`${id}-ask`} className="settings-group__title">
          Ask about the picture
        </h3>
        <form className="ask-form" onSubmit={ask}>
          <label className="field__label" htmlFor={`${id}-question`}>
            Your question, in Nepali or English
          </label>
          <div className="ask-form__row">
            <input
              id={`${id}-question`}
              type="text"
              autoComplete="off"
              enterKeyHint="send"
              maxLength={300}
              placeholder="Which bus is this?"
              disabled={!aiReady}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
            />
            <button type="submit" className="ask-form__send" disabled={!aiReady || !question.trim()}>
              <Icon name="ask" size={22} />
              Ask
            </button>
          </div>
        </form>
        <p className="settings-note">
          {aiReady
            ? 'Or say “ask”, then your question. Gemini can be wrong: never rely on it to cross a road.'
            : 'Asking needs Gemini. See Settings.'}
        </p>
      </section>

      <section className="settings-group" aria-labelledby={`${id}-now`}>
        <h3 id={`${id}-now`} className="settings-group__title">
          Time and battery
        </h3>
        <ul className="tool-list">
          <ToolRow icon="clock" label="Say the time and date" value={time} onClick={() => onAction('time')} />
          <ToolRow
            icon="battery"
            label="Say the battery level"
            hint={charge ? null : 'This browser does not share it.'}
            value={charge && `${charge}${battery.charging ? ', charging' : ''}`}
            disabled={!charge}
            onClick={() => onAction('battery')}
          />
        </ul>
      </section>

      <ul className="tool-list tool-list--last">
        <ToolRow
          icon="phone"
          label="Emergency"
          hint="Send where you are, or call for help."
          tone="alarm"
          onClick={() => onAction('emergency')}
        />
      </ul>
    </Sheet>
  );
}
