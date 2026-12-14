import { useId } from 'react';
import { Sheet } from './Sheet';
import { Icon } from './Icon';
import { NeText } from './NeText';
import { AI_INTERVALS, RATES, PITCHES } from '../lib/settings';
import { canVibrate } from '../lib/haptics';
import { objectMessage } from '../vision/phrases';
import './SettingsSheet.css';

/** A row of radio buttons drawn as a segmented control. */
export function Choice({ legend, name, value, options, onChange, layout = 'row' }) {
  return (
    <fieldset className="choice" data-layout={layout}>
      <legend className="choice__legend">{legend}</legend>
      <div className="choice__options">
        {options.map((option) => (
          <label key={String(option.value)} className="choice__option">
            <input
              type="radio"
              name={name}
              value={String(option.value)}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className="choice__face">
              <span className="choice__label" lang={option.lang}>
                {option.label}
              </span>
              {option.hint && (
                <span className="choice__hint">
                  {option.hint}
                  {option.sample && (
                    <>
                      {' '}
                      <span className="choice__sample">
                        {option.sampleLang === 'ne' ? <NeText>{option.sample}</NeText> : option.sample}
                      </span>
                    </>
                  )}
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Toggle({ label, hint, checked, disabled, onChange }) {
  const id = useId();
  return (
    <div className="toggle" data-disabled={disabled || undefined}>
      <label className="toggle__text" htmlFor={id}>
        <span className="toggle__label">{label}</span>
        {hint && <span className="toggle__hint">{hint}</span>}
      </label>
      <input
        id={id}
        className="toggle__input"
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </div>
  );
}

const VOICE_NOTE = {
  loading: 'Looking for voices…',
  ready: null,
  hindi: 'No Nepali voice on this device, so a Hindi voice reads the Nepali. It is close, not perfect. For a true Nepali voice, add Nepali in your phone’s text-to-speech settings.',
  fallback: 'No Nepali or Hindi voice on this device, so Drishti speaks the English sentence. Add Nepali in your phone’s text-to-speech settings to hear Nepali.',
  missing: 'This device has no voice for this language. Alerts will show on screen and go to your screen reader.',
  unsupported: 'This browser cannot speak aloud. Alerts will show on screen and go to your screen reader.',
};

const COMMANDS = [
  { ne: 'सुरु', roman: 'suru', en: 'start', does: 'Start Drishti' },
  { ne: 'रोक', roman: 'roka', en: 'pause', does: 'Pause' },
  { ne: 'जारी', roman: 'jaari', en: 'resume', does: 'Resume' },
  { ne: 'बन्द', roman: 'banda', en: 'stop', does: 'Turn Drishti off' },
  { ne: 'अगाडि के छ', roman: 'aagadi ke chha', en: 'what’s ahead', does: 'Describe everything in view' },
  { ne: 'यो के हो', roman: 'yo ke ho', en: 'what is this', does: 'Name a packet, bottle or medicine held up (Gemini)' },
  { ne: 'पढ', roman: 'padha', en: 'read', does: 'Read text aloud (Gemini)' },
  { ne: 'सोध…', roman: 'sodha…', en: 'ask…', does: 'Ask anything about the picture (Gemini)' },
  { ne: 'रङ', roman: 'rang', en: 'colour', does: 'Say the colour in the middle of the picture' },
  { ne: 'पैसा', roman: 'paisaa', en: 'money', does: 'Read and count banknotes (Gemini)' },
  { ne: 'जम्मा', roman: 'jammaa', en: 'total', does: 'Hear how much money is counted' },
  { ne: 'हटाऊ', roman: 'hataau', en: 'undo', does: 'Take back the last note counted' },
  { ne: 'नयाँ गन्ती', roman: 'nayaa ganti', en: 'new count', does: 'Start counting money again' },
  { ne: 'हिँड', roman: 'hind', en: 'walk', does: 'Leave money mode' },
  { ne: 'समय', roman: 'samay', en: 'time', does: 'Hear the time and date' },
  { ne: 'ब्याट्री', roman: 'byaatri', en: 'battery', does: 'Hear how much battery is left' },
  { ne: 'बत्ती', roman: 'batti', en: 'torch', does: 'Turn the phone’s light on or off' },
  { ne: 'मेनु', roman: 'menu', en: 'tools', does: 'Open the tools' },
  { ne: 'बचाउ', roman: 'bachaau', en: 'emergency', does: 'Send your location or call for help' },
  { ne: 'फेरि भन', roman: 'pheri bhana', en: 'repeat', does: 'Repeat the last alert' },
  { ne: 'छिटो / बिस्तारै', roman: 'chhito / bistaarai', en: 'faster / slower', does: 'Change speaking speed' },
  { ne: 'अङ्ग्रेजी / नेपाली', roman: 'angreji / nepaali', en: 'English / Nepali', does: 'Change language' },
  { ne: 'चुप', roman: 'chup', en: 'quiet', does: 'Stop talking now' },
  { ne: 'मद्दत', roman: 'maddat', en: 'help', does: 'Hear these commands' },
];

const AI_STATUS = {
  checking: 'Checking the connection…',
  'no-key': 'Not set up. Put your key from aistudio.google.com in .env.local and restart Drishti (see README).',
  key: 'Google refused the API key. Check it in Google AI Studio.',
  model: 'This key has no suitable Gemini model.',
  network: 'Can’t reach Gemini right now. Drishti keeps working on the phone alone.',
  'no-server': 'This server has no Gemini route. Run Drishti with npm run dev or npm run dev:phone.',
};

export function SettingsSheet({ open, settings, update, voice, detector, torchSupported, micSupported, ai, onTestVoice, onClose }) {
  const ne = settings.language === 'ne';
  const sample = (verbosity) => {
    const message = objectMessage(
      { label: 'chair', kind: 'obstacle', direction: 'ahead', proximity: 'close', distance: 2.2, urgency: 'warning' },
      verbosity,
    );
    return ne ? message.ne.text : message.en.text;
  };
  const voiceNote = VOICE_NOTE[voice.status];

  return (
    <Sheet open={open} title="Settings" onClose={onClose}>
      <section className="settings-group" aria-labelledby="set-voice">
        <h3 id="set-voice" className="settings-group__title">
          Voice
        </h3>

        <Choice
          legend="Language"
          name="language"
          value={settings.language}
          onChange={(language) => update({ language })}
          options={[
            { value: 'ne', label: 'नेपाली', lang: 'ne' },
            { value: 'en', label: 'English', lang: 'en' },
          ]}
        />

        <Choice
          legend="Who speaks the alerts"
          name="output"
          value={settings.output}
          onChange={(output) => update({ output })}
          layout="stack"
          options={[
            { value: 'voice', label: 'Drishti’s voice', hint: 'Works with or without a screen reader.' },
            {
              value: 'screenreader',
              label: 'My screen reader',
              hint: 'For TalkBack or VoiceOver users, so two voices never talk over each other.',
            },
          ]}
        />

        {settings.output === 'voice' && (
          <>
            <div className="field">
              <label className="field__label" htmlFor="voice-select">
                Voice
              </label>
              <div className="select">
                <select
                  id="voice-select"
                  value={settings.voices[settings.language] ?? ''}
                  onChange={(event) =>
                    update((s) => ({ voices: { ...s.voices, [s.language]: event.target.value || null } }))
                  }
                >
                  <option value="">Automatic{voice.voice?.voice ? ` (${voice.voice.voice.name})` : ''}</option>
                  {voice.options.map(({ voice: v, kind }) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name}
                      {kind === 'hi' ? ' – Hindi' : ''}
                    </option>
                  ))}
                </select>
                <Icon name="chevron" size={20} className="select__chevron" />
              </div>
              {voiceNote && (
                <p className="field__note" data-tone={voice.status === 'hindi' ? 'soft' : 'warn'}>
                  {voiceNote}
                </p>
              )}
            </div>

            <Choice legend="Speed" name="rate" value={settings.rate} onChange={(rate) => update({ rate })} options={RATES} />
            <Choice legend="Pitch" name="pitch" value={settings.pitch} onChange={(pitch) => update({ pitch })} options={PITCHES} />

            <button type="button" className="settings-button" onClick={onTestVoice}>
              <Icon name="speaker" size={22} />
              Test this voice
            </button>
          </>
        )}
      </section>

      <section className="settings-group" aria-labelledby="set-style">
        <h3 id="set-style" className="settings-group__title">
          Talking style
        </h3>
        <Choice
          legend="How much Drishti says"
          name="verbosity"
          value={settings.verbosity}
          onChange={(verbosity) => update({ verbosity })}
          layout="stack"
          options={[
            { value: 'brief', label: 'Brief', hint: 'Only warnings, in few words.', sample: sample('brief'), sampleLang: ne ? 'ne' : 'en' },
            { value: 'normal', label: 'Normal', hint: 'Warnings and what is in your way.', sample: sample('normal'), sampleLang: ne ? 'ne' : 'en' },
            { value: 'detailed', label: 'Detailed', hint: 'Everything nearby, with distances.', sample: sample('detailed'), sampleLang: ne ? 'ne' : 'en' },
          ]}
        />
      </section>

      <section className="settings-group" aria-labelledby="set-alerts">
        <h3 id="set-alerts" className="settings-group__title">
          Alerts
        </h3>
        <Toggle
          label="Vibrate with alerts"
          hint={canVibrate() ? 'Three long buzzes for danger, two for a warning, one tap for a notice.' : 'This phone or browser cannot vibrate.'}
          checked={settings.vibration && canVibrate()}
          disabled={!canVibrate()}
          onChange={(vibration) => update({ vibration })}
        />
        <Toggle
          label="Distance beeps"
          hint="Beeps get faster as something in your way gets closer, from the side it is on. Best with headphones."
          checked={settings.beeps}
          onChange={(beeps) => update({ beeps })}
        />
        <Toggle
          label="Say when an object ahead is gone"
          hint="After a warning, Drishti tells you once it no longer sees anything in your way."
          checked={settings.announceGone}
          onChange={(announceGone) => update({ announceGone })}
        />
        <Toggle
          label="Torch in the dark"
          hint={torchSupported ? 'Turns on the phone’s light when the picture is too dark.' : 'Shown when the camera is on, on phones that allow it.'}
          checked={settings.autoTorch}
          onChange={(autoTorch) => update({ autoTorch })}
        />
      </section>

      <section className="settings-group" aria-labelledby="set-money">
        <h3 id="set-money" className="settings-group__title">
          Money
        </h3>
        <p className="settings-note" data-tone={ai.state === 'ready' && settings.ai ? 'ok' : 'warn'}>
          {ai.state === 'ready' && settings.ai
            ? 'Reads Nepali rupee notes, and tells Indian rupees and US dollars apart from them. Tap the money button on the camera, or say “money”.'
            : 'Reading money needs Gemini. Set it up below to use money mode.'}
        </p>
        <Toggle
          label="Add notes up as you show them"
          hint="Each new note is added to a running total. Take a note away before showing the next, so it is counted once."
          checked={settings.moneyCount}
          onChange={(moneyCount) => update({ moneyCount })}
        />
        <Toggle
          label="Say the total after each note"
          hint="Turn this off to hear only the note. Say “total” whenever you want the sum."
          checked={settings.moneyTotal}
          disabled={!settings.moneyCount}
          onChange={(moneyTotal) => update({ moneyTotal })}
        />
        <Toggle
          label="Feel each note’s value"
          hint={
            canVibrate()
              ? 'A silent code, for noisy or crowded places. 1000: one long buzz. 500: five medium. 100: one medium. 50: five short. 20: two short. 10: one short.'
              : 'This phone or browser cannot vibrate.'
          }
          checked={settings.moneyFeel && canVibrate()}
          disabled={!canVibrate()}
          onChange={(moneyFeel) => update({ moneyFeel })}
        />
      </section>

      <section className="settings-group" aria-labelledby="set-detection">
        <h3 id="set-detection" className="settings-group__title">
          Detection
        </h3>
        <Choice
          legend="Detection model"
          name="model"
          value={settings.model}
          onChange={(model) => update({ model })}
          layout="stack"
          options={[
            { value: 'fast', label: 'Fast', hint: 'Quicker updates and less battery. Best for walking.' },
            { value: 'accurate', label: 'Accurate', hint: 'Sees smaller and farther objects. Slower on older phones.' },
          ]}
        />
        <p className="settings-note">
          {detector.status === 'ready'
            ? `Running on this phone (${detector.delegate === 'GPU' ? 'graphics chip' : 'processor'}). Nothing from the camera is uploaded.`
            : detector.status === 'loading'
              ? 'Loading the detection model…'
              : detector.status === 'error'
                ? 'The detection model could not load. Check your connection and reopen Drishti.'
                : 'Runs on this phone. Nothing from the camera is uploaded.'}
        </p>
      </section>

      <section className="settings-group" aria-labelledby="set-commands">
        <h3 id="set-commands" className="settings-group__title">
          Voice commands
        </h3>
        <Toggle
          label="Keep listening"
          hint={
            micSupported
              ? 'Drishti listens for commands while it is open, so you can start it just by talking. Needs internet for speech recognition.'
              : 'This browser cannot listen for commands. Try Chrome on Android.'
          }
          checked={settings.handsFree && micSupported}
          disabled={!micSupported}
          onChange={(handsFree) => update({ handsFree })}
        />
        <table className="commands">
          <caption className="visually-hidden">What you can say</caption>
          <thead>
            <tr>
              <th scope="col">Say</th>
              <th scope="col">To</th>
            </tr>
          </thead>
          <tbody>
            {COMMANDS.map((c) => (
              <tr key={c.en}>
                <td>
                  {ne ? (
                    <>
                      <NeText className="commands__ne">{c.ne}</NeText>
                      <span lang="ne-Latn" className="commands__roman">
                        {c.roman}
                      </span>
                    </>
                  ) : (
                    <span className="commands__en">“{c.en}”</span>
                  )}
                </td>
                <td>{c.does}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="settings-note">
          Tap anywhere on the camera picture to hear what is ahead. To ask a question, say “ask” and the question
          together, or “ask”, wait for Drishti, then the question.
        </p>
      </section>

      <section className="settings-group" aria-labelledby="set-ai">
        <h3 id="set-ai" className="settings-group__title">
          Gemini AI
        </h3>
        <p className="settings-note" data-tone={ai.state === 'ready' ? 'ok' : 'warn'}>
          {ai.state === 'ready' ? `Connected (${ai.model}).` : AI_STATUS[ai.state === 'checking' ? 'checking' : ai.reason] ?? AI_STATUS.network}
        </p>
        <Toggle
          label="Use Gemini"
          hint="Better descriptions when you ask what is ahead, and reading text aloud."
          checked={settings.ai}
          disabled={ai.state !== 'ready'}
          onChange={(on) => update({ ai: on })}
        />
        <Toggle
          label="Watch for walls, steps and holes"
          hint="Every few seconds Gemini checks for what the phone alone cannot see: walls, stairs, kerbs, holes, poles."
          checked={settings.aiHazards}
          disabled={ai.state !== 'ready' || !settings.ai}
          onChange={(aiHazards) => update({ aiHazards })}
        />
        {settings.ai && settings.aiHazards && ai.state === 'ready' && (
          <Choice legend="Check every" name="aiEvery" value={settings.aiEvery} onChange={(aiEvery) => update({ aiEvery })} options={AI_INTERVALS} />
        )}
        <p className="settings-note">
          Gemini needs internet. Pictures are sent to Google only while Drishti is on; on the free tier Google may use them
          to improve its products. Free use has a daily limit: checking less often makes it last longer.
        </p>
      </section>

      <section className="settings-group" aria-labelledby="set-limits">
        <h3 id="set-limits" className="settings-group__title">
          What Drishti can see
        </h3>
        <p className="settings-limits">
          People, vehicles, bicycles, animals, chairs, benches, tables, plant pots, traffic lights and stop signs, and the
          colour of what is in front of it. With Gemini, it also names things you hold up, reads text and banknotes, and
          answers questions about the picture.
        </p>
        <p className="settings-limits" data-tone="warn">
          {ai.state === 'ready' && settings.ai && settings.aiHazards
            ? 'With Gemini it also watches for walls, steps, kerbs and holes, a few seconds behind. Keep using your cane or guide: Drishti adds to them, it does not replace them.'
            : 'Without Gemini it cannot see walls, steps, kerbs, holes or wet floors. Keep using your cane or guide: Drishti adds to them, it does not replace them.'}
        </p>
        <p className="settings-limits" data-tone="warn">
          Money mode reads the value printed on a note and warns about toy money. It cannot prove a note is genuine: when
          in doubt, ask someone you trust.
        </p>
      </section>
    </Sheet>
  );
}
