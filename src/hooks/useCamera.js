import { useCallback, useEffect, useRef, useState } from 'react';
import { classifyCameraError, describeCameraError } from '../lib/cameraErrors';

const REAR_CAMERA = {
  audio: false,
  video: {
    facingMode: { ideal: 'environment' },
    width: { ideal: 1280 },
    height: { ideal: 720 },
  },
};

const ANY_CAMERA = { audio: false, video: true };

/**
 * Owns the camera stream and its lifecycle.
 *
 * status: 'off' | 'starting' | 'live' | 'paused' | 'error'
 * facing: 'environment' | 'user' | null (null when the browser does not report it)
 *
 * torch: { supported, on } for the phone's flashlight, where the browser allows it.
 *
 * `stillRef` is an optional canvas. On stop, the last frame is copied into it so
 * the interface can animate the view closing while the camera is already off.
 */
export function useCamera(videoRef, stillRef) {
  const [status, setStatus] = useState('off');
  const [error, setError] = useState(null);
  const [facing, setFacing] = useState(null);
  const [torch, setTorchState] = useState({ supported: false, on: false });

  const streamRef = useRef(null);
  const statusRef = useRef('off');
  // Every start/stop bumps this, so a slow permission prompt that resolves
  // after the user pressed Stop cannot resurrect the camera.
  const requestRef = useRef(0);

  const update = useCallback((next) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const release = useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    setTorchState({ supported: false, on: false });
    stream?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
  }, [videoRef]);

  const snapshot = useCallback(() => {
    const video = videoRef.current;
    const canvas = stillRef?.current;
    if (!video || !canvas || !video.videoWidth) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
  }, [stillRef, videoRef]);

  const fail = useCallback(
    (kind) => {
      release();
      setFacing(null);
      setError(describeCameraError(kind));
      update('error');
    },
    [release, update],
  );

  const start = useCallback(async () => {
    if (statusRef.current === 'starting' || streamRef.current) return;

    const request = ++requestRef.current;
    if (stillRef?.current) stillRef.current.width = 0; // drop the previous session's last frame
    setError(null);
    update('starting');

    if (!window.isSecureContext) return fail('insecure');
    if (!navigator.mediaDevices?.getUserMedia) return fail('unsupported');

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(REAR_CAMERA);
    } catch (err) {
      // Some desktop webcams reject the size hints; retry with any camera.
      if (err?.name !== 'OverconstrainedError') {
        if (request === requestRef.current) fail(classifyCameraError(err));
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia(ANY_CAMERA);
      } catch (retryErr) {
        if (request === requestRef.current) fail(classifyCameraError(retryErr));
        return;
      }
    }

    if (request !== requestRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    streamRef.current = stream;
    const [track] = stream.getVideoTracks();
    if (track) {
      // Fires when the OS or browser takes the camera away, not when we stop it.
      track.onended = () => {
        if (streamRef.current === stream) fail('ended');
      };
      setFacing(track.getSettings?.().facingMode ?? null);
    }

    const video = videoRef.current;
    if (video) {
      video.srcObject = stream;
      try {
        await video.play();
      } catch (err) {
        // AbortError means a newer srcObject replaced this one; anything else is real.
        if (err?.name !== 'AbortError' && request === requestRef.current) {
          fail('unknown');
          return;
        }
      }
    }

    if (request !== requestRef.current) return;
    // Capabilities are only reliable once the picture is flowing.
    const caps = track?.getCapabilities?.();
    setTorchState({ supported: Boolean(caps?.torch), on: false });
    update('live');
  }, [fail, stillRef, update, videoRef]);

  const setTorch = useCallback(async (on) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return false;
    try {
      await track.applyConstraints({ advanced: [{ torch: on }] });
      setTorchState((t) => ({ ...t, on }));
      return true;
    } catch {
      return false;
    }
  }, []);

  const pause = useCallback(() => {
    if (statusRef.current !== 'live') return false;
    videoRef.current?.pause();
    update('paused');
    return true;
  }, [update, videoRef]);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused' || !streamRef.current) return false;
    update('live');
    videoRef.current?.play().catch((err) => {
      if (err?.name !== 'AbortError') fail('unknown');
    });
    return true;
  }, [fail, update, videoRef]);

  const stop = useCallback(() => {
    requestRef.current += 1;
    snapshot();
    release();
    setFacing(null);
    setError(null);
    update('off');
  }, [release, snapshot, update]);

  useEffect(
    () => () => {
      requestRef.current += 1;
      release();
    },
    [release],
  );

  return { status, error, facing, torch, start, pause, resume, stop, setTorch };
}
