/**
 * @file Generates a year of training for an invented person, used for the example.
 */
import { categorizeActivity } from './import/activities.js';
import { createSession, createSet } from './import/session.js';
import { addDays, dayNumber } from './stats/calendar.js';

const SETS_PER_EXERCISE = 4;
const PLATE_STEP_KG = 2.5;
const WORKOUTS = [
  [
    ['Hip Thrust', 60, 12],
    ['Leg Press', 90, 10],
    ['Romanian Deadlift', 40, 10],
    ['Hip Abduction (Machine)', 45, 12],
  ],
  [
    ['Lat Pulldown (Cable)', 35, 10],
    ['Seated Row (Cable)', 35, 10],
    ['Face Pull (Cable)', 15, 12],
    ['Bicep Curl', 8, 10],
  ],
  [
    ['Shoulder Press', 12, 10],
    ['Chest Press (Machine)', 25, 10],
    ['Lateral Raise', 6, 12],
    ['Plank', 0, 1],
  ],
];

/**
 * Creates a repeatable random number generator.
 * @param {number} seed Start value.
 * @returns {() => number} Function that returns numbers from 0 to 1.
 */
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/**
 * Creates a gym session that gets heavier through the year.
 * @param {Date} start Start time.
 * @param {[string, number, number][]} exercises Name, starting weight and repetitions.
 * @param {number} progress Position in the year, from 0 to 1.
 * @param {number} minutes Duration.
 * @returns {import('./import/session.js').Session} Session.
 */
function createGymSession(start, exercises, progress, minutes) {
  const sets = exercises.flatMap(([exercise, startKg, reps]) => {
    const steps = Math.round((startKg * (1 + progress * 0.45)) / PLATE_STEP_KG);
    const weightKg = steps * PLATE_STEP_KG;
    return Array.from({ length: SETS_PER_EXERCISE }, () => createSet({ exercise, weightKg, reps }));
  });
  return createSession({ start, name: 'Gym', durationSeconds: minutes * 60, sets, source: 'demo' });
}

/**
 * Creates an activity without sets.
 * @param {Date} start Start time.
 * @param {string} name Activity name.
 * @param {number} minutes Duration.
 * @param {number} [distanceKm] Distance.
 * @returns {import('./import/session.js').Session} Session.
 */
function createActivity(start, name, minutes, distanceKm = 0) {
  return createSession({
    start,
    name,
    category: categorizeActivity(name),
    durationSeconds: minutes * 60,
    distanceKm,
    elevationM: distanceKm * 5,
    source: 'demo',
  });
}

/**
 * Creates the example history.
 * @param {Date} [now] Current time.
 * @returns {import('./import/session.js').Session[]} Sessions of the past year.
 */
export function createDemoSessions(now = new Date()) {
  const random = createRandom(11);
  const firstDay = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
  const dayCount = dayNumber(now) - dayNumber(firstDay);
  const sessions = [];
  let gymCount = 0;
  for (let index = 0; index < dayCount; index++) {
    const day = addDays(firstDay, index);
    const weekday = day.getDay();
    const progress = index / dayCount;
    const chance = random();
    const at = (hours, minutes) => {
      const start = new Date(day);
      start.setHours(hours, minutes);
      return start;
    };
    if ([1, 4, 6].includes(weekday) && chance < 0.78) {
      const start = at(weekday === 6 ? 10 : 18, Math.floor(random() * 50));
      const exercises = WORKOUTS[gymCount % WORKOUTS.length];
      sessions.push(createGymSession(start, exercises, progress, 45 + random() * 30));
      gymCount++;
    } else if ([0, 3].includes(weekday) && chance < 0.62) {
      const isLongRun = weekday === 0;
      const baseKm = (isLongRun ? 7 : 4.5) * (1 + progress * 0.6);
      const distanceKm = baseKm * (0.85 + random() * 0.3);
      const minutes = distanceKm * (6.2 - progress * 0.5);
      sessions.push(createActivity(at(isLongRun ? 10 : 18, 15), 'Run', minutes, distanceKm));
    } else if (weekday === 2 && chance < 0.55) {
      sessions.push(createActivity(at(19, 30), 'Reformer pilates', 50));
    }
  }
  return sessions;
}
