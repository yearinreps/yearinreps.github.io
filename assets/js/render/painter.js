/**
 * @file Drawing primitives and the stretching lettering used on every card.
 */
import { clamp, easeOut, FULL_TURN, mix, spring } from './motion.js';
import { CREAM, INK } from './palettes.js';

const HEADLINE_WIDTHS = [50, 65, 80, 95, 110, 125, 140, 150];
const TEXT_WEIGHTS = [500, 600, 700, 800];
const CAP_HEIGHT = 0.7;
const DESCENDER = { letters: 0.2, punctuation: 0.12 };
const MEASURE_SIZE = 100;
const BREATHING = { depth: 0.011, speed: 1.7 };
const BLINK = { interval: 3.4, duration: 0.13, offset: 0.6 };
const measuredWidths = new Map();

/**
 * Builds the font shorthand for one width of the headline typeface.
 * @param {number} index Index in the list of widths.
 * @param {number} size Font size.
 * @returns {string} Canvas font value.
 */
function headlineFont(index, size) {
  return `900 ${size}px "Flex${HEADLINE_WIDTHS[index]}", "Arial Black", system-ui, sans-serif`;
}

/**
 * Builds the font shorthand for running text.
 * @param {number} weight Font weight.
 * @param {number} size Font size.
 * @returns {string} Canvas font value.
 */
function textFont(weight, size) {
  return `${weight} ${size}px Gabarito, system-ui, sans-serif`;
}

/**
 * Loads all fonts used on the canvas.
 * @returns {Promise<void>} Resolves when text can be measured.
 */
export async function loadFonts() {
  await Promise.all([
    ...HEADLINE_WIDTHS.map((width) => document.fonts.load(`900 40px "Flex${width}"`)),
    ...TEXT_WEIGHTS.map((weight) => document.fonts.load(textFont(weight, 40))),
  ]);
  measuredWidths.clear();
}

/** Draws on a canvas at one moment in time, so screen, picture and video stay identical. */
export class Painter {
  /**
   * @param {CanvasRenderingContext2D} context Canvas context.
   * @param {import('./palettes.js').Palette} palette Colours of the card.
   * @param {number} time Seconds since the card appeared.
   * @param {boolean} [isStill] Whether idle movement is switched off.
   */
  constructor(context, palette, time, isStill = false) {
    this.context = context;
    this.palette = palette;
    this.time = time;
    this.isStill = isStill;
  }

  /**
   * Returns the progress of an animation.
   * @param {number} delay Start in seconds.
   * @param {number} [duration] Duration in seconds.
   * @returns {number} Progress from 0 to 1.
   */
  progress(delay, duration = 0.7) {
    return clamp((this.time - delay) / duration, 0, 1);
  }

  /**
   * Returns the springy progress of an animation.
   * @param {number} delay Start in seconds.
   * @param {number} [duration] Duration in seconds.
   * @returns {number} Progress that overshoots before it settles at 1.
   */
  springIn(delay, duration = 0.7) {
    return spring(this.progress(delay, duration));
  }

  /**
   * Counts a number up.
   * @param {number} value Final value.
   * @param {number} [delay] Start in seconds.
   * @param {number} [duration] Duration in seconds.
   * @returns {number} Rounded value at this moment.
   */
  countUp(value, delay = 0, duration = 1.3) {
    return Math.round(value * easeOut(this.progress(delay, duration)));
  }

  /**
   * Measures a headline in every available width.
   * @param {string} text Text.
   * @returns {number[]} Width per font size, from narrow to wide.
   */
  headlineWidths(text) {
    if (!measuredWidths.has(text)) {
      const { context } = this;
      context.save();
      const widths = HEADLINE_WIDTHS.map((_, index) => {
        context.font = headlineFont(index, MEASURE_SIZE);
        return context.measureText(text).width / MEASURE_SIZE;
      });
      context.restore();
      measuredWidths.set(text, widths);
    }
    return measuredWidths.get(text);
  }

  /**
   * Returns the height of a headline without drawing it.
   * @param {string|number} value Text.
   * @param {{width: number, capHeight: number}} box Width and tallest allowed capital height.
   * @returns {number} Height including descenders.
   */
  headlineHeight(value, { width, capHeight }) {
    const text = String(value);
    const size = Math.min(capHeight / CAP_HEIGHT, width / this.headlineWidths(text)[0]);
    return size * (CAP_HEIGHT + descenderOf(text));
  }

  /**
   * Draws one line of lettering that stretches its own letters to fill the available width.
   * @param {string|number} value Text.
   * @param {object} options Placement.
   * @param {number} options.x Left edge.
   * @param {number} options.y Top of the capitals.
   * @param {number} options.width Width to fill.
   * @param {number} options.capHeight Tallest allowed capital height.
   * @param {string} [options.color] Colour, the palette's text colour by default.
   * @param {number|null} [options.delay] Start of the animation, or null for none.
   * @param {'left'|'center'} [options.align] Alignment when the text cannot fill the width.
   * @returns {number} Height used, including descenders.
   */
  headline(value, { x, y, width, capHeight, color, delay = null, align = 'left' }) {
    const text = String(value);
    const widths = this.headlineWidths(text);
    const size = Math.min(capHeight / CAP_HEIGHT, width / widths[0]);
    const height = size * (CAP_HEIGHT + descenderOf(text));
    if (delay !== null && this.time < delay) {
      return height;
    }
    const fullWidth = Math.min(width, widths.at(-1) * size);
    const narrowWidth = widths[0] * size;
    const progress = delay === null ? 1 : this.springIn(delay, 0.95);
    const stretched = mix(narrowWidth * 0.7, fullWidth, progress);
    const currentWidth = Math.max(narrowWidth * 0.55, stretched);
    const target = currentWidth / size;
    const index = widths.reduce(
      (best, candidate, position) =>
        Math.abs(candidate - target) < Math.abs(widths[best] - target) ? position : best,
      0,
    );
    const drawnWidth = currentWidth * this.breathing(delay, progress);
    const { context } = this;
    context.save();
    context.translate(align === 'center' ? x + (width - drawnWidth) / 2 : x, y + size * CAP_HEIGHT);
    context.scale(drawnWidth / (widths[index] * size), 1);
    context.font = headlineFont(index, size);
    context.fillStyle = color ?? this.palette.text;
    context.globalAlpha *= delay === null ? 1 : clamp((this.time - delay) * 8, 0, 1);
    context.fillText(text, 0, 0);
    context.restore();
    return height;
  }

  /**
   * Returns the slight idle movement of settled lettering.
   * @param {number|null} delay Start of the animation.
   * @param {number} progress Progress of the animation.
   * @returns {number} Horizontal scale.
   */
  breathing(delay, progress) {
    if (delay === null || progress < 1 || this.isStill) {
      return 1;
    }
    const settled = this.time - delay - 0.95;
    const swing = 1 - Math.cos(settled * BREATHING.speed);
    return 1 - BREATHING.depth * Math.min(1, settled) * swing;
  }

  /**
   * Draws a headline over two balanced lines, or one line for short names.
   * @param {string} text Text.
   * @param {object} options Same options as headline.
   * @returns {number} Y position below the text.
   */
  headlineOnTwoLines(text, { y, delay = 0, ...options }) {
    const words = text.split(' ');
    if (words.length < 2 || text.length < 9) {
      return y + this.headline(text, { ...options, y, delay });
    }
    const imbalance = (split) =>
      Math.abs(words.slice(0, split).join(' ').length - words.slice(split).join(' ').length);
    const splits = words.slice(1).map((_, index) => index + 1);
    const split = splits.reduce((best, next) => (imbalance(next) < imbalance(best) ? next : best));
    const first = this.headline(words.slice(0, split).join(' '), { ...options, y, delay });
    const secondY = y + first + 34;
    const second = this.headline(words.slice(split).join(' '), {
      ...options,
      y: secondY,
      delay: delay + 0.12,
    });
    return secondY + second;
  }

  /**
   * Draws running text with line wrapping.
   * @param {string} text Text, may contain line breaks.
   * @param {object} options Placement.
   * @param {number} options.x Anchor position.
   * @param {number} options.y Top of the text.
   * @param {number} options.size Font size.
   * @param {number} [options.weight] Font weight.
   * @param {string} [options.color] Colour.
   * @param {number} [options.maxWidth] Width at which lines wrap.
   * @param {number} [options.lineHeight] Line height relative to the size.
   * @param {'left'|'center'|'right'} [options.align] Alignment.
   * @param {number|null} [options.delay] Start of the fade, or null for none.
   * @returns {number} Y position below the text.
   */
  paragraph(
    text,
    {
      x,
      y,
      size,
      weight = 600,
      color,
      maxWidth = 920,
      lineHeight = 1.2,
      align = 'left',
      delay = null,
    },
  ) {
    const { context } = this;
    const lines = this.wrap(text, maxWidth, size, weight);
    context.save();
    context.font = textFont(weight, size);
    context.textAlign = align;
    context.fillStyle = color ?? this.palette.text;
    context.globalAlpha *= delay === null ? 1 : easeOut(this.progress(delay, 0.5));
    lines.forEach((line, index) => {
      context.fillText(line, x, y + size * 0.8 + index * size * lineHeight);
    });
    context.restore();
    return y + lines.length * size * lineHeight;
  }

  /**
   * Measures one line of running text.
   * @param {string} text Text.
   * @param {number} size Font size.
   * @param {number} [weight] Font weight.
   * @returns {number} Width.
   */
  textWidth(text, size, weight = 600) {
    const { context } = this;
    context.save();
    context.font = textFont(weight, size);
    const { width } = context.measureText(text);
    context.restore();
    return width;
  }

  /**
   * Wraps text and avoids leaving a single word on the last line.
   * @param {string} text Text.
   * @param {number} maxWidth Available width.
   * @param {number} size Font size.
   * @param {number} weight Font weight.
   * @returns {string[]} Lines.
   */
  wrap(text, maxWidth, size, weight) {
    const fits = (line) => this.textWidth(line, size, weight) <= maxWidth;
    const lines = [];
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const word of paragraph.split(' ')) {
        const longer = line ? `${line} ${word}` : word;
        if (line && !fits(longer)) {
          lines.push(line);
          line = word;
        } else {
          line = longer;
        }
      }
      lines.push(line);
    }
    const last = lines.at(-1);
    const previous = lines.at(-2)?.split(' ') ?? [];
    const balanced = `${previous.at(-1)} ${last}`;
    if (!last.includes(' ') && previous.length > 2 && fits(balanced)) {
      lines.splice(-2, 2, previous.slice(0, -1).join(' '), balanced);
    }
    return lines;
  }

  /**
   * Draws in a moved, scaled or rotated coordinate system.
   * @param {object} transform Transformation.
   * @param {number} [transform.x] Horizontal offset.
   * @param {number} [transform.y] Vertical offset.
   * @param {number} [transform.scale] Uniform scale.
   * @param {number} [transform.scaleX] Horizontal scale, -1 mirrors.
   * @param {number} [transform.scaleY] Vertical scale.
   * @param {number} [transform.rotation] Rotation in radians.
   * @param {() => void} draw Drawing function.
   */
  group({ x = 0, y = 0, scale = 1, scaleX = scale, scaleY = scale, rotation = 0 }, draw) {
    const { context } = this;
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.scale(scaleX, scaleY);
    draw();
    context.restore();
  }

  /**
   * Draws the same thing on the right and mirrored on the left.
   * @param {(side: 1|-1) => void} draw Drawing function in right-hand coordinates.
   */
  mirrored(draw) {
    this.group({ scaleX: -1, scaleY: 1 }, () => draw(-1));
    this.group({}, () => draw(1));
  }

  /**
   * Limits drawing to the inside of a path.
   * @param {Path2D|string} path Clipping path.
   * @param {() => void} draw Drawing function.
   */
  clipped(path, draw) {
    const { context } = this;
    context.save();
    context.clip(typeof path === 'string' ? new Path2D(path) : path);
    draw();
    context.restore();
  }

  /**
   * Draws a filled circle.
   * @param {number} x Centre.
   * @param {number} y Centre.
   * @param {number} radius Radius.
   * @param {string} color Colour.
   */
  circle(x, y, radius, color) {
    this.ellipse(x, y, radius, radius, color);
  }

  /**
   * Draws a filled ellipse.
   * @param {number} x Centre.
   * @param {number} y Centre.
   * @param {number} radiusX Horizontal radius.
   * @param {number} radiusY Vertical radius.
   * @param {string} color Colour.
   * @param {number} [rotation] Rotation in radians.
   */
  ellipse(x, y, radiusX, radiusY, color, rotation = 0) {
    if (radiusX <= 0 || radiusY <= 0) {
      return;
    }
    const { context } = this;
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, radiusX, radiusY, rotation, 0, FULL_TURN);
    context.fill();
  }

  /**
   * Draws a circle outline.
   * @param {number} x Centre.
   * @param {number} y Centre.
   * @param {number} radius Radius.
   * @param {number} width Line width.
   * @param {string} color Colour.
   */
  ring(x, y, radius, width, color) {
    const { context } = this;
    context.strokeStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.arc(x, y, Math.max(0, radius), 0, FULL_TURN);
    context.stroke();
  }

  /**
   * Draws a line with round ends.
   * @param {number} x1 Start.
   * @param {number} y1 Start.
   * @param {number} x2 End.
   * @param {number} y2 End.
   * @param {number} width Line width.
   * @param {string} color Colour.
   */
  capsule(x1, y1, x2, y2, width, color) {
    this.stroke(`M${x1} ${y1} L${x2} ${y2}`, color, width);
  }

  /**
   * Draws a rectangle with round corners.
   * @param {number} x Left.
   * @param {number} y Top.
   * @param {number} width Width.
   * @param {number} height Height.
   * @param {number} radius Corner radius.
   * @param {string} color Colour.
   */
  roundRect(x, y, width, height, radius, color) {
    if (width <= 0 || height <= 0) {
      return;
    }
    const { context } = this;
    const corner = Math.min(radius, width / 2, height / 2);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x + corner, y);
    context.arcTo(x + width, y, x + width, y + height, corner);
    context.arcTo(x + width, y + height, x, y + height, corner);
    context.arcTo(x, y + height, x, y, corner);
    context.arcTo(x, y, x + width, y, corner);
    context.fill();
  }

  /**
   * Fills a path, optionally with softened corners.
   * @param {string} path SVG path data.
   * @param {string} color Colour.
   * @param {number} [softness] Width of the outline that rounds the corners.
   */
  fill(path, color, softness = 0) {
    this.context.fillStyle = color;
    this.context.fill(new Path2D(path));
    if (softness) {
      this.stroke(path, color, softness);
    }
  }

  /**
   * Draws a line along a path with round ends and corners.
   * @param {string} path SVG path data.
   * @param {string} color Colour.
   * @param {number} width Line width.
   */
  stroke(path, color, width) {
    const { context } = this;
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.stroke(new Path2D(path));
  }

  /**
   * Draws a weight plate seen from the front.
   * @param {number} x Centre.
   * @param {number} y Centre.
   * @param {number} radius Radius.
   * @param {string} color Plate colour.
   * @param {string} hole Colour of the centre hole.
   * @param {string} [groove] Colour of the groove, the hole colour by default.
   */
  plate(x, y, radius, color, hole, groove = hole) {
    this.circle(x, y, radius, color);
    this.ring(x, y, radius * 0.7, radius * 0.07, groove);
    this.circle(x, y, radius * 0.17, hole);
  }

  /**
   * Draws friendly eyes with a small sparkle that blink now and then.
   * @param {number} x Centre between the eyes.
   * @param {number} y Centre.
   * @param {number} gap Distance from the centre to each eye, 0 for a single eye.
   * @param {number} [size] Relative size.
   */
  eyes(x, y, gap, size = 1) {
    const phase = (this.time + BLINK.offset) % BLINK.interval;
    const isBlinking = !this.isStill && this.time > 1 && phase < BLINK.duration;
    for (const side of gap ? [-1, 1] : [0]) {
      const eyeX = x + side * gap;
      if (isBlinking) {
        const half = 24 * size;
        this.stroke(`M${eyeX - half} ${y} q${half} ${half * 0.6} ${half * 2} 0`, INK, 11 * size);
      } else {
        this.ellipse(eyeX, y, 27 * size, 33 * size, INK);
        this.circle(eyeX + 9 * size, y - 12 * size, 9.5 * size, CREAM);
      }
    }
  }

  /**
   * Draws a small smile.
   * @param {number} x Centre.
   * @param {number} y Height of the corners.
   * @param {number} halfWidth Half of the width.
   */
  smile(x, y, halfWidth) {
    const depth = halfWidth * 0.95;
    this.stroke(`M${x - halfWidth} ${y} q${halfWidth} ${depth} ${halfWidth * 2} 0`, INK, 12);
  }
}

/**
 * Returns the room a text needs below the baseline.
 * @param {string} text Text.
 * @returns {number} Depth relative to the font size.
 */
function descenderOf(text) {
  if (/[gjpqy]/.test(text)) {
    return DESCENDER.letters;
  }
  return /[,;]/.test(text) ? DESCENDER.punctuation : 0;
}
