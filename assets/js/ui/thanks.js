/**
 * @file The thank you section: a lifting octopus and a button to pass the site on.
 */
import { drawAnimal } from '../render/animals.js';
import { Painter } from '../render/painter.js';
import { paletteById } from '../render/palettes.js';
import { byId, prefersReducedMotion } from './dom.js';

const PALETTE = 'butter';
const ANIMAL = 'octopus';
const OCTOPUS_COLORS = { coat: '#FF5A36', accent: '#5A3CF0', band: '#CBFF3C' };
const CANVAS_SIZE = 720;
const STILL_SECONDS = 2;

/** Moves the octopus while it is on the screen. */
function animateOctopus() {
  const canvas = byId('thanks-canvas');
  const context = canvas.getContext('2d');
  const center = CANVAS_SIZE / 2;
  let isVisible = false;
  const draw = (milliseconds) => {
    const isStill = prefersReducedMotion();
    const time = isStill ? STILL_SECONDS : milliseconds / 1000;
    context.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const painter = new Painter(context, paletteById(PALETTE), time);
    const placement = { x: center, y: center, size: CANVAS_SIZE * 0.96 };
    drawAnimal(painter, ANIMAL, { ...placement, colors: OCTOPUS_COLORS });
    if (isVisible && !isStill) {
      requestAnimationFrame(draw);
    }
  };
  new IntersectionObserver(([entry]) => {
    const wasVisible = isVisible;
    isVisible = entry.isIntersecting;
    if (isVisible && !wasVisible) {
      requestAnimationFrame(draw);
    }
  }).observe(canvas);
}

/**
 * Connects the section.
 * @param {object} text Language file.
 * @param {(message: string) => void} notify Shows a short message.
 */
export function startThanks(text, notify) {
  animateOctopus();
  byId('site-share').addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        notify(text.interface.linkCopied);
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        notify(url);
      }
    }
  });
}
