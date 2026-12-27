/**
 * @file Reads the text in pictures with Tesseract, inside the browser.
 *
 * The engine is a few megabytes, so it only loads when somebody adds a picture. It runs in a worker
 * that fetches its own files from this website. The picture itself never leaves the page.
 */
import { ImportError } from './errors.js';

const ENGINE = new URL('../../vendor/tesseract/', import.meta.url).href;
const ONLY_LSTM_ENGINE = 1;
const SINGLE_BLOCK = '6';
const TARGET_WIDTH = 1300;
const MAX_PIXELS = 14e6;
const DARK_SCREEN = 110;
const BLACK_POINT = 20;
const WHITE_POINT = 250;

/**
 * Makes a picture easier to read: larger, without colour, more contrast and dark text on white.
 * @param {File} file Picture.
 * @returns {Promise<HTMLCanvasElement>} Prepared picture.
 */
async function preparePicture(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImportError('picture');
  }
  const enlarged = Math.max(1, Math.min(2.5, TARGET_WIDTH / bitmap.width));
  const limit = Math.sqrt(MAX_PIXELS / (bitmap.width * bitmap.height));
  const scale = Math.min(enlarged, limit);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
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
  context.putImageData(image, 0, 0);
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
    await worker.setParameters({ tessedit_pageseg_mode: SINGLE_BLOCK });
    return worker;
  } catch {
    throw new ImportError('reader');
  }
}

/**
 * Reads the text of several pictures.
 * @param {File[]} files Pictures.
 * @param {(fraction: number) => void} onProgress Overall progress from 0 to 1.
 * @returns {Promise<string[]>} Text of every picture.
 */
export async function recognizeText(files, onProgress) {
  let finished = 0;
  const worker = await startEngine((fraction) => onProgress((finished + fraction) / files.length));
  try {
    const texts = [];
    for (const file of files) {
      const picture = await preparePicture(file);
      const { data } = await worker.recognize(picture);
      picture.width = 0;
      texts.push(data.text);
      finished++;
    }
    return texts;
  } finally {
    await worker.terminate();
  }
}
