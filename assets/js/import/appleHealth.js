/**
 * @file Reads workouts from an Apple Health export.
 *
 * These exports can be gigabytes of health records. The file is read as a stream and only
 * workout elements are looked at; everything else is dropped without being parsed.
 */
import { categorizeActivity } from './activities.js';
import { parseDate } from './dates.js';
import { ImportError } from './errors.js';
import { KM_PER_MILE } from './numbers.js';
import { createSession } from './session.js';

const WORKOUT_START = '<Workout ';
const WORKOUT_END = '</Workout>';
const HEADER_LENGTH = 2000;
const CHUNKS_BETWEEN_UPDATES = 40;
const KM_PER_UNIT = { km: 1, mi: KM_PER_MILE, m: 0.001, yd: 0.0009144 };
const SECONDS_PER_UNIT = { h: 3600, hr: 3600, min: 60, s: 1, sec: 1 };
const METRES_PER_UNIT = { cm: 0.01, m: 1, ft: 0.3048 };

/**
 * Reads an attribute from the source of an element.
 * @param {string} source Element source.
 * @param {string} name Attribute name.
 * @returns {string} Attribute value, empty when absent.
 */
function attribute(source, name) {
  return new RegExp(`\\b${name}="([^"]*)"`).exec(source)?.[1] ?? '';
}

/**
 * Adds up the distance of a workout from its total or its statistics.
 * @param {string} source Workout element source.
 * @returns {number} Distance in kilometres.
 */
function distanceKm(source) {
  const total = Number.parseFloat(attribute(source, 'totalDistance'));
  if (total) {
    return total * (KM_PER_UNIT[attribute(source, 'totalDistanceUnit')] ?? 1);
  }
  return [...source.matchAll(/<WorkoutStatistics [^>]*Distance[^>]*>/g)].reduce(
    (sum, [statistic]) =>
      sum +
      (Number.parseFloat(attribute(statistic, 'sum')) || 0) *
        (KM_PER_UNIT[attribute(statistic, 'unit')] ?? 1),
    0,
  );
}

/**
 * Converts the source of a workout element to a session.
 * @param {string} source Workout element source.
 * @returns {import('./session.js').Session|null} Null when the start date is unreadable.
 */
function parseWorkout(source) {
  const moment = parseDate(attribute(source, 'startDate'));
  if (!moment) {
    return null;
  }
  const type = attribute(source, 'workoutActivityType');
  const elevation = /key="HKElevationAscended" value="([\d.]+) (\w+)"/.exec(source);
  const durationUnit = attribute(source, 'durationUnit') || 'min';
  return createSession({
    start: moment.date,
    name: type.replace('HKWorkoutActivityType', '').replace(/([a-z])([A-Z])/g, '$1 $2'),
    category: categorizeActivity(type),
    durationSeconds:
      Number.parseFloat(attribute(source, 'duration')) * (SECONDS_PER_UNIT[durationUnit] ?? 60),
    distanceKm: distanceKm(source),
    elevationM: elevation ? elevation[1] * (METRES_PER_UNIT[elevation[2]] ?? 1) : 0,
    source: `apple:${attribute(source, 'sourceName')}`,
  });
}

/**
 * Takes all complete workouts out of a text buffer.
 * @param {string} buffer Text read so far.
 * @param {import('./session.js').Session[]} sessions Receives the workouts found.
 * @returns {string} Remaining text that may hold the start of the next workout.
 */
function drainWorkouts(buffer, sessions) {
  let position = 0;
  for (;;) {
    const start = buffer.indexOf(WORKOUT_START, position);
    if (start < 0) {
      return buffer.slice(Math.max(position, buffer.length - WORKOUT_START.length));
    }
    const tagEnd = buffer.indexOf('>', start);
    const isSelfClosing = tagEnd > 0 && buffer[tagEnd - 1] === '/';
    const closing = isSelfClosing ? tagEnd : buffer.indexOf(WORKOUT_END, tagEnd);
    if (tagEnd < 0 || closing < 0) {
      return buffer.slice(start);
    }
    position = isSelfClosing ? tagEnd + 1 : closing + WORKOUT_END.length;
    const session = parseWorkout(buffer.slice(start, position));
    if (session) {
      sessions.push(session);
    }
  }
}

/**
 * Reads all workouts from an Apple Health export.
 * @param {ReadableStream<Uint8Array>} stream Content of the export.
 * @param {number} totalBytes Expected size, for progress.
 * @param {(fraction: number) => void} [onProgress] Progress callback.
 * @returns {Promise<import('./session.js').Session[]>} Sessions.
 */
export async function readAppleHealth(stream, totalBytes, onProgress = () => {}) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const sessions = [];
  let buffer = '';
  let bytesRead = 0;
  let chunks = 0;
  let isVerified = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (value) {
      buffer += decoder.decode(value, { stream: true });
      bytesRead += value.length;
    }
    if (!isVerified && (done || buffer.length > HEADER_LENGTH)) {
      if (!buffer.includes('HealthData')) {
        throw new ImportError('type');
      }
      isVerified = true;
    }
    if (isVerified) {
      buffer = drainWorkouts(buffer, sessions);
    }
    if (done) {
      break;
    }
    chunks++;
    if (chunks % CHUNKS_BETWEEN_UPDATES === 0) {
      onProgress(Math.min(0.99, bytesRead / totalBytes));
      await new Promise((resolve) => setTimeout(resolve));
    }
  }
  if (!sessions.length) {
    throw new ImportError('empty');
  }
  return sessions;
}
