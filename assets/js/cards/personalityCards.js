/**
 * @file Playful cards: type, exercise, spirit animal and the training pass.
 */
import { drawAnimal } from '../render/animals.js';
import { EQUIPMENT } from '../render/equipment.js';
import { clamp } from '../render/motion.js';
import { CREAM, INK, paletteById, readableOn } from '../render/palettes.js';
import { dayNumber } from '../stats/calendar.js';
import { combinedShare } from '../stats/personality.js';
import { bestStreak, CONTENT_WIDTH, LEFT, moveArticle, movingDistance, TOP } from './layout.js';

const RUNNERS = ['distance', 'sprinter', 'cruiser'];
const RIDERS = ['climber', 'longHauler', 'spinner'];
const REFORMER_PARTS = ['redSpring', 'carriage', 'footbar'];
const SPORT_KIT = [
  'paceClock',
  'summitFlag',
  'topStep',
  'heavyBag',
  'matchBall',
  'yogaBlock',
  'foamRoller',
];
const VIOLET_KINDS = [
  ...RUNNERS,
  'chalk',
  'paceClock',
  'latBar',
  'cableRope',
  'tinyPlate',
  'matchBall',
];
const RUNNER_SPEED = { sprinter: 1.5, cruiser: 0.75, distance: 1 };
const EQUIPMENT_BY_KIND = {
  pin: 'weightStack',
};
const EQUIPMENT_BY_EXERCISE = {
  longRun: 'road',
  intervals: 'road',
  hillClimb: 'bicycle',
  tumbleTurn: 'waves',
  lastFloor: 'stairs',
  hundred: 'hundred',
  downwardDog: 'downwardDog',
  farmersCarry: 'kettlebell',
  getUp: 'kettlebell',
  deadlift: 'barbell',
  hipThrust: 'barbell',
  squat: 'barbell',
  pullUp: 'pullUp',
  benchPress: 'benchPress',
  overheadPress: 'barbell',
  bicepCurl: 'dumbbell',
  plank: 'plank',
};
const SMALL_EQUIPMENT = ['kettlebell', 'dumbbell'];
const LIFTED_EXERCISES = ['deadlift', 'hipThrust', 'squat', 'overheadPress', 'bicepCurl'];
const PALETTE_BY_ANIMAL = {
  goat: 'pool',
  hare: 'bubblegum',
  flamingo: 'pool',
  octopus: 'butter',
  goose: 'violet',
  frog: 'violet',
  gorilla: 'butter',
  bear: 'plate',
  rooster: 'butter',
  owl: 'night',
  tortoise: 'plate',
  cat: 'violet',
  axolotl: 'pool',
};
const MAX_BARCODE_DAYS = 770;
const PASS_LABEL_COLOR = '#6B5878';
const DRAWING_HEIGHT = 820;
const MIN_STAIR_SECONDS = 7200;

/**
 * Draws a lead, a large title, an illustration and a closing line.
 * @param {import('../render/painter.js').Painter} painter Painter.
 * @param {object} content Content.
 * @param {string} content.lead Sentence above the title.
 * @param {string} content.title Title, may start with an article.
 * @param {string} content.line Closing line.
 * @param {(scale: number) => void} content.illustrate Draws around the origin.
 */
function drawPortrait(painter, { lead, title, line, illustrate }) {
  const moved = moveArticle(lead, title);
  const leadBottom = painter.paragraph(moved.lead, { x: LEFT, y: TOP, size: 56 }) + 40;
  const titleBottom = painter.headlineOnTwoLines(moved.title, {
    x: LEFT,
    y: leadBottom,
    width: CONTENT_WIDTH,
    capHeight: moved.title.includes(' ') ? 178 : 226,
    delay: 0.3,
  });
  const top = titleBottom + 40;
  const bottom = 1446;
  const fit = clamp((bottom - top) / DRAWING_HEIGHT, 0.5, 1.08);
  const reveal = painter.springIn(0.5, 1);
  painter.group({ x: 540, y: (top + bottom) / 2, scale: fit * reveal }, () => {
    illustrate();
  });
  painter.paragraph(line, { x: LEFT, y: 1486, size: 52, delay: 0.9 });
}

/**
 * Collects the wording and illustration for a kind.
 * @param {import('./layout.js').CardContext} context Card context.
 * @returns {{lead: string, title: string, line: string, equipment: string, options: object}} Parts.
 */
function describeKind({ summary, text, format }) {
  const { kind } = summary;
  const copy = text.cards.kind;
  const { title, line } = copy.kinds[kind];
  const averageOf = (category) =>
    format.distance(
      (summary.distanceByCategory[category] ?? 0) / (summary.countByCategory[category] || 1),
    );
  if (RUNNERS.includes(kind)) {
    const options = { speed: RUNNER_SPEED[kind] };
    return {
      lead: copy.lead.run,
      title,
      line: line(averageOf('run')),
      equipment: 'runner',
      options,
    };
  }
  if (RIDERS.includes(kind)) {
    const options = { tilt: kind === 'climber' ? -0.2 : 0 };
    return {
      lead: copy.lead.ride,
      title,
      line: line(averageOf('ride')),
      equipment: 'rider',
      options,
    };
  }
  if (REFORMER_PARTS.includes(kind)) {
    const options = { highlight: kind };
    return { lead: copy.lead.studio, title, line: line(), equipment: 'reformer', options };
  }
  const isGymKit = !SPORT_KIT.includes(kind);
  return {
    lead: isGymKit ? copy.lead.gym : copy.lead.other,
    title,
    line: line(),
    equipment: EQUIPMENT_BY_KIND[kind] ?? kind,
    options: {},
  };
}

/** @type {import('./layout.js').Card} */
export const kindCard = {
  id: 'kind',
  palette: ({ kind }) => {
    if (REFORMER_PARTS.includes(kind)) {
      return 'bubblegum';
    }
    return VIOLET_KINDS.includes(kind) ? 'violet' : 'plate';
  },
  isAvailable: ({ kind }) => kind !== null,
  draw(context) {
    const { painter } = context;
    const { equipment, options, ...copy } = describeKind(context);
    drawPortrait(painter, {
      ...copy,
      illustrate: () => EQUIPMENT[equipment](painter, painter.palette, options),
    });
  },
  describe: (context) => {
    const { lead, title, line } = describeKind(context);
    return `${lead}: ${title}. ${line}`;
  },
};

/** @type {import('./layout.js').Card} */
export const exerciseCard = {
  id: 'exercise',
  palette: 'lime',
  draw({ painter, summary, text }) {
    const { exercise } = summary;
    const copy = text.cards.exercise;
    const equipment = EQUIPMENT_BY_EXERCISE[exercise];
    const isLifted = LIFTED_EXERCISES.includes(exercise);
    const hop = isLifted ? Math.max(0, Math.sin(painter.time * 2.2)) * -70 : 0;
    const scale = SMALL_EQUIPMENT.includes(equipment) ? 1.8 : 0.98;
    drawPortrait(painter, {
      lead: copy.lead,
      ...copy.exercises[exercise],
      illustrate: () =>
        painter.group({ y: hop, scale }, () => EQUIPMENT[equipment](painter, painter.palette)),
    });
  },
  describe: ({ summary, text }) => {
    const { lead, exercises } = text.cards.exercise;
    const { title, line } = exercises[summary.exercise];
    return `${lead} ${title}. ${line}`;
  },
};

/**
 * Collects the wording for the spirit animal.
 * @param {import('./layout.js').CardContext} context Card context.
 * @returns {{title: string, line: string}} Name and explanation.
 */
function describeAnimal({ summary, text, format }) {
  const { distanceByCategory, muscleShare, secondsByCategory } = summary;
  const stairSeconds = secondsByCategory?.stairs ?? 0;
  const { title, line } = text.cards.animal.animals[summary.animal];
  return {
    title,
    line: line({
      runDistance: format.distance(distanceByCategory.run ?? 0),
      rideDistance: format.distance(distanceByCategory.ride ?? 0),
      exerciseCount: summary.exerciseCount,
      stairHours: stairSeconds >= MIN_STAIR_SECONDS ? Math.round(stairSeconds / 3600) : 0,
      lowerBodyPercent: format.percent(combinedShare(muscleShare, ['legs', 'glutes'])),
      upperBodyPercent: format.percent(
        combinedShare(muscleShare, ['back', 'chest', 'shoulders', 'arms']),
      ),
      weekPercent: summary.isUndated ? '' : format.percent(summary.weekRate),
      perWeek: format.number(summary.sessionsPerWeek, 1),
    }),
  };
}

/** @type {import('./layout.js').Card} */
export const animalCard = {
  id: 'animal',
  palette: ({ animal }) => PALETTE_BY_ANIMAL[animal],
  draw(context) {
    const { painter, summary, text } = context;
    const { title, line } = describeAnimal(context);
    painter.paragraph(text.cards.animal.lead, { x: LEFT, y: TOP, size: 56 });
    drawAnimal(painter, summary.animal, {
      x: 540,
      y: 868,
      size: 960,
      reveal: painter.springIn(0.25, 1.1),
    });
    const titleHeight = painter.headline(title, {
      x: LEFT,
      y: 1396,
      width: CONTENT_WIDTH,
      capHeight: 124,
      delay: 0.8,
    });
    painter.paragraph(line, { x: LEFT, y: 1396 + titleHeight + 36, size: 48, delay: 1.1 });
  },
  describe: (context) => {
    const { title, line } = describeAnimal(context);
    return `${context.text.cards.animal.lead}: ${title}. ${line}`;
  },
};

/**
 * Collects up to six facts for the training pass.
 * @param {import('./layout.js').CardContext} context Card context.
 * @returns {[string, string][]} Labels and values.
 */
function passRows({ summary, text, format }) {
  const { rows, streak: streakText } = text.cards.pass;
  const streak = bestStreak(summary);
  const distance = movingDistance(summary);
  const facts = [
    [true, rows.workouts, format.number(summary.sessionCount)],
    [summary.seconds > 0, rows.time, format.duration(summary.seconds)],
    [summary.volumeKg > 2000, rows.volume, format.weight(Math.round(summary.volumeKg))],
    [distance >= 20, rows.distance, format.distance(distance)],
    [streak, rows.streak, streak && streakText[streak.unit](streak.count)],
    [summary.isUndated, rows.perWeek, format.number(summary.sessionsPerWeek, 1)],
    [!summary.isUndated, rows.weekday, text.weekdays[summary.favoriteWeekday]],
    [summary.exerciseCount > 5, rows.exercises, format.number(summary.exerciseCount)],
    [
      !summary.isUndated && summary.months.length >= 3,
      rows.month,
      text.months[summary.bestMonth.month],
    ],
  ];
  return facts
    .filter(([isRelevant]) => isRelevant)
    .map(([, label, value]) => [label, value])
    .slice(0, 6);
}

/**
 * Draws a barcode in which every bar is a day, a week or several weeks, depending on the period.
 * @param {import('../render/painter.js').Painter} painter Painter.
 * @param {object} summary Training summary.
 */
function drawBarcode(painter, { period, sessions }) {
  const firstDay = dayNumber(period.from);
  const dayCount = dayNumber(period.to) - firstDay;
  const daysPerBar = dayCount > 100 ? 7 * Math.ceil(dayCount / MAX_BARCODE_DAYS) : 1;
  const counts = Array(Math.ceil(dayCount / daysPerBar)).fill(0);
  for (const { start } of sessions) {
    counts[Math.floor((dayNumber(start) - firstDay) / daysPerBar)]++;
  }
  const busiest = Math.max(...counts);
  const barWidth = 820 / counts.length;
  counts.forEach((count, index) => {
    const width = Math.max(barWidth * 0.1, (barWidth * 0.8 * count) / busiest);
    painter.context.fillStyle = INK;
    painter.context.fillRect(-410 + index * barWidth, 1310, width, 94);
  });
}

/**
 * Picks animal colours that stand out from the coloured band of the pass.
 * @param {import('../render/palettes.js').Palette} palette Card palette.
 * @returns {{coat: string, accent: string, band: string}} Colours.
 */
function passAnimalColors(palette) {
  const { primary: yellow } = paletteById('plate');
  const { primary: red } = paletteById('pool');
  return {
    coat: palette.primary === red ? yellow : red,
    accent: '#FF9ACD',
    band: '#5A3CF0',
  };
}

/** @type {import('./layout.js').Card} */
export const passCard = {
  id: 'pass',
  palette: 'night',
  draw(context) {
    const { painter, summary, text, visitorName } = context;
    const { palette, time } = painter;
    const copy = text.cards.pass;
    const swing = painter.isStill || time <= 1 ? 0 : Math.sin(time * 1.3) * 0.012;
    const drop = (1 - painter.springIn(0.05, 0.9)) * 1500;
    painter.group({ x: 540, y: 200, rotation: swing }, () => {
      painter.capsule(0, -220, 0, 80, 34, palette.secondary);
      painter.group({ y: drop }, () => {
        painter.roundRect(-460, 50, 920, 1440, 72, CREAM);
        painter.roundRect(-90, 88, 180, 32, 16, palette.background);
        const bandColor = readableOn(palette.primary);
        painter.clipped('M-460 160 H460 V640 H-460 Z', () => {
          painter.roundRect(-460, 160, 920, 480, 0, palette.primary);
          drawAnimal(painter, summary.animal, {
            x: 236,
            y: 408,
            size: 400,
            colors: passAnimalColors(palette),
          });
        });
        const header = { x: -410, size: 44, color: bandColor };
        painter.paragraph(copy.title, { ...header, y: 206, weight: 700 });
        painter.paragraph(text.periodName(summary.period), { ...header, y: 262, weight: 500 });
        if (visitorName) {
          const box = { x: -410, y: 380, width: 390, capHeight: 84, color: bandColor };
          painter.headline(visitorName, box);
        }
        painter.paragraph(text.cards.animal.animals[summary.animal].title, {
          ...header,
          y: visitorName ? 500 : 430,
          size: 54,
          weight: 800,
          maxWidth: 370,
          lineHeight: 1.05,
        });
        const label = { size: 34, weight: 500, color: PASS_LABEL_COLOR };
        const value = { color: INK };
        passRows(context).forEach(([name, fact], index) => {
          const x = -410 + (index % 2) * 425;
          const y = 690 + Math.floor(index / 2) * 146;
          painter.paragraph(name, { ...label, x, y });
          painter.headline(fact, { ...value, x, y: y + 50, width: 385, capHeight: 50 });
        });
        painter.paragraph(copy.isBasically, { ...label, x: -410, y: 1136 });
        const { title } = text.cards.exercise.exercises[summary.exercise];
        painter.headline(title, { ...value, x: -410, y: 1186, width: 810, capHeight: 58 });
        drawBarcode(painter, summary);
        painter.paragraph(copy.barcode, { ...label, x: -410, y: 1420, size: 30 });
      });
    });
  },
  describe: ({ summary, text, format }) => {
    const { sessionCount, seconds } = summary;
    const workouts = `${format.number(sessionCount)} ${text.cards.workouts.unit(sessionCount)}`;
    return `${text.cards.pass.title}. ${workouts}, ${format.duration(seconds)}.`;
  },
};
