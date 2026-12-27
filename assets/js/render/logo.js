/**
 * @file The Year in Reps mark: a weight plate with twelve reps on it, one for every month. Each rep is
 * a little longer than the one before.
 */

import { FULL_TURN } from './motion.js';

const MONTHS = 12;

/**
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} options Placement.
 * @param {number} options.x Centre.
 * @param {number} options.y Centre.
 * @param {number} options.radius Radius.
 * @param {string} options.color Plate colour.
 * @param {string} options.cutout Colour of the groove and hole.
 */
export function drawLogo(painter, { x, y, radius, color, cutout }) {
  painter.circle(x, y, radius, color);
  for (let month = 0; month < MONTHS; month++) {
    const angle = (month / MONTHS) * FULL_TURN - Math.PI / 2;
    const direction = [Math.cos(angle), Math.sin(angle)];
    const outer = radius * 0.8;
    const inner = outer - radius * (0.05 + (month / (MONTHS - 1)) * 0.4);
    const [startX, startY] = direction.map((part) => part * outer);
    const [endX, endY] = direction.map((part) => part * inner);
    painter.capsule(x + startX, y + startY, x + endX, y + endY, radius * 0.15, cutout);
  }
}
