/**
 * @file The session model that every reader produces.
 *
 * @typedef {object} ExerciseSet
 * @property {string} exercise Exercise name as logged.
 * @property {string} category "lift" or a cardio category.
 * @property {number} weightKg Load in kilograms.
 * @property {number} reps Repetitions.
 * @property {number} seconds Duration of a timed set.
 * @property {number} distanceKm Distance covered in the set.
 * @property {boolean} isWarmup Whether the app marked it as a warm-up.
 * @property {boolean} isAssisted Whether the load is help received instead of weight lifted.
 *
 */

/**
 * @typedef {object} Session
 * @property {Date} start Local start time.
 * @property {boolean} hasTime Whether the time of day is known.
 * @property {string} name Name or activity type.
 * @property {string} category Training category.
 * @property {number|null} durationSeconds Duration, null when unknown.
 * @property {number} distanceKm Distance in kilometres.
 * @property {number} elevationM Climbing in metres.
 * @property {ExerciseSet[]} sets Logged sets, empty for activities without them.
 * @property {string} source Identifier of the app the session came from.
 * @property {boolean} [isUndated] Whether only the year of the workout is known.
 * @property {number} [fileId] Identifier of the added file.
 */
import { categorizeActivity, categorizeExercise } from './activities.js';

const MAX_DURATION_SECONDS = 24 * 3600;
const MAX_GYM_DURATION_SECONDS = 6 * 3600;
const MIN_SUMMED_DURATION_SECONDS = 300;
const STUDIO_CATEGORIES = ['pilates', 'yoga'];
const MAX_LIFTS_IN_STUDIO_CLASS = 25;

/**
 * Creates a set with safe defaults.
 * @param {Partial<ExerciseSet>} values Known values.
 * @returns {ExerciseSet} Complete set.
 */
export function createSet(values) {
  const exercise = values.exercise ?? '';
  return {
    weightKg: 0,
    reps: 0,
    seconds: 0,
    distanceKm: 0,
    isWarmup: false,
    isAssisted: /assist/i.test(exercise),
    ...values,
    exercise,
    category: categorizeExercise(exercise),
  };
}

/**
 * Derives the category of a gym session from what was done in it.
 * @param {string} name Session name.
 * @param {ExerciseSet[]} sets Logged sets.
 * @returns {string} Category id.
 */
function categorizeSets(name, sets) {
  const counts = {};
  for (const { category } of sets) {
    counts[category] = (counts[category] ?? 0) + 1;
  }
  const { lift = 0, mobility = 0, ...cardio } = counts;
  const byName = categorizeActivity(name);
  if (STUDIO_CATEGORIES.includes(byName) && lift < MAX_LIFTS_IN_STUDIO_CLASS) {
    return byName;
  }
  if (lift) {
    return 'strength';
  }
  const [mainCardio] = Object.keys(cardio).sort((a, b) => cardio[b] - cardio[a]);
  return mainCardio ?? (mobility ? 'mobility' : 'strength');
}

/**
 * Drops durations that can only come from a timer that was never stopped.
 * @param {number|null} seconds Reported duration.
 * @param {boolean} isGymLog Whether the session has logged sets.
 * @returns {number|null} Plausible duration.
 */
function plausibleDuration(seconds, isGymLog) {
  const limit = isGymLog ? MAX_GYM_DURATION_SECONDS : MAX_DURATION_SECONDS;
  return seconds && seconds <= limit ? seconds : null;
}

/**
 * Creates a complete session from the parts a reader knows about.
 * @param {Partial<Session>} values Known values.
 * @returns {Session} Complete session.
 */
export function createSession(values) {
  const sets = values.sets ?? [];
  const session = {
    hasTime: true,
    name: '',
    category: 'other',
    distanceKm: 0,
    elevationM: 0,
    ...values,
    durationSeconds: values.durationSeconds || null,
    sets,
  };
  if (sets.length) {
    session.category = categorizeSets(session.name, sets);
    session.distanceKm += sets.reduce((total, set) => total + set.distanceKm, 0);
    if (!session.durationSeconds) {
      const summed = sets.reduce((total, set) => total + set.seconds, 0);
      session.durationSeconds = summed > MIN_SUMMED_DURATION_SECONDS ? summed : null;
    }
  }
  session.durationSeconds = plausibleDuration(session.durationSeconds, sets.length > 0);
  return session;
}
