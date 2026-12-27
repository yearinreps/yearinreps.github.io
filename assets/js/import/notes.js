/**
 * @file Reads workouts from loose notes, one workout per line, optionally followed by sets.
 *
 * Example: "12 Jan legs 45 min" followed by "Squat 4x8 60 kg".
 */
import { categorizeActivity } from './activities.js';
import { detectDateOrder, parseDuration } from './dates.js';
import { ImportError } from './errors.js';
import { KG_PER_LB, KM_PER_MILE, parseNumber } from './numbers.js';
import { createSession, createSet } from './session.js';
import { findDate } from './writtenDates.js';

const DISTANCE = /(\d+(?:[.,]\d+)?)\s*(km|kilometers?|mi|miles?)\b/i;
const SETS_FIRST =
  /(\d+)\s*[x\u00d7]\s*(\d+)(?:.*?(?:@|x|\u00d7|,|\s)\s*(\d+(?:[.,]\d+)?)\s*(kg|lbs?))?/i;
const WEIGHT_FIRST = /(\d+(?:[.,]\d+)?)\s*(kg|lbs?)\s*[x\u00d7]\s*(\d+)/i;
const MEASUREMENTS =
  /[\d.,:]+\s*(km|kilometers?|miles?|mi|hours?|hrs?|h|minutes?|mins?|min|m|kg|lbs?)?\b/gi;
const PUNCTUATION = /[,;|\-\u2013:()@]+/g;
const MAX_SETS_PER_LINE = 20;

/**
 * Collapses whitespace.
 * @param {string} text Any text.
 * @returns {string} Tidy text.
 */
function tidy(text) {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Reads the sets described in a line.
 * @param {string} line Line such as "Squat 4x8 60 kg".
 * @param {string} fallbackName Exercise mentioned on an earlier line.
 * @returns {import('./session.js').ExerciseSet[]} Sets, empty when the line has none.
 */
export function extractSets(line, fallbackName) {
  const setsFirst = SETS_FIRST.exec(line);
  const weightFirst = setsFirst ? null : WEIGHT_FIRST.exec(line);
  const match = setsFirst ?? weightFirst;
  if (!match) {
    return [];
  }
  const [count, reps, weight, unit] = setsFirst
    ? [Math.min(MAX_SETS_PER_LINE, +match[1]), +match[2], match[3], match[4]]
    : [1, +match[3], match[1], match[2]];
  const weightKg = (parseNumber(weight) ?? 0) * (/lb/i.test(unit) ? KG_PER_LB : 1);
  const written = tidy(
    line
      .replace(match[0], ' ')
      .replace(/^set \d+:?/i, '')
      .replace(PUNCTUATION, ' '),
  );
  const exercise = written || fallbackName || 'Exercise';
  return Array.from({ length: count }, () => createSet({ exercise, weightKg, reps }));
}

/**
 * Starts a session draft from a dated line.
 * @param {Date} date Date of the workout.
 * @param {string} rest Line without the date.
 * @returns {object} Session draft.
 */
function createDraft(date, rest) {
  const durationSeconds = parseDuration(rest);
  const clock = /(\d{1,2}):(\d{2})(?!:)/.exec(rest);
  const hasTime = Boolean(clock && !durationSeconds);
  if (hasTime) {
    date.setHours(+clock[1], +clock[2]);
  }
  const distance = DISTANCE.exec(rest);
  const kmPerUnit = distance && /^k/i.test(distance[2]) ? 1 : KM_PER_MILE;
  const name = tidy(rest.replace(MEASUREMENTS, ' ').replace(PUNCTUATION, ' '));
  const category = categorizeActivity(name);
  return {
    start: date,
    hasTime,
    name: name || 'Workout',
    category: category === 'other' ? 'strength' : category,
    durationSeconds,
    distanceKm: distance ? parseNumber(distance[1]) * kmPerUnit : 0,
    sets: [],
    source: 'notes',
  };
}

/**
 * Reads workouts from notes.
 * @param {string} text Pasted text.
 * @param {Date} [now] Current time, used for dates without a year.
 * @returns {import('./table.js').ImportResult} Sessions and the number of unused lines.
 */
export function readNotes(text, now = new Date()) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const order = detectDateOrder(lines);
  const drafts = [];
  let lastExercise = '';
  let skippedRows = 0;
  for (const line of lines) {
    const dated = findDate(line, order, now);
    const current = drafts.at(-1);
    if (dated) {
      drafts.push(createDraft(dated.date, dated.rest));
      lastExercise = '';
    } else if (current) {
      const sets = extractSets(line, lastExercise);
      current.sets.push(...sets);
      lastExercise = sets.length ? lastExercise : line.slice(0, 60);
    } else {
      skippedRows++;
    }
  }
  if (!drafts.length) {
    throw new ImportError('notes');
  }
  return { source: 'notes', sessions: drafts.map(createSession), skippedRows };
}
