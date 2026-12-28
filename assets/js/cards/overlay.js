/**
 * @file The simple transparent overlay for on top of a photo.
 *
 * @typedef {object} OverlaySettings
 * @property {string[]} stats Ids of the stats to show.
 * @property {boolean} showsTitle Whether the title is shown.
 * @property {boolean} showsCalendar Whether the calendar is shown.
 * @property {string} textColor Colour of the numbers.
 * @property {string} accentColor Colour of the title and training days.
 */
import { bestStreak, CARD_HEIGHT, drawCalendar, movingDistance } from './layout.js';

const MAX_STATS = 7;
const ROW_HEIGHT = 160;
const TITLE_HEIGHT = 150;
const CALENDAR_HEIGHT = 200;
const CENTER = 540;
const MAX_VALUE_WIDTH = 860;
const VALUE_SIZE = 92;

/**
 * Collects every stat that can be shown on the overlay.
 * @param {object} context Card context without a painter.
 * @param {object} context.summary Training summary.
 * @param {object} context.text Language file.
 * @param {object} context.format Formatters.
 * @returns {{id: string, label: string, value: string}[]} Available stats.
 */
export function overlayStats({ summary, text, format }) {
  const labels = text.cards.overlay.stats;
  const streak = bestStreak(summary);
  const distance = movingDistance(summary);
  const isLifter = summary.vibe === 'lifter';
  const weekdayLabel = isLifter ? text.cards.overlay.gymWeekday : labels.weekday;
  const stats = [
    ['workouts', true, () => format.number(summary.sessionCount)],
    ['time', summary.seconds > 0, () => format.duration(summary.seconds)],
    ['volume', summary.volumeKg > 500, () => format.weight(Math.round(summary.volumeKg))],
    ['distance', distance >= 5, () => format.distance(distance)],
    ['climb', summary.elevationM > 100, () => format.elevation(summary.elevationM)],
    ['exercises', summary.exerciseCount > 3, () => format.number(summary.exerciseCount)],
    ['weekday', !summary.isUndated, () => text.weekdays[summary.favoriteWeekday]],
    ['streak', streak, () => text.cards.pass.streak[streak.unit](streak.count)],
    ['reps', summary.reps > 100, () => format.number(summary.reps)],
    ['personalBests', summary.personalBests > 1, () => format.number(summary.personalBests)],
    ['animal', true, () => text.cards.animal.animals[summary.animal].title],
  ];
  return stats
    .filter(([, isAvailable]) => isAvailable)
    .map(([id, , value]) => ({
      id,
      label: id === 'weekday' ? weekdayLabel : labels[id],
      value: value(),
    }));
}

/**
 * Picks a sensible first selection of stats.
 * @param {object} context Card context without a painter.
 * @returns {string[]} Stat ids.
 */
export function defaultOverlayStats(context) {
  const { summary } = context;
  const available = overlayStats(context).map(({ id }) => id);
  const liftsOften = (summary.categoryShare.strength ?? 0) > 0.3;
  const preferred = [
    'workouts',
    'time',
    available.includes('volume') && liftsOften ? 'volume' : 'distance',
    summary.exerciseCount > 9 ? 'exercises' : 'streak',
    'weekday',
  ];
  return preferred.filter((id) => available.includes(id));
}

/**
 * Draws the overlay without a background.
 * @param {import('./layout.js').CardContext} context Card context.
 * @param {OverlaySettings} settings Choices made by the visitor.
 */
export function drawOverlay(context, settings) {
  const { painter, summary, text } = context;
  const { textColor, accentColor } = settings;
  const showsCalendar = settings.showsCalendar && !summary.isUndated;
  const copy = text.cards.overlay;
  const rows = overlayStats(context)
    .filter(({ id }) => settings.stats.includes(id))
    .slice(0, MAX_STATS);
  const height =
    (settings.showsTitle ? TITLE_HEIGHT : 0) +
    rows.length * ROW_HEIGHT +
    (showsCalendar ? CALENDAR_HEIGHT : 0);
  let y = (CARD_HEIGHT - height) / 2;
  if (settings.showsTitle) {
    const title = summary.vibe === 'lifter' ? copy.gymTitle : copy.title;
    painter.headline(title(summary.period), {
      x: 190,
      y,
      width: 700,
      capHeight: 44,
      color: accentColor,
      align: 'center',
    });
    y += 130;
  }
  const centered = { x: CENTER, align: 'center', color: textColor };
  for (const { label, value } of rows) {
    const fit = Math.min(1, MAX_VALUE_WIDTH / painter.textWidth(value, VALUE_SIZE, 800));
    painter.paragraph(label, { ...centered, y, size: 36, weight: 500 });
    painter.paragraph(value, { ...centered, y: y + 44, size: VALUE_SIZE * fit, weight: 800 });
    y += ROW_HEIGHT;
  }
  if (showsCalendar) {
    drawCalendar(painter, summary, {
      x: 275,
      y: y + 24,
      width: 530,
      onColor: accentColor,
      offColor: `${textColor}66`,
      maxCell: 26,
      rowHeight: 17,
      isCentered: true,
    });
  }
}
