# Drishti

Drishti (दृष्टि, "sight") is a phone app that helps blind and visually impaired people walk more safely. Hold the phone at chest height with the back camera facing forward. Drishti watches the way ahead and warns you, by voice, vibration and sound, about people, vehicles, animals and obstacles in your path, in Nepali or English.

Object detection runs on the phone, offline. With [Gemini](#gemini-ai) set up, Drishti also watches for walls, steps, kerbs and holes, describes scenes in full sentences and reads text aloud; for those, camera pictures are sent to Google.

> **Drishti adds to a white cane or guide; it does not replace them.** Without Gemini it recognises objects, not surfaces. With Gemini it also sees surfaces, but a few seconds behind and with rough distances (see [What it can see](#what-it-can-see)).

## Quick start

Requires Node.js 20.19+ (or 22.12+).

```bash
npm install
npm run dev
```

The first run downloads the detection models (about 20 MB, once) into `public/vision/`. Then open the printed `http://localhost:…` address. Browsers allow the camera on `localhost`, so it works straight away on a computer with a webcam.

### On a phone

Phones only open the camera on secure (`https://`) pages. Use:

```bash
npm run dev:phone
```

1. Connect the phone to the same Wi-Fi as your computer.
2. Open `https://<your computer's IP>:5180` (Vite prints it as `Network:`). The port is fixed, so the link stays the same.
3. Accept the certificate warning: **Advanced → Proceed** (Chrome) or **Show details → visit this website** (Safari).
4. Press **Start** and allow the camera.

If the phone can't reach the computer, the Wi-Fi may block devices from seeing each other. Connect both to the phone's hotspot instead.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local development on `localhost` |
| `npm run dev:phone` | HTTPS on your network, port 5180, for testing on a phone |
| `npm test` | Unit tests for detection logic, phrases and voice commands |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build |
| `npm run setup:vision` | Re-copy the detection runtime and re-download models (runs automatically before `dev` and `build`) |

## Using Drishti

### Starting and stopping

- **By touch:** the big button at the bottom is **Start**, then **Pause** / **Resume**. **Stop** (■) appears beside it.
- **By voice:** tap the microphone once to turn on hands-free listening. From then on you can just talk, even after closing and reopening the app: say **"suru"** or **"start"**.
- **Tap anywhere on the camera picture** to hear everything Drishti can see. When paused, tapping the picture resumes.
- Drishti pauses itself if the phone locks or you switch apps, and tells you so when you come back.

### What you hear and feel

Every alert has an urgency, and each urgency has its own sound and vibration:

| Urgency | When | Vibration | Example |
| --- | --- | --- | --- |
| **Danger** | Something within about 1.5 m in your path, a vehicle close ahead, or a vehicle approaching | Three long buzzes, two high beeps | रोकिनुहोस्! अगाडि एकदम नजिकै मान्छे छ। *Stop! Person very close ahead.* |
| **Warning** | Something 1.5–3 m in your path; vehicles nearby; animals close beside you | Two buzzes, one beep | अगाडि नजिकै कुर्सी छ। *Chair close ahead.* |
| **Notice** | Things further along your path, and traffic lights and signs | One short tap | अगाडि ट्राफिक बत्ती छ। *Traffic light ahead.* |

- **Distance beeps:** while something is within 3 m in your path, soft beeps play like a parking sensor. They get faster as it gets closer and come from its side (best with headphones).
- **Approaching vehicles:** a vehicle that grows quickly in view is announced as coming towards you: सावधान! दायाँबाट गाडी आउँदैछ। *Careful! Car approaching from your right.*
- **When the way ahead empties:** after a warning, Drishti says once that it no longer sees anything ahead. It never says the path is "clear", because it cannot see walls or holes.
- **Too dark, camera covered, phone tilted:** Drishti tells you, turns on the torch in the dark where the phone allows it, and asks you to raise or lower the phone if it points at the ground or sky.
- Dangers interrupt anything being said. Notices never interrupt, and wait their turn.

### Voice commands

Say these in Nepali or English while the microphone is on (green):

| Say | To |
| --- | --- |
| सुरु *suru* / "start" | Start Drishti |
| रोक *roka* / "pause" | Pause |
| जारी *jaari* / "resume" | Resume |
| बन्द *banda* / "stop" | Turn Drishti off |
| अगाडि के छ *aagadi ke chha* / "what's ahead" | Describe everything in view (by Gemini when set up) |
| पढ *padha* / "read" | Read signs and labels aloud (needs Gemini) |
| फेरि भन *pheri bhana* / "repeat" | Repeat the last alert |
| छिटो *chhito* / बिस्तारै *bistaarai* / "faster" / "slower" | Change speaking speed |
| अङ्ग्रेजी *angreji* / नेपाली *nepaali* | Change language |
| चुप *chup* / "quiet" | Stop talking now |
| मद्दत *maddat* / "help" | Hear the commands |

Drishti ignores anything heard while it is talking, so it never obeys its own voice. Voice commands use the browser's speech recognition. That works best in Chrome on Android and needs an internet connection; detection itself works offline.

### Settings

Open with the sliders button at the top right.

- **Language:** नेपाली or English.
- **Who speaks the alerts:** Drishti's voice, or your screen reader (TalkBack, VoiceOver) so two voices never talk over each other.
- **Voice, speed and pitch:** pick any installed voice. *Test this voice* plays a sample.
- **Talking style:**
  - *Brief:* warnings only, in few words ("Chair ahead.").
  - *Normal:* warnings and what's in your way ("Chair close ahead.").
  - *Detailed:* everything nearby, with distances in metres ("Chair about 2 metres ahead.").
- **Alerts:** vibration, distance beeps, the "nothing ahead now" message, and the automatic torch.
- **Detection model:**
  - *Fast* (EfficientDet-Lite0) is the default.
  - *Accurate* (EfficientDet-Lite2) sees smaller and farther objects but is slower on older phones.

Settings are saved on the phone.

The label above the latest alert (*Warning*, *Notice*…) opens **Recent alerts**, where any alert can be replayed. Before anything has been said, it offers examples for trying voices.

### Getting a Nepali voice

Drishti uses a Nepali voice if the phone has one. If not, it uses a Hindi voice, which reads the same script with close pronunciation. If there's neither, it speaks the English sentence and says so.

- **Android:** install or update *Speech Services by Google*, then add Nepali in *Settings → Accessibility → Text-to-speech*.
- **Windows (Edge):** includes online Nepali voices (Hemkala, Sagar).
- **iPhone:** iOS has no Nepali voice, so Drishti uses the Hindi voice (Lekha) if installed.

## What it can see

Drishti uses Google's MediaPipe object detector with EfficientDet-Lite models trained on the COCO dataset. It announces the objects that matter when walking:

- **People**
- **Vehicles:** car, bus, truck, motorbike, bicycle, train
- **Animals:** dog, cow, cat, horse, sheep, elephant, bear
- **Obstacles:** chair, bench, sofa, table, bed, plant pot, hydrant, suitcase, umbrella, fridge, toilet
- **Signs:** traffic light, stop sign

The on-device model **cannot** see walls, doors, steps, stairs, kerbs, potholes, wet floors, poles or overhanging branches: those are not objects it was trained on. With Gemini on, Drishti checks for exactly those every few seconds (see below).

## Gemini AI

Gemini (Google's vision AI, from [Google AI Studio](https://aistudio.google.com)) adds three things:

- **Hazard watch:** every 5 seconds (3, 5 or 10, in Settings) it looks for walls, glass, doors, stairs up or down, steps, kerbs, drop-offs, holes, open drains, poles, things at head height, slippery or uneven ground and barriers. Within 1.5 m is a danger ("Stop! Stairs going down very close ahead."), 1.5–3 m a warning; stairs, doors and drops further away are a notice. The same hazard is not repeated each scan.
- **What's ahead:** a tap on the picture, or "what's ahead", gives a two-sentence description from Gemini. If Gemini does not answer, the phone's own detection answers instead.
- **Read text:** the page button at the top right, or "read" / पढ, reads signs, labels and notices aloud.

### Set it up

1. Go to [aistudio.google.com/apikey](https://aistudio.google.com/apikey), sign in with a Google account, and choose **Create API key**. Copy the key.
2. In the Drishti folder, copy `.env.example` to a new file named `.env.local`, and paste the key after `GEMINI_API_KEY=`:
   ```
   GEMINI_API_KEY=your-key-here
   ```
3. Restart Drishti (`npm run dev` or `npm run dev:phone`). Vite also restarts by itself when `.env.local` changes.
4. Open **Settings → Gemini AI**. It should say *Connected*. A spark at the end of the camera chip shows Gemini is on; it turns while Gemini is looking.

### How the key stays safe

The key is read only on your computer, by `server/vision-api.js`, which Vite runs as the `/api/vision` route. The phone sends a small picture to that route; the route adds the key and asks Gemini. The key has no `VITE_` prefix, so it is never put into the app the browser downloads, and `.env.local` is ignored by git. Never paste the key into code under `src/`.

If a key is ever shared by accident (in a chat, a screenshot or a commit), delete it in AI Studio and create a new one.

### Limits and privacy

- **Model:** `gemini-3.5-flash-lite` by default, Google's fastest. If Google is busy (a 503 "high demand" error), Drishti retries once on another Flash-Lite model and stays on whichever answers. Set `GEMINI_MODEL` in `.env.local` to choose another.
- **Speed:** about 1–2 seconds per answer. Pictures are sent at low resolution (high for reading text), which is faster and uses about 4× fewer tokens.
- **Free tier:** limited requests per minute and per day; see your limits at [aistudio.google.com/rate-limit](https://aistudio.google.com/rate-limit). Daily limits reset at midnight Pacific time. When the limit is reached, Drishti says so once, pauses scanning for a minute, and keeps working on the phone alone. Checking every 10 s makes the quota last longer.
- **Privacy:** pictures go to Google only while Drishti is on and Gemini is enabled. On the free tier Google may use them to improve its products; a paid (billing-enabled) key does not.
- **Internet:** needed for Gemini. Without it, Drishti carries on with on-device detection.

## How detection works

About ten times a second, `useGuide` runs one camera frame through this pipeline:

1. **Detect** (`vision/detector.js`): MediaPipe runs on the phone's graphics chip, falling back to the processor. It returns boxes and confidence scores, limited to the classes above.
2. **Track** (`vision/tracker.js`): boxes are matched to the same objects across frames. An object must be seen in at least three frames, with enough confidence, before it can be announced, so a one-frame mistake is never spoken. Boxes are smoothed, and a growing box means the object is approaching.
3. **Place** (`vision/geometry.js`):
   - **Direction:** the middle third of the view is *ahead*; the rest is *left* or *right*. A wide object that reaches into the middle counts as ahead.
   - **Distance:** estimated from the box height and the object's typical real height. A tall object cut off by the bottom of the picture is closer than about 2 m.
4. **Decide** (`vision/engine.js`): each object gets an urgency, then at most one alert is chosen per frame, most urgent and nearest first.
   - Objects of the same kind in the same place are grouped ("3 people ahead").
   - An object is announced again only if it becomes more urgent, moves to another side, or after a pause (4 s for dangers, 12 s for warnings).
5. **Say** (`lib/speaker.js`): one priority queue for everything spoken, with vibration (`lib/haptics.js`) and sound (`lib/tones.js`).

`npm test` checks this logic with simulated walks: approaching a chair, a car passing, crowds, flickering detections, false detections.

The distances are estimates: they assume the phone is held at chest height and the object is a typical size. Treat them as near, close and far, not exact metres.

## Accessibility

- Every control is a real button with a spoken name. The whole camera picture is one large button ("Describe what is ahead").
- One main button changes role (Start → Pause → Resume), so focus never jumps. After Stop, focus returns to Start.
- With *My screen reader* chosen, alerts go to live regions (assertive for danger) instead of Drishti's voice.
- Nepali text is tagged `lang="ne"` for screen readers.
- Text contrast is at least 4.5:1, mostly above 7:1. `prefers-contrast: more` raises it, and Windows high contrast is supported.
- `prefers-reduced-motion` turns off animation.
- The screen stays awake while Drishti is running (Wake Lock API).

## Design

The look comes from the Drishti logo: an ink-brush eye, the calligraphic **दृष्टि**, and three sound waves.

- **Colours:**
  - The logo's cream `#FDF8E9` is used as ink on charcoal `#20221F`.
  - Forest `#315C48` means running.
  - Urgency has one colour everywhere (boxes, captions, history): sage `#A8CFB8` for a notice, saffron `#F3C969` for a warning, ember `#FF8466` for danger.
- **The eye opens:** when idle, the frame shows the eye from the logo. On Start the camera opens out of its iris; on Stop it closes back in.
- **What Drishti sees:**
  - Each detected object gets a box in its urgency colour, which glides with the object and settles onto it when first confirmed.
  - Two faint lines mark the walking lane (what counts as *ahead*) and take on the colour of anything in the way.
  - The side of the frame glows towards a warning or danger.
- **Subtitles:** the latest alert sits over the camera in [Eczar](https://fonts.google.com/specimen/Eczar), whose brush-like strokes echo the logo. Each word lights up as it is spoken.
- **Interface type:** [Atkinson Hyperlegible Next](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next), designed by the Braille Institute for low-vision readers.

Note: under Nepali shaping rules, Chrome draws Eczar's reph (र्) as a bare half-letter (कुर्‌सी). Visible Nepali text is therefore shaped with Hindi rules, and a hidden copy tagged `lang="ne"` is what screen readers read (`components/NeText.jsx`).

## Project structure

```
scripts/setup-vision.mjs     Copies the MediaPipe runtime and downloads the models into public/vision/
server/vision-api.js         The /api/vision route: adds the Gemini key, asks Gemini (runs on your computer)
.env.example                 Template for .env.local, where the Gemini key goes
src/
  ai/
    client.js                Captures a frame and calls /api/vision
    hazards.js               Gemini hazards: urgency and not repeating them
  App.jsx                    Wiring: camera, guide loop, speech, commands, sheets
  vision/
    classes.js               Objects Drishti announces: names, kind, typical height
    detector.js              Loads MediaPipe, runs a frame
    tracker.js               Follows objects across frames; approach speed
    geometry.js              Direction and distance from a box
    engine.js                Urgency, priorities, grouping, cooldowns
    phrases.js               Everything Drishti says, Nepali and English
    light.js                 Too dark / camera covered
  hooks/
    useCamera.js             Camera lifecycle, errors, torch
    useDetector.js           Loads and keeps the detector
    useGuide.js              The detection loop (~10 fps)
    useSpeaker.js            Voice list and speaking state for React
    useVoiceCommands.js      Hands-free speech recognition
    useTilt.js               Phone pointing at the ground or sky
    useAi.js                 Gemini status, hazard scans, describe and read
    useSettings.js, useWakeLock.js, useAnnouncer.js, useLensOrigin.js
  lib/
    speaker.js               Speech queue with priorities and voice fallback
    commands.js              Understands spoken commands
    haptics.js, tones.js     Vibration patterns, earcons and distance beeps
    settings.js, store.js, cameraErrors.js
  components/
    Viewfinder.jsx           Camera frame, the logo's eye, tap to describe, torch
    DetectionLayer.jsx       Boxes, walking lane, threat glow
    Caption.jsx              Latest alert as subtitles
    Dock.jsx                 Mic, Start / Pause / Resume, Stop
    SettingsSheet.jsx, HistorySheet.jsx, Sheet.jsx, Toast.jsx, Topbar.jsx, …
tests/                       node:test unit tests
```

Runtime dependencies: `react`, `react-dom` and `@mediapipe/tasks-vision` (loaded only when needed, as a separate chunk).

## Next steps

- **Hosting:** the Gemini route runs in Vite's dev and preview servers. To publish Drishti on the internet, move `server/vision-api.js` into a serverless function (it is plain Node middleware) and add rate limiting so others cannot spend your quota.
- **Faster surfaces:** an on-device depth model (for example, Depth Anything) would warn about walls and drops instantly and offline, with Gemini for the details.
- **Questions:** ask Gemini by voice, for example "where is the door?".
- **Offline install:** self-host the fonts and add a service worker, so the app installs and opens without a connection.
