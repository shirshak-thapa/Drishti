import { useId } from 'react';
import { Sheet } from './Sheet';
import { Icon } from './Icon';
import { Choice } from './SettingsSheet';
import { CURRENCIES, HOME, formatMoney } from '../money/notes';
import './SettingsSheet.css';
import './MoneySheet.css';

function Amount({ label, unit, value, onChange }) {
  const id = useId();
  return (
    <div className="amount-field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="amount-field__box">
        <span className="amount-field__unit" aria-hidden="true">
          {unit}
        </span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/[^\d,]/g, '').slice(0, 9))}
        />
      </div>
    </div>
  );
}

/**
 * The money count in full: the total, the notes in it, and a check against
 * the change expected, so a short count is caught before leaving the shop.
 */
export function MoneySheet({ open, tally, compare, setCompare, target, language, onSayTotal, onUndo, onReset, onClose }) {
  const lang = language === 'en' ? 'en' : 'ne';
  const money = (n, currency = HOME, code) => formatMoney(n, currency, lang, code);
  // Inside an English sentence, amounts use the same digits as the words around them.
  const inline = (n, currency = HOME, code) => formatMoney(n, currency, 'en', code);
  const home = tally.totals.find((t) => t.code === HOME);
  const others = tally.totals.filter((t) => t.code !== HOME);
  const count = tally.notes;
  const set = (patch) => setCompare((c) => ({ ...c, ...patch }));
  const unit = lang === 'ne' ? 'रु' : 'Rs';

  let verdict = null;
  if (target) {
    const d = tally.home - target;
    verdict =
      d === 0
        ? { tone: 'match', text: `Exactly ${inline(target)}. The count is right.` }
        : d < 0
          ? { tone: 'short', text: `${inline(-d)} short. You should get ${inline(target)}.` }
          : { tone: 'over', text: `${inline(d)} more than ${inline(target)}.` };
  }

  return (
    <Sheet
      open={open}
      title="Money count"
      description="Notes Drishti has counted. Say “total” at any time to hear it."
      onClose={onClose}
    >
      <section className="money-total" aria-label="Total">
        <p className="money-total__amount" lang={lang}>
          {money(tally.home)}
        </p>
        <p className="money-total__count">
          {count === 0 ? 'Nothing counted yet' : `${count} ${count === 1 ? 'note' : 'notes'} counted`}
        </p>
        {others.map((t) => (
          <p key={t.code} className="money-total__other">
            <strong>{inline(t.sum, t.currency, t.code)}</strong> in {CURRENCIES[t.currency]?.name ?? t.code}, kept apart
            {t.currency === 'INR' ? `. Worth about ${inline(Math.round(t.sum * CURRENCIES.INR.perNpr))}.` : '.'}
          </p>
        ))}
        {verdict && (
          <p className="money-total__verdict" data-tone={verdict.tone} role="status">
            {verdict.tone === 'match' && <Icon name="check" size={20} />}
            {verdict.text}
          </p>
        )}
      </section>

      <div className="money-actions">
        <button type="button" className="settings-button" onClick={onSayTotal}>
          <Icon name="speaker" size={22} />
          Say the total
        </button>
        <button type="button" className="money-actions__secondary" disabled={count === 0} onClick={onUndo}>
          <Icon name="undo" size={22} />
          Undo last note
        </button>
        <button type="button" className="money-actions__secondary" disabled={count === 0} onClick={onReset}>
          Start a new count
        </button>
      </div>

      {home && (
        <section className="settings-group" aria-labelledby="money-notes">
          <h3 id="money-notes" className="settings-group__title">
            Notes counted
          </h3>
          <table className="money-notes">
            <thead>
              <tr>
                <th scope="col">Note</th>
                <th scope="col">How many</th>
                <th scope="col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {home.by.map(({ value, count: n }) => (
                <tr key={value}>
                  <td lang={lang}>{money(value)}</td>
                  <td>× {n}</td>
                  <td lang={lang}>{money(value * n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="settings-group" aria-labelledby="money-check">
        <h3 id="money-check" className="settings-group__title">
          Check your change
        </h3>
        <Choice
          legend="Compare the count with"
          name="money-compare"
          value={compare.mode}
          onChange={(mode) => set({ mode })}
          options={[
            { value: 'off', label: 'Nothing' },
            { value: 'change', label: 'Change' },
            { value: 'amount', label: 'An amount' },
          ]}
        />
        {compare.mode === 'change' && (
          <>
            <div className="amount-pair">
              <Amount label="Price" unit={unit} value={compare.price} onChange={(price) => set({ price })} />
              <Amount label="You paid" unit={unit} value={compare.paid} onChange={(paid) => set({ paid })} />
            </div>
            <p className="settings-note" data-tone={target ? 'ok' : undefined} role="status">
              {target ? `You should get ${inline(target)} back.` : 'Enter the price and what you paid.'}
            </p>
          </>
        )}
        {compare.mode === 'amount' && (
          <Amount label="Amount you should get" unit={unit} value={compare.amount} onChange={(amount) => set({ amount })} />
        )}
        <p className="settings-note">
          As you count, Drishti says how much is still missing, and tells you when the count is exactly right.
        </p>
      </section>

      <section className="settings-group" aria-labelledby="money-tips">
        <h3 id="money-tips" className="settings-group__title">
          Counting well
        </h3>
        <ul className="money-tips">
          <li>Hold one note flat, about 20 cm from the camera, in good light.</li>
          <li>Take each note away before showing the next one, so it is counted once.</li>
          <li>Tap the picture to hear the note in view again.</li>
          <li>In public, use earphones, so others do not hear how much you carry.</li>
        </ul>
        <p className="settings-limits" data-tone="warn">
          Drishti reads the value printed on a note and warns about toy money. It cannot prove a note is genuine.
        </p>
      </section>
    </Sheet>
  );
}
