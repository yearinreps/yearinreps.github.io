/**
 * @file Reads the export of the Technogym app, which holds the machines people logged in to.
 *
 * Every machine is a separate record with a list of name and value pairs. Machines have a number
 * instead of a name, so the records of one day become one workout. The name of the club is ignored.
 */
import { categorizeActivity } from './activities.js';
import { parseDate } from './dates.js';
import { createSession, createSet } from './session.js';

const METRES_PER_KM = 1000;
const MACHINE = 'Strength machine';

/**
 * Turns name and value pairs into an object with numbers.
 * @param {{n: string, v: number|string}[]} [pairs] Pairs.
 * @returns {{[name: string]: number}} Values by name.
 */
function toValues(pairs = []) {
  return Object.fromEntries(pairs.map(({ n, v }) => [n, Number(v) || 0]));
}

/**
 * Tells whether a document is a Technogym export.
 * @param {unknown} document Parsed JSON.
 * @returns {boolean} Whether it has Technogym records.
 */
export function isTechnogym(document) {
  const [record] = Array.isArray(document) ? document : [];
  return Boolean(record?.performedData?.pr ?? record?.physicalActivityData?.pr);
}

/**
 * Recognises the kind of machine from what it measured.
 * @param {{[name: string]: number}} values Measured values.
 * @param {boolean} hasWeights Whether weights were lifted.
 * @returns {string} Category id.
 */
function categoryOf(values, hasWeights) {
  if ('RowingDistance' in values || 'RowingSplit' in values) {
    return 'row';
  }
  if (hasWeights) {
    return 'strength';
  }
  return 'AvgRunningCadence' in values ? 'run' : 'hiit';
}

/**
 * Reads what one machine recorded.
 * @param {object} record Record of a machine.
 * @returns {object|null} Moment, duration, distance, category and sets.
 */
function readMachine(record) {
  const moment = parseDate(record.on, 'dmy');
  if (!moment) {
    return null;
  }
  const values = toValues(record.performedData.pr);
  const exercise = `${MACHINE} (${record.phId ?? 'unknown'})`;
  const sets = (record.performedData.st ?? [])
    .map(({ pr }) => toValues(pr))
    .filter(({ IsoWeight, IsoReps }) => IsoWeight && IsoReps)
    .map(({ IsoWeight, IsoReps }) => createSet({ exercise, weightKg: IsoWeight, reps: IsoReps }));
  return {
    ...moment,
    sets,
    seconds: values.Duration ?? 0,
    distanceKm: (values.RowingDistance ?? values.HDistance ?? 0) / METRES_PER_KM,
    category: categoryOf(values, sets.length > 0 || 'TotalIsoWeight' in values),
  };
}

/**
 * Combines the machines of one day.
 * @param {object[]} machines Machines, sorted by time.
 * @returns {import('./session.js').Session} Workout.
 */
function toWorkout(machines) {
  const secondsBy = {};
  for (const { category, seconds } of machines) {
    secondsBy[category] = (secondsBy[category] ?? 0) + seconds;
  }
  const [category] = Object.keys(secondsBy).sort((a, b) => secondsBy[b] - secondsBy[a]);
  const [{ date, hasTime }] = machines;
  return createSession({
    start: date,
    hasTime,
    name: 'Gym',
    category,
    durationSeconds: machines.reduce((total, { seconds }) => total + seconds, 0),
    distanceKm: machines.reduce((total, { distanceKm }) => total + distanceKm, 0),
    sets: machines.flatMap(({ sets }) => sets),
    source: 'technogym',
  });
}

/**
 * Reads the workouts from one file of a Technogym export.
 * @param {object[]} records Records of machines or outdoor activities.
 * @returns {import('./session.js').Session[]} Workouts.
 */
export function readTechnogym(records) {
  const byDay = new Map();
  const outdoor = [];
  for (const record of records) {
    const values = toValues(record.physicalActivityData?.pr);
    const moment = parseDate(record.performedDate, 'dmy');
    if (record.physicalActivityData && moment) {
      outdoor.push(
        createSession({
          start: moment.date,
          hasTime: moment.hasTime,
          name: String(record.activityName ?? ''),
          category: categorizeActivity(record.activityName),
          durationSeconds: values.Duration,
          distanceKm: (values.HDistance ?? 0) / METRES_PER_KM,
          source: 'technogym',
        }),
      );
    }
    const machine = record.performedData ? readMachine(record) : null;
    if (machine) {
      const day = machine.date.toDateString();
      byDay.set(day, [...(byDay.get(day) ?? []), machine]);
    }
  }
  const indoor = [...byDay.values()].map((machines) =>
    toWorkout(machines.sort((a, b) => a.date - b.date)),
  );
  return [...indoor, ...outdoor].sort((a, b) => a.start - b.start);
}
