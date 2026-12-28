/**
 * @file Shared layout values and parts that appear on several cards.
 *
 * @typedef {object} CardContext
 * @property {import('../render/painter.js').Painter} painter Painter at the current moment.
 * @property {object} summary Training summary of the chosen period.
 * @property {object} text Language file.
 * @property {object} format Formatters from createFormatter.
 * @property {string} visitorName Name typed by the visitor, may be empty.
 *
 * @typedef {object} Card
 * @property {string} id Card id, also the key in the language file.
 * @property {string|((summary: object) => string)} palette Default palette id.
 * @property {(summary: object) => boolean} [isAvailable] Whether the data supports this card.
 * @property {(context: CardContext) => void} draw Draws the card.
 * @property {(context: CardContext) => string} describe Spoken summary.
 */
import { sumBy } from '../stats/collections.js';
import { dayNumber, daysBetween, weekdayIndex } from '../stats/calendar.js';
import { spring } from '../render/motion.js';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;
export const LEFT = 80;
export const TOP = 250;
export const CONTENT_WIDTH = 920;
export const CONTENT_BOTTOM = 1690;

const MOVING_CATEGORIES = ['run', 'ride', 'walk', 'hike', 'row', 'swim', 'winter'];
const MONTH_LABEL_WIDTH = 58;
const YEAR_LABEL_WIDTH = 120;
const MAX_DAYS_IN_MONTH_ROWS = 400;

/**
 * Adds up the distance of activities in which distance is the point.
 * @param {object} summary Training summary.
 * @returns {number} Distance in kilometres.
 */
export function movingDistance(summary) {
  return sumBy(MOVING_CATEGORIES, (category) => summary.distanceByCategory[category]);
}

/**
 * Picks the most impressive streak.
 * @param {object} summary Training summary.
 * @returns {{count: number, unit: 'days'|'weeks'}|null} Streak, or null when there is none.
 */
export function bestStreak({ dayStreak, weekStreak, isUndated }) {
  if (isUndated) {
    return null;
  }
  if (dayStreak >= 5 && dayStreak >= weekStreak) {
    return { count: dayStreak, unit: 'days' };
  }
  if (weekStreak >= 3) {
    return { count: weekStreak, unit: 'weeks' };
  }
  return dayStreak >= 3 ? { count: dayStreak, unit: 'days' } : null;
}

/**
 * Splits "The plank" into a lead that ends in "the" and the title "Plank".
 * @param {string} lead Sentence above the title.
 * @param {string} title Title, may start with an article.
 * @returns {{lead: string, title: string}} Lead and title.
 */
export function moveArticle(lead, title) {
  if (!title.startsWith('The ')) {
    return { lead, title };
  }
  const bare = title.slice(4);
  return { lead: `${lead} the`, title: bare.charAt(0).toUpperCase() + bare.slice(1) };
}

/**
 * Draws one row per month with a dot per day.
 * @param {import('../render/painter.js').Painter} painter Painter.
 * @param {Date[]} days Days to draw.
 * @param {object} options Placement and colours.
 */
function drawMonthRows(painter, days, options) {
  const { x, y, width, isTrained, onColor, offColor, delay, monthNames, rowHeight } = options;
  const rows = [];
  for (const day of days) {
    if (!rows.length || rows.at(-1)[0].getMonth() !== day.getMonth()) {
      rows.push([]);
    }
    rows.at(-1).push(day);
  }
  const labelWidth = monthNames ? MONTH_LABEL_WIDTH : 0;
  const cell = (width - labelWidth) / 31;
  const height = rowHeight ?? Math.max(cell, Math.min(62, 500 / rows.length));
  rows.forEach((row, rowIndex) => {
    if (monthNames) {
      painter.paragraph(monthNames[row[0].getMonth()].charAt(0), {
        x,
        y: y + (rowIndex + 0.5) * height - 16,
        size: 30,
        weight: 700,
      });
    }
    for (const day of row) {
      const column = day.getDate() - 1;
      const start = delay + ((rowIndex * 31 + column) / 372) * 1.2;
      const radius = cell * (isTrained(day) ? 0.46 : 0.17) * painter.springIn(start, 0.5);
      const color = isTrained(day) ? onColor : offColor;
      const centerX = x + labelWidth + cell * (column + 0.5);
      painter.circle(centerX, y + height * (rowIndex + 0.5), radius, color);
    }
  });
}

/**
 * Draws one row per year with a dot per month. Busier months get larger dots.
 * @param {import('../render/painter.js').Painter} painter Painter.
 * @param {Date[]} days Days to draw.
 * @param {object} options Placement and colours.
 */
function drawYearRows(painter, days, options) {
  const { x, y, width, isTrained, onColor, offColor, delay, monthNames, rowHeight } = options;
  const firstYear = days[0].getFullYear();
  const yearCount = days.at(-1).getFullYear() - firstYear + 1;
  const counts = Array.from({ length: yearCount }, () => Array(12).fill(0));
  for (const day of days.filter(isTrained)) {
    counts[day.getFullYear() - firstYear][day.getMonth()]++;
  }
  const busiest = Math.max(...counts.flat());
  const labelWidth = monthNames ? YEAR_LABEL_WIDTH : 0;
  const cell = (width - labelWidth) / 12;
  const height = Math.min(cell, (rowHeight ? rowHeight * 12 : 520) / yearCount);
  counts.forEach((months, rowIndex) => {
    const centerY = y + height * (rowIndex + 0.5);
    if (monthNames) {
      const size = Math.min(38, height * 0.8);
      const label = String(firstYear + rowIndex);
      painter.paragraph(label, { x, y: centerY - size / 2, size, weight: 700 });
    }
    months.forEach((count, month) => {
      const start = delay + (rowIndex / yearCount + month / 12) * 0.6;
      const size = count ? 0.2 + 0.26 * Math.sqrt(count / busiest) : 0.09;
      const radius = height * size * painter.springIn(start, 0.5);
      const centerX = x + labelWidth + cell * (month + 0.5);
      painter.circle(centerX, centerY, radius, count ? onColor : offColor);
    });
  });
}

/**
 * Draws a week-based grid with a weight plate per training day.
 * @param {import('../render/painter.js').Painter} painter Painter.
 * @param {Date[]} days Days to draw.
 * @param {object} options Placement and colours.
 */
function drawWeekGrid(painter, days, options) {
  const { x, y, width, isTrained, onColor, offColor, delay, maxCell, isCentered } = options;
  const columns = days.length > 40 ? 14 : 7;
  const cell = Math.min(width / columns, maxCell);
  const left = x + (isCentered ? (width - cell * columns) / 2 : 0);
  days.forEach((day, index) => {
    const position = index + weekdayIndex(days[0]);
    const centerX = left + cell * ((position % columns) + 0.5);
    const centerY = y + cell * (Math.floor(position / columns) + 0.5);
    const scale = painter.springIn(delay + index / days.length, 0.5);
    if (isTrained(day)) {
      painter.plate(centerX, centerY, cell * 0.45 * scale, onColor, offColor);
    } else {
      painter.circle(centerX, centerY, cell * 0.14 * scale, offColor);
    }
  });
}

/**
 * Draws the training days of a period.
 * @param {import('../render/painter.js').Painter} painter Painter.
 * @param {object} summary Training summary.
 * @param {object} options Placement and colours.
 * @param {number} options.x Left edge.
 * @param {number} options.y Top edge.
 * @param {number} options.width Available width.
 * @param {string} options.onColor Colour of training days.
 * @param {string} options.offColor Colour of other days.
 * @param {number} [options.delay] Start of the animation.
 * @param {string[]|null} [options.monthNames] Month names for labels.
 * @param {number} [options.maxCell] Largest cell size for short periods.
 * @param {number} [options.rowHeight] Fixed row height for long periods.
 * @param {boolean} [options.isCentered] Whether short periods are centred.
 */
export function drawCalendar(painter, summary, options) {
  const { from, to } = summary.period;
  const days = daysBetween(from, to);
  const settings = {
    delay: -10,
    monthNames: null,
    maxCell: 92,
    isCentered: false,
    ...options,
    isTrained: (day) => summary.trainingDays.has(dayNumber(day)),
  };
  if (days.length > MAX_DAYS_IN_MONTH_ROWS) {
    drawYearRows(painter, days, settings);
  } else if (days.length > 100) {
    drawMonthRows(painter, days, settings);
  } else {
    drawWeekGrid(painter, days, settings);
  }
}

/**
 * Places items in as few columns as needed to fit the available height.
 * @param {number} count Number of items.
 * @param {number} height Available height.
 * @param {number} rowRatio Row height relative to the column width.
 * @param {number} [minimumColumns] Fewest columns.
 * @returns {{columns: number, cell: number}} Grid.
 */
export function fitGrid(count, height, rowRatio, minimumColumns = 1) {
  let columns = minimumColumns;
  while (Math.ceil(count / columns) * (CONTENT_WIDTH / columns) * rowRatio > height) {
    columns++;
  }
  return { columns, cell: CONTENT_WIDTH / columns };
}

/**
 * Returns a springy value for an item in a staggered list.
 * @param {number} time Current time.
 * @param {number} delay Start of the item.
 * @param {number} duration Duration of the item.
 * @returns {number} Progress.
 */
export function stagger(time, delay, duration) {
  return spring((time - delay) / duration);
}
