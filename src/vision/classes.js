/**
 * The objects Drishti announces: the navigation-relevant subset of the 80 COCO
 * classes the detector knows. Everything else (cups, phones, books…) is ignored.
 *
 * kind     decides how urgent an object is (see engine.js)
 * height   typical real-world height in metres, used to estimate distance
 * counter  Nepali counting word: जना for people, वटा for things
 *
 * The detector cannot see walls, stairs, doors, kerbs or potholes: they are not
 * COCO classes. That needs depth sensing or a vision-language model.
 */
export const CLASSES = {
  person: { ne: 'मान्छे', roman: 'maanchhe', en: 'person', enPlural: 'people', kind: 'person', height: 1.65, people: true },

  bicycle: { ne: 'साइकल', roman: 'saaikal', en: 'bicycle', kind: 'vehicle', height: 1.0 },
  motorcycle: { ne: 'मोटरसाइकल', roman: 'motarsaaikal', en: 'motorbike', kind: 'vehicle', height: 1.15 },
  car: { ne: 'गाडी', roman: 'gaadi', en: 'car', kind: 'vehicle', height: 1.5 },
  bus: { ne: 'बस', roman: 'bas', en: 'bus', enPlural: 'buses', kind: 'vehicle', height: 3.0 },
  truck: { ne: 'ट्रक', roman: 'trak', en: 'truck', kind: 'vehicle', height: 3.0 },
  train: { ne: 'रेल', roman: 'rel', en: 'train', kind: 'vehicle', height: 3.5 },

  dog: { ne: 'कुकुर', roman: 'kukur', en: 'dog', kind: 'animal', height: 0.55 },
  cow: { ne: 'गाई', roman: 'gaai', en: 'cow', kind: 'animal', height: 1.4 },
  cat: { ne: 'बिरालो', roman: 'biraalo', en: 'cat', kind: 'animal', height: 0.25 },
  horse: { ne: 'घोडा', roman: 'ghodaa', en: 'horse', kind: 'animal', height: 1.6 },
  sheep: { ne: 'भेडा', roman: 'bhedaa', en: 'sheep', enPlural: 'sheep', kind: 'animal', height: 0.8 },
  elephant: { ne: 'हात्ती', roman: 'haatti', en: 'elephant', kind: 'animal', height: 2.8 },
  bear: { ne: 'भालु', roman: 'bhaalu', en: 'bear', kind: 'animal', height: 1.2 },

  chair: { ne: 'कुर्सी', roman: 'kursi', en: 'chair', kind: 'obstacle', height: 0.9 },
  bench: { ne: 'बेन्च', roman: 'bench', en: 'bench', enPlural: 'benches', kind: 'obstacle', height: 0.85 },
  couch: { ne: 'सोफा', roman: 'sofaa', en: 'sofa', kind: 'obstacle', height: 0.85 },
  'dining table': { ne: 'टेबल', roman: 'tebal', en: 'table', kind: 'obstacle', height: 0.75 },
  bed: { ne: 'खाट', roman: 'khaat', en: 'bed', kind: 'obstacle', height: 0.6 },
  'potted plant': { ne: 'गमला', roman: 'gamalaa', en: 'plant pot', kind: 'obstacle', height: 0.7 },
  'fire hydrant': { ne: 'पानीको धारा', roman: 'paaniko dhaaraa', en: 'hydrant', kind: 'obstacle', height: 0.75 },
  suitcase: { ne: 'सुटकेस', roman: 'sutkes', en: 'suitcase', kind: 'obstacle', height: 0.65 },
  umbrella: { ne: 'छाता', roman: 'chhaataa', en: 'umbrella', kind: 'obstacle', height: 0.9 },
  toilet: { ne: 'शौचालय', roman: 'shauchaalaya', en: 'toilet', kind: 'obstacle', height: 0.75 },
  refrigerator: { ne: 'फ्रिज', roman: 'phrij', en: 'fridge', kind: 'obstacle', height: 1.7 },

  'traffic light': { ne: 'ट्राफिक बत्ती', roman: 'traaphik batti', en: 'traffic light', kind: 'sign', height: 0.9 },
  'stop sign': { ne: 'रोक्ने चिन्ह', roman: 'rokne chinha', en: 'stop sign', kind: 'sign', height: 0.75 },
};

export const DETECTABLE = Object.keys(CLASSES);

/** Labels the detector sometimes swaps for the same physical object. */
const SAME_THING = [['car', 'truck', 'bus'], ['bicycle', 'motorcycle'], ['chair', 'couch', 'bench']];

export function sameThing(a, b) {
  return a === b || SAME_THING.some((group) => group.includes(a) && group.includes(b));
}
