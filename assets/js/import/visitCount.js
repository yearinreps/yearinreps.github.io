/**
 * @file Workouts for gyms that only show how often someone came, without dates.
 */
import { categorizeActivity } from './activities.js';
import { createSession } from './session.js';

const VISITS =
  /(?<![\d.,])(\d{1,3})\s+(?:keer|times|x|visits?|club visits?|gym visits?|workouts?|check-?ins?|bezoek(?:en)?|trainingen)\b/i;
const YEAR = /\b(20\d{2})\b/;

/** Largest number of visits that is accepted for one year. */
export const MAX_VISITS = 999;

/**
 * Finds a yearly total such as "In 2026 you came 126 times" in the text of a screenshot.
 * @param {string} text Recognised text.
 * @param {Date} takenAt Moment the screenshot was taken.
 * @returns {{count: number, year: number}|null} Total, or null when there is none for a year.
 */
export function findVisitCount(text, takenAt) {
  const line = text.replace(/\s+/g, ' ');
  const visits = VISITS.exec(line);
  const year = Number(YEAR.exec(line)?.[1]);
  const count = Number(visits?.[1]);
  return count && year && year <= takenAt.getFullYear() ? { count, year } : null;
}

/**
 * Creates workouts from a total. Their dates only place them in the right year, so they are marked
 * and stories about days, weeks and months leave them out.
 * @param {object} total Total.
 * @param {number} total.count Number of visits.
 * @param {number} total.year Year of the visits.
 * @param {string} total.activity Activity.
 * @param {number} [total.minutes] Usual minutes per visit, 0 when unknown.
 * @param {Date} [now] Current time.
 * @returns {import('./session.js').Session[]} Workouts without a date.
 */
export function createUndatedSessions({ count, year, activity, minutes = 0 }, now = new Date()) {
  const from = new Date(year, 0, 1);
  const to = new Date(Math.min(new Date(year, 11, 31), now));
  const dayCount = Math.round((to - from) / 86400000);
  return Array.from({ length: Math.min(count, MAX_VISITS) }, (_, index) =>
    createSession({
      start: new Date(year, 0, 1 + Math.floor((index / count) * dayCount)),
      hasTime: false,
      isUndated: true,
      name: activity,
      category: categorizeActivity(activity),
      durationSeconds: minutes * 60,
      source: 'count',
    }),
  );
}
