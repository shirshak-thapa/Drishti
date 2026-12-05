import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Topbar } from './components/Topbar';
import { Viewfinder } from './components/Viewfinder';
import { Caption } from './components/Caption';
import { Dock } from './components/Dock';
import { Toast } from './components/Toast';
import { HistorySheet } from './components/HistorySheet';
import { SettingsSheet } from './components/SettingsSheet';
import { useCamera } from './hooks/useCamera';
import { useWakeLock } from './hooks/useWakeLock';
import { useAnnouncer } from './hooks/useAnnouncer';
import { useSettings } from './hooks/useSettings';
import { useSpeaker } from './hooks/useSpeaker';
import { useDetector } from './hooks/useDetector';
import { useGuide } from './hooks/useGuide';
import { requestTiltPermission, useTilt } from './hooks/useTilt';
import { useVoiceCommands } from './hooks/useVoiceCommands';
import { useAi } from './hooks/useAi';
import { speaker } from './lib/speaker';
import { earcon, unlockAudio } from './lib/tones';
import { setHaptics, vibrate } from './lib/haptics';
import { stepRate } from './lib/settings';
import { CAMERA_ERROR, EXAMPLES, SAY, aiMessage, hazardMessage, join } from './vision/phrases';
import './App.css';

const COMMAND_NAME = {
  start: 'Start',
  pause: 'Pause',
  resume: 'Resume',
  stop: 'Stop',
  describe: 'What is ahead',
  read: 'Read text',
  repeat: 'Repeat',
  quiet: 'Quiet',
  faster: 'Faster',
  slower: 'Slower',
  english: 'English',
  nepali: 'Nepali',
  help: 'Help',
  micOff: 'Mic off',
};

const MIC_ERROR = {
  blocked: 'Microphone access is blocked. Allow it in your browser settings to use voice commands.',
  'no-mic': 'No microphone was found.',
  network: 'Voice commands need an internet connection. Trying again…',
  language: 'This browser cannot recognise Nepali speech. Switch to English, or use Chrome on Android.',
  unsupported: 'This browser cannot listen for commands. Try Chrome on Android.',
};

const DEVANAGARI = /[ऀ-ॿ]/;

// Unique for the page's life, even if this module is re-run by hot reload.
let counter = 0;
const newId = () => `${Date.now().toString(36)}-${(counter += 1)}`;
const exampleEntry = () => ({ ...EXAMPLES[0], kind: 'example', at: Date.now() });

export default function App() {
  const videoRef = useRef(null);
  const stillRef = useRef(null);
  const mainButtonRef = useRef(null);
  const pausedInBackground = useRef(false);
  const promisedReady = useRef(false);

  const [settings, update] = useSettings();
  const camera = useCamera(videoRef, stillRef);
  const voice = useSpeaker(settings);
  const [messages, announce] = useAnnouncer();

  const [entry, setEntry] = useState(exampleEntry);
  const [history, setHistory] = useState([]);
  const [sheet, setSheet] = useState(null); // 'history' | 'settings' | null
  const [toast, setToast] = useState(null);
  const [light, setLight] = useState('ok');
  const [preload, setPreload] = useState(false);

  const { status } = camera;
  const detector = useDetector(settings.model, preload || status !== 'off');

  useWakeLock(status === 'live');
  useEffect(() => setHaptics(settings.vibration), [settings.vibration]);
  useEffect(() => {
    speaker.announce = announce; // where speech goes when there is no voice, or a screen reader speaks
  }, [announce]);

  /* ---------- Saying things ---------- */

  const say = useCallback((message, { priority = 'system', kind = 'system', urgency = 'info' } = {}) => {
    const item = { id: newId(), message, kind, urgency, at: Date.now() };
    setEntry(item);
    if (kind === 'alert') setHistory((h) => [item, ...h].slice(0, 40));
    speaker.say({ id: item.id, message, priority });
    return item;
  }, []);

  const replay = useCallback((item) => {
    const shown = item.kind ? item : { ...item, kind: 'example', at: Date.now() };
    setEntry(shown);
    speaker.say({ id: shown.id, message: shown.message, priority: 'system' });
  }, []);

  const showToast = useCallback((next) => setToast({ id: newId(), ...next }), []);
  const clearToast = useCallback(() => setToast(null), []);

  /* ---------- The guide: detection, alerts and notices ---------- */

  const handleNotice = useCallback(
    (name) => {
      vibrate('info');
      say(SAY[name], { priority: 'warning' });
    },
    [say],
  );

  const guide = useGuide({
    videoRef,
    running: status === 'live',
    detector: detector.detector,
    settings,
    onAlert: (alert) => {
      vibrate(alert.urgency);
      if (alert.urgency === 'danger') earcon('danger');
      else if (alert.urgency === 'warning') earcon('warning');
      say(alert.message, { priority: alert.urgency, kind: 'alert', urgency: alert.urgency });
    },
    onNotice: handleNotice,
    onLight: (level) => {
      setLight(level);
      if (level === 'dark' && settings.autoTorch && camera.torch.supported && !camera.torch.on) {
        camera.setTorch(true).then((ok) => ok && say(SAY.torchOn));
      }
    },
    onDetectorFailure: () => {
      if (detector.delegate === 'GPU') detector.fallBackToCpu();
      else say(SAY.detectorFailed, { priority: 'warning' });
    },
  });

  useTilt(status === 'live', handleNotice);

  /* ---------- Gemini: walls, steps, holes; describing; reading ---------- */

  const ai = useAi({
    videoRef,
    running: status === 'live',
    settings,
    onHazards: (due) => {
      const [top, next] = due;
      vibrate(top.urgency);
      if (top.urgency === 'danger') earcon('danger');
      else if (top.urgency === 'warning') earcon('warning');
      // At most two at once: a walker can only take in so much.
      const message = next ? join(hazardMessage(top), hazardMessage(next)) : hazardMessage(top);
      say(message, { priority: top.urgency, kind: 'alert', urgency: top.urgency });
    },
    onTrouble: (reason) => {
      if (reason === 'quota') say(SAY.aiQuota, { priority: 'info' });
    },
  });

  /* ---------- Camera state changes: sound, touch and voice ---------- */

  const previousStatus = useRef(status);
  const detectorStatus = useRef(detector.status);
  useEffect(() => {
    detectorStatus.current = detector.status;
  }, [detector.status]);

  useEffect(() => {
    const prev = previousStatus.current;
    previousStatus.current = status;
    if (prev === status) return;

    if (status === 'live' && prev === 'paused') {
      earcon('resume');
      vibrate('start');
      say(SAY.resumed);
    } else if (status === 'live') {
      earcon('start');
      vibrate('start');
      const ready = detectorStatus.current === 'ready';
      promisedReady.current = !ready;
      say(ready ? SAY.started : join(SAY.started, SAY.loadingDetector));
    } else if (status === 'paused') {
      earcon('pause');
      vibrate('pause');
      if (!pausedInBackground.current) say(SAY.paused);
    } else if (status === 'off' && (prev === 'live' || prev === 'paused')) {
      earcon('stop');
      vibrate('stop');
      say(SAY.stopped);
    } else if (status === 'error') {
      vibrate('warning');
      say(CAMERA_ERROR[camera.error?.kind] ?? CAMERA_ERROR.unknown, { priority: 'warning' });
    }

    if (status !== 'paused') pausedInBackground.current = false;
    if (status !== 'live') setLight('ok');
  }, [status, camera.error, say]);

  // Tell the walker when detection, promised as loading, is ready or failed.
  useEffect(() => {
    if (status !== 'live' || !promisedReady.current) return;
    if (detector.status === 'ready') {
      promisedReady.current = false;
      say(SAY.detectorReady);
    } else if (detector.status === 'error') {
      promisedReady.current = false;
      say(SAY.detectorFailed, { priority: 'warning' });
    }
  }, [detector.status, status, say]);

  // The camera cannot keep running behind a locked screen, so pause honestly,
  // and say why when the walker comes back.
  const pauseCamera = camera.pause;
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        pausedInBackground.current = true;
        if (pauseCamera()) speaker.cancel();
        else pausedInBackground.current = false;
      } else if (pausedInBackground.current) {
        say(SAY.pausedBackground);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [pauseCamera, say]);

  // Any touch lets the browser make sound and speak.
  useEffect(() => {
    const onGesture = () => {
      unlockAudio();
      speaker.unlock();
    };
    window.addEventListener('pointerdown', onGesture, true);
    window.addEventListener('keydown', onGesture, true);
    return () => {
      window.removeEventListener('pointerdown', onGesture, true);
      window.removeEventListener('keydown', onGesture, true);
    };
  }, []);

  // Load the detector while the page is idle, so Start is instant.
  useEffect(() => {
    if (navigator.connection?.saveData) return undefined;
    const idle = window.requestIdleCallback ?? ((cb) => setTimeout(cb, 1500));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const handle = idle(() => setPreload(true), { timeout: 4000 });
    return () => cancel(handle);
  }, []);

  /* ---------- Actions ---------- */

  const handleStart = useCallback(() => {
    unlockAudio();
    requestTiltPermission();
    camera.start();
  }, [camera]);

  const handlePause = useCallback(() => {
    speaker.cancel();
    camera.pause();
  }, [camera]);

  const handleStop = useCallback(() => {
    speaker.cancel();
    camera.stop();
    mainButtonRef.current?.focus();
  }, [camera]);

  const handleRetry = useCallback(() => {
    // The retry button disappears once starting, so keep focus somewhere useful.
    mainButtonRef.current?.focus();
    camera.start();
  }, [camera]);

  const describing = useRef(false);
  const describe = useCallback(async () => {
    if (status !== 'live') return say(SAY.notRunning);
    vibrate('tick');
    if (ai.ready && !describing.current) {
      describing.current = true;
      showToast({ text: 'Asking Gemini…', tone: 'command', sticky: true });
      try {
        const answer = await ai.ask('describe');
        setToast(null);
        return say(aiMessage(answer), { kind: 'scene' });
      } catch {
        setToast(null);
        showToast({ text: 'Gemini did not answer. Using the phone’s detection.', tone: 'warn' });
      } finally {
        describing.current = false;
      }
    }
    if (detector.status !== 'ready') return say(SAY.loadingDetector);
    return say(guide.describe(), { kind: 'scene' });
  }, [status, detector.status, guide, say, ai, showToast]);

  const readText = useCallback(async () => {
    if (status !== 'live') return say(SAY.notRunning);
    if (!ai.ready) return say(SAY.aiNeeded);
    vibrate('tick');
    showToast({ text: 'Reading…', tone: 'command', sticky: true });
    try {
      const answer = await ai.ask('read');
      setToast(null);
      return say(answer.found && (answer.ne || answer.en) ? aiMessage(answer) : SAY.noText, { kind: 'scene' });
    } catch (err) {
      setToast(null);
      return say(err.reason === 'quota' ? SAY.aiQuota : SAY.aiFailed, { priority: 'warning' });
    }
  }, [status, ai, say, showToast]);

  const repeat = useCallback(() => replay(entry), [entry, replay]);

  const handleTap = useCallback(() => {
    if (status === 'paused') camera.resume();
    else describe();
  }, [status, camera, describe]);

  const toggleTorch = useCallback(async () => {
    const next = !camera.torch.on;
    if (await camera.setTorch(next)) say(next ? SAY.torchOn : SAY.torchOff);
  }, [camera, say]);

  /* ---------- Voice commands ---------- */

  const runCommand = (command, transcript) => {
    earcon('heard');
    vibrate('tick');
    showToast({ heard: transcript, text: COMMAND_NAME[command], tone: 'command', lang: DEVANAGARI.test(transcript) ? 'hi' : 'en' });

    switch (command) {
      case 'start':
        if (status === 'paused') camera.resume();
        else if (status === 'live') say(SAY.alreadyOn);
        else if (status !== 'starting') camera.start();
        break;
      case 'resume':
        if (status === 'paused') camera.resume();
        else if (status === 'off' || status === 'error') camera.start();
        else say(SAY.alreadyOn);
        break;
      case 'pause':
        if (status === 'live') handlePause();
        else if (status !== 'paused') say(SAY.notRunning);
        break;
      case 'stop':
        if (status === 'live' || status === 'paused') handleStop();
        else say(SAY.notRunning);
        break;
      case 'describe':
        describe();
        break;
      case 'read':
        readText();
        break;
      case 'repeat':
        repeat();
        break;
      case 'quiet':
        speaker.cancel();
        break;
      case 'faster':
      case 'slower': {
        const rate = stepRate(settings.rate, command === 'faster' ? 1 : -1);
        if (rate === null) {
          say(command === 'faster' ? SAY.fastest : SAY.slowest);
        } else {
          update({ rate });
          speaker.configure({ rate });
          say(SAY[command]);
        }
        break;
      }
      case 'english':
      case 'nepali': {
        const language = command === 'english' ? 'en' : 'ne';
        update({ language });
        speaker.configure({ language });
        say(language === 'en' ? SAY.languageEn : SAY.languageNe);
        break;
      }
      case 'help':
        say(SAY.help);
        break;
      case 'micOff':
        update({ handsFree: false });
        earcon('listenOff');
        say(SAY.notListening);
        break;
      default:
        break;
    }
  };

  const mic = useVoiceCommands({
    enabled: settings.handsFree,
    language: settings.language,
    onCommand: runCommand,
    onUnknown: (transcript) =>
      showToast({ heard: transcript, text: 'Not a command. Say “help” to hear them.', tone: 'warn', lang: DEVANAGARI.test(transcript) ? 'hi' : 'en' }),
  });

  const toggleMic = () => {
    unlockAudio();
    if (settings.handsFree) {
      update({ handsFree: false });
      earcon('listenOff');
      say(SAY.notListening);
    } else {
      update({ handsFree: true });
      earcon('listen');
      say(SAY.listening);
    }
  };

  useEffect(() => {
    if (!mic.error || !settings.handsFree) return;
    showToast({ text: MIC_ERROR[mic.error], tone: 'warn', duration: 6000 });
    announce(MIC_ERROR[mic.error]);
    if (mic.error === 'blocked') say(SAY.micBlocked, { priority: 'warning' });
  }, [mic.error, settings.handsFree, showToast, announce, say]);

  // Chrome refuses to speak until the page is touched once.
  useEffect(() => {
    if (voice.blocked) showToast({ text: 'Tap anywhere to turn on Drishti’s voice.', tone: 'warn', sticky: true });
    else setToast((t) => (t?.sticky ? null : t));
  }, [voice.blocked, showToast]);

  /* ---------- What the caption shows ---------- */

  // The caption is always in the chosen language, even when the voice has to fall back.
  const display = useMemo(() => {
    const lang = settings.language === 'en' ? 'en' : 'ne';
    const lines = entry.message[lang];
    return { lang, text: lines.text, roman: lang === 'en' ? null : lines.roman };
  }, [entry, settings.language]);

  const speaking = voice.speaking?.id === entry.id;
  // Word highlighting only makes sense when the voice reads the caption's own words.
  const progress = speaking && voice.speaking?.lang === display.lang ? voice.progress : null;

  let speechNote = '';
  if (settings.output === 'voice') {
    if (voice.status === 'missing' || voice.status === 'unsupported') {
      speechNote = 'This device has no voice for this language. Alerts show here and go to your screen reader.';
    } else if (voice.status === 'fallback') {
      speechNote = 'No Nepali voice on this device, so alerts are spoken in English. See Settings.';
    }
  }

  return (
    <div className="app">
      <Topbar status={status} onSettings={() => setSheet('settings')} />

      <main className="stage">
        <Viewfinder
          videoRef={videoRef}
          stillRef={stillRef}
          status={status}
          error={camera.error}
          facing={camera.facing}
          detector={detector.status}
          light={light}
          store={guide.store}
          language={settings.language}
          torch={camera.torch}
          onTorch={toggleTorch}
          ai={{ ready: ai.ready, thinking: ai.thinking, scanning: ai.scanning }}
          onRead={readText}
          onRetry={handleRetry}
          onTap={handleTap}
        >
          {status !== 'error' && (
            <Caption
              entry={{ ...entry, ...display }}
              speaking={speaking}
              progress={progress}
              note={speechNote}
              onSpeak={repeat}
              onStopSpeaking={() => speaker.cancel()}
              onBrowse={() => setSheet('history')}
            />
          )}
        </Viewfinder>

        <Toast toast={toast} onDone={clearToast} />

        <Dock
          status={status}
          mainRef={mainButtonRef}
          mic={{ supported: mic.supported, on: settings.handsFree, state: mic.state }}
          onMic={toggleMic}
          onStart={handleStart}
          onPause={handlePause}
          onResume={camera.resume}
          onStop={handleStop}
        />
      </main>

      <HistorySheet
        open={sheet === 'history'}
        history={history}
        language={display.lang}
        speakingId={voice.speaking?.id}
        onSpeak={replay}
        onClose={() => setSheet(null)}
      />

      <SettingsSheet
        open={sheet === 'settings'}
        settings={settings}
        update={update}
        voice={voice}
        detector={detector}
        torchSupported={camera.torch.supported}
        micSupported={mic.supported}
        ai={ai.status}
        onTestVoice={() => say(SAY.voiceTest)}
        onClose={() => setSheet(null)}
      />

      <p className="visually-hidden" role="status" aria-live="polite">
        {messages.polite}
      </p>
      <p className="visually-hidden" aria-live="assertive">
        {messages.assertive}
      </p>
    </div>
  );
}
