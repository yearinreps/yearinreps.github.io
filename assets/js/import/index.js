/**
 * @file Entry point for reading files. Detects the format and hands over to the right reader.
 *
 * @typedef {import('./screenRecording.js').Moment &
 *   {drafts: import('./screenshotText.js').WorkoutDraft[]}} Frame
 */
import { readAppleHealth } from './appleHealth.js';
import { decompress, listEntries, openEntry, readEntryText } from './archive.js';
import { ImportError } from './errors.js';
import { readFitFile } from './fit.js';
import { readGpsFile } from './gps.js';
import { readJson } from './json.js';
import { readNotes } from './notes.js';
import { readSpreadsheetRows } from './spreadsheet.js';
import { Recording } from './screenRecording.js';
import {
  findDatesLast,
  findGaps,
  mergeFrames,
  rateDrafts,
  readScreenshotText,
  uniqueDrafts,
} from './screenshotText.js';
import { readTable } from './table.js';
import { parseDelimited } from './text.js';
import { TextReader } from './textRecognition.js';
import { findVisitCount } from './visitCount.js';

const MAX_FILE_BYTES = 200e6;
const MAX_ARCHIVE_FILES = 4000;
const PICTURE = /\.(jpe?g|png|webp|gif|bmp|hei[cf]|avif)$/i;
const UNSUPPORTED = /\.(pdf|docx?|xls|numbers|pages|db)$/i;
const READABLE_IN_ARCHIVE = /\.(csv|tsv|txt|gpx|tcx|json|fit)(\.gz)?$/i;
const FILMING_SHARE = 0.2;
const READING_SHARE = 0.7;
const MAX_GAP_ROUNDS = 6;
const WORKOUT_JSON = /exercis|activit|workout|session/i;

/**
 * Tells whether a file is a picture, such as a screenshot.
 * @param {File} file File chosen by the visitor.
 * @returns {boolean} Whether it is a picture.
 */
export function isPicture(file) {
  return file.type.startsWith('image/') || PICTURE.test(file.name);
}

/**
 * Returns the moment a picture or video was made.
 * @param {File} file File.
 * @returns {Date} Moment, now when it is unknown.
 */
function momentOf(file) {
  return file.lastModified ? new Date(file.lastModified) : new Date();
}

/**
 * Finds the workouts in screenshots. The result still needs a check by the visitor.
 * @param {File[]} files Screenshots.
 * @param {(fraction: number) => void} [onProgress] Progress callback.
 * @returns {Promise<import('./screenshotText.js').WorkoutDraft[]>} Drafts, oldest first.
 */
export async function readScreenshots(files, onProgress = () => {}) {
  const judge = (text) => rateDrafts(readScreenshotText(text, new Date()));
  const reader = new TextReader(judge);
  const texts = await reader.read(files, onProgress).finally(() => reader.close());
  const drafts = texts.flatMap((text, index) => readScreenshotText(text, momentOf(files[index])));
  if (!drafts.length) {
    const visits = texts.map((text, index) => findVisitCount(text, momentOf(files[index])));
    throw new ImportError('screenshot', { visits: visits.find(Boolean) ?? null });
  }
  return uniqueDrafts(drafts);
}

/**
 * Reads moments in a recording.
 * @param {import('./screenRecording.js').Moment[]} moments Moments.
 * @param {TextReader} reader Text reader.
 * @param {(texts: string[]) => import('./screenshotText.js').WorkoutDraft[][]} parse Finds the
 *   workouts in every text.
 * @param {(fraction: number) => void} [onProgress] Progress callback.
 * @returns {Promise<Frame[]>} Moments in which workouts were found.
 */
async function readMoments(moments, reader, parse, onProgress) {
  const texts = await reader.read(
    moments.map(({ picture }) => picture),
    onProgress,
  );
  const found = parse(texts);
  return moments
    .map((moment, index) => ({ ...moment, drafts: found[index] }))
    .filter(({ drafts }) => drafts.length);
}

/**
 * Reads the moments in between frames that have no workout in common, because the list may have
 * scrolled past something there.
 * @param {Frame[]} frames Frames in order.
 * @param {Recording} recording Recording.
 * @param {(moments: import('./screenRecording.js').Moment[]) => Promise<Frame[]>} read Reads
 *   moments.
 * @returns {Promise<Frame[]>} All frames.
 */
async function fillGaps(frames, recording, read) {
  let complete = frames;
  let gaps = findGaps(complete);
  for (let round = 0; gaps.length && round < MAX_GAP_ROUNDS; round++) {
    const moments = [];
    for (const time of gaps) {
      moments.push(await recording.takeMoment(time));
    }
    const times = new Set(gaps);
    complete = [...complete, ...(await read(moments))].sort((a, b) => a.time - b.time);
    gaps = findGaps(complete).filter((time) => !times.has(time));
  }
  return complete;
}

/**
 * Finds the workouts in a screen recording of a scrolling list. The result needs a check as well.
 * @param {File} file Screen recording.
 * @param {(fraction: number) => void} [onProgress] Progress callback.
 * @returns {Promise<{pictures: Blob[], drafts: import('./screenshotText.js').WorkoutDraft[]}>} The
 *   moments that were read and the drafts, oldest first.
 */
export async function readRecording(file, onProgress = () => {}) {
  const takenAt = momentOf(file);
  const recording = await Recording.open(file);
  const reader = new TextReader((text) => rateDrafts(readScreenshotText(text, takenAt)), true);
  let datesLast = null;
  const parse = (texts) => {
    datesLast ??= findDatesLast(texts, takenAt);
    return texts.map((text) => readScreenshotText(text, takenAt, datesLast));
  };
  try {
    const moments = await recording.findMoments((part) => onProgress(part * FILMING_SHARE));
    const frames = await readMoments(moments, reader, parse, (part) =>
      onProgress(FILMING_SHARE + part * READING_SHARE),
    );
    const complete = await fillGaps(frames, recording, (more) => readMoments(more, reader, parse));
    const drafts = mergeFrames(complete.map((frame) => frame.drafts));
    if (!drafts.length) {
      throw new ImportError('recordingnothing');
    }
    return { pictures: complete.map(({ picture }) => picture), drafts };
  } finally {
    recording.close();
    await reader.close();
  }
}

/**
 * Reads delimited text.
 * @param {string} text File content.
 * @param {import('./table.js').TableOptions} options Reader options.
 * @returns {import('./table.js').ImportResult} Import result.
 */
function readDelimitedText(text, options) {
  const { rows, delimiter } = parseDelimited(text);
  return readTable(rows, { ...options, delimiter });
}

/**
 * Decodes a text file, trying UTF-16 and UTF-8 before falling back to Windows-1252.
 * @param {Blob} file Text file.
 * @returns {Promise<string>} File content.
 */
async function decodeText(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes);
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/**
 * Reads every workout file in a mixed archive.
 * @param {import('./archive.js').ArchiveEntry[]} entries Archive entries.
 * @param {import('./table.js').TableOptions} options Reader options.
 * @returns {Promise<import('./table.js').ImportResult>} Import result.
 */
async function readMixedArchive(entries, options) {
  const candidates = entries
    .filter(({ name }) => READABLE_IN_ARCHIVE.test(name))
    .filter(({ name }) => !/\.json$/i.test(name) || WORKOUT_JSON.test(name))
    .slice(0, MAX_ARCHIVE_FILES);
  const sessions = [];
  const sources = new Set();
  let lastError = null;
  for (const entry of candidates) {
    try {
      const content = await new Response(await openEntry(entry)).blob();
      const result = await readFile(new File([content], entry.name.split('/').pop()), options);
      sessions.push(...result.sessions);
      sources.add(result.source);
    } catch (error) {
      lastError = error;
    }
  }
  if (!sessions.length) {
    throw entries.length === 1 && lastError ? lastError : new ImportError('zipnothing');
  }
  return { source: sources.size === 1 ? [...sources][0] : 'zip', sessions };
}

/**
 * Reads a zip archive: a spreadsheet, a Strava archive, a health export or loose files.
 * @param {Blob} file Archive.
 * @param {import('./table.js').TableOptions} options Reader options.
 * @param {(fraction: number) => void} [onProgress] Progress callback.
 * @returns {Promise<import('./table.js').ImportResult>} Import result.
 */
async function readArchive(file, options, onProgress) {
  const entries = await listEntries(file);
  if (entries.some(({ name }) => name === 'xl/workbook.xml')) {
    return readTable(await readSpreadsheetRows(entries), options);
  }
  const strava = entries.find(({ name }) => /(^|\/)activities\.csv$/i.test(name));
  if (strava) {
    return readDelimitedText(await readEntryText(strava), options);
  }
  const [healthExport] = entries
    .filter(({ name, size }) => /\.xml$/i.test(name) && !/cda/i.test(name) && size > 1000)
    .sort((a, b) => b.size - a.size);
  if (healthExport) {
    const stream = await openEntry(healthExport);
    return {
      source: 'apple',
      sessions: await readAppleHealth(stream, healthExport.size, onProgress),
    };
  }
  return readMixedArchive(entries, options);
}

/**
 * Reads a plain text file by extension and content.
 * @param {File} file Text file.
 * @param {import('./table.js').TableOptions} options Reader options.
 * @returns {Promise<import('./table.js').ImportResult>} Import result.
 */
async function readTextFile(file, options) {
  const text = await decodeText(file);
  if (/\.(gpx|tcx)$/i.test(file.name)) {
    return { source: 'gps', sessions: readGpsFile(text) };
  }
  if (/\.json$/i.test(file.name) || /^\s*[[{]/.test(text)) {
    return { source: 'json', sessions: readJson(text) };
  }
  return /\.(txt|md)$/i.test(file.name)
    ? readPastedText(text, options)
    : readDelimitedText(text, options);
}

/**
 * Reads workouts from any supported file.
 * @param {File} file File chosen by the visitor.
 * @param {import('./table.js').TableOptions} [options] Reader options.
 * @param {(fraction: number) => void} [onProgress] Progress callback for large files.
 * @returns {Promise<import('./table.js').ImportResult>} Import result.
 */
export async function readFile(file, options = {}, onProgress = undefined) {
  if (!file.size) {
    throw new ImportError('empty');
  }
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (signature[0] === 0x1f && signature[1] === 0x8b) {
    const content = await new Response(decompress(file.stream(), 'gzip')).blob();
    return readFile(new File([content], file.name.replace(/\.gz$/i, '')), options, onProgress);
  }
  if (String.fromCharCode(...signature.slice(8, 12)) === '.FIT') {
    return { source: 'fit', sessions: readFitFile(await file.arrayBuffer()) };
  }
  if (signature[0] === 0x50 && signature[1] === 0x4b) {
    return readArchive(file, options, onProgress);
  }
  if (/\.xml$/i.test(file.name)) {
    return {
      source: 'apple',
      sessions: await readAppleHealth(file.stream(), file.size, onProgress),
    };
  }
  if (UNSUPPORTED.test(file.name) || file.size > MAX_FILE_BYTES) {
    throw new ImportError('type');
  }
  return readTextFile(file, options);
}

/**
 * Reads text pasted by the visitor: a table from a spreadsheet, or loose notes.
 * @param {string} text Pasted text.
 * @param {import('./table.js').TableOptions} [options] Reader options.
 * @returns {import('./table.js').ImportResult} Import result.
 */
export function readPastedText(text, options = {}) {
  try {
    return readDelimitedText(text, options);
  } catch {
    return readNotes(text);
  }
}
