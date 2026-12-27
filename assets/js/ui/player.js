/**
 * @file Plays the stories full screen, with taps, swipes, keys and automatic progress.
 */
import { CARD_HEIGHT, CARD_WIDTH } from '../cards/layout.js';
import { describeCard, renderCard } from '../cards/index.js';
import { easeInOut, FULL_TURN } from '../render/motion.js';
import { paletteById } from '../render/palettes.js';
import { byId, createElement, prefersReducedMotion } from './dom.js';

const STORY_SECONDS = 7;
const TRANSITION_SECONDS = 0.52;
const MAX_FRAME_SECONDS = 0.05;
const STILL_TIME = 6.9;
const HOLD_MS = 220;
const SWIPE_DISTANCE = 44;
const CLOSE_DISTANCE = 110;
const BACK_ZONE = 0.3;
const TRANSITION = { forwardX: 960, backwardX: 120, y: 1500, radius: 1950, ringWidth: 150 };

/** Full-screen story player. */
export class Player {
  /**
   * @param {import('./store.js').RecapStore} store Store.
   * @param {object} handlers Callbacks.
   * @param {() => void} handlers.onFinish Called after the last story.
   * @param {(cardId: string) => void} handlers.onSave Called when the visitor saves a story.
   */
  constructor(store, { onFinish, onSave }) {
    this.store = store;
    this.onFinish = onFinish;
    this.onSave = onSave;
    this.dialog = byId('player');
    this.frame = byId('player-frame');
    this.canvas = byId('player-canvas');
    this.context = this.canvas.getContext('2d');
    this.bars = byId('player-progress');
    this.pauseButton = byId('player-pause');
    this.cards = [];
    this.index = 0;
    this.time = 0;
    this.elapsed = 0;
    this.transition = null;
    this.isPaused = false;
    this.isHeld = false;
    this.tick = this.tick.bind(this);
    this.listen();
  }

  /** Connects buttons, keys and gestures. */
  listen() {
    byId('player-close').addEventListener('click', () => this.close());
    byId('player-previous').addEventListener('click', () => this.step(-1));
    byId('player-next').addEventListener('click', () => this.step(1));
    byId('player-skip').addEventListener('click', () => this.finish());
    this.pauseButton.addEventListener('click', () => this.setPaused(!this.isPaused));
    byId('player-save').addEventListener('click', () => {
      this.setPaused(true);
      this.onSave(this.cards[this.index]);
    });
    this.dialog.addEventListener('close', () => this.stop());
    this.dialog.addEventListener('keydown', (event) => this.handleKey(event));
    addEventListener('resize', () => this.resize());
    this.listenToGestures();
  }

  /**
   * Handles arrow keys and the space bar.
   * @param {KeyboardEvent} event Key press.
   */
  handleKey(event) {
    if (event.key === 'ArrowRight') {
      this.step(1);
    } else if (event.key === 'ArrowLeft') {
      this.step(-1);
    } else if (event.key === ' ' && !event.target.closest('button')) {
      event.preventDefault();
      this.setPaused(!this.isPaused);
    }
  }

  /** Recognises tapping, swiping, holding and pulling down. */
  listenToGestures() {
    let start = null;
    let holdTimer = 0;
    const release = () => {
      clearTimeout(holdTimer);
      const wasHeld = this.isHeld;
      this.isHeld = false;
      start = null;
      return wasHeld;
    };
    this.frame.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button')) {
        return;
      }
      start = { x: event.clientX, y: event.clientY };
      holdTimer = setTimeout(() => {
        this.isHeld = true;
      }, HOLD_MS);
      this.frame.setPointerCapture(event.pointerId);
    });
    this.frame.addEventListener('pointerup', (event) => {
      if (!start) {
        return;
      }
      const deltaX = event.clientX - start.x;
      const deltaY = event.clientY - start.y;
      const wasHeld = release();
      if (deltaY > CLOSE_DISTANCE && deltaY > Math.abs(deltaX) * 1.5) {
        this.close();
      } else if (Math.abs(deltaX) > SWIPE_DISTANCE) {
        this.step(deltaX < 0 ? 1 : -1);
      } else if (!wasHeld) {
        const { left, width } = this.frame.getBoundingClientRect();
        this.step(event.clientX - left < width * BACK_ZONE ? -1 : 1);
      }
    });
    this.frame.addEventListener('pointercancel', release);
    this.frame.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** Starts at the first story. */
  open() {
    this.cards = this.store.cards;
    this.isStill = prefersReducedMotion();
    this.bars.replaceChildren(
      ...this.cards.map(() => createElement('i', {}, [createElement('b')])),
    );
    if (!this.dialog.open) {
      this.dialog.showModal();
    }
    document.documentElement.classList.add('is-playing');
    this.transition = null;
    this.setPaused(this.isStill);
    this.resize();
    this.show(0);
    this.lastFrame = performance.now();
    this.request = requestAnimationFrame(this.tick);
  }

  /** Closes the player. */
  close() {
    this.dialog.close();
  }

  /** Stops drawing after the dialog has closed. */
  stop() {
    cancelAnimationFrame(this.request);
    document.documentElement.classList.remove('is-playing');
  }

  /** Closes the player and continues to the pictures. */
  finish() {
    this.close();
    this.onFinish();
  }

  /**
   * Fits the canvas to the screen.
   */
  resize() {
    if (!this.dialog.open) {
      return;
    }
    const scale = Math.min(innerWidth / CARD_WIDTH, innerHeight / CARD_HEIGHT);
    const width = Math.round(CARD_WIDTH * scale);
    const height = Math.round(CARD_HEIGHT * scale);
    const density = Math.min(devicePixelRatio || 1, CARD_WIDTH / width);
    for (const element of [this.frame, this.canvas]) {
      element.style.width = `${width}px`;
      element.style.height = `${height}px`;
    }
    this.canvas.width = Math.round(width * density);
    this.canvas.height = Math.round(height * density);
    this.paint();
  }

  /**
   * Pauses or resumes automatic progress.
   * @param {boolean} isPaused New state.
   */
  setPaused(isPaused) {
    const { pause, play } = this.store.text.interface;
    this.isPaused = isPaused;
    this.pauseButton.ariaLabel = isPaused ? play : pause;
    this.pauseButton.classList.toggle('is-paused', isPaused);
  }

  /**
   * Moves to the next or previous story.
   * @param {number} direction 1 or -1.
   */
  step(direction) {
    const target = Math.max(0, this.index + direction);
    if (target >= this.cards.length) {
      this.finish();
      return;
    }
    if (target !== this.index && !this.isStill) {
      const originX = direction < 0 ? TRANSITION.backwardX : TRANSITION.forwardX;
      const cardId = this.cards[this.index];
      this.transition = { cardId, time: this.time, elapsed: 0, originX };
    }
    this.show(target);
  }

  /**
   * Shows a story from its beginning.
   * @param {number} index Position in the deck.
   */
  show(index) {
    this.index = index;
    this.time = this.isStill ? STILL_TIME : 0;
    this.elapsed = 0;
    const position = this.store.text.interface.position(index + 1, this.cards.length);
    const description = describeCard(this.cards[index], this.store.recap);
    byId('player-description').textContent = `${position}. ${description}`;
    this.paint();
  }

  /**
   * Advances time and draws the next frame.
   * @param {number} now Timestamp in milliseconds.
   */
  tick(now) {
    const seconds = Math.min(MAX_FRAME_SECONDS, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (this.transition) {
      this.transition.elapsed += seconds;
      this.transition.time += seconds;
    }
    if (!this.isHeld) {
      this.time += this.isStill ? 0 : seconds;
      this.elapsed += this.isPaused ? 0 : seconds;
    }
    if (this.elapsed >= STORY_SECONDS) {
      this.step(1);
    } else {
      this.paint();
    }
    if (this.dialog.open) {
      this.request = requestAnimationFrame(this.tick);
    }
  }

  /**
   * Draws one card.
   * @param {string} cardId Card id.
   * @param {number} time Seconds since the card appeared.
   */
  drawCard(cardId, time) {
    const paletteId = this.store.paletteOf(cardId);
    renderCard(this.context, cardId, this.store.recap, { time, paletteId, isStill: this.isStill });
  }

  /** Draws the current frame and the progress bars. */
  paint() {
    const { canvas, context, transition } = this;
    const cardId = this.cards[this.index];
    context.setTransform(canvas.width / CARD_WIDTH, 0, 0, canvas.height / CARD_HEIGHT, 0, 0);
    if (transition && transition.elapsed < TRANSITION_SECONDS) {
      this.paintTransition(cardId, transition);
    } else {
      this.transition = null;
      this.drawCard(cardId, this.time);
    }
    [...this.bars.children].forEach((bar, position) => {
      const current = Math.min(1, this.elapsed / STORY_SECONDS);
      const isDone = position < this.index;
      const progress = position === this.index ? current : Number(isDone);
      bar.firstChild.style.transform = `scaleX(${progress})`;
    });
  }

  /**
   * Reveals the next story through a growing weight plate.
   * @param {string} cardId Card that appears.
   * @param {{cardId: string, time: number, elapsed: number, originX: number}} transition State.
   */
  paintTransition(cardId, transition) {
    const { context } = this;
    const progress = transition.elapsed / TRANSITION_SECONDS;
    const radius = easeInOut(progress) * TRANSITION.radius;
    const ringWidth = TRANSITION.ringWidth * Math.sin(Math.PI * progress);
    const palette = paletteById(this.store.paletteOf(cardId));
    const traceCircle = (circleRadius) => {
      context.beginPath();
      context.arc(transition.originX, TRANSITION.y, circleRadius, 0, FULL_TURN);
    };
    this.drawCard(transition.cardId, transition.time);
    context.save();
    traceCircle(radius);
    context.clip();
    this.drawCard(cardId, this.time);
    context.restore();
    const rings = [
      { color: palette.primary, width: ringWidth, offset: 0 },
      { color: palette.secondary, width: ringWidth * 0.4, offset: ringWidth * 0.62 },
    ];
    for (const { color, width, offset } of rings) {
      context.strokeStyle = color;
      context.lineWidth = width;
      traceCircle(radius + offset);
      context.stroke();
    }
  }
}
