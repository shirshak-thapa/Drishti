import { Icon } from './Icon';
import { VISUAL_NE } from './NeText';
import { HOME, formatMoney } from '../money/notes';
import './MoneyHud.css';

const HINT = {
  idle: 'Hold one note inside the frame',
  empty: 'Hold one note inside the frame',
  moving: 'Hold steady',
  reading: 'Reading the note',
  found: 'Take it away to show the next note',
  issue: 'Check this note before you accept it',
  unsure: 'Hold it flat, a little closer',
  off: 'Money reading needs Gemini. See Settings.',
};

const QUALITY_HINT = {
  blurry: 'Hold still',
  dark: 'Find more light',
  glare: 'Tilt the note away from the shine',
  too_far: 'Bring the note closer',
  cut_off: 'Show the whole note',
  stacked: 'Spread the notes apart',
};

const ISSUE = { toy: 'Toy money, not counted', suspicious: 'May be fake', damaged: 'Torn or damaged' };
const FOREIGN = { INR: 'Indian rupees, not Nepali', USD: 'US dollars', OTHER: 'Foreign money' };

const byValue = (a, b) => Number(b.currency === HOME) - Number(a.currency === HOME) || b.value - a.value;

/** "Rs 60 short of Rs 660" and how it should look. A sentence, so Latin digits like the words around it. */
function compareOf(home, target) {
  if (!target) return null;
  const d = home - target;
  const amount = (n) => formatMoney(n, HOME, 'en');
  if (d === 0) return { tone: 'match', text: `Exactly ${amount(target)}` };
  if (d < 0) return { tone: 'short', text: `${amount(-d)} short of ${amount(target)}` };
  return { tone: 'over', text: `${amount(d)} more than ${amount(target)}` };
}

/**
 * Money mode, drawn over the camera: a frame the shape of a banknote with the
 * value read inside it, and the running count below. The frame is visual
 * only (everything it shows is also spoken); the count opens the details.
 */
export function MoneyHud({ phase, notes, quality, tally, target, language, onOpen, onUndo }) {
  const lang = language === 'en' ? 'en' : 'ne';
  const hint = phase === 'guide' ? (QUALITY_HINT[quality] ?? HINT.unsure) : (HINT[phase] ?? HINT.idle);
  const shown = (phase === 'found' || phase === 'issue') && notes.length > 0 ? [...notes].sort(byValue) : [];
  const issue = shown.find((n) => n.issue !== 'none');
  const foreign = shown.find((n) => n.currency !== HOME);
  const sub = issue ? ISSUE[issue.issue] : foreign ? FOREIGN[foreign.currency] : null;
  const alarm = issue && issue.issue !== 'damaged'; // toy or possibly fake

  const count = tally.notes;
  const others = tally.totals.filter((t) => t.code !== HOME);
  const compare = compareOf(tally.home, target);
  const progress = target ? Math.min(1, tally.home / target) : null;

  return (
    <div className="money-hud">
      <div className="money-hud__lens" aria-hidden="true">
        <div className="note-frame" data-phase={phase} data-tone={alarm ? 'alarm' : undefined}>
          <span className="note-frame__corner" data-corner="tl" />
          <span className="note-frame__corner" data-corner="tr" />
          <span className="note-frame__corner" data-corner="bl" />
          <span className="note-frame__corner" data-corner="br" />
          <span className="note-frame__sweep" />
          {shown.length > 0 && (
            <span key={shown.map((n) => `${n.currency}${n.value}`).join('-')} className="note-frame__value">
              <span
                className="note-frame__amount"
                data-many={shown.length > 1 || undefined}
                lang={lang === 'ne' ? VISUAL_NE : 'en'}
              >
                {shown.map((n) => formatMoney(n.value, n.currency, lang, n.code)).join(' + ')}
              </span>
              {sub && (
                <span className="note-frame__sub" data-tone={alarm ? 'alarm' : 'warn'}>
                  {sub}
                </span>
              )}
            </span>
          )}
        </div>
        <p key={hint} className="money-hud__hint">
          {hint}
        </p>
      </div>

      <div className="money-bar" data-compare={compare?.tone}>
        <button type="button" className="money-bar__total" aria-haspopup="dialog" onClick={onOpen}>
          <span className="visually-hidden">Money counted: </span>
          <span key={`${tally.home}-${count}`} className="money-bar__amount" lang={lang}>
            {formatMoney(tally.home, HOME, lang)}
            {others.map((t) => (
              <span key={t.code} className="money-bar__other">
                {' + '}
                {formatMoney(t.sum, t.currency, lang, t.code)}
              </span>
            ))}
          </span>
          <span className="money-bar__meta">
            {compare
              ? compare.text
              : count === 0
                ? 'Nothing counted yet'
                : `${count} ${count === 1 ? 'note' : 'notes'} counted`}
            <span className="visually-hidden">. Open the count.</span>
          </span>
          {progress !== null && (
            <span className="money-bar__track" aria-hidden="true">
              <span className="money-bar__fill" style={{ '--progress': progress }} />
            </span>
          )}
          <Icon name="chevron" size={22} className="money-bar__open" />
        </button>

        <button type="button" className="money-bar__undo" disabled={count === 0} onClick={onUndo}>
          <Icon name="undo" size={24} />
          <span className="visually-hidden">Undo the last note</span>
        </button>
      </div>
    </div>
  );
}
