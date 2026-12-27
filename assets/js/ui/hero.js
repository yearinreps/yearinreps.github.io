/**
 * @file Plays example stories on the front page while they are in view.
 */
import { availableCards, renderCard } from '../cards/index.js';
import { CARD_HEIGHT, CARD_WIDTH } from '../cards/layout.js';
import { config } from '../config.js';
import { createDemoSessions } from '../demo.js';
import { createFormatter } from '../format.js';
import { listPeriods } from '../stats/periods.js';
import { summarize } from '../stats/summary.js';
import { byId, prefersReducedMotion } from './dom.js';

const STORY_SECONDS = 3.6;
const STILL_TIME = 6.9;
const MAX_FRAME_SECONDS = 0.05;
const STORIES = [
  'animal',
  'workouts',
  'weekday',
  'distance',
  'exercises',
  'exercise',
  'streak',
  'pass',
];
const ANIMALS = ['flamingo', 'octopus', 'hare', 'bear', 'goat', 'owl', 'frog', 'tortoise'];

/**
 * Starts the example on the front page.
 * @param {object} text Language file.
 */
export function startHero(text) {
  const canvas = byId('hero-canvas');
  const context = canvas.getContext('2d');
  context.scale(canvas.width / CARD_WIDTH, canvas.height / CARD_HEIGHT);
  const sessions = createDemoSessions();
  const { periods, defaultId } = listPeriods(sessions);
  const summary = summarize(
    sessions,
    periods.find(({ id }) => id === defaultId),
  );
  const available = availableCards(summary);
  const stories = STORIES.filter((id) => available.includes(id));
  const format = createFormatter(text.locale, { weight: 'kg', distance: 'km' });
  const isStill = prefersReducedMotion();
  let storyIndex = 0;
  let round = 0;
  let time = 0;
  let lastFrame = performance.now();
  let isVisible = true;

  const draw = () => {
    const animal = ANIMALS[round % ANIMALS.length];
    const recap = {
      summary: { ...summary, animal },
      text,
      format,
      visitorName: '',
      brand: config.brand,
    };
    renderCard(context, stories[storyIndex], recap, { time: isStill ? STILL_TIME : time, isStill });
  };
  const tick = (now) => {
    const seconds = Math.min(MAX_FRAME_SECONDS, (now - lastFrame) / 1000);
    lastFrame = now;
    if (isVisible && !byId('player').open) {
      time += seconds;
      if (time > STORY_SECONDS) {
        time = 0;
        storyIndex = (storyIndex + 1) % stories.length;
        round += storyIndex === 0 ? 1 : 0;
      }
      draw();
    }
    requestAnimationFrame(tick);
  };

  draw();
  if (!isStill) {
    new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    }).observe(canvas);
    requestAnimationFrame(tick);
  }
}
