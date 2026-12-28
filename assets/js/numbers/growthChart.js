/**
 * @file The line chart with the growth of both totals. The page and the saved picture share it.
 */
import { formatDay, formatNumber } from './text.js';

export const LINES = [
  { kind: 'visitors', label: 'Visitors', color: '#5A3CF0' },
  { kind: 'recaps', label: 'Recaps', color: '#D9480F' },
];

const INK = '#1E0B38';
const MUTED = '#5C4B78';
const GRID = '#E4DFEE';
const SURFACE = '#FFFFFF';
const STEPS = [1, 2, 2.5, 5, 10];
const MOST_TICKS = 5;

/**
 * Picks round numbers for the vertical axis.
 * @param {number} highest Largest value.
 * @returns {number[]} Values from zero up.
 */
export function pickTicks(highest) {
  const rough = Math.max(highest, MOST_TICKS) / (MOST_TICKS - 1);
  const power = 10 ** Math.floor(Math.log10(rough));
  const wanted = STEPS.map((step) => step * power).find((step) => step >= rough);
  const step = Math.max(1, Math.ceil(wanted));
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step);
}

/**
 * Picks the days that get a label.
 * @param {number} count Number of points.
 * @returns {number[]} Indexes: the first, the last and the middle when there is room.
 */
function pickDays(count) {
  return count > 4 ? [0, Math.floor((count - 1) / 2), count - 1] : [0, count - 1];
}

/**
 * Works out where every value goes.
 * @param {object[]} growth Totals per day.
 * @param {{x: number, y: number, width: number, height: number}} box Space for the chart.
 * @param {number} size Font size.
 * @returns {object} Scales and the plot area.
 */
export function layOutChart(growth, { x, y, width, height }, size) {
  const ticks = pickTicks(
    Math.max(...growth.map(({ visitors, recaps }) => Math.max(visitors, recaps))),
  );
  const longest = formatNumber(ticks.at(-1)).length;
  const left = x + size * (0.62 * longest + 0.8);
  const right = x + width - size * 0.6;
  const top = y + size * 0.7;
  const bottom = y + height - size * 2;
  return {
    ticks,
    left,
    right,
    top,
    bottom,
    toX: (index) => left + (index / (growth.length - 1)) * (right - left),
    toY: (value) => bottom - (value / ticks.at(-1)) * (bottom - top),
  };
}

/**
 * Draws the chart.
 * @param {CanvasRenderingContext2D} context Context.
 * @param {object[]} growth Totals per day.
 * @param {{x: number, y: number, width: number, height: number}} box Space for the chart.
 * @param {number} size Font size.
 * @param {number|null} [selected] Index of the day under the mouse or finger.
 */
export function drawGrowth(context, growth, box, size, selected = null) {
  const { ticks, left, right, top, bottom, toX, toY } = layOutChart(growth, box, size);
  context.save();
  context.font = `500 ${size}px Gabarito`;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.textBaseline = 'middle';
  context.textAlign = 'right';
  context.lineWidth = size / 14;
  for (const tick of ticks) {
    context.strokeStyle = tick ? GRID : MUTED;
    context.beginPath();
    context.moveTo(left, toY(tick));
    context.lineTo(right, toY(tick));
    context.stroke();
    context.fillStyle = MUTED;
    context.fillText(formatNumber(tick), left - size * 0.6, toY(tick));
  }
  for (const index of pickDays(growth.length)) {
    const isLast = index === growth.length - 1;
    context.textAlign = isLast ? 'right' : 'center';
    context.textAlign = index ? context.textAlign : 'left';
    const label = formatDay(growth[index].day, { day: 'numeric', month: 'short' });
    context.fillText(label, toX(index), bottom + size * 1.3);
  }
  if (selected !== null) {
    context.strokeStyle = INK;
    context.beginPath();
    context.moveTo(toX(selected), top);
    context.lineTo(toX(selected), bottom);
    context.stroke();
  }
  for (const { kind, color } of [...LINES].reverse()) {
    context.strokeStyle = color;
    context.lineWidth = size / 6;
    context.beginPath();
    growth.forEach((total, index) => context.lineTo(toX(index), toY(total[kind])));
    context.stroke();
    const index = selected ?? growth.length - 1;
    context.beginPath();
    context.arc(toX(index), toY(growth[index][kind]), size / 2.6, 0, 2 * Math.PI);
    context.fillStyle = color;
    context.fill();
    context.strokeStyle = SURFACE;
    context.stroke();
  }
  context.restore();
}
