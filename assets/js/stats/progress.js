/**
 * @file Personal bests and progress over time.
 */
import { normalize } from '../import/text.js';
import { dayNumber } from './calendar.js';
import { maxBy, median, sumBy } from './collections.js';
import { displayName } from './exercises.js';

const DISTANCE_CATEGORIES = ['run', 'ride', 'swim', 'hike', 'walk', 'row'];
const MIN_LIFT_SESSIONS = 4;
const MIN_LIFT_SPAN_DAYS = 20;
const MIN_LIFT_REPS = 3;
const LIFT_GROWTH = { min: 0.05, max: 2 };
const MIN_RUNS = 6;
const MIN_RUN_GROWTH = 0.1;
const MIN_PACE_RUN_KM = 2.9;
const FASTEST_PLAUSIBLE_PACE = 150;

/**
 * Tells whether a set counts as weight lifted.
 * @param {import('../import/session.js').ExerciseSet} set Logged set.
 * @returns {boolean} Whether the load was lifted by the visitor.
 */
function isWeighted(set) {
  return set.category === 'lift' && !set.isAssisted && set.weightKg > 0 && set.reps > 0;
}

/**
 * Calculates the weight lifted in a session.
 * @param {import('../import/session.js').Session} session Session.
 * @returns {number} Weight times repetitions, in kilograms.
 */
export function volumeOf(session) {
  return sumBy(session.sets, (set) => (set.isAssisted ? 0 : set.weightKg * set.reps));
}

/**
 * Counts how often an exercise got heavier than ever before.
 * @param {import('../import/session.js').Session[]} history All sessions, sorted.
 * @param {import('./periods.js').Period} period Period to count in.
 * @returns {number} Number of personal bests.
 */
export function countPersonalBests(history, period) {
  const best = new Map();
  let count = 0;
  for (const session of history.filter(({ start }) => start < period.to)) {
    const today = new Map();
    for (const set of session.sets.filter(isWeighted)) {
      const exercise = normalize(set.exercise);
      today.set(exercise, Math.max(today.get(exercise) ?? 0, set.weightKg));
    }
    for (const [exercise, weightKg] of today) {
      const previous = best.get(exercise);
      if (previous !== undefined && weightKg > previous && session.start >= period.from) {
        count++;
      }
      best.set(exercise, Math.max(previous ?? 0, weightKg));
    }
  }
  return count;
}

/**
 * Collects the standout sessions and sets of a period.
 * @param {import('../import/session.js').Session[]} sessions Sessions in the period.
 * @returns {object} Heaviest set, longest session, biggest day, farthest per category, fastest run.
 */
export function findRecords(sessions) {
  const sets = sessions.flatMap((session) => session.sets).filter(isWeighted);
  const heaviestSet = maxBy(sets, (set) => set.weightKg);
  const farthest = {};
  for (const category of DISTANCE_CATEGORIES) {
    const matching = sessions.filter((session) => session.category === category);
    const best = maxBy(
      matching.filter(({ distanceKm }) => distanceKm),
      ({ distanceKm }) => distanceKm,
    );
    if (best) {
      farthest[category] = { distanceKm: best.distanceKm, sessionCount: matching.length };
    }
  }
  const paces = sessions
    .filter(
      ({ category, distanceKm, durationSeconds }) =>
        category === 'run' && distanceKm >= MIN_PACE_RUN_KM && durationSeconds,
    )
    .map(({ distanceKm, durationSeconds }) => durationSeconds / distanceKm)
    .filter((pace) => pace > FASTEST_PLAUSIBLE_PACE);
  return {
    heaviest: heaviestSet && {
      weightKg: heaviestSet.weightKg,
      exercise: displayName(heaviestSet.exercise),
    },
    longestSeconds: Math.max(
      0,
      ...sessions.map(({ durationSeconds, isUndated }) => (isUndated ? 0 : (durationSeconds ?? 0))),
    ),
    biggestVolumeKg: Math.max(0, ...sessions.map(volumeOf)),
    farthest,
    fastestPaceSecondsPerKm: paces.length ? Math.min(...paces) : null,
  };
}

/**
 * Compares the typical weight at the start of a period with the typical weight at the end.
 *
 * Medians are used so that one unusual machine cannot fake progress.
 * @param {import('../import/session.js').Session[]} sessions Sessions in the period.
 * @returns {object|null} The most convincing improvement.
 */
function findLiftProgress(sessions) {
  const byExercise = new Map();
  for (const { start, sets } of sessions) {
    for (const set of sets.filter((item) => isWeighted(item) && item.reps >= MIN_LIFT_REPS)) {
      const key = normalize(set.exercise);
      if (!byExercise.has(key)) {
        byExercise.set(key, { exercise: displayName(set.exercise), bestBySession: new Map() });
      }
      const { bestBySession } = byExercise.get(key);
      bestBySession.set(start, Math.max(bestBySession.get(start) ?? 0, set.weightKg));
    }
  }
  const candidates = [];
  for (const { exercise, bestBySession } of byExercise.values()) {
    const starts = [...bestBySession.keys()];
    const weights = [...bestBySession.values()];
    const spanDays = dayNumber(starts.at(-1)) - dayNumber(starts[0]);
    if (weights.length >= MIN_LIFT_SESSIONS && spanDays >= MIN_LIFT_SPAN_DAYS) {
      const third = Math.max(2, Math.floor(weights.length / 3));
      const from = median(weights.slice(0, third));
      const to = median(weights.slice(-third));
      const growth = to / from - 1;
      if (growth >= LIFT_GROWTH.min && growth <= LIFT_GROWTH.max) {
        const loadFactor = to >= 20 ? 1.3 : 0.8;
        const score = Math.min(growth, 1) * Math.sqrt(weights.length) * loadFactor;
        candidates.push({ kind: 'lift', exercise, from, to, growth, score });
      }
    }
  }
  return maxBy(candidates, ({ score }) => score) ?? null;
}

/**
 * Compares the longest early run with the longest recent run.
 * @param {import('../import/session.js').Session[]} sessions Sessions in the period.
 * @returns {object|null} Improvement in running distance.
 */
function findRunProgress(sessions) {
  const distances = sessions
    .filter(({ category, distanceKm }) => category === 'run' && distanceKm > 1)
    .map(({ distanceKm }) => distanceKm);
  if (distances.length < MIN_RUNS) {
    return null;
  }
  const from = Math.max(...distances.slice(0, 3));
  const to = Math.max(...distances.slice(distances.length >> 1));
  const growth = to / from - 1;
  return growth > MIN_RUN_GROWTH ? { kind: 'distance', from, to, growth } : null;
}

/**
 * Finds the best progress story of a period.
 * @param {import('../import/session.js').Session[]} sessions Sessions in the period.
 * @param {boolean} prefersRunning Whether running is the main activity.
 * @returns {object|null} Progress, or null when there is none to celebrate.
 */
export function findProgress(sessions, prefersRunning) {
  const lift = findLiftProgress(sessions);
  const run = findRunProgress(sessions);
  return prefersRunning ? (run ?? lift) : (lift ?? run);
}
