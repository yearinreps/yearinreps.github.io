/**
 * @file The deck: which cards exist, in which order, and how one is rendered.
 *
 * @typedef {object} Recap
 * @property {object} summary Training summary.
 * @property {object} text Language file.
 * @property {object} format Formatters.
 * @property {string} visitorName Name typed by the visitor.
 * @property {string} brand Name at the bottom of each card.
 */
import { drawLogo } from '../render/logo.js';
import { Painter } from '../render/painter.js';
import { paletteById } from '../render/palettes.js';
import { CARD_HEIGHT, CARD_WIDTH, CONTENT_WIDTH, LEFT } from './layout.js';
import {
  climbCard,
  distanceCard,
  openingCard,
  timeCard,
  volumeCard,
  workoutsCard,
} from './numberCards.js';
import { drawOverlay } from './overlay.js';
import { animalCard, exerciseCard, kindCard, passCard } from './personalityCards.js';
import { clockCard, monthCard, streakCard, weekdayCard } from './rhythmCards.js';
import { cornerCard, exercisesCard, mixCard, progressCard, recordsCard } from './trainingCards.js';

const FOOTER_Y = 1766;
const CARDS_WITHOUT_PERIOD = ['opening', 'pass'];

const DECK = [
  openingCard,
  workoutsCard,
  timeCard,
  weekdayCard,
  clockCard,
  monthCard,
  mixCard,
  volumeCard,
  distanceCard,
  climbCard,
  exercisesCard,
  cornerCard,
  progressCard,
  recordsCard,
  streakCard,
  kindCard,
  exerciseCard,
  animalCard,
  passCard,
];
const CARD_BY_ID = new Map(DECK.map((card) => [card.id, card]));

/**
 * Lists the cards the data has something to say for.
 * @param {object} summary Training summary.
 * @returns {string[]} Card ids in playing order.
 */
export function availableCards(summary) {
  return DECK.filter(({ isAvailable }) => !isAvailable || isAvailable(summary)).map(({ id }) => id);
}

/**
 * Returns the default palette of a card.
 * @param {string} id Card id.
 * @param {object} summary Training summary.
 * @returns {string} Palette id.
 */
export function defaultPalette(id, summary) {
  const { palette } = CARD_BY_ID.get(id);
  return typeof palette === 'function' ? palette(summary) : palette;
}

/**
 * Returns the spoken summary of a card.
 * @param {string} id Card id.
 * @param {Recap} recap Recap.
 * @returns {string} Description.
 */
export function describeCard(id, recap) {
  return CARD_BY_ID.get(id).describe(recap);
}

/**
 * Draws the brand and period at the bottom of a card.
 * @param {Painter} painter Painter.
 * @param {string} id Card id.
 * @param {Recap} recap Recap.
 */
function drawFooter(painter, id, { brand, text, summary }) {
  const { palette } = painter;
  const style = { y: FOOTER_Y, size: 38, weight: 800 };
  if (id === 'pass') {
    painter.paragraph(brand, { ...style, x: CARD_WIDTH / 2, align: 'center' });
    return;
  }
  const logo = { radius: 24, color: palette.text, cutout: palette.background };
  drawLogo(painter, { x: LEFT + 24, y: FOOTER_Y + 18, ...logo });
  painter.paragraph(brand, { ...style, x: LEFT + 64 });
  if (!CARDS_WITHOUT_PERIOD.includes(id)) {
    const period = text.periodName(summary.period);
    const right = LEFT + CONTENT_WIDTH;
    painter.paragraph(period, { ...style, x: right, weight: 600, align: 'right' });
  }
}

/**
 * Renders a card at one moment in time.
 * @param {CanvasRenderingContext2D} context Context scaled to 1080 by 1920.
 * @param {string} id Card id.
 * @param {Recap} recap Recap.
 * @param {object} [options] Options.
 * @param {number} [options.time] Seconds since the card appeared.
 * @param {string} [options.paletteId] Palette chosen by the visitor.
 * @param {boolean} [options.isStill] Whether idle movement is switched off.
 */
export function renderCard(context, id, recap, { time = 0, paletteId, isStill = false } = {}) {
  const palette = paletteById(paletteId ?? defaultPalette(id, recap.summary));
  const painter = new Painter(context, palette, time, isStill);
  context.save();
  context.beginPath();
  context.rect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  context.clip();
  context.fillStyle = palette.background;
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  CARD_BY_ID.get(id).draw({ ...recap, painter });
  drawFooter(painter, id, recap);
  context.restore();
}

/**
 * Renders the transparent photo overlay.
 * @param {CanvasRenderingContext2D} context Context scaled to 1080 by 1920.
 * @param {Recap} recap Recap.
 * @param {import('./overlay.js').OverlaySettings} settings Choices made by the visitor.
 */
export function renderOverlay(context, recap, settings) {
  const painter = new Painter(context, paletteById('night'), 99, true);
  drawOverlay({ ...recap, painter }, settings);
}
