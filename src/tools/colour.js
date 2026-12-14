/**
 * Colour of what is in the middle of the picture, named on the phone: no
 * internet, nothing uploaded. For clothes, fruit, packets and wires.
 *
 * The phone camera balances colours for the light it is in, so under a yellow
 * bulb white can look cream: the answer is a guide, said as such.
 */

export const COLOURS = {
  red: { ne: 'रातो', roman: 'raato', en: 'red' },
  orange: { ne: 'सुन्तला', roman: 'suntalaa', en: 'orange' },
  yellow: { ne: 'पहेँलो', roman: 'pahenlo', en: 'yellow' },
  green: { ne: 'हरियो', roman: 'hariyo', en: 'green' },
  sky: { ne: 'आकाशे', roman: 'aakaashe', en: 'sky blue' },
  blue: { ne: 'निलो', roman: 'nilo', en: 'blue' },
  purple: { ne: 'बैजनी', roman: 'baijani', en: 'purple' },
  pink: { ne: 'गुलाबी', roman: 'gulaabi', en: 'pink' },
  brown: { ne: 'खैरो', roman: 'khairo', en: 'brown' },
  black: { ne: 'कालो', roman: 'kaalo', en: 'black' },
  grey: { ne: 'खरानी', roman: 'kharaani', en: 'grey' },
  white: { ne: 'सेतो', roman: 'seto', en: 'white' },
};

export const SHADES = {
  dark: { ne: 'गाढा', roman: 'gaadhaa', en: 'dark' },
  light: { ne: 'हल्का', roman: 'halkaa', en: 'light' },
};

// A second colour is named only when it covers this much of the middle.
const SECOND_SHARE = 0.25;
// Darker than this on average, and no colour can be told.
const TOO_DARK = 0.09;

/** One pixel's colour name, with its value (brightness) and saturation, all 0–1. */
export function classify(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const v = max / 255;
  const c = (max - min) / 255;
  const s = max === 0 ? 0 : c / v;

  if (v < 0.16) return { name: 'black', v, s };
  if (s < 0.18 || c < 0.07) {
    if (v > 0.8) return { name: 'white', v, s };
    if (v < 0.28) return { name: 'black', v, s };
    return { name: 'grey', v, s };
  }

  let h;
  if (max === r) h = ((g - b) / (max - min)) % 6;
  else if (max === g) h = (b - r) / (max - min) + 2;
  else h = (r - g) / (max - min) + 4;
  h = (h * 60 + 360) % 360;

  let name;
  if (h < 12 || h >= 345) name = s < 0.45 && v > 0.75 ? 'pink' : 'red';
  else if (h < 40) name = v < 0.62 ? 'brown' : 'orange';
  else if (h < 68) name = v < 0.45 ? 'brown' : 'yellow';
  else if (h < 165) name = 'green';
  else if (h < 200) name = 'sky';
  else if (h < 255) name = 'blue';
  else if (h < 290) name = 'purple';
  else name = v < 0.45 ? 'purple' : 'pink';
  return { name, v, s };
}

function shadeOf(name, v, s) {
  if (name === 'black' || name === 'white' || name === 'brown') return null;
  if (name === 'grey') return v < 0.42 ? 'dark' : v > 0.68 ? 'light' : null;
  if (v < 0.42) return 'dark';
  if (s < 0.42 && v > 0.78) return 'light';
  return null;
}

/**
 * The main colours in a patch of RGBA pixels, most first.
 * @returns { dark: true } when too dark to tell, else { colours: [{ name, shade, share }] }
 */
export function nameColours(rgba) {
  const groups = new Map();
  let total = 0;
  let brightness = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const { name, v, s } = classify(rgba[i], rgba[i + 1], rgba[i + 2]);
    const g = groups.get(name) ?? { name, count: 0, v: 0, s: 0 };
    g.count += 1;
    g.v += v;
    g.s += s;
    groups.set(name, g);
    brightness += v;
    total += 1;
  }
  if (!total) return { colours: [] };
  if (brightness / total < TOO_DARK) return { dark: true, colours: [] };

  const ranked = [...groups.values()].sort((a, b) => b.count - a.count);
  const colours = ranked
    .filter((g, i) => i === 0 || (i === 1 && g.count / total >= SECOND_SHARE))
    .map((g) => ({ name: g.name, shade: shadeOf(g.name, g.v / g.count, g.s / g.count), share: g.count / total }));
  return { colours };
}

let canvas = null;

/** The middle half of the camera picture, as 40 × 40 RGBA pixels. */
export function sampleMiddle(video) {
  const w = video?.videoWidth;
  const h = video?.videoHeight;
  if (!w || !h) return null;
  canvas ??= document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 40;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, w * 0.25, h * 0.25, w * 0.5, h * 0.5, 0, 0, 40, 40);
  return ctx.getImageData(0, 0, 40, 40).data;
}
