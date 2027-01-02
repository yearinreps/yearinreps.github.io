/**
 * @file Cards about what someone trains: mix, exercises, gym corner, progress and records.
 */
import { EQUIPMENT } from '../render/equipment.js';
import { easeOut } from '../render/motion.js';
import { readableOn, textAccent } from '../render/palettes.js';
import { sumBy } from '../stats/collections.js';
import { CARD_WIDTH, CONTENT_BOTTOM, CONTENT_WIDTH, LEFT, TOP } from './layout.js';

const EQUIPMENT_BY_STATION = {
  cables: 'cableStation',
  smith: 'smithHook',
  barbell: 'barbell',
  dumbbells: 'dumbbell',
  kettlebells: 'kettlebell',
  machines: 'legPress',
  mat: 'matCorner',
  bar: 'pullUp',
};
const SMALL_EQUIPMENT = ['dumbbell', 'kettlebell'];
const RECORD_DISTANCES = ['run', 'ride', 'hike', 'swim', 'row'];
const MAX_RECORDS = 4;

/** @type {import('./layout.js').Card} */
export const mixCard = {
  id: 'mix',
  palette: 'pool',
  isAvailable: ({ mix }) => mix.filter(({ share }) => share >= 0.04).length >= 2,
  draw({ painter, summary, text, format }) {
    const { palette } = painter;
    const copy = text.cards.mix;
    const titleBottom = painter.headlineOnTwoLines(copy.title, {
      x: LEFT,
      y: TOP,
      width: CONTENT_WIDTH,
      capHeight: 130,
      delay: 0.05,
    });
    const line = summary.secondsByCategory ? copy.byTime : copy.byCount;
    painter.paragraph(line, { x: LEFT, y: titleBottom + 36, size: 48, weight: 500, delay: 0.5 });

    const plates = summary.mix.filter(({ share }) => share >= 0.03).slice(0, 6);
    const colors = [
      palette.primary,
      palette.secondary,
      palette.tertiary,
      palette.detail,
      palette.text,
      palette.soft,
    ];
    const top = 800;
    const totalHeight = 850;
    const gap = 14;
    const minimumHeight = 62;
    const center = 300;
    const flexible = totalHeight - gap * (plates.length - 1) - minimumHeight * plates.length;
    const totalShare = sumBy(plates, ({ share }) => share);
    painter.capsule(center, top - 60, center, top + totalHeight + 30, 30, palette.text);
    painter.roundRect(center - 90, top + totalHeight + 6, 180, 30, 15, palette.text);
    let y = top;
    plates.forEach(({ id, share }, index) => {
      const height = minimumHeight + (flexible * share) / totalShare;
      const drop = easeOut((painter.time - 0.4 - (plates.length - index) * 0.12) / 0.4);
      const width = 420 - index * 34;
      if (drop > 0) {
        const plateY = y - (1 - drop) * 900;
        const corner = Math.min(48, height / 2.2);
        painter.roundRect(center - width / 2, plateY, width, height, corner, colors[index]);
      }
      const size = Math.min(76, height * 0.7 + 10);
      const label = text.categories[id];
      const labelY = y + height / 2 - size * 0.62;
      const delay = 0.8 + index * 0.08;
      painter.paragraph(label, { x: 550, y: labelY, size, weight: 800, maxWidth: 520, delay });
      const labelEnd = 550 + painter.textWidth(label, size, 800) + 24;
      const fitsBeside = labelEnd + 16 + size * 1.6 < CARD_WIDTH - 70;
      painter.paragraph(`${format.percent(share)}%`, {
        x: fitsBeside ? labelEnd : 550,
        y: fitsBeside ? labelY : y + height / 2 + size * 0.42,
        size: fitsBeside ? size : Math.min(48, size),
        weight: 500,
        delay: delay + 0.1,
      });
      y += height + gap;
    });
  },
  describe: ({ summary, text, format }) =>
    summary.mix
      .slice(0, 5)
      .map(({ id, share }) => `${text.categories[id]} ${format.percent(share)}%`)
      .join(', '),
};

/** @type {import('./layout.js').Card} */
export const exercisesCard = {
  id: 'exercises',
  palette: 'night',
  isAvailable: ({ topExercises }) => topExercises.length >= 3,
  draw({ painter, summary, text, format }) {
    const { palette } = painter;
    const copy = text.cards.exercises;
    const exercises = summary.topExercises.slice(0, 5);
    const colors = [
      textAccent(palette, 'primary'),
      palette.text,
      textAccent(palette, 'secondary'),
      palette.text,
      textAccent(palette, 'tertiary'),
    ];
    const heights = [170, 118, 104, 96, 88];
    let y = painter.paragraph(copy.title, { x: LEFT, y: TOP, size: 60, weight: 700 }) + 44;
    const usedHeight = sumBy(heights.slice(0, exercises.length), (height) => height + 56);
    const spare = (CONTENT_BOTTOM - y - usedHeight) / exercises.length;
    const spacing = Math.min(96, Math.max(26, spare));
    exercises.forEach(({ name, setCount }, index) => {
      const delay = 0.1 + index * 0.13;
      const height = painter.headline(name, {
        x: LEFT,
        y,
        width: CONTENT_WIDTH,
        capHeight: heights[index],
        color: colors[index],
        delay,
      });
      painter.paragraph(copy.sets(setCount, format.number(setCount)), {
        x: LEFT,
        y: y + height + 22,
        size: 40,
        weight: 500,
        delay: delay + 0.5,
      });
      y += height + 62 + spacing;
    });
  },
  describe: ({ summary, text, format }) =>
    summary.topExercises
      .slice(0, 5)
      .map(({ name, setCount }) => {
        return `${name}, ${text.cards.exercises.sets(setCount, format.number(setCount))}`;
      })
      .join('. '),
};

/**
 * Draws the muscle groups as one segmented bar with a legend.
 * @param {import('./layout.js').CardContext} context Card context.
 */
function drawMuscleBar({ painter, summary, text, format }) {
  const { palette } = painter;
  const muscles = summary.muscles.slice(0, 5);
  const total = sumBy(muscles, ({ share }) => share);
  const colors = [
    palette.primary,
    palette.secondary,
    palette.tertiary,
    palette.detail,
    palette.text,
  ];
  const gap = 10;
  const available = CONTENT_WIDTH - gap * (muscles.length - 1);
  const reveal = easeOut(painter.progress(0.8, 0.8));
  const lineHeight = 62;
  let barX = LEFT;
  let labelX = LEFT;
  let labelY = 1586;
  muscles.forEach(({ id, share }, index) => {
    const width = (available * share) / total;
    painter.roundRect(barX, 1446, width * reveal, 104, 32, colors[index]);
    barX += width + gap;
    const label = `${text.muscles[id]} ${format.percent(share)}%`;
    const labelWidth = painter.textWidth(label, 40, 700) + 82;
    if (labelX + labelWidth > LEFT + CONTENT_WIDTH) {
      labelX = LEFT;
      labelY += lineHeight;
    }
    painter.circle(labelX + 15, labelY + 18, 15, colors[index]);
    painter.paragraph(label, { x: labelX + 42, y: labelY, size: 40, weight: 700, delay: 1 });
    labelX += labelWidth;
  });
}

const CORNER_LABEL_TOP = 1376;
const CORNER_DRAWING_HEIGHT = 860;

/** @type {import('./layout.js').Card} */
export const cornerCard = {
  id: 'corner',
  palette: 'pool',
  isAvailable: ({ liftSetCount, stations, muscles }) =>
    liftSetCount >= 30 && stations.length > 0 && muscles.length >= 2,
  draw(context) {
    const { painter, summary, text } = context;
    const station = summary.stations[0].id;
    const copy = text.cards.corner;
    const { title, line } = copy.stations[station];
    const titleBottom = painter.headlineOnTwoLines(title, {
      x: LEFT,
      y: TOP,
      width: CONTENT_WIDTH,
      capHeight: 140,
      delay: 0.05,
    });
    const lineStyle = { x: LEFT, y: titleBottom + 40, size: 48, weight: 500, delay: 0.5 };
    const lineBottom = painter.paragraph(line, lineStyle);
    const equipment = EQUIPMENT_BY_STATION[station];
    const reveal = painter.springIn(0.3, 0.9);
    const space = CORNER_LABEL_TOP - lineBottom;
    const fit = Math.min(1, space / CORNER_DRAWING_HEIGHT);
    const scale = (SMALL_EQUIPMENT.includes(equipment) ? 1.9 : 0.86) * fit * reveal;
    painter.group({ x: 540, y: lineBottom + space / 2, scale }, () =>
      EQUIPMENT[equipment](painter, painter.palette),
    );
    painter.paragraph(copy.whereSetsWent, {
      x: LEFT,
      y: CORNER_LABEL_TOP,
      size: 44,
      weight: 700,
      delay: 0.8,
    });
    drawMuscleBar(context);
  },
  describe: ({ summary, text, format }) => {
    const muscles = summary.muscles
      .slice(0, 5)
      .map(({ id, share }) => `${text.muscles[id]} ${format.percent(share)}%`);
    const { title } = text.cards.corner.stations[summary.stations[0].id];
    return `${title}. ${muscles.join(', ')}`;
  },
};

/**
 * Describes the progress of a summary in one line.
 * @param {import('./layout.js').CardContext} context Card context.
 * @returns {string} Sentence.
 */
function describeProgress({ summary, text, format }) {
  const { kind, exercise, growth } = summary.progress;
  const copy = text.cards.progress;
  const percent = format.percent(growth);
  return kind === 'lift' ? copy.lift(exercise, percent) : copy.distance(percent);
}

const LARGE_PLATE = { x: 630, y: 1310 };

/** @type {import('./layout.js').Card} */
export const progressCard = {
  id: 'progress',
  palette: 'plate',
  isAvailable: ({ progress }) => progress !== null,
  draw(context) {
    const { painter, summary, text, format } = context;
    const { palette } = painter;
    const copy = text.cards.progress;
    const { kind, from, to, growth } = summary.progress;
    const formatValue = kind === 'lift' ? format.weight : format.distance;
    const titleHeight = painter.headline(copy.title, {
      x: LEFT,
      y: TOP,
      width: CONTENT_WIDTH,
      capHeight: 220,
      delay: 0.05,
    });
    const lineY = TOP + titleHeight + 46;
    const lineStyle = { x: LEFT, y: lineY, size: 52, delay: 0.5 };
    const lineBottom = painter.paragraph(describeProgress(context), lineStyle);

    const large = 370;
    const small = Math.min(190, Math.max(140, large / Math.sqrt(1 + growth * 1.6)));
    const smallX = LEFT + small;
    const smallY = lineBottom + 48 + small;
    const largeScale = painter.springIn(0.9, 1);
    const smallScale = painter.springIn(0.4, 0.7);
    painter.circle(LARGE_PLATE.x, LARGE_PLATE.y, large * largeScale, palette.primary);
    painter.ring(LARGE_PLATE.x, LARGE_PLATE.y, large * 0.86 * largeScale, 16, palette.background);
    painter.circle(smallX, smallY, small * smallScale, palette.tertiary);
    painter.ring(smallX, smallY, small * 0.86 * smallScale, 10, palette.secondary);
    const fromColor = readableOn(palette.tertiary);
    painter.headline(formatValue(from), {
      x: smallX - small * 0.6,
      y: smallY - 26,
      width: small * 1.2,
      capHeight: 62,
      color: fromColor,
      align: 'center',
      delay: 0.6,
    });
    const label = { align: 'center', weight: 700 };
    const fromStyle = {
      ...label,
      x: smallX,
      y: smallY + 58,
      size: 38,
      color: fromColor,
      delay: 0.7,
    };
    painter.paragraph(copy.labels[kind].from, fromStyle);
    const toColor = readableOn(palette.primary);
    painter.headline(formatValue(to), {
      x: LARGE_PLATE.x - 265,
      y: LARGE_PLATE.y - 80,
      width: 530,
      capHeight: 132,
      color: toColor,
      align: 'center',
      delay: 1.1,
    });
    const toStyle = {
      ...label,
      x: LARGE_PLATE.x,
      y: LARGE_PLATE.y + 88,
      size: 54,
      color: toColor,
      delay: 1.2,
    };
    painter.paragraph(copy.labels[kind].to, toStyle);
  },
  describe: describeProgress,
};

/**
 * Collects the records worth showing.
 * @param {object} summary Training summary.
 * @param {object} text Language file.
 * @param {object} format Formatters.
 * @returns {{value: string, label: string}[]} At most four records.
 */
function collectRecords(summary, text, format) {
  const copy = text.cards.records;
  const records = [];
  const add = (isWorthy, value, label) => {
    if (isWorthy) {
      records.push({ value: value(), label: label() });
    }
  };
  const { heaviest, farthest, personalBests, biggestVolumeKg } = summary;
  add(
    heaviest && summary.liftSetCount > 20,
    () => format.weight(heaviest.weightKg),
    () => copy.heaviest(heaviest.exercise),
  );
  for (const category of RECORD_DISTANCES) {
    const record = farthest[category];
    add(
      record?.distanceKm > 0.4 && record.sessionCount >= 2,
      () => format.distance(record.distanceKm),
      () => copy.farthest[category],
    );
  }
  add(
    summary.fastestPaceSecondsPerKm,
    () => format.pace(summary.fastestPaceSecondsPerKm),
    () => copy.pace(format.units.distance),
  );
  add(
    personalBests >= 3,
    () => format.number(personalBests),
    () => copy.personalBests(personalBests),
  );
  add(
    summary.longestSeconds > 1800,
    () => format.duration(summary.longestSeconds),
    () => copy.longest,
  );
  add(
    summary.volumeKg > 5000,
    () => format.weight(Math.round(biggestVolumeKg)),
    () => copy.biggestDay,
  );
  add(
    summary.reps > 500,
    () => format.number(summary.reps),
    () => copy.reps,
  );
  return records.slice(0, MAX_RECORDS);
}

/**
 * Counts records without needing wording or units.
 * @param {object} summary Training summary.
 * @returns {number} Number of records.
 */
function countRecords(summary) {
  const distances = RECORD_DISTANCES.filter((category) => {
    const record = summary.farthest[category];
    return record?.distanceKm > 0.4 && record.sessionCount >= 2;
  });
  return [
    summary.heaviest && summary.liftSetCount > 20,
    ...distances,
    summary.fastestPaceSecondsPerKm,
    summary.personalBests >= 3,
    summary.longestSeconds > 1800,
    summary.volumeKg > 5000,
    summary.reps > 500,
  ].filter(Boolean).length;
}

const LABEL_SPACE = 66;

/** @type {import('./layout.js').Card} */
export const recordsCard = {
  id: 'records',
  palette: 'violet',
  isAvailable: (summary) => countRecords(summary) >= 3,
  draw({ painter, summary, text, format }) {
    const { context, palette } = painter;
    const records = collectRecords(summary, text, format);
    const colors = [palette.primary, palette.secondary, palette.tertiary, palette.text];
    const top = 440;
    const height = (CONTENT_BOTTOM - top) / records.length;
    painter.headline(text.cards.records.title, {
      x: LEFT,
      y: 260,
      width: CONTENT_WIDTH,
      capHeight: 96,
      delay: 0,
    });
    records.forEach(({ value, label }, index) => {
      const slide = easeOut((painter.time - 0.2 - index * 0.12) / 0.55);
      const y = top + index * height;
      const color = readableOn(colors[index]);
      context.fillStyle = colors[index];
      context.fillRect((index % 2 ? 1 : -1) * CARD_WIDTH * (1 - slide), y, CARD_WIDTH, height + 1);
      const size = { width: CONTENT_WIDTH, capHeight: Math.min(150, height * 0.42) };
      const valueHeight = painter.headlineHeight(value, size);
      const valueY = y + (height - valueHeight - LABEL_SPACE) / 2;
      const style = { ...size, color, delay: 0.45 + index * 0.12 };
      painter.headline(value, { ...style, x: LEFT, y: valueY });
      const labelY = valueY + valueHeight + 24;
      painter.paragraph(label, { x: LEFT, y: labelY, size: 44, color, delay: 0.7 + index * 0.12 });
    });
  },
  describe: ({ summary, text, format }) =>
    collectRecords(summary, text, format)
      .map(({ value, label }) => `${value} ${label}`)
      .join('. '),
};
