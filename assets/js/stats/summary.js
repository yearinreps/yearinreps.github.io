/**
 * @file Turns sessions into the numbers behind every story.
 */
import { normalize } from '../import/text.js';
import { addDays, dayNumber, longestRun, weekdayIndex, weekNumber } from './calendar.js';
import { increment, maxBy, sumBy, toShares } from './collections.js';
import { displayName, kitOf, muscleOf, stationOf } from './exercises.js';
import { pickAnimal, pickExercise, pickKind, pickVibe } from './personality.js';
import { countPersonalBests, findProgress, findRecords, volumeOf } from './progress.js';

const DAYPARTS = [
  ['early', 4, 8],
  ['morning', 8, 11],
  ['midday', 11, 14],
  ['afternoon', 14, 17],
  ['evening', 17, 21],
];
const MIN_CARDIO_BLOCK_SECONDS = 120;
const MIN_MIX_SHARE = 0.02;
const TOP_EXERCISE_COUNT = 8;
const MS_PER_DAY = 86400000;
const MONTHS_PER_YEAR = 12;

/**
 * Names the part of the day an hour belongs to.
 * @param {number} hour Hour from 0 to 23.
 * @returns {string} Daypart id.
 */
export function daypartOf(hour) {
  return DAYPARTS.find(([, from, to]) => hour >= from && hour < to)?.[0] ?? 'night';
}

/**
 * Splits training over categories. Cardio blocks inside a gym session count as cardio.
 * @param {import('../import/session.js').Session[]} sessions Sessions.
 * @param {number} totalSeconds Total duration.
 * @returns {object} Counts, distances, climbing and shares per category.
 */
function summarizeCategories(sessions, totalSeconds) {
  const countByCategory = {};
  const distanceByCategory = {};
  const secondsByCategory = {};
  for (const session of sessions) {
    increment(countByCategory, session.category);
    increment(distanceByCategory, session.category, session.distanceKm);
    let remaining = session.durationSeconds ?? 0;
    for (const { category, seconds } of session.sets) {
      const isCardioBlock = category !== 'lift' && category !== session.category;
      if (isCardioBlock && seconds > MIN_CARDIO_BLOCK_SECONDS) {
        const block = Math.min(remaining, seconds);
        increment(secondsByCategory, category, block);
        remaining -= block;
      }
    }
    increment(secondsByCategory, session.category, remaining);
  }
  const hasDurations = totalSeconds >= 60 * sessions.length;
  const shares = toShares(hasDurations ? secondsByCategory : countByCategory);
  const mix = shares.filter(({ share }) => share >= MIN_MIX_SHARE);
  return {
    countByCategory,
    distanceByCategory,
    secondsByCategory: hasDurations ? secondsByCategory : null,
    distanceKm: sumBy(sessions, ({ distanceKm }) => distanceKm),
    elevationM: sumBy(sessions, ({ elevationM }) => elevationM),
    categoryShare: Object.fromEntries(shares.map(({ id, share }) => [id, share])),
    mix,
    mainCategory: shares[0].id,
  };
}

/**
 * Counts sessions per weekday and per month. When all time spans more than a year, the same months
 * of different years are added together.
 * @param {import('../import/session.js').Session[]} sessions Sessions.
 * @param {import('./periods.js').Period} period Period.
 * @param {Date} endDate Last day that has passed.
 * @returns {object} Weekday and month figures.
 */
function summarizeCalendar(sessions, period, endDate) {
  const weekdays = Array(7).fill(0);
  const countByMonth = {};
  const monthNumber = (date) => date.getFullYear() * 12 + date.getMonth();
  for (const { start } of sessions) {
    weekdays[weekdayIndex(start)]++;
    increment(countByMonth, monthNumber(start));
  }
  const mostSessions = Math.max(...weekdays);
  const firstMonth = monthNumber(period.from);
  const monthCount = monthNumber(endDate) - firstMonth + 1;
  const combinesYears = Boolean(period.isAllTime) && monthCount > MONTHS_PER_YEAR;
  const months = combinesYears
    ? Array.from({ length: MONTHS_PER_YEAR }, (_, month) => ({
        month,
        count: sessions.filter(({ start }) => start.getMonth() === month).length,
      }))
    : Array.from({ length: monthCount }, (_, index) => ({
        month: (firstMonth + index) % MONTHS_PER_YEAR,
        count: countByMonth[firstMonth + index] ?? 0,
      }));
  return {
    weekdays,
    favoriteWeekday: weekdays.indexOf(mostSessions),
    hasWeekdayTie: weekdays.filter((count) => count === mostSessions).length > 1,
    months,
    bestMonth: maxBy(months, ({ count }) => count),
    combinesYears,
  };
}

/**
 * Summarises the time of day, when enough sessions mention it.
 * @param {import('../import/session.js').Session[]} sessions Sessions.
 * @returns {object} Hour counts and the favourite daypart, or nulls.
 */
function summarizeTimeOfDay(sessions) {
  const timed = sessions.filter(({ hasTime }) => hasTime).map(({ start }) => start);
  const atMidnight = timed.filter((start) => start.getHours() === 0 && start.getMinutes() === 0);
  const isReliable =
    timed.length >= sessions.length * 0.6 && atMidnight.length < timed.length * 0.5;
  if (!isReliable) {
    return { hours: null, daypart: null, daypartCounts: {}, timeOfDayCount: 0 };
  }
  const hours = Array(24).fill(0);
  const daypartCounts = {};
  for (const start of timed) {
    hours[start.getHours()]++;
    increment(daypartCounts, daypartOf(start.getHours()));
  }
  const order = [...DAYPARTS.map(([id]) => id), 'night'];
  return {
    hours,
    daypart: maxBy(order, (id) => daypartCounts[id] ?? 0),
    daypartCounts,
    timeOfDayCount: timed.length,
  };
}

/**
 * Summarises consistency.
 * @param {import('../import/session.js').Session[]} sessions Sessions.
 * @param {import('./periods.js').Period} period Period.
 * @param {Date} endDate Last day that has passed.
 * @returns {object} Streaks and weekly rhythm.
 */
function summarizeConsistency(sessions, period, endDate) {
  const starts = sessions.map(({ start }) => start);
  const weeks = starts.map(weekNumber);
  const firstDay = new Date(Math.max(period.from, starts[0]));
  const weekCount = Math.max(1, weekNumber(endDate) - weekNumber(firstDay) + 1);
  const periodDays = dayNumber(endDate) - dayNumber(period.from) + 1;
  return {
    dayStreak: longestRun(starts.map(dayNumber)),
    weekStreak: longestRun(weeks),
    weekCount,
    weekRate: new Set(weeks).size / weekCount,
    sessionsPerWeek: sessions.length / Math.max(1, periodDays / 7),
  };
}

/**
 * Summarises everything that was logged set by set.
 * @param {import('../import/session.js').Session[]} sessions Sessions.
 * @returns {object} Set counts, top exercises, muscles and stations.
 */
function summarizeSets(sessions) {
  const sets = sessions
    .flatMap((session) => session.sets)
    .filter((set) => !set.isWarmup || set.weightKg);
  const lifts = sets.filter(({ category }) => category === 'lift');
  const byExercise = new Map();
  const muscleCounts = {};
  const stationCounts = {};
  const kitCounts = {};
  for (const { exercise } of lifts) {
    const name = displayName(exercise);
    const key = normalize(name);
    const entry = byExercise.get(key) ?? { name, setCount: 0 };
    entry.setCount++;
    byExercise.set(key, entry);
    const muscle = muscleOf(exercise);
    if (muscle && muscle !== 'mobility') {
      increment(muscleCounts, muscle);
    }
    const kit = kitOf(exercise);
    if (kit) {
      increment(kitCounts, kit);
    }
    const station = stationOf(exercise);
    if (station) {
      increment(stationCounts, station);
    }
  }
  const muscles = toShares(muscleCounts);
  return {
    setCount: sets.length,
    liftSetCount: lifts.length,
    reps: sumBy(sets, ({ reps }) => reps),
    averageReps: lifts.length ? sumBy(lifts, ({ reps }) => reps) / lifts.length : 0,
    exerciseCount: new Set(sets.map(({ exercise }) => normalize(exercise))).size,
    topExercises: [...byExercise.values()]
      .filter(({ name }) => muscleOf(name) !== 'mobility')
      .sort((a, b) => b.setCount - a.setCount)
      .slice(0, TOP_EXERCISE_COUNT),
    muscles,
    muscleShare: Object.fromEntries(muscles.map(({ id, share }) => [id, share])),
    stations: toShares(stationCounts),
    kitCounts,
  };
}

/**
 * Counts the sessions in the comparable period before this one.
 * @param {import('../import/session.js').Session[]} history All sessions.
 * @param {import('./periods.js').Period} period Period.
 * @param {Date} endDate Last day that has passed.
 * @returns {number} Number of sessions.
 */
function countPreviousSessions(history, period, endDate) {
  const from = period.year
    ? new Date(period.year - 1, 0, 1)
    : new Date(period.from - (period.to - period.from));
  const to = period.year
    ? new Date(period.year - 1, endDate.getMonth(), endDate.getDate() + 1)
    : period.from;
  return history.filter(({ start }) => start >= from && start < to).length;
}

/**
 * Summarises one period.
 * @param {import('../import/session.js').Session[]} history All sessions, sorted by start.
 * @param {import('./periods.js').Period} period Period to summarise.
 * @param {Date} [now] Current time.
 * @returns {object|null} Summary, or null when the period has no sessions.
 */
export function summarize(history, period, now = new Date()) {
  const latest = new Date(now.getTime() + MS_PER_DAY);
  const sessions = history.filter(
    ({ start }) => start >= period.from && start < period.to && start <= latest,
  );
  if (!sessions.length) {
    return null;
  }
  const endDate = new Date(Math.min(addDays(period.to, -1), now));
  const seconds = sumBy(sessions, ({ durationSeconds }) => durationSeconds);
  const summary = {
    period,
    sessions,
    isUndated: sessions.some(({ isUndated }) => isUndated),
    sessionCount: sessions.length,
    trainingDays: new Set(sessions.map(({ start }) => dayNumber(start))),
    seconds,
    timedCount: sessions.filter(({ durationSeconds }) => durationSeconds).length,
    volumeKg: sumBy(sessions, volumeOf),
    personalBests: countPersonalBests(history, period),
    previousCount: countPreviousSessions(history, period, endDate),
    ...summarizeCategories(sessions, seconds),
    ...summarizeCalendar(sessions, period, endDate),
    ...summarizeTimeOfDay(sessions),
    ...summarizeConsistency(sessions, period, endDate),
    ...summarizeSets(sessions),
    ...findRecords(sessions),
  };
  summary.progress = findProgress(sessions, summary.categoryShare.run > 0.4);
  summary.vibe = pickVibe(summary);
  summary.animal = pickAnimal(summary);
  summary.exercise = pickExercise(summary);
  summary.kind = pickKind(summary);
  return summary;
}
