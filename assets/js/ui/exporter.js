/**
 * @file Creates pictures and videos, and shares or downloads them.
 */
import { CARD_HEIGHT, CARD_WIDTH } from '../cards/layout.js';
import { renderCard, renderOverlay } from '../cards/index.js';
import { showPictureSheet } from './pictureSheet.js';
import { isAppleTouchDevice, isInAppBrowser } from './platform.js';
import { createZip } from './zip.js';

const SETTLED_TIME = 6.9;
const VIDEO_SECONDS = 6;
const VIDEO_FRAME_RATE = 30;
const VIDEO_BITRATE = 8e6;
const VIDEO_TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01F', 'video/mp4'];
const OVERLAY_TRAVEL = 840;
const TRIM_MARGIN = 12;
const DOWNLOAD_LIFETIME_MS = 60000;

/**
 * Creates a canvas.
 * @param {number} [width] Width in pixels.
 * @param {number} [height] Height in pixels.
 * @returns {HTMLCanvasElement} Canvas.
 */
function createCanvas(width = CARD_WIDTH, height = CARD_HEIGHT) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Gives the memory of a canvas back at once. Phones allow a page only a few hundred megabytes.
 * @param {HTMLCanvasElement} canvas Canvas that is no longer needed.
 */
export function releaseCanvas(canvas) {
  canvas.width = 0;
  canvas.height = 0;
}

/**
 * Draws a card at rest, scaled to the size of a canvas.
 * @param {HTMLCanvasElement} canvas Target.
 * @param {import('./store.js').RecapStore} store Store.
 * @param {string} cardId Card id.
 */
export function drawStill(canvas, store, cardId) {
  const context = canvas.getContext('2d');
  context.setTransform(canvas.width / CARD_WIDTH, 0, 0, canvas.height / CARD_HEIGHT, 0, 0);
  const paletteId = store.paletteOf(cardId);
  renderCard(context, cardId, store.recap, { time: SETTLED_TIME, paletteId, isStill: true });
}

/**
 * Draws a photo so that it covers the whole canvas.
 * @param {CanvasRenderingContext2D} context Target.
 * @param {HTMLCanvasElement} photo Photo.
 */
function drawCovering(context, photo) {
  const scale = Math.max(CARD_WIDTH / photo.width, CARD_HEIGHT / photo.height);
  const width = photo.width * scale;
  const height = photo.height * scale;
  context.drawImage(photo, (CARD_WIDTH - width) / 2, (CARD_HEIGHT - height) / 2, width, height);
}

/**
 * Creates the overlay, on top of the photo when there is one.
 * @param {import('./store.js').RecapStore} store Store.
 * @returns {HTMLCanvasElement} Full-size canvas.
 */
export function createOverlay({ recap, overlay }) {
  const layer = createCanvas();
  renderOverlay(layer.getContext('2d'), recap, overlay);
  const canvas = createCanvas();
  const context = canvas.getContext('2d');
  if (overlay.photo) {
    drawCovering(context, overlay.photo);
  }
  const isLightText = overlay.textColor === '#FFFFFF';
  context.shadowColor = isLightText ? 'rgba(0, 0, 0, 0.45)' : 'rgba(255, 255, 255, 0.4)';
  context.shadowBlur = 22;
  const offset = (overlay.position - 0.5) * OVERLAY_TRAVEL;
  context.translate(CARD_WIDTH / 2, CARD_HEIGHT / 2 + offset);
  context.scale(overlay.scale, overlay.scale);
  context.drawImage(layer, -CARD_WIDTH / 2, -CARD_HEIGHT / 2);
  releaseCanvas(layer);
  return canvas;
}

/**
 * Cuts away transparent edges so the overlay is easy to drag around in a story.
 * @param {HTMLCanvasElement} canvas Canvas.
 * @returns {HTMLCanvasElement} Trimmed canvas.
 */
function trimTransparentEdges(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
  let [left, right, top, bottom] = [width, 0, height, 0];
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  if (right <= left) {
    return canvas;
  }
  const startX = Math.max(0, left - TRIM_MARGIN);
  const startY = Math.max(0, top - TRIM_MARGIN);
  const trimmed = createCanvas(
    Math.min(width, right + TRIM_MARGIN) - startX,
    Math.min(height, bottom + TRIM_MARGIN) - startY,
  );
  trimmed.getContext('2d').drawImage(canvas, -startX, -startY);
  releaseCanvas(canvas);
  return trimmed;
}

/**
 * Builds a readable file name.
 * @param {import('./store.js').RecapStore} store Store.
 * @param {string} cardId Card id.
 * @param {string} extension File extension.
 * @returns {string} File name.
 */
function fileName({ text, summary }, cardId, extension) {
  return `year-in-reps-${text.periodSlug(summary.period)}-${cardId}.${extension}`;
}

/**
 * Creates the picture of a card or the overlay.
 * @param {import('./store.js').RecapStore} store Store.
 * @param {string} cardId Card id, or "overlay".
 * @returns {Promise<File>} PNG file.
 */
export async function createPicture(store, cardId) {
  let canvas;
  if (cardId === 'overlay') {
    const overlay = createOverlay(store);
    canvas = store.overlay.photo ? overlay : trimTransparentEdges(overlay);
  } else {
    canvas = createCanvas();
    drawStill(canvas, store, cardId);
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  releaseCanvas(canvas);
  if (!blob) {
    throw new Error('The picture could not be created');
  }
  return new File([blob], fileName(store, cardId, 'png'), { type: 'image/png' });
}

/**
 * Returns the video format this browser can record. Only MP4 is used, because social apps
 * reject other formats.
 * @returns {string|undefined} MIME type.
 */
export function supportedVideoType() {
  return VIDEO_TYPES.find((type) => globalThis.MediaRecorder?.isTypeSupported(type));
}

/**
 * Records the animation of a card. The canvas joins the page while recording, because Safari may skip
 * frames of a canvas that is not on it.
 * @param {import('./store.js').RecapStore} store Store.
 * @param {string} cardId Card id.
 * @returns {Promise<File>} MP4 file.
 */
export async function createVideo(store, cardId) {
  const canvas = createCanvas();
  canvas.className = 'recording-canvas';
  document.body.append(canvas);
  const context = canvas.getContext('2d', { alpha: false });
  const { recap } = store;
  const paletteId = store.paletteOf(cardId);
  renderCard(context, cardId, recap, { paletteId });
  const recorder = new MediaRecorder(canvas.captureStream(VIDEO_FRAME_RATE), {
    mimeType: supportedVideoType(),
    videoBitsPerSecond: VIDEO_BITRATE,
  });
  const chunks = [];
  recorder.addEventListener('dataavailable', ({ data }) => chunks.push(data));
  const stopped = new Promise((resolve) => recorder.addEventListener('stop', resolve));
  recorder.start();
  const startedAt = performance.now();
  await new Promise((resolve) => {
    const drawFrame = () => {
      const time = (performance.now() - startedAt) / 1000;
      renderCard(context, cardId, recap, { time, paletteId });
      if (time < VIDEO_SECONDS) {
        requestAnimationFrame(drawFrame);
      } else {
        resolve();
      }
    };
    drawFrame();
  });
  recorder.stop();
  await stopped;
  canvas.remove();
  releaseCanvas(canvas);
  const video = new File(chunks, fileName(store, cardId, 'mp4'), { type: 'video/mp4' });
  if (!video.size) {
    throw new Error('The video is empty');
  }
  return video;
}

/**
 * Tells whether the device can share files.
 * @param {File[]} [files] Files to share.
 * @returns {boolean} Whether sharing is possible.
 */
export function canShare(files = [new File([''], 'test.png', { type: 'image/png' })]) {
  return Boolean(navigator.canShare?.({ files }));
}

/**
 * Tells whether pictures have to be saved by pressing and holding them.
 * @param {File[]} files Files.
 * @returns {boolean} Whether to show the pictures instead of downloading them.
 */
function needsPictureSheet(files) {
  const arePictures = files.every(({ type }) => type === 'image/png');
  return arePictures && (isAppleTouchDevice() || isInAppBrowser());
}

/**
 * Downloads files, bundled in a zip when there is more than one.
 * @param {File[]} files Files.
 */
export async function download(files) {
  const file = files.length === 1 ? files[0] : await createZip(files, 'year-in-reps-stories.zip');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), DOWNLOAD_LIFETIME_MS);
}

/**
 * Opens the share menu of the device. Without one, it shows the pictures or downloads the files.
 * @param {File[]} files Files.
 * @returns {Promise<boolean>} False when nothing is saved yet.
 */
export async function share(files) {
  if (canShare(files)) {
    try {
      await navigator.share({ files });
      return true;
    } catch (error) {
      if (error.name === 'AbortError') {
        return false;
      }
    }
  }
  if (needsPictureSheet(files)) {
    showPictureSheet(files);
    return false;
  }
  await download(files);
  return true;
}

/**
 * Loads a photo at a practical size. Drawing it on a canvas also removes location data.
 * @param {File} file Photo chosen by the visitor.
 * @param {number} [maximumSize] Longest side in pixels.
 * @returns {Promise<HTMLCanvasElement>} Photo.
 */
export async function loadPhoto(file, maximumSize = 2200) {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const { naturalWidth, naturalHeight } = image;
    const scale = Math.min(1, maximumSize / Math.max(naturalWidth, naturalHeight));
    const photo = createCanvas(naturalWidth * scale, naturalHeight * scale);
    photo.getContext('2d').drawImage(image, 0, 0, photo.width, photo.height);
    return photo;
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
