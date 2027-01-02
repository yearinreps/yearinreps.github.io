/**
 * @file Cards about when and how regularly someone trains.
 */
import { easeOut, FULL_TURN } from '../render/motion.js';
import { CREAM, textAccent } from '../render/palettes.js';
import { daypartOf } from '../stats/summary.js';
import { drawBigNumber } from './numberCards.js';
import {
  bestStreak,
  CONTENT_BOTTOM,
  CONTENT_WIDTH,
  fitGrid,
  LEFT,
  stagger,
  TOP,
} from './layout.js';

const MAX_MONTH_PLATES = 60;

/** @type {import('./layout.js').Card} */
export const weekdayCard = {
  id: 'weekday',
  palette: 'butter',
  isAvailable: ({ sessionCount, isUndated }) => sessionCount >= 5 && !isUndated,
  draw({ painter, summary, text, format }) {
    const { palette } = painter;
    const { weekdays, favoriteWeekday, hasWeekdayTie } = summary;
    const copy = text.cards.weekday;
    const mostSessions = Math.max(...weekdays);
    let y = TOP;
    text.weekdays.forEach((day, index) => {
      const color = index === favoriteWeekday ? textAccent(palette, 'primary') : palette.text;
      const width = 230 + (CONTENT_WIDTH - 330) * (weekdays[index] / mostSessions);
      const delay = 0.1 + index * 0.07;
      painter.headline(day, { x: LEFT, y, width, capHeight: 108, color, delay });
      painter.paragraph(format.number(weekdays[index]), {
        x: LEFT + width + 24,
        y: y + 20,
        size: 54,
        weight: 700,
        color,
        delay: delay + 0.4,
      });
      y += 176;
    });
    const line = hasWeekdayTie
      ? copy.tie
      : copy.favorite(weekdays[favoriteWeekday], text.weekdays[favoriteWeekday]);
    painter.paragraph(line, { x: LEFT, y: y + 40, size: 54, delay: 0.9 });
  },
  describe: ({ summary, text }) => {
    const day = text.weekdays[summary.favoriteWeekday];
    const count = summary.weekdays[summary.favoriteWeekday];
    return `${day}. ${text.cards.weekday.favorite(count, day)}`;
  },
};

/**
 * Draws a sun for daytime or a moon for the evening.
 * @param {import('../render/painter.js').Painter} painter Painter.
 * @param {boolean} isMoon Whether to draw the moon.
 */
function drawSunOrMoon(painter, isMoon) {
  const radius = 160 * painter.springIn(0.2, 0.8);
  painter.circle(0, 0, radius, isMoon ? CREAM : painter.palette.primary);
  if (isMoon) {
    painter.circle(88, -74, 28, '#E6D3C0');
    painter.circle(-104, 60, 20, '#E6D3C0');
    painter.circle(34, 118, 15, '#E6D3C0');
  }
  painter.eyes(0, -14, 58, 0.8);
  painter.smile(0, 44, 38);
}

/** @type {import('./layout.js').Card} */
export const clockCard = {
  id: 'clock',
  palette: 'night',
  isAvailable: ({ hours, sessionCount }) => Boolean(hours) && sessionCount >= 5,
  draw({ painter, summary, text }) {
    const { palette } = painter;
    const { hours, daypart } = summary;
    const copy = text.cards.clock.dayparts[daypart];
    const titleBottom = painter.headlineOnTwoLines(copy.title, {
      x: LEFT,
      y: TOP,
      width: CONTENT_WIDTH,
      capHeight: 150,
      color: textAccent(palette, 'primary'),
      delay: 0.05,
    });
    painter.paragraph(copy.line, {
      x: LEFT,
      y: titleBottom + 40,
      size: 48,
      weight: 500,
      delay: 0.5,
    });
    const busiest = Math.max(...hours);
    const directionOf = (hour) => {
      const angle = (hour / 24) * FULL_TURN + Math.PI / 2;
      return [Math.cos(angle), Math.sin(angle)];
    };
    painter.group({ x: 540, y: 1236 }, () => {
      hours.forEach((count, hour) => {
        const reveal = stagger(painter.time, 0.4 + hour * 0.025, 0.7);
        const [x, y] = directionOf(hour);
        const end = 205 + (16 + 96 * Math.sqrt(count / busiest)) * reveal;
        const color = daypartOf(hour) === daypart ? palette.secondary : palette.detail;
        if (reveal > 0) {
          painter.capsule(x * 205, y * 205, x * end, y * end, 38, color);
        }
      });
      drawSunOrMoon(painter, ['evening', 'night'].includes(daypart));
      for (const hour of [0, 6, 12, 18]) {
        const [x, y] = directionOf(hour);
        const label = `${String(hour).padStart(2, '0')}:00`;
        const position = { x: x * 412, y: y * 422 - 20 };
        painter.paragraph(label, { ...position, size: 34, align: 'center', delay: 0.9 });
      }
    });
  },
  describe: ({ summary, text }) => {
    const { title, line } = text.cards.clock.dayparts[summary.daypart];
    return `${title}. ${line}`;
  },
};

/**
 * Describes the busiest month.
 * @param {import('./layout.js').CardContext} context Card context.
 * @returns {string} Sentence.
 */
function busiestMonthLine({ summary, text }) {
  const { line, combinedLine } = text.cards.month;
  return (summary.combinesYears ? combinedLine : line)(summary.bestMonth.count);
}

/** @type {import('./layout.js').Card} */
export const monthCard = {
  id: 'month',
  palette: 'plate',
  isAvailable: ({ months, bestMonth, isUndated }) =>
    months.length >= 3 && bestMonth.count >= 3 && !isUndated,
  draw({ painter, summary, text }) {
    const { palette } = painter;
    const { months, bestMonth } = summary;
    const titleHeight = painter.headline(text.months[bestMonth.month], {
      x: LEFT,
      y: TOP,
      width: CONTENT_WIDTH,
      capHeight: 210,
      delay: 0.05,
    });
    const line = busiestMonthLine({ summary, text });
    painter.paragraph(line, { x: LEFT, y: TOP + titleHeight + 44, size: 50, delay: 0.5 });

    const base = 1610;
    const column = CONTENT_WIDTH / months.length;
    const workoutsPerPlate = Math.ceil(bestMonth.count / MAX_MONTH_PLATES);
    const plateHeight = Math.min(34, (800 * workoutsPerPlate) / bestMonth.count);
    const plateWidth = Math.min(column * 0.86, 170);
    months.forEach((entry, index) => {
      const center = LEFT + column * (index + 0.5);
      for (let plate = 0; plate < entry.count / workoutsPerPlate; plate++) {
        const drop = easeOut((painter.time - 0.35 - index * 0.04 - plate * 0.025) / 0.28);
        const stripe = plate % 2 ? palette.primary : palette.detail;
        const color = entry === bestMonth ? stripe : palette.tertiary;
        const y = base - (plate + 1) * plateHeight - (1 - drop) * 260;
        if (drop > 0) {
          const left = center - plateWidth / 2;
          painter.roundRect(left, y, plateWidth, plateHeight * 0.82, plateHeight * 0.4, color);
        }
      }
      painter.roundRect(center - plateWidth / 2, base + 6, plateWidth, 8, 4, palette.text);
      const label = text.months[entry.month].slice(0, months.length > 6 ? 1 : 3);
      painter.paragraph(label, { x: center, y: base + 30, size: 38, weight: 700, align: 'center' });
    });
  },
  describe: ({ summary, text }) =>
    `${text.months[summary.bestMonth.month]}. ${busiestMonthLine({ summary, text })}`,
};

/** @type {import('./layout.js').Card} */
export const streakCard = {
  id: 'streak',
  palette: 'bubblegum',
  isAvailable: (summary) => bestStreak(summary) !== null,
  draw({ painter, summary, text, format }) {
    const { palette } = painter;
    const { count, unit } = bestStreak(summary);
    const copy = text.cards.streak;
    const lineY = drawBigNumber(painter, format.number(count), copy.unit[unit](count), {
      valueHeight: 380,
      unitHeight: 104,
      unitColor: textAccent(palette, 'secondary'),
    });
    const top =
      painter.paragraph(copy.line[unit], { x: LEFT, y: lineY, size: 50, delay: 0.6 }) + 60;
    const shown = Math.min(count, 70);
    const { columns, cell } = fitGrid(shown, CONTENT_BOTTOM - top, 1, 3);
    const positionOf = (index) => {
      const row = Math.floor(index / columns);
      const column = row % 2 ? columns - 1 - (index % columns) : index % columns;
      return [LEFT + cell * (column + 0.5), top + cell * (row + 0.5)];
    };
    const visible = easeOut(painter.progress(0.5, 1.6)) * shown;
    for (let index = 1; index < visible; index++) {
      painter.capsule(...positionOf(index - 1), ...positionOf(index), cell * 0.16, palette.text);
    }
    for (let index = 0; index < visible; index++) {
      const alternating = index % 2 ? palette.tertiary : palette.secondary;
      const color = index === shown - 1 ? palette.primary : alternating;
      const radius = cell * 0.4 * stagger(visible, index, 2.5);
      painter.plate(...positionOf(index), radius, color, palette.background);
    }
  },
  describe: ({ summary, text }) => {
    const { count, unit } = bestStreak(summary);
    return `${count} ${text.cards.streak.unit[unit](count)}.`;
  },
};
