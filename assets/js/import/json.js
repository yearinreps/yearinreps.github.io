/**
 * @file Reads JSON exports that contain a list of workouts, such as Fitbit and Garmin archives.
 */
import { categorizeActivity } from './activities.js';
import { parseDate, parseDuration } from './dates.js';
import { ImportError } from './errors.js';
import { KM_PER_MILE } from './numbers.js';
import { createSession } from './session.js';
import { isTechnogym, readTechnogym } from './technogym.js';

const MAX_DEPTH = 5;
const MAX_NESTED_ITEMS = 50;
const KEYS = {
  start: [
    'startTimeLocal',
    'beginTimestamp',
    'startTime',
    'start_time',
    'start_date_local',
    'startDate',
    'start',
    'start_date',
    'date',
    'workout_perform_date',
    'originalStartTime',
  ],
  end: ['end', 'endTime', 'end_time', 'endDate', 'end_date'],
  type: [
    'activityName',
    'workoutActivityType',
    'sport_type',
    'activityType',
    'type',
    'sport',
    'name',
    'title',
    'activity',
    'exercise',
  ],
  duration: [
    'moving_time',
    'movingDuration',
    'duration',
    'activeDuration',
    'elapsed_time',
    'durationSeconds',
  ],
  distance: ['distance', 'totalDistance'],
  elevation: ['elevationGain', 'total_elevation_gain', 'elevation_gain'],
};

/**
 * Returns the first value that is present under one of several keys.
 * @param {object} item Source object.
 * @param {string} field Field name in the key table.
 * @returns {unknown} The value, or undefined.
 */
function pick(item, field) {
  return KEYS[field]
    .map((key) => item[key])
    .find((value) => value !== undefined && value !== null && value !== '');
}

/**
 * Collects every array of objects in a JSON document.
 * @param {unknown} node Current node.
 * @param {number} [depth] Current depth.
 * @returns {object[][]} Candidate lists.
 */
function collectLists(node, depth = 0) {
  if (depth > MAX_DEPTH || !node || typeof node !== 'object') {
    return [];
  }
  const children = Array.isArray(node) ? node.slice(0, MAX_NESTED_ITEMS) : Object.values(node);
  const nested = children.flatMap((child) => collectLists(child, depth + 1));
  return Array.isArray(node) && typeof node[0] === 'object' ? [node, ...nested] : nested;
}

/**
 * Converts a distance to kilometres, guessing the unit when it is not given.
 * @param {object} item Workout object.
 * @returns {number} Distance in kilometres.
 */
function distanceKm(item) {
  const raw = pick(item, 'distance');
  const isObject = raw && typeof raw === 'object';
  const amount = Number(isObject ? (raw.qty ?? raw.value) : raw) || 0;
  const unit = String((isObject ? (raw.units ?? raw.unit) : item.distanceUnit) ?? '').toLowerCase();
  if ('beginTimestamp' in item) {
    return amount / 100000;
  }
  if (unit) {
    const factors = [
      ['mi', KM_PER_MILE],
      ['k', 1],
      ['m', 0.001],
    ];
    return amount * (factors.find(([prefix]) => unit.startsWith(prefix))?.[1] ?? 1);
  }
  return 'sport_type' in item || amount > 300 ? amount / 1000 : amount;
}

/**
 * Determines the duration from start and end, or from a duration in seconds or milliseconds.
 * @param {object} item Workout object.
 * @param {Date} start Start time.
 * @returns {number|null} Duration in seconds.
 */
function durationSeconds(item, start) {
  const end = parseDate(pick(item, 'end'))?.date;
  if (end > start) {
    return (end - start) / 1000;
  }
  const raw = pick(item, 'duration');
  const amount = typeof raw === 'string' ? parseDuration(raw) : (raw ?? null);
  return amount > 36000 ? amount / 1000 : amount;
}

/**
 * Converts one object to a session.
 * @param {object} item Candidate workout.
 * @returns {import('./session.js').Session|null} Null when it is not a workout.
 */
function toSession(item) {
  if (!item || typeof item !== 'object') {
    return null;
  }
  const rawStart = pick(item, 'start');
  const usesUsDates = /^\d\d\/\d\d\/\d\d /.test(rawStart);
  const moment = parseDate(rawStart, usesUsDates ? 'mdy' : 'dmy');
  const rawType = pick(item, 'type');
  const type = rawType && typeof rawType === 'object' ? (rawType.typeKey ?? rawType.name) : rawType;
  if (!moment || !type) {
    return null;
  }
  const elevation = Number(pick(item, 'elevation')) || 0;
  const session = createSession({
    start: moment.date,
    hasTime: moment.hasTime,
    name: String(type),
    category: categorizeActivity(type),
    durationSeconds: durationSeconds(item, moment.date),
    distanceKm: distanceKm(item),
    elevationM: 'beginTimestamp' in item ? elevation / 100 : elevation,
    source: 'json',
  });
  const isWorkout = session.durationSeconds || session.distanceKm || session.category !== 'other';
  return isWorkout ? session : null;
}

/**
 * Reads the list with the most workouts from a JSON export.
 * @param {string} text File content.
 * @returns {import('./session.js').Session[]} Sessions.
 */
export function readJson(text) {
  let document;
  try {
    document = JSON.parse(text);
  } catch {
    throw new ImportError('type');
  }
  if (isTechnogym(document)) {
    return readTechnogym(document);
  }
  const candidates = collectLists(document).map((list) => list.map(toSession).filter(Boolean));
  const best = candidates.reduce((most, next) => (next.length > most.length ? next : most), []);
  if (!best.length) {
    throw new ImportError('empty');
  }
  return best;
}
