Drishti

Drishti is a browser-based walking assistant for blind and low-vision users. It uses a phone’s rear camera to detect navigation-relevant objects, then communicates short guidance through speech, screen-reader announcements, vibration, earcons, on-screen captions, and distance beeps.

The interface is designed for Nepali first, with English support. It is a progressive web app rather than a native mobile application.

> This document describes the implementation in the checked-out repository. The code was inspected at commit `a992ff6`.

## What Drishti can do

- Open the rear camera and keep the screen awake while guidance is active.
- Detect selected objects locally on the phone using MediaPipe Tasks Vision and EfficientDet-Lite.
- Estimate rough distance and direction from normalized camera bounding boxes.
- Track objects across frames so one-frame detector noise is not announced.
- Prioritize warnings and repeat only when an alert is still relevant.
- Announce people, vehicles, animals, furniture, plant pots, traffic lights, and stop signs.
- Detect objects approaching the user based on bounding-box growth.
- Warn when the picture is too dark or covered and optionally turn on the phone torch.
- Warn when the phone is pointed too far down or up.
- Speak in Nepali or English, with a romanized Nepali line available on screen.
- Use browser speech recognition for hands-free commands when supported.
- Optionally use Gemini through a local server route to detect walls, stairs, kerbs, holes, poles, wet floors, and other hazards that the on-device COCO detector cannot recognize.
- Ask Gemini to describe the scene or read visible text.
- Store the last 40 detected alerts in an in-memory history for replay.

Drishti is an additional aid. It does not replace a white cane, guide dog, human assistance, or other mobility and safety practices.

## Requirements

- Node.js with npm.
- A modern browser with camera support.
- HTTPS for camera access, except on `localhost` where browsers allow camera access without HTTPS.
- A phone with a rear camera for the intended experience.
- Optional: a Gemini API key from Google AI Studio for AI hazard detection, scene descriptions, and text reading.

Browser capabilities are detected at runtime. If speech synthesis, speech recognition, vibration, torch control, motion sensors, or wake lock are unavailable, Drishti continues with the capabilities that remain available.

## Installation

From the repository root:

```bash
npm install
```

The first development or production command runs `scripts/setup-vision.mjs` automatically. This script copies the MediaPipe WebAssembly runtime into `public/vision/wasm`, downloads both EfficientDet-Lite models into `public/vision/models`, and skips files that are already present and complete.

```bash
npm run setup:vision
```

If setup fails, check the internet connection and rerun the command. Object detection cannot start until the runtime and model files are available.

## Running the app

```bash
npm run dev
```

Open the Vite URL shown in the terminal. For a phone on the local network, use:

```bash
npm run dev:phone
```

Phone mode enables HTTPS, listens on all interfaces, and uses port `5180`. Open the HTTPS LAN address shown by Vite on the phone. The browser may show a warning for the locally generated certificate; camera access requires continuing to the HTTPS page.

For a production preview:

```bash
npm run build
npm run preview
```

The Gemini API route is Vite dev/preview middleware. A static deployment of only `dist/` will not provide `/api/vision`; deploy the server route as well if Gemini support is required.

## Optional Gemini configuration

Create `.env.local` in the repository root:

```dotenv
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=
```

`GEMINI_MODEL` is optional. The server checks the models available to the key and can select a compatible Flash or Flash-Lite fallback when the configured model is unavailable.

The key intentionally does not use the `VITE_` prefix. Vite reads it in `vite.config.js` and passes it only to the server middleware. The browser calls `/api/vision`; it never receives the Gemini key. Gemini requires internet access and may be subject to provider quota or data-use policies.

## User workflow

1. Open Drishti and allow camera access.
2. Press the large start button, or enable the microphone and say `start` / `सुरु`.
3. Hold the phone at chest height with the rear camera facing forward.
4. Drishti begins the local object-detection loop when the camera is live.
5. Use the camera view, captions, speech, vibration, or beeps to understand alerts.
6. Tap the camera view to hear a description of what is currently ahead.
7. Pause when needed, and stop when finished.

When the browser hides or locks the page, Drishti pauses the camera and cancels speech. Returning to the page announces that it was paused because the app left the screen. The wake-lock hook attempts to keep the screen awake while the camera is live, but the operating system may still revoke it.

## Voice commands

Enable **Keep listening** in Settings. Speech recognition uses `ne-NP` for Nepali and `en-IN` for English when the browser supports it. Chrome on Android is the intended compatibility target.

| Command | Effect |
| --- | --- |
| `start` / `सुरु` | Start the camera, or resume when paused |
| `pause` / `रोक` | Pause the live camera |
| `resume` / `जारी` | Resume after pausing |
| `stop` / `बन्द` | Stop the camera and release it |
| `what’s ahead` / `अगाडि के छ` | Describe the current scene |
| `read` / `पढ` | Read visible text using Gemini |
| `repeat` / `फेरि भन` | Repeat the last message |
| `quiet` / `चुप` | Cancel current speech |
| `faster` / `छिटो` | Increase speech rate |
| `slower` / `बिस्तारै` | Decrease speech rate |
| `English` / `अङ्ग्रेजी` | Switch output language to English |
| `Nepali` / `नेपाली` | Switch output language to Nepali |
| `help` / `मद्दत` | Hear the available commands |
| `stop listening` / `माइक बन्द` | Disable hands-free listening |

The recognition hook restarts after the browser ends a speech session. It ignores words that begin while Drishti is speaking, preventing the app from responding to its own voice.

## Settings

Settings are persisted in `localStorage` under `drishti:settings:v1`.

- **Voice:** Nepali or English, Drishti voice or screen reader, selected browser voice, speed, and pitch.
- **Talking style:** Brief warnings, Normal path-relevant alerts, or Detailed nearby objects with rough distances.
- **Alerts:** vibration, distance beeps, “object gone” notices, and automatic torch in darkness.
- **Detection:** Fast EfficientDet-Lite0 or Accurate EfficientDet-Lite2.
- **Gemini AI:** enable Gemini, periodic hazard scanning, and a 3-, 5-, or 10-second scan interval.

For Nepali, the speaker prefers a Nepali voice, then a Hindi voice, then an English fallback. The Settings panel explains which fallback is active.

## Detection architecture

```text
Camera frame → MediaPipe ObjectDetector → normalized detections
→ Tracker → geometry and rough distance → AlertEngine
→ speech, screen reader, vibration, earcon, caption, history, and beeps
```

`src/hooks/useCamera.js` owns the `off → starting → live ↔ paused → error` lifecycle, requests the environment camera, retries with any camera if constraints fail, and releases every media track on stop.

`src/vision/detector.js` loads MediaPipe Tasks Vision in `VIDEO` mode with score threshold `0.3`, maximum 15 results, and an allowlist from `src/vision/classes.js`. The local class groups include people; bicycles and vehicles; animals; furniture and common obstacles; traffic lights; and stop signs.

The detector does not recognize walls, glass, doors, stairs, kerbs, potholes, drains, wet floors, or similar hazards. Those are handled only by the optional Gemini path.

`src/vision/tracker.js` matches detections by class similarity and intersection-over-union, smooths boxes, confirms an object after three hits, tolerates five missed frames, and estimates approach speed from recent box growth.

`src/vision/engine.js` estimates direction and rough distance, classifies observations as ignored, information, warning, or danger, groups matching objects, spaces alerts, repeats relevant warnings, and announces once when a previously warned path is no longer occupied.

## Gemini architecture

```text
Video frame → browser JPEG capture → POST /api/vision
→ Vite middleware → Google Gemini → structured JSON
→ browser formatter and speech queue
```

Gemini supports three tasks:

- **Periodic hazards:** low-resolution frames, up to three clear hazards within approximately six metres, with distance and direction.
- **Scene description:** Nepali, romanized Nepali, and English descriptions when the user asks what is ahead; local detection is the fallback.
- **Text reading:** a larger, higher-quality frame and structured text output; this command requires Gemini.

`server/vision-api.js` exposes `GET /api/vision/status`, accepts only valid vision tasks, limits request bodies to 3 MiB, validates image input, maps provider errors, applies per-task timeouts, and retries a busy Flash model on one compatible backup when available.

## Speech and output design

`src/lib/speaker.js` maintains one shared queue with priorities:

```text
danger > system > warning > info
```

Danger interrupts current speech. System messages interrupt everything except danger. Warnings wait behind higher-priority speech. Information messages are dropped while the speaker is busy, while the alert engine keeps them due when relevant.

If speech synthesis is unavailable, configured for screen-reader output, or has no suitable voice, messages go through polite or assertive live regions from `useAnnouncer`.

## Project structure

```text
index.html                 App shell and metadata
vite.config.js             Vite, React, phone HTTPS mode, and AI middleware
server/vision-api.js       Gemini server route
scripts/setup-vision.mjs   MediaPipe asset copy and model download
src/App.jsx                Application orchestration
src/components/            Viewfinder, caption, dock, sheets, and UI pieces
src/hooks/                 Camera, detector, guide, AI, speech, and settings hooks
src/ai/                    Browser AI client and Gemini hazard memory
src/vision/                Detection, tracking, geometry, alerts, and phrases
src/lib/                   Settings, speaker, commands, haptics, tones, and stores
tests/                     AI, command, vision, and phrase tests
public/brand/              Icons and installable-app assets
```

## Testing

```bash
npm test
```

The test suite covers multilingual command parsing, speech-rate boundaries, Gemini hazard urgency and API validation, detector geometry, tracking confirmation, alert escalation and grouping, approach detection, repeat timing, “objects gone” behavior, and bilingual phrasing.

For a manual smoke test, start the app, test camera permission and start/stop, open Settings, try the voice output controls, and—if configured—test Gemini scene description and text reading.

## Troubleshooting

### Camera will not start

Use `localhost` or HTTPS, allow camera permission, close other camera apps, and use `npm run dev:phone` for a phone on the LAN.

### Detector is not ready

Run `npm run setup:vision`, confirm the MediaPipe files and both model files exist under `public/vision/`, then reload.

### Speech is silent

Tap the page once, check the selected voice, try screen-reader output, and confirm the browser supports `speechSynthesis`.

### Voice commands do not work

Use a browser implementing `SpeechRecognition` or `webkitSpeechRecognition`, allow the microphone, check the selected language, and ensure the browser can reach its speech service.

### Gemini is unavailable

Create `.env.local` with `GEMINI_API_KEY`, restart the server, inspect the AI status in Settings, and check provider quota and model availability. Local detection continues without Gemini but cannot see walls, stairs, kerbs, holes, or wet floors.

## Privacy and safety boundaries

- MediaPipe frames used for local detection stay on the device.
- With Gemini enabled, selected JPEG frames are sent to `/api/vision` and then Google Gemini.
- The Gemini key stays in the local server environment and is not embedded in the browser bundle.
- Browser speech recognition may use its own network service.
- Settings are stored in browser `localStorage`.
- Alert history is held in React memory and is not persisted across reloads.

Drishti adds information to existing mobility practices; it is not a certified collision-avoidance system or a replacement for a white cane, guide dog, or human assistance.
