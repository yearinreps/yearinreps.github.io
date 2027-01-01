/**
 * @file What the counter counts. A visitor is only ever a day and the number one.
 */

const TIME_ZONE = 'Europe/Amsterdam';
const ORIGINS = ['https://yearinreps.com', 'https://www.yearinreps.com'];
const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|facebookexternalhit/i;
const DAY_SECONDS = 86400;

/**
 * What can be counted. A browser keeps the answer for a while and does not ask again in that time,
 * so nobody has to be recognised to avoid counting twice.
 */
export const COUNTERS = {
  '/visit': { kind: 'visitors', keepSeconds: 365 * DAY_SECONDS },
  '/recap': { kind: 'recaps', keepSeconds: DAY_SECONDS },
  '/hevy-recap': { kind: 'hevyRecaps', keepSeconds: DAY_SECONDS },
};

/** How long the browsers of the owner keep the answer, so that they are not counted. */
export const OWNER_KEEP_SECONDS = 365 * DAY_SECONDS;

/**
 * Reads the totals from before the counter was added. They are settings of the Worker.
 * @param {object} env Settings.
 * @param {string} [env.STARTING_VISITORS] Number of visitors.
 * @param {string} [env.STARTING_RECAPS] Number of recaps.
 * @returns {{visitors: number, recaps: number}} Starting totals, zero when they are not set.
 */
export function readBaseline({ STARTING_VISITORS, STARTING_RECAPS }) {
  return { visitors: Number(STARTING_VISITORS) || 0, recaps: Number(STARTING_RECAPS) || 0 };
}

/**
 * Names the day of a moment in the time zone of the owner.
 * @param {Date} moment Moment.
 * @returns {string} Day as YYYY-MM-DD.
 */
export function dayOf(moment) {
  return moment.toLocaleDateString('sv-SE', { timeZone: TIME_ZONE });
}

/**
 * Tells whether a request comes from the website.
 * @param {string|null} origin Origin header.
 * @returns {boolean} Whether it may use the counter.
 */
export function isOwnSite(origin) {
  return ORIGINS.includes(origin);
}

/**
 * Tells whether a request comes from a search engine or another program.
 * @param {string|null} userAgent Name of the browser.
 * @returns {boolean} Whether to leave it out.
 */
export function isRobot(userAgent) {
  return !userAgent || ROBOT.test(userAgent);
}

/**
 * Turns the stored rows into one entry per day.
 * @param {{day: string, kind: string, count: number}[]} rows Stored rows, sorted by day.
 * @returns {{day: string, visitors: number, recaps: number, hevyRecaps: number}[]} Days on which
 *   something happened.
 */
export function toDays(rows) {
  const days = new Map();
  for (const { day, kind, count } of rows) {
    days.set(day, { day, visitors: 0, recaps: 0, hevyRecaps: 0, ...days.get(day), [kind]: count });
  }
  return [...days.values()];
}
