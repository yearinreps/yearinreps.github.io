/**
 * @file Reads activities.csv from a Strava archive.
 *
 * Strava translates its column names but never changes their order, and it lists some columns
 * twice. Reading by position therefore works for every language.
 */
import { categorizeActivity } from './activities.js';
import { detectDateOrder, parseDate } from './dates.js';
import { ImportError } from './errors.js';
import { parseNumber } from './numbers.js';
import { createSession } from './session.js';

const COLUMN = {
  date: 1,
  name: 2,
  type: 3,
  elapsedTime: 5,
  distanceKm: 6,
  movingTime: 16,
  distanceM: 17,
  elevationGain: 20,
};

/**
 * Converts the UTC wall clock in the file to local time.
 * @param {string} text Date cell.
 * @param {'dmy'|'mdy'} order Date order of the column.
 * @returns {Date|null} Local start time.
 */
function parseUtcDate(text, order) {
  const moment = parseDate(text, order);
  if (!moment || /Z|UTC/.test(text)) {
    return moment?.date ?? null;
  }
  const { date } = moment;
  return new Date(
    Date.UTC(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds(),
    ),
  );
}

/**
 * Determines the category, falling back to the activity name for generic types.
 * @param {string} type Activity type.
 * @param {string} name Activity name.
 * @returns {string} Category id.
 */
function categorize(type, name) {
  const byName = categorizeActivity(name);
  if (/^(workout|training)$/i.test(type.trim())) {
    return byName === 'other' ? 'strength' : byName;
  }
  const byType = categorizeActivity(type);
  return byType === 'other' ? byName : byType;
}

/**
 * Reads the rows of a Strava activities file.
 * @param {string[][]} rows Rows without the header.
 * @returns {import('./session.js').Session[]} Sessions.
 */
export function readStravaRows(rows) {
  const order = detectDateOrder(rows.map((row) => row[COLUMN.date]));
  const sessions = [];
  for (const row of rows) {
    const start = parseUtcDate(row[COLUMN.date], order);
    if (start) {
      const metres = parseNumber(row[COLUMN.distanceM]);
      sessions.push(
        createSession({
          start,
          name: row[COLUMN.name] || row[COLUMN.type],
          category: categorize(row[COLUMN.type] ?? '', row[COLUMN.name]),
          durationSeconds:
            parseNumber(row[COLUMN.movingTime]) || parseNumber(row[COLUMN.elapsedTime]),
          distanceKm: metres === null ? (parseNumber(row[COLUMN.distanceKm]) ?? 0) : metres / 1000,
          elevationM: parseNumber(row[COLUMN.elevationGain]) ?? 0,
          source: 'strava',
        }),
      );
    }
  }
  if (!sessions.length) {
    throw new ImportError('dates');
  }
  return sessions;
}
