import { useCallback, useEffect, useRef } from 'react';
import { parseCommand } from '../lib/commands';
import { vibrate } from '../lib/haptics';
import { earcon } from '../lib/tones';
import { SAY, aiMessage, msg } from '../vision/phrases';
import { nameColours, sampleMiddle } from '../tools/colour';
import { TOOL, batteryMessage, colourMessage, lowBatteryMessage, timeMessage } from '../tools/phrases';
import { LOW_LEVELS, lowBatteryDue, useBattery } from './useBattery';

// After the camera opens, give exposure and focus a moment before looking.
const SETTLE_MS = 900;
// After "ask", how long the next words count as the question.
const QUESTION_MS = 12000;
// Said instead of a question: give up. Whole words, so "now what" is still a question.
const CANCEL = /^(?:cancel|never ?mind|no|chhod|chhoda|pardaina)(?:\s|$)|^(?:रद्द|छोड|पर्दैन)/;

const LOOK = {
  identify: { toast: 'Looking closely…', label: 'What it is' },
  read: { toast: 'Reading…', label: 'Text' },
  ask: { toast: 'Asking Gemini…', label: 'Answer' },
};

const UNKNOWN_THING = msg(
  'यो के हो भन्न सकिनँ। लेबल क्यामेरातिर फर्काउनुहोस्।',
  'Yo ke ho bhanna sakina. Lebal kyaameraatira pharkaaunuhos.',
  'I can’t tell what this is. Turn the label towards the camera.',
);

/**
 * Everyday tools beside walking and money: what is this, read text, ask a
 * question, colour, time and battery. Tools that need the camera open it
 * first when it is off, then look once the picture has settled.
 */
export function useTools({ videoRef, status, camera, ai, say, showToast, clearToast, settings }) {
  const battery = useBattery();
  const latest = useRef({});
  useEffect(() => {
    latest.current = { camera, settings, ai };
  });

  /* ---------- Camera first ---------- */

  const pending = useRef(null);
  const runWithCamera = useCallback(
    (action) => {
      if (status === 'live') return action();
      pending.current = action;
      if (status === 'paused') camera.resume();
      else if (status !== 'starting') camera.start();
      return undefined;
    },
    [status, camera],
  );

  useEffect(() => {
    if (status === 'off' || status === 'error') pending.current = null;
    if (status !== 'live' || !pending.current) return undefined;
    const action = pending.current;
    pending.current = null;
    const timer = setTimeout(action, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [status]);

  /* ---------- Gemini: what is this, read, ask ---------- */

  const busy = useRef(false);
  const look = useCallback(
    async (task, { question } = {}) => {
      if (busy.current) return;
      busy.current = true;
      const { toast, label } = LOOK[task];
      vibrate('tick');
      showToast(question ? { heard: question, text: toast, tone: 'command', sticky: true } : { text: toast, tone: 'command', sticky: true });
      try {
        const answer = await latest.current.ai.ask(task, { question });
        clearToast();
        const said = answer.ne || answer.en;
        let message = said ? aiMessage(answer) : TOOL.aiFailed;
        if (task === 'read' && (!answer.found || !said)) message = SAY.noText;
        if (task === 'identify' && !said) message = UNKNOWN_THING;
        say(message, { kind: 'tool', label });
      } catch (err) {
        clearToast();
        const message = err.reason === 'quota' ? SAY.aiQuota : err.reason === 'no-frame' ? TOOL.noPicture : TOOL.aiFailed;
        say(message, { priority: 'warning', kind: 'tool', label });
      } finally {
        busy.current = false;
      }
    },
    [say, showToast, clearToast],
  );

  const withGemini = useCallback(
    (task, options) => {
      if (!ai.ready) {
        if (ai.status.state !== 'ready') ai.recheck();
        return say(task === 'read' ? SAY.aiNeeded : TOOL.needsAi, { priority: 'warning' });
      }
      return runWithCamera(() => look(task, options));
    },
    [ai, say, runWithCamera, look],
  );

  const identify = useCallback(() => withGemini('identify'), [withGemini]);
  const readText = useCallback(() => withGemini('read'), [withGemini]);
  const askQuestion = useCallback((question) => withGemini('ask', { question: question.trim() }), [withGemini]);

  /* ---------- Asking by voice: "ask", then the question ---------- */

  const awaiting = useRef(0);
  const giveUp = useRef(0);
  const stopWaiting = () => {
    awaiting.current = 0;
    clearTimeout(giveUp.current);
  };
  useEffect(() => () => clearTimeout(giveUp.current), []);

  const listenForQuestion = useCallback(() => {
    if (!ai.ready) return withGemini('ask', {});
    earcon('listen');
    say(TOOL.askWhat);
    clearTimeout(giveUp.current);
    awaiting.current = performance.now() + QUESTION_MS;
    giveUp.current = setTimeout(() => {
      if (!awaiting.current) return;
      awaiting.current = 0;
      say(TOOL.noQuestion, { priority: 'info' });
    }, QUESTION_MS);
    return undefined;
  }, [ai.ready, say, withGemini]);

  /** For useVoiceCommands: true when the words were the awaited question. */
  const onHeard = useCallback(
    (alternatives) => {
      if (!awaiting.current) return false;
      if (performance.now() > awaiting.current) {
        stopWaiting();
        return false;
      }
      const text = alternatives[0];
      const short = text.split(/\s+/).length <= 2;
      if (short && CANCEL.test(text.toLowerCase())) {
        stopWaiting();
        earcon('listenOff');
        return true;
      }
      // "Quiet" or "stop" still work while Drishti waits for a question.
      if (short && parseCommand(text) && parseCommand(text) !== 'ask') {
        stopWaiting();
        return false;
      }
      stopWaiting();
      askQuestion(text);
      return true;
    },
    [askQuestion],
  );

  /* ---------- Colour: on the phone ---------- */

  const colour = useCallback(
    () =>
      runWithCamera(async () => {
        vibrate('tick');
        let pixels = sampleMiddle(videoRef.current);
        if (!pixels) return say(TOOL.noPicture, { kind: 'tool', label: 'Colour' });
        let result = nameColours(pixels);
        // Too dark: light it up, if the phone allows, and look again.
        const { camera: cam, settings: s } = latest.current;
        if (result.dark && s.autoTorch && cam.torch.supported && !cam.torch.on && (await cam.setTorch(true))) {
          await new Promise((resolve) => setTimeout(resolve, 700));
          pixels = sampleMiddle(videoRef.current);
          if (pixels) result = nameColours(pixels);
        }
        return say(colourMessage(result), { kind: 'tool', label: 'Colour' });
      }),
    [runWithCamera, videoRef, say],
  );

  /* ---------- Time and battery ---------- */

  const tellTime = useCallback(() => say(timeMessage(new Date()), { kind: 'tool', label: 'Time' }), [say]);
  const tellBattery = useCallback(() => say(batteryMessage(battery), { kind: 'tool', label: 'Battery' }), [battery, say]);

  // A phone that dies mid-walk leaves its owner without guidance: say so in time.
  const warned = useRef(new Set());
  useEffect(() => {
    if (battery.charging) {
      warned.current.clear();
      return;
    }
    if (status !== 'live') return;
    const due = lowBatteryDue(battery, warned.current);
    if (due === null) return;
    for (const level of LOW_LEVELS) if (battery.level <= level + 1e-9) warned.current.add(level);
    vibrate('warning');
    earcon('warning');
    say(lowBatteryMessage(battery.level), { priority: 'warning', kind: 'tool', label: 'Battery' });
  }, [battery, status, say]);

  return { battery, identify, readText, askQuestion, listenForQuestion, onHeard, colour, tellTime, tellBattery };
}
