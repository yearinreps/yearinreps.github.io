/**
 * @file The report as one picture, made for a presentation, a portfolio or a post.
 */
import { drawLogo } from '../render/logo.js';
import { Painter } from '../render/painter.js';
import { paletteById } from '../render/palettes.js';
import { drawGrowth, LINES } from './growthChart.js';
import { formatDay, listKeyFigures } from './text.js';

export const REPORT_WIDTH = 1600;
export const REPORT_HEIGHT = 1000;

const EDGE = 80;
const PAPER = '#FFFFFF';
const NIGHT = '#1E0B38';
const MUTED = '#5C4B78';
const RULE = '#1E0B38';
const HEADER_HEIGHT = 124;
const FIGURES_TOP = 178;
const CHART_TOP = 440;

/**
 * Draws the key figures in one row.
 * @param {Painter} painter Painter.
 * @param {{label: string, value: string, detail: string}[]} items Key figures.
 */
function drawKeyFigures(painter, items) {
  const gap = 28;
  const width = (REPORT_WIDTH - 2 * EDGE - gap * (items.length - 1)) / items.length;
  items.forEach(({ label, value, detail }, index) => {
    const x = EDGE + index * (width + gap);
    painter.context.fillStyle = RULE;
    painter.context.fillRect(x, FIGURES_TOP, width, 3);
    const labelSize = Math.min(25, 25 * (width / painter.textWidth(label, 25, 600)));
    painter.paragraph(label, {
      x,
      y: FIGURES_TOP + 24,
      size: labelSize,
      weight: 600,
      color: NIGHT,
    });
    const size = Math.min(76, 76 * (width / painter.textWidth(value, 76, 800)));
    painter.paragraph(value, { x, y: FIGURES_TOP + 74, size, weight: 800, color: NIGHT });
    painter.paragraph(detail, {
      x,
      y: FIGURES_TOP + 160,
      size: 22,
      weight: 500,
      color: MUTED,
      maxWidth: width,
      lineHeight: 1.15,
    });
  });
}

/**
 * Draws the names of the lines.
 * @param {Painter} painter Painter.
 */
function drawLegend(painter) {
  let x = REPORT_WIDTH - EDGE;
  for (const { label, color } of [...LINES].reverse()) {
    x -= painter.textWidth(label, 25, 600);
    painter.paragraph(label, { x, y: CHART_TOP + 4, size: 25, weight: 600, color: NIGHT });
    painter.capsule(x - 42, CHART_TOP + 16, x - 16, CHART_TOP + 16, 5, color);
    x -= 84;
  }
}

/**
 * Draws the report.
 * @param {CanvasRenderingContext2D} context Context of a canvas of 1600 by 1000.
 * @param {object} figures Figures.
 */
export function drawReport(context, figures) {
  const night = paletteById('night');
  const painter = new Painter(context, night, 0, true);
  const right = REPORT_WIDTH - EDGE;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, REPORT_WIDTH, REPORT_HEIGHT);
  context.fillStyle = NIGHT;
  context.fillRect(0, 0, REPORT_WIDTH, HEADER_HEIGHT);
  drawLogo(painter, { x: EDGE + 30, y: 62, radius: 30, color: night.primary, cutout: NIGHT });
  painter.paragraph('Year in Reps', { x: EDGE + 80, y: 40, size: 42, weight: 800 });
  const date = formatDay(figures.today.day, { day: 'numeric', month: 'long', year: 'numeric' });
  painter.paragraph(date, { x: right, y: 46, size: 30, weight: 500, align: 'right' });

  drawKeyFigures(painter, listKeyFigures(figures));
  const title = { x: EDGE, y: CHART_TOP, size: 32, weight: 700, color: NIGHT };
  painter.paragraph('Growth since launch', title);
  drawLegend(painter);
  const box = { x: EDGE, y: CHART_TOP + 62, width: right - EDGE, height: 390 };
  drawGrowth(context, figures.growth, box, 24);

  const footer = { y: 930, size: 24, weight: 500, color: MUTED };
  painter.paragraph('yearinreps.com', { x: EDGE, ...footer });
  const note = 'Counted without cookies or tracking';
  painter.paragraph(note, { x: right, align: 'right', ...footer });
}
