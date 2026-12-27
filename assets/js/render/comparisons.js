/**
 * @file Everyday objects that put lifted weight into perspective, about 120 units wide.
 *
 * @typedef {import('./painter.js').Painter} Painter
 * @typedef {import('./palettes.js').Palette} Palette
 */

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawWashingMachine(painter, colors) {
  painter.roundRect(-46, -56, 92, 112, 20, colors.tertiary);
  painter.circle(0, 10, 32, colors.background);
  painter.circle(0, 10, 21, colors.primary);
  painter.circle(24, -38, 6, colors.background);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawPiano(painter, colors) {
  for (const x of [-40, 0, 40]) {
    painter.capsule(x, 22, x, 48, 9, colors.tertiary);
  }
  painter.fill(
    'M-46 -20 V8 H46 V-6 C26 -10 32 -38 4 -40 C-20 -42 -44 -38 -46 -20 Z',
    colors.tertiary,
    12,
  );
  painter.roundRect(-56, 6, 112, 18, 9, colors.text);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawCar(painter, colors) {
  painter.fill('M-52 20 V2 L-34 -6 L-18 -30 H22 L36 -4 L52 2 V20 Z', colors.tertiary, 16);
  painter.fill('M-22 -8 L-12 -24 H0 V-8 Z M12 -24 H20 L28 -8 H12 Z', colors.background, 6);
  for (const x of [-30, 32]) {
    painter.circle(x, 28, 15, colors.text);
    painter.circle(x, 28, 6, colors.background);
  }
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawBus(painter, colors) {
  painter.roundRect(-60, -56, 120, 98, 20, colors.tertiary);
  for (const y of [-42, -8]) {
    for (let index = 0; index < 4; index++) {
      painter.roundRect(-49 + index * 25.5, y, 21, 21, 7, colors.background);
    }
  }
  painter.capsule(-54, 27, 54, 27, 7, colors.primary);
  painter.circle(-32, 44, 13, colors.text);
  painter.circle(32, 44, 13, colors.text);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawPlane(painter, colors) {
  painter.fill('M-50 -2 L-60 -30 H-52 L-32 -4 Z', colors.primary, 8);
  painter.capsule(-46, 2, 46, 2, 27, colors.tertiary);
  painter.fill('M0 6 L-22 40 H-12 L20 6 Z', colors.primary, 9);
  painter.circle(44, -1, 4, colors.background);
}

/** Objects from light to heavy with a rounded typical weight. */
export const COMPARISONS = [
  { id: 'washingMachine', weightKg: 70, draw: drawWashingMachine },
  { id: 'piano', weightKg: 480, draw: drawPiano },
  { id: 'car', weightKg: 1500, draw: drawCar },
  { id: 'bus', weightKg: 12500, draw: drawBus },
  { id: 'plane', weightKg: 42000, draw: drawPlane },
];

const COUNT_RANGE = { minimum: 4, maximum: 40 };

/**
 * Finds the heaviest object that gives a count people can picture.
 * @param {number} volumeKg Total weight lifted.
 * @returns {{id: string, count: number, draw: Function}|null} Comparison.
 */
export function compareWeight(volumeKg) {
  const counted = COMPARISONS.map((item) => ({
    ...item,
    count: Math.round(volumeKg / item.weightKg),
  }));
  const fitting = counted.filter(
    ({ count }) => count >= COUNT_RANGE.minimum && count <= COUNT_RANGE.maximum,
  );
  const heaviest = counted.at(-1);
  return fitting.at(-1) ?? (heaviest.count > COUNT_RANGE.maximum ? heaviest : null);
}
