/**
 * @file Takes still pictures from a screen recording of a scrolling list, inside the browser.
 *
 * Reading text is slow, so only the moments that show something new are kept. How far the list has
 * scrolled follows from comparing tiny versions of the picture, a tenth of a second apart.
 *
 * @typedef {object} Moment
 * @property {number} time Seconds from the start.
 * @property {Blob} picture Picture of the screen.
 */
import { ImportError } from './errors.js';

const RECORDING = /\.(mp4|m4v|mov|webm|3gp|mkv)$/i;
const STEP_SECONDS = 0.1;
const TINY = { width: 40, height: 400 };
const SCROLL_AREA = { from: 72, to: 348 };
const SHORTEST_OVERLAP = 40;
const NEW_PART = 0.45;
const CERTAIN_MATCH = 9;
const STILL = 1.5;
const LONGEST_STILL_STEP = 1.6;
const JUMP_PENALTY = 0.012;
const MAX_PICTURES = 400;
const LOAD_CHANCES = 3;
const LOAD_TIMEOUT_MS = 12000;
const PICTURE_QUALITY = 0.9;

/**
 * Tells whether a file is a video, such as a screen recording.
 * @param {File} file File chosen by the visitor.
 * @returns {boolean} Whether it is a video.
 */
export function isRecording(file) {
  return file.type.startsWith('video/') || RECORDING.test(file.name);
}

/**
 * Waits for an event of the video, and gives up when the video cannot be played.
 * @param {HTMLVideoElement} video Video.
 * @param {string} name Event name.
 * @returns {Promise<void>} Resolves after the event.
 */
function waitFor(video, name) {
  return new Promise((resolve, reject) => {
    const events = new AbortController();
    const finish = (settle, value) => {
      clearTimeout(timer);
      events.abort();
      settle(value);
    };
    const fail = () => finish(reject, new ImportError('recording'));
    const timer = setTimeout(fail, LOAD_TIMEOUT_MS);
    video.addEventListener(name, () => finish(resolve), { signal: events.signal });
    video.addEventListener('error', fail, { signal: events.signal });
  });
}

/**
 * Shrinks the current frame to a column of grey values, leaving out bars that stay in place.
 * @param {HTMLVideoElement} video Video.
 * @param {CanvasRenderingContext2D} context Context of a tiny canvas.
 * @returns {Float32Array} Grey values, row by row.
 */
function takeTinyPicture(video, context) {
  context.drawImage(video, 0, 0, TINY.width, TINY.height);
  const rows = SCROLL_AREA.to - SCROLL_AREA.from;
  const { data } = context.getImageData(0, SCROLL_AREA.from, TINY.width, rows);
  return Float32Array.from({ length: rows * TINY.width }, (_, index) => data[index * 4 + 1]);
}

/**
 * Compares two tiny pictures as if the list moved a number of rows in between.
 * @param {Float32Array} before Earlier picture.
 * @param {Float32Array} after Later picture.
 * @param {number} shift Rows the list moved up.
 * @returns {number} Average difference in grey value.
 */
function differenceAt(before, after, shift) {
  const { width } = TINY;
  const rows = before.length / width;
  const from = Math.max(0, -shift);
  const to = Math.min(rows, rows - shift);
  let total = 0;
  for (let row = from; row < to; row += 2) {
    for (let column = 0; column < width; column++) {
      total += Math.abs(after[row * width + column] - before[(row + shift) * width + column]);
    }
  }
  return total / (Math.ceil((to - from) / 2) * width);
}

/**
 * Finds how many rows the list moved between two tiny pictures.
 *
 * Rows of a list look alike, so a movement close to the previous one is preferred.
 * @param {Float32Array} before Earlier picture.
 * @param {Float32Array} after Later picture.
 * @param {number} expected Movement in the step before.
 * @returns {{shift: number, difference: number}} Movement in rows and how badly it matches.
 */
export function findShift(before, after, expected) {
  const rows = before.length / TINY.width;
  const unmoved = differenceAt(before, after, 0);
  if (unmoved < STILL) {
    return { shift: 0, difference: unmoved };
  }
  let best = { shift: 0, difference: Infinity, cost: Infinity };
  for (let shift = SHORTEST_OVERLAP - rows; shift <= rows - SHORTEST_OVERLAP; shift++) {
    const difference = differenceAt(before, after, shift);
    const cost = difference + Math.abs(shift - expected) * JUMP_PENALTY;
    if (cost < best.cost) {
      best = { shift, difference, cost };
    }
  }
  return best;
}

/**
 * Saves the current frame as a picture.
 * @param {HTMLVideoElement} video Video.
 * @returns {Promise<Blob>} Picture.
 */
async function takePicture(video) {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  const picture = await new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', PICTURE_QUALITY);
  });
  canvas.width = 0;
  if (!picture) {
    throw new ImportError('recording');
  }
  return picture;
}

/** A screen recording that is open for taking pictures. Close it when everything is read. */
export class Recording {
  /**
   * Opens a recording. A browser sometimes fails to start a video, so it gets a few chances.
   * @param {File} file Screen recording.
   * @param {number} [chances] Number of times to try.
   * @returns {Promise<Recording>} Opened recording.
   */
  static async open(file, chances = LOAD_CHANCES) {
    const video = document.createElement('video');
    const recording = new Recording(video, URL.createObjectURL(file));
    Object.assign(video, { muted: true, playsInline: true, preload: 'auto' });
    try {
      const loaded = waitFor(video, 'loadeddata');
      video.src = recording.address;
      video.load();
      await loaded;
      if (!video.videoWidth || !Number.isFinite(video.duration)) {
        throw new ImportError('recording');
      }
      return recording;
    } catch (error) {
      recording.close();
      if (chances <= 1) {
        throw error;
      }
      return Recording.open(file, chances - 1);
    }
  }

  /**
   * @param {HTMLVideoElement} video Video.
   * @param {string} address Object URL of the file.
   */
  constructor(video, address) {
    this.video = video;
    this.address = address;
  }

  /** Frees the video. */
  close() {
    this.video.removeAttribute('src');
    this.video.load();
    URL.revokeObjectURL(this.address);
  }

  /**
   * Goes to a moment in the video. Safari reports nothing when it is already there.
   * @param {number} seconds Moment.
   */
  async goTo(seconds) {
    const { currentTime, readyState } = this.video;
    if (currentTime === seconds && readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      return;
    }
    const arrived = waitFor(this.video, 'seeked');
    this.video.currentTime = seconds;
    await arrived;
  }

  /**
   * Takes a picture at one moment.
   * @param {number} time Seconds from the start.
   * @returns {Promise<Moment>} Moment with its picture.
   */
  async takeMoment(time) {
    await this.goTo(time);
    return { time, picture: await takePicture(this.video) };
  }

  /**
   * Walks through the video and keeps a picture every time enough of the list is new.
   * @param {(fraction: number) => void} onProgress Progress from 0 to 1.
   * @returns {Promise<Moment[]>} Moments in order.
   */
  async findMoments(onProgress) {
    const { video } = this;
    const { duration } = video;
    const canvas = document.createElement('canvas');
    Object.assign(canvas, TINY);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const rows = SCROLL_AREA.to - SCROLL_AREA.from;
    const moments = [];
    const keep = async (time) => moments.push({ time, picture: await takePicture(video) });
    let previous = null;
    let shift = 0;
    let moved = 0;
    let time = 0;
    let pause = STEP_SECONDS;
    while (time < duration && moments.length < MAX_PICTURES) {
      await this.goTo(time);
      const current = takeTinyPicture(video, context);
      if (previous && pause > STEP_SECONDS && differenceAt(previous, current, 0) >= STILL) {
        time += STEP_SECONDS - pause;
        pause = STEP_SECONDS;
        continue;
      }
      const step = previous
        ? findShift(previous, current, shift)
        : { shift: 0, difference: Infinity };
      const isLost = step.difference > CERTAIN_MATCH;
      shift = isLost ? 0 : step.shift;
      moved += shift;
      if (isLost || Math.abs(moved) >= rows * NEW_PART) {
        await keep(time);
        moved = 0;
      }
      const isStill = !isLost && shift === 0;
      previous = current;
      pause = isStill ? Math.min(LONGEST_STILL_STEP, pause * 2) : STEP_SECONDS;
      time += pause;
      onProgress(Math.min(1, time / duration));
    }
    if (moved !== 0) {
      await keep(video.currentTime);
    }
    return moments;
  }
}
