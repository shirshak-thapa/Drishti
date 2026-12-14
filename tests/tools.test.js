import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, nameColours } from '../src/tools/colour.js';
import {
  batteryMessage,
  colourMessage,
  emergencyMessage,
  locationText,
  lowBatteryMessage,
  smsLink,
  telLink,
  timeMessage,
} from '../src/tools/phrases.js';
import { lowBatteryDue } from '../src/hooks/useBattery.js';

/** A patch of pixels: [[r, g, b, share], …] over 100 pixels. */
function patch(...colours) {
  const out = [];
  for (const [r, g, b, n] of colours) for (let i = 0; i < n; i += 1) out.push(r, g, b, 255);
  return new Uint8ClampedArray(out);
}

test('colour: pixels get everyday names', () => {
  const name = (r, g, b) => classify(r, g, b).name;
  assert.equal(name(220, 30, 40), 'red');
  assert.equal(name(240, 140, 20), 'orange');
  assert.equal(name(120, 70, 30), 'brown');
  assert.equal(name(240, 220, 40), 'yellow');
  assert.equal(name(40, 160, 60), 'green');
  assert.equal(name(70, 190, 230), 'sky');
  assert.equal(name(30, 60, 200), 'blue');
  assert.equal(name(120, 40, 170), 'purple');
  assert.equal(name(240, 150, 190), 'pink');
  assert.equal(name(10, 10, 12), 'black');
  assert.equal(name(245, 245, 240), 'white');
  assert.equal(name(128, 128, 130), 'grey');
});

test('colour: the main colour, a second one only when it covers enough, and shades', () => {
  assert.deepEqual(
    nameColours(patch([30, 60, 200, 100])).colours.map((c) => c.name),
    ['blue'],
  );
  const shirt = nameColours(patch([30, 60, 200, 60], [245, 245, 240, 40]));
  assert.deepEqual(shirt.colours.map((c) => c.name), ['blue', 'white']);
  assert.equal(colourMessage(shirt).en.text, 'Blue and white.');
  assert.equal(colourMessage(shirt).ne.text, 'निलो र सेतो रङ छ।');

  // A few stray pixels are not a second colour.
  assert.equal(nameColours(patch([30, 60, 200, 85], [220, 30, 40, 15])).colours.length, 1);

  const navy = nameColours(patch([15, 25, 90, 100]));
  assert.equal(colourMessage(navy).en.text, 'Dark blue.');
  assert.equal(colourMessage(navy).ne.roman, 'Gaadhaa nilo rang chha.');

  const dark = nameColours(patch([8, 8, 10, 100]));
  assert.equal(dark.dark, true);
  assert.equal(colourMessage(dark).en.text, 'Too dark to tell the colour. Turn on the torch.');
});

test('time: Nepali parts of the day, with the date', () => {
  const evening = timeMessage(new Date(2026, 11, 14, 17, 20));
  assert.equal(evening.ne.text, 'अहिले बेलुका ५ बजेर २० मिनेट गयो। आज सोमबार, डिसेम्बर १४।');
  assert.equal(evening.ne.roman, 'Ahile belukaa 5 bajera 20 minet gayo. Aaja sombaar, disembar 14.');
  assert.equal(evening.en.text, "It's 5:20 in the evening. Today is Monday, 14 December.");

  assert.equal(timeMessage(new Date(2026, 0, 1, 8, 0)).ne.text, 'अहिले बिहान ८ बज्यो। आज बिहीबार, जनवरी १।');
  assert.match(timeMessage(new Date(2026, 0, 1, 12, 0)).en.text, /^It's 12 noon\./);
  assert.match(timeMessage(new Date(2026, 0, 1, 0, 0)).en.text, /^It's midnight\./);
  assert.match(timeMessage(new Date(2026, 0, 1, 23, 5)).en.text, /^It's 11:05 at night\./);
});

test('battery: level, charging, and warnings once at 20% and 10%', () => {
  assert.equal(batteryMessage({ supported: true, level: 0.64, charging: false }).en.text, 'Battery 64 percent.');
  assert.equal(batteryMessage({ supported: true, level: 0.5, charging: true }).ne.text, 'ब्याट्री ५० प्रतिशत छ, चार्ज हुँदैछ।');
  assert.equal(batteryMessage({ supported: false, level: null }).en.text, 'This browser does not share the battery level.');

  const warned = new Set();
  const at = (level, charging = false) => lowBatteryDue({ supported: true, level, charging }, warned);
  assert.equal(at(0.5), null);
  assert.equal(at(0.2), 0.2);
  warned.add(0.2);
  assert.equal(at(0.15), null); // already warned at 20%
  assert.equal(at(0.09), 0.1);
  assert.equal(at(0.05, true), null); // charging: no warning
  assert.equal(lowBatteryMessage(0.2).en.text, 'Battery down to 20 percent. The camera uses a lot of power.');
  assert.equal(lowBatteryMessage(0.08).en.text, 'Battery down to 8 percent. Charge it soon.');
});

test('emergency: what is said, the message sent, and the links', () => {
  assert.match(emergencyMessage({ name: '', phone: '' }).en.text, /call the police and an ambulance/);
  const aama = emergencyMessage({ name: 'Aama', phone: '9841000000' });
  assert.equal(aama.en.text, 'Emergency. The first button sends where you are to Aama. The second calls Aama.');
  assert.match(aama.ne.text, /Aamaलाई फोन गर्छ/);

  const text = locationText({ latitude: 27.7172453, longitude: 85.3239605, accuracy: 12.4 });
  assert.match(text, /I need help\. I am here \(within about 12 m\):/);
  assert.match(text, /https:\/\/maps\.google\.com\/\?q=27\.71725,85\.32396$/);
  assert.match(text, /^मलाई सहयोग चाहियो/);

  assert.equal(smsLink('+977 984-1000000', 'Hi there'), 'sms:+9779841000000?body=Hi%20there');
  assert.equal(smsLink('', 'x'), 'sms:?body=x');
  assert.equal(telLink('100'), 'tel:100');
  assert.equal(telLink('98 41-000 000'), 'tel:9841000000');
});
