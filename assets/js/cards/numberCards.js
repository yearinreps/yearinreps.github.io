/**
 * @file Cards about amounts: workouts, time, weight, distance and climbing.
 */
import { compareWeight } from '../render/comparisons.js';
import { drawAnimal } from '../render/animals.js';
import { easeOut, FULL_TURN } from '../render/motion.js';
import { CREAM, INK, textAccent } from '../render/palettes.js';
import {
  CARD_WIDTH,
  CONTENT_BOTTOM,
  CONTENT_WIDTH,
  drawCalendar,
  fitGrid,
  LEFT,
  movingDistance,
  stagger,
  TOP,
} from './layout.js';

const LONG_TITLE = 26;
const FEWEST_TALLY_COLUMNS = 7;
const ROAD_START = 1580;
const ROAD_END = 1010;
const EIFFEL_TOWER_M = 330;
const EVEREST_M = 8849;
const TRIPS = [
  { from: 'Amsterdam', to: 'Utrecht', km: 35 },
  { from: 'London', to: 'Brighton', km: 76 },
  { from: 'Amsterdam', to: 'Brussels', km: 173 },
  { from: 'Paris', to: 'London', km: 344 },
  { from: 'Amsterdam', to: 'Paris', km: 430 },
  { from: 'Berlin', to: 'Vienna', km: 524 },
  { from: 'Amsterdam', to: 'Copenhagen', km: 620 },
  { from: 'Paris', to: 'Rome', km: 1105 },
  { from: 'Amsterdam', to: 'Barcelona', km: 1240 },
  { from: 'London', to: 'Lisbon', km: 1585 },
  { from: 'Berlin', to: 'Lisbon', km: 2310 },
  { from: 'London', to: 'Istanbul', km: 2500 },
  { from: 'Lisbon', to: 'Helsinki', km: 3360 },
  { from: 'New York', to: 'Los Angeles', km: 3940 },
  { from: 'Amsterdam', to: 'New York', km: 5860 },
  { from: 'London', to: 'Tokyo', km: 9560 },
  { from: 'Amsterdam', to: 'Sydney', km: 16640 },
];

/**
 * Draws a large number with its unit underneath.
 * @param {import('../render/painter.js').Painter} painter Painter.
 * @param {string} value Formatted number.
 * @param {string} unit Unit.
 * @param {{valueHeight: number, unitHeight: number, unitColor: string}} style Sizes and colour.
 * @returns {number} Y position below the unit.
 */
export function drawBigNumber(painter, value, unit, { valueHeight, unitHeight, unitColor }) {
  const box = { x: LEFT, width: CONTENT_WIDTH };
  const valueBottom =
    TOP + painter.headline(value, { ...box, y: TOP, capHeight: valueHeight, delay: 0.05 }) + 56;
  const unitBox = { ...box, y: valueBottom, capHeight: unitHeight, color: unitColor, delay: 0.22 };
  return valueBottom + painter.headline(unit, unitBox) + 42;
}

/**
 * Describes how many workouts the recap covers.
 * @param {import('./layout.js').CardContext} context Card context.
 * @returns {string} Sentence.
 */
function openingTotal({ summary, text, format }) {
  const { period, sessionCount: count } = summary;
  const copy = text.cards.opening;
  return period.isAllTime
    ? copy.since(
        count,
        format.number(count),
        text.months[period.from.getMonth()],
        period.from.getFullYear(),
      )
    : copy.total(count, format.number(count));
}

/** @type {import('./layout.js').Card} */
export const openingCard = {
  id: 'opening',
  palette: 'night',
  draw(context) {
    const { painter, summary, text, visitorName } = context;
    const { palette } = painter;
    const { period } = summary;
    const copy = text.cards.opening;
    const year = String(period.year ?? '');
    const lines = period.year ? [year.slice(0, 2), year.slice(2)] : copy.rollingTitle(period);
    const capHeight = period.year ? 450 : 360;
    const gap = period.year ? 48 : 110;
    let y = TOP;
    lines.forEach((line, index) => {
      const color = textAccent(palette, index ? 'secondary' : 'primary');
      const box = { x: LEFT, y, width: CONTENT_WIDTH, capHeight, color };
      y += painter.headline(line, { ...box, delay: 0.05 + index * 0.17 }) + gap;
    });
    const periodTitle = period.year ? copy.vibes[summary.vibe] : copy.rolling;
    const personalTitle = period.year ? copy.personal : copy.personalRolling;
    const title = visitorName ? personalTitle(visitorName) : periodTitle;
    const size = title.length > LONG_TITLE ? 58 : 80;
    const titleStyle = { size, weight: 800, lineHeight: 1.05, maxWidth: 520, delay: 0.7 };
    y = painter.paragraph(title, { x: LEFT, y: 1330, ...titleStyle }) + 24;
    painter.paragraph(openingTotal(context), {
      x: LEFT,
      y,
      size: 46,
      weight: 500,
      maxWidth: 500,
      delay: 0.95,
    });
    drawAnimal(painter, summary.animal, {
      x: 806,
      y: 1490,
      size: 400,
      reveal: painter.springIn(0.9, 0.9),
    });
  },
  describe: (recap) => `${recap.text.periodName(recap.summary.period)}. ${openingTotal(recap)}`,
};

/**
 * Draws one weight plate per workout, for recaps without dates.
 * @param {import('../render/painter.js').Painter} painter Painter.
 * @param {number} count Number of workouts.
 * @param {number} top Top edge.
 * @param {string} centerColor Colour of the hole in a plate.
 */
function drawTally(painter, count, top, centerColor) {
  const { columns, cell } = fitGrid(count, CONTENT_BOTTOM - top, 1, FEWEST_TALLY_COLUMNS);
  for (let index = 0; index < count; index++) {
    const x = LEFT + cell * ((index % columns) + 0.5);
    const y = top + cell * (Math.floor(index / columns) + 0.5);
    const scale = painter.springIn(0.6 + (index / count) * 1.2, 0.5);
    painter.plate(x, y, cell * 0.43 * scale, painter.palette.primary, centerColor);
  }
}

/** @type {import('./layout.js').Card} */
export const workoutsCard = {
  id: 'workouts',
  palette: 'lime',
  draw({ painter, summary, text, format }) {
    const { palette } = painter;
    const copy = text.cards.workouts;
    const count = painter.countUp(summary.sessionCount, 0.1, 1);
    const lineY = drawBigNumber(painter, format.number(count), copy.unit(summary.sessionCount), {
      valueHeight: 400,
      unitHeight: 130,
      unitColor: textAccent(palette, 'primary'),
    });
    const extra = summary.sessionCount - summary.previousCount;
    let line = copy.perWeek(format.number(summary.sessionsPerWeek, 1));
    if (summary.sessionCount < 8 || summary.sessionsPerWeek < 1) {
      line = copy.few;
    } else if (!summary.isUndated && summary.previousCount >= 5 && extra > 0) {
      line = copy.growth(extra);
    }
    const bottom = painter.paragraph(line, { x: LEFT, y: lineY, size: 50, delay: 0.6 }) + 50;
    const top = Math.max(bottom, 1010);
    if (summary.isUndated) {
      drawTally(painter, summary.sessionCount, top, palette.background);
      return;
    }
    drawCalendar(painter, summary, {
      x: LEFT,
      y: top,
      width: CONTENT_WIDTH,
      onColor: palette.primary,
      offColor: palette.id === 'lime' ? '#95C41C' : palette.soft,
      delay: 0.6,
      monthNames: text.months,
      maxCell: 110,
    });
  },
  describe: ({ summary, text, format }) =>
    `${format.number(summary.sessionCount)} ${text.cards.workouts.unit(summary.sessionCount)}.`,
};

/**
 * Draws a wall clock whose hands spin into place.
 * @param {import('../render/painter.js').Painter} painter Painter.
 */
function drawWallClock(painter) {
  const { palette, time } = painter;
  const radius = 390 * painter.springIn(0.1, 1.1);
  painter.group({ x: 640, y: 1300 }, () => {
    painter.circle(0, 0, radius, palette.primary);
    painter.ring(0, 0, radius * 0.8, 20, palette.background);
    for (let hour = 0; hour < 12; hour++) {
      const angle = (hour * FULL_TURN) / 12;
      const [x, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      painter.capsule(x * 0.67, y * 0.67, x * 0.72, y * 0.72, 18, INK);
    }
    const minute = -1.9 + easeOut(painter.progress(0.3, 1.8)) * FULL_TURN * 2 + time * 0.12;
    const hour = minute / 12 - 1;
    const drawHand = (angle, length, width, color) =>
      painter.capsule(0, 0, Math.cos(angle) * length, Math.sin(angle) * length, width, color);
    drawHand(minute, radius * 0.58, 30, INK);
    drawHand(hour, radius * 0.36, 40, palette.secondary);
    painter.circle(0, 0, 46, INK);
    painter.circle(0, 0, 16, palette.primary);
  });
}

/** @type {import('./layout.js').Card} */
export const timeCard = {
  id: 'time',
  palette: 'violet',
  isAvailable: ({ seconds, timedCount, sessionCount }) =>
    seconds > 7200 && timedCount >= sessionCount * 0.5,
  draw({ painter, summary, text, format }) {
    const copy = text.cards.time;
    const hours = Math.round(summary.seconds / 3600);
    const days = Math.floor(hours / 24);
    drawWallClock(painter);
    const count = format.number(painter.countUp(hours, 0.1, 1.2));
    const y = drawBigNumber(painter, count, copy.unit(hours), {
      valueHeight: 330,
      unitHeight: 120,
      unitColor: textAccent(painter.palette, 'secondary'),
    });
    let line = hours >= 6 ? copy.films(Math.round(hours / 2)) : copy.short;
    if (days) {
      line = copy.days(days, hours % 24);
    }
    painter.paragraph(line, { x: LEFT, y, size: 48, maxWidth: 880, delay: 0.6 });
  },
  describe: ({ summary, text }) => {
    const hours = Math.round(summary.seconds / 3600);
    return `${hours} ${text.cards.time.unit(hours)}.`;
  },
};

/** @type {import('./layout.js').Card} */
export const volumeCard = {
  id: 'volume',
  palette: 'bubblegum',
  isAvailable: ({ volumeKg }) => volumeKg >= 2000,
  draw({ painter, summary, text, format }) {
    const copy = text.cards.volume;
    const value = Math.round(format.weightValue(summary.volumeKg));
    const count = format.number(painter.countUp(value, 0.1, 1.4));
    const lineY = drawBigNumber(painter, count, copy.unit[format.units.weight], {
      valueHeight: 260,
      unitHeight: 104,
      unitColor: textAccent(painter.palette, 'secondary'),
    });
    const comparison = compareWeight(summary.volumeKg);
    if (!comparison) {
      return;
    }
    const line = copy.comparisons[comparison.id](format.number(comparison.count));
    const top = painter.paragraph(line, { x: LEFT, y: lineY, size: 52, delay: 0.6 }) + 60;
    const shown = Math.min(40, comparison.count);
    const { columns, cell } = fitGrid(shown, CONTENT_BOTTOM - top, 0.86);
    for (let index = 0; index < shown; index++) {
      const scale = stagger(painter.time, 0.7 + (index * 1.2) / shown, 0.45);
      const x = LEFT + cell * ((index % columns) + 0.5);
      const y = top + cell * 0.86 * (Math.floor(index / columns) + 0.5);
      const rotation = Math.sin(painter.time * 3 + index) * 0.03;
      if (scale > 0) {
        painter.group({ x, y, scale: (cell / 150) * scale, rotation }, () =>
          comparison.draw(painter, painter.palette),
        );
      }
    }
  },
  describe: ({ summary, text, format }) => {
    const comparison = compareWeight(summary.volumeKg);
    const line = comparison
      ? text.cards.volume.comparisons[comparison.id](format.number(comparison.count))
      : '';
    return `${format.weight(Math.round(summary.volumeKg))}. ${line}`;
  },
};

/**
 * Draws a winding road that grows towards the horizon.
 * @param {import('../render/painter.js').Painter} painter Painter.
 */
function drawWindingRoad(painter) {
  const { context, palette } = painter;
  const steps = 120;
  const visible = Math.max(2, Math.floor(steps * easeOut(painter.progress(0.3, 2))));
  const points = Array.from({ length: visible }, (_, index) => {
    const along = index / steps;
    const swing = Math.min(300, 60 + 1500 * along) * Math.min(1, along * 3.2) ** 1.5;
    return [560 + Math.sin(along * 9.4) * swing, ROAD_START - along * (ROAD_START - ROAD_END)];
  });
  const path = `M${points.map((point) => point.join(' ')).join(' L')}`;
  painter.stroke(path, palette.primary, 150);
  context.save();
  context.setLineDash([40, 54]);
  painter.stroke(path, palette.background, 14);
  context.restore();
  const [x, y] = points.at(-1);
  painter.plate(x, y, 96, palette.secondary, INK);
}

/** @type {import('./layout.js').Card} */
export const distanceCard = {
  id: 'distance',
  palette: 'violet',
  isAvailable: (summary) => movingDistance(summary) >= 20,
  draw({ painter, summary, text, format }) {
    const copy = text.cards.distance;
    const kilometres = movingDistance(summary);
    drawWindingRoad(painter);
    const value = painter.countUp(format.distanceValue(kilometres), 0.1, 1.4);
    const y = drawBigNumber(painter, format.number(value), copy.unit[format.units.distance], {
      valueHeight: 280,
      unitHeight: 96,
      unitColor: textAccent(painter.palette, 'secondary'),
    });
    const trip = TRIPS.filter(({ km }) => km <= kilometres).at(-1);
    if (trip) {
      const line = copy.trip(trip.from, trip.to, Math.floor(kilometres / trip.km));
      painter.paragraph(line, { x: LEFT, y, size: 50, delay: 0.7 });
    }
  },
  describe: ({ summary, format }) => `${format.distance(movingDistance(summary))}.`,
};

/**
 * Draws three mountains on one ground line, so that the text below them stays free.
 * @param {import('../render/painter.js').Painter} painter Painter.
 */
function drawMountains(painter) {
  painter.clipped(`M0 0 H${CARD_WIDTH} V${CONTENT_BOTTOM} H0 Z`, () =>
    painter.group({ y: 279, scaleY: 0.72 }, () => drawPeaks(painter)),
  );
}

/**
 * Draws the peaks themselves, rising one after the other.
 * @param {import('../render/painter.js').Painter} painter Painter.
 */
function drawPeaks(painter) {
  const { palette, time } = painter;
  const hidden = 1 - painter.springIn(0.3, 1.1);
  const rise = (speed, draw) => painter.group({ y: hidden * 800 * speed }, draw);
  rise(1, () => {
    painter.fill('M-60 1960 L310 1100 Q330 1060 350 1100 L720 1960 Z', palette.tertiary, 40);
    painter.fill(
      'M262 1212 L310 1100 Q330 1060 350 1100 L398 1212 L350 1170 L318 1220 Z',
      CREAM,
      24,
    );
  });
  rise(1.3, () => {
    if (time > 1.1) {
      const wave = Math.sin(time * 5) * 14;
      painter.capsule(800, 880, 800, 760, 16, INK);
      painter.fill(
        `M806 766 Q850 ${746 + wave} 904 ${776 - wave} V${828 - wave} Q850 ${800 + wave} 806 820 Z`,
        palette.secondary,
        14,
      );
    }
    painter.fill('M330 1960 L780 930 Q800 890 820 930 L1220 1960 Z', palette.primary, 40);
    painter.fill('M716 1076 L780 930 Q800 890 820 930 L878 1078 L822 1036 L776 1084 Z', CREAM, 26);
  });
  rise(1.7, () =>
    painter.fill('M-60 1960 L160 1570 Q180 1540 200 1570 L580 1960 Z', palette.secondary, 40),
  );
}

/** @type {import('./layout.js').Card} */
export const climbCard = {
  id: 'climb',
  palette: 'lime',
  isAvailable: ({ elevationM }) => elevationM >= EIFFEL_TOWER_M,
  draw({ painter, summary, text, format }) {
    const copy = text.cards.climb;
    const { elevationM } = summary;
    drawMountains(painter);
    const value = painter.countUp(format.elevationValue(elevationM), 0.1, 1.3);
    const valueBottom =
      TOP +
      painter.headline(format.number(value), {
        x: LEFT,
        y: TOP,
        width: CONTENT_WIDTH,
        capHeight: 240,
        delay: 0.05,
      }) +
      34;
    const unitHeight = painter.headline(copy.unit[format.units.distance], {
      x: LEFT,
      y: valueBottom,
      width: 760,
      capHeight: 84,
      color: textAccent(painter.palette, 'primary'),
      delay: 0.2,
    });
    const line =
      elevationM >= EVEREST_M
        ? copy.everest(format.number(elevationM / EVEREST_M, 1))
        : copy.eiffel(format.number(elevationM / EIFFEL_TOWER_M, 1));
    const y = valueBottom + unitHeight + 36;
    painter.paragraph(line, { x: LEFT, y, size: 48, maxWidth: 600, delay: 0.6 });
  },
  describe: ({ summary, format }) => `${format.elevation(summary.elevationM)}.`,
};
