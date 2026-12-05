/**
 * Turns getUserMedia failures into plain-language messages that say
 * what happened and what to do next.
 */
const MESSAGES = {
  denied: {
    title: 'Camera access is blocked',
    body: 'Drishti needs the camera to see what is ahead. Allow camera access for this site in your browser settings, then try again.',
  },
  notFound: {
    title: 'No camera found',
    body: 'This device has no camera Drishti can use. Open Drishti on a phone with a rear camera.',
  },
  busy: {
    title: 'Camera is in use',
    body: 'Another app is using the camera. Close it, then try again.',
  },
  insecure: {
    title: 'Secure connection needed',
    body: 'Browsers only open the camera on secure pages. Open Drishti from an https:// address.',
  },
  unsupported: {
    title: 'Camera not supported',
    body: 'This browser cannot open the camera. Use a recent version of Chrome or Safari.',
  },
  ended: {
    title: 'Camera stopped',
    body: 'The camera was turned off or disconnected. Start again to continue.',
  },
  unknown: {
    title: 'Camera did not start',
    body: 'The camera could not be opened. Try again.',
  },
};

export function classifyCameraError(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'notFound';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'busy';
    default:
      return 'unknown';
  }
}

export function describeCameraError(kind) {
  return { kind, ...(MESSAGES[kind] ?? MESSAGES.unknown) };
}
