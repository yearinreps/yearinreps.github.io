/**
 * @file Reads the text in pictures with Tesseract, inside the browser.
 *
 * The engine is a few megabytes, so it only loads when somebody adds a picture. It runs in a worker
 * that fetches its own files from this website. The picture itself never leaves the page.
 *
 * @typedef {object} Column
 * @property {number} from Left edge as a part of the width.
 * @property {number} to Right edge as a part of the width.
 */
import { ImportError } from './errors.js';

const ENGINE = new URL('../../vendor/tesseract/', import.meta.url).href;
const ONLY_LSTM_ENGINE = 1;
const PAGE_LAYOUTS = ['4', '6'];
const COLUMN_LAYOUTS = ['6', '4'];
const MANY_PICTURES = 8;
const CERTAIN_WORD = 75;
const COLUMN_MARGIN = 0.02;
const WHITE_EDGE = 48;
const FEWEST_ALIGNED_LINES = 3;
const WHOLE_PICTURE = { from: 0, to: 1 };
const TARGET_WIDTH = 1300;
const MAX_PIXELS = 14e6;
const DARK_SCREEN = 110;
const BLACK_POINT = 20;
const WHITE_POINT = 250;

/**
 * Makes a picture easier to read: larger, without colour, more contrast and dark text on white.
 * @param {Blob} file Picture.
 * @param {Column} column Part of the width to use.
 * @returns {Promise<HTMLCanvasElement>} Prepared picture.
 */
async function preparePicture(file, { from, to }) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImportError('picture');
  }
  const enlarged = Math.max(1, Math.min(2.5, TARGET_WIDTH / bitmap.width));
  const left = Math.round(bitmap.width * from);
  const width = Math.round(bitmap.width * to) - left;
  const limit = Math.sqrt(MAX_PIXELS / (width * bitmap.height));
  const scale = Math.min(enlarged, limit);
  const canvas = document.createElement('canvas');
  const drawnWidth = Math.round(width * scale);
  canvas.width = drawnWidth + 2 * WHITE_EDGE;
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(
    bitmap,
    ...[left, 0, width, bitmap.height],
    ...[WHITE_EDGE, 0, drawnWidth, canvas.height],
  );
  bitmap.close();
  const image = context.getImageData(WHITE_EDGE, 0, drawnWidth, canvas.height);
  const pixels = image.data;
  let total = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    const gray = 0.3 * pixels[index] + 0.59 * pixels[index + 1] + 0.11 * pixels[index + 2];
    pixels[index] = gray;
    total += gray;
  }
  const isDark = total / (pixels.length / 4) < DARK_SCREEN;
  for (let index = 0; index < pixels.length; index += 4) {
    const level = isDark ? 255 - pixels[index] : pixels[index];
    const gray = ((level - BLACK_POINT) * 255) / (WHITE_POINT - BLACK_POINT);
    pixels[index] = gray;
    pixels[index + 1] = gray;
    pixels[index + 2] = gray;
    pixels[index + 3] = 255;
  }
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.putImageData(image, WHITE_EDGE, 0);
  return canvas;
}

/**
 * Starts the text reader.
 * @param {(fraction: number) => void} onProgress Progress within the current picture.
 * @returns {Promise<object>} Tesseract worker.
 */
async function startEngine(onProgress) {
  try {
    const { default: tesseract } = await import('../../vendor/tesseract/tesseract.esm.min.js');
    const worker = await tesseract.createWorker('eng', ONLY_LSTM_ENGINE, {
      workerPath: `${ENGINE}worker.min.js`,
      corePath: `${ENGINE}tesseract-core-simd-lstm.wasm.js`,
      langPath: ENGINE.slice(0, -1),
      workerBlobURL: false,
      cacheMethod: 'none',
      logger: ({ status, progress }) => {
        if (status === 'recognizing text') {
          onProgress(progress);
        }
      },
    });
    return worker;
  } catch {
    throw new ImportError('reader');
  }
}

/**
 * Reads a picture with several page layouts and keeps the one that makes most sense of it.
 *
 * One layout copes with photos next to the text, the other with rows of loose numbers.
 * @param {object} worker Tesseract worker.
 * @param {HTMLCanvasElement} picture Prepared picture.
 * @param {string[]} layouts Page layouts, the preferred one first.
 * @param {(text: string) => number} judge Tells how useful a text is.
 * @returns {Promise<{text: string, blocks: object[], layout: string, score: number}>} Best result.
 */
async function findLayout(worker, picture, layouts, judge) {
  let best = null;
  for (const layout of layouts) {
    await worker.setParameters({ tessedit_pageseg_mode: layout });
    const { data } = await worker.recognize(picture, {}, { text: true, blocks: true });
    const score = judge(data.text);
    if (!best || score > best.score) {
      best = { text: data.text, blocks: data.blocks ?? [], layout, score };
    }
  }
  return best;
}

/**
 * Finds the column that holds the text of a list, so that photos beside it can be cut off.
 * @param {object[]} blocks Recognised blocks.
 * @param {number} width Width of the picture.
 * @returns {Column} Column.
 */
function findColumn(blocks, width) {
  const lines = blocks
    .flatMap(({ paragraphs }) => paragraphs.flatMap((paragraph) => paragraph.lines))
    .map(({ words }) => words.filter(({ confidence }) => confidence >= CERTAIN_WORD))
    .filter((words) => words.length);
  const starts = lines.map((words) => words[0].bbox.x0);
  const isAligned = (start) =>
    starts.filter((other) => Math.abs(other - start) < width * COLUMN_MARGIN).length >=
    FEWEST_ALIGNED_LINES;
  const aligned = lines.filter((words) => isAligned(words[0].bbox.x0));
  if (!aligned.length) {
    return WHOLE_PICTURE;
  }
  const left = Math.min(...aligned.map((words) => words[0].bbox.x0)) - WHITE_EDGE;
  const from = left / (width - 2 * WHITE_EDGE) - COLUMN_MARGIN;
  return { from: Math.max(0, from), to: 1 };
}

/** Reads the text of pictures. Stays ready between calls, so close it when everything is read. */
export class TextReader {
  /**
   * @param {(text: string) => number} judge Tells how useful a text is.
   * @param {boolean} [isSeries] Whether all pictures come from the same screen of the same app.
   */
  constructor(judge, isSeries = false) {
    this.judge = judge;
    this.isSeries = isSeries;
    this.view = null;
    this.workers = [];
    this.report = () => {};
  }

  /**
   * Reads one picture. In a series, the first picture with workouts settles how to read the rest.
   * @param {object} worker Tesseract worker.
   * @param {Blob} file Picture.
   * @returns {Promise<string>} Text.
   */
  async readOne(worker, file) {
    if (this.isSeries && this.view) {
      const picture = await preparePicture(file, this.view.column);
      await worker.setParameters({ tessedit_pageseg_mode: this.view.layout });
      const { data } = await worker.recognize(picture);
      picture.width = 0;
      return data.text;
    }
    const picture = await preparePicture(file, WHOLE_PICTURE);
    const whole = await findLayout(worker, picture, PAGE_LAYOUTS, this.judge);
    const column = findColumn(whole.blocks, picture.width);
    picture.width = 0;
    if (!this.isSeries || !whole.score) {
      return whole.text;
    }
    const narrow = await preparePicture(file, column);
    const cut = await findLayout(worker, narrow, COLUMN_LAYOUTS, this.judge);
    narrow.width = 0;
    const isBetter = cut.score >= whole.score;
    this.view = isBetter
      ? { column, layout: cut.layout }
      : { column: WHOLE_PICTURE, layout: whole.layout };
    return isBetter ? cut.text : whole.text;
  }

  /**
   * Reads several pictures, with two workers when there are many and the device can handle it.
   * @param {Blob[]} files Pictures.
   * @param {(fraction: number) => void} [onProgress] Overall progress from 0 to 1.
   * @returns {Promise<string[]>} Text of every picture.
   */
  async read(files, onProgress = () => {}) {
    const texts = Array(files.length);
    let finished = 0;
    let next = 0;
    this.report = (fraction) => onProgress(Math.min(1, (finished + fraction) / files.length));
    const hasSpareCore = (navigator.hardwareConcurrency ?? 1) > 2;
    const wanted = files.length > MANY_PICTURES && hasSpareCore ? 2 : 1;
    while (this.workers.length < wanted) {
      const isFirst = !this.workers.length;
      this.workers.push(await startEngine((part) => isFirst && this.report(part)));
    }
    await Promise.all(
      this.workers.map(async (worker) => {
        while (next < files.length) {
          const index = next;
          next++;
          texts[index] = await this.readOne(worker, files[index]);
          finished++;
        }
      }),
    );
    return texts;
  }

  /** Stops the workers and frees their memory. */
  async close() {
    await Promise.all(this.workers.map((worker) => worker.terminate()));
    this.workers = [];
  }
}
