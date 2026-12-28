/**
 * @file The periods a recap can cover.
 *
 * @typedef {object} Period
 * @property {string} id Unique id.
 * @property {number} [year] Calendar year, for year recaps.
 * @property {number} [months] Number of months, for rolling recaps.
 * @property {boolean} [isAllTime] Whether the period covers every workout there is.
 * @property {Date} from First day.
 * @property {Date} to Day after the last one.
 * @property {number} count Number of sessions inside the period.
 */
import { addDays } from './calendar.js';

const ALL_TIME_YEARS = 2;
const ROLLING_MONTHS = [6, 3, 1];
const MONTHS_THAT_LOOK_BACK = 2;

/**
 * Returns the first day of a rolling period, respecting shorter months.
 * @param {Date} now Current time.
 * @param {number} months Months to look back.
 * @returns {Date} First day of the period.
 */
function rollingStart(now, months) {
  const lastDay = new Date(now.getFullYear(), now.getMonth() - months + 1, 0).getDate();
  const day = Math.min(now.getDate(), lastDay);
  return new Date(now.getFullYear(), now.getMonth() - months, day + 1);
}

/**
 * Lists the available periods and picks the default.
 *
 * In January and February the default is last year, because that is the recap people want then.
 * Workouts of which only the year is known can't be counted per month, so then there are only years.
 * @param {import('../import/session.js').Session[]} sessions Sorted sessions.
 * @param {Date} [now] Current time.
 * @returns {{periods: Period[], defaultId: string}} Periods and default choice.
 */
export function listPeriods(sessions, now = new Date()) {
  const countBetween = (from, to) =>
    sessions.filter(({ start }) => start >= from && start < to).length;
  const createPeriod = (values) => ({ ...values, count: countBetween(values.from, values.to) });

  const years = [...new Set(sessions.map(({ start }) => start.getFullYear()))]
    .sort((a, b) => b - a)
    .map((year) =>
      createPeriod({
        id: `year-${year}`,
        year,
        from: new Date(year, 0, 1),
        to: new Date(year + 1, 0, 1),
      }),
    );
  const hasUndated = sessions.some(({ isUndated }) => isUndated);
  const hasAllTime = !hasUndated || years.length >= ALL_TIME_YEARS;
  const allTime = sessions.slice(0, hasAllTime ? 1 : 0).map(({ start }) =>
    createPeriod({
      id: 'all-time',
      isAllTime: true,
      from: addDays(start, 0),
      to: addDays(now, 1),
    }),
  );
  const rolling = (hasUndated ? [] : ROLLING_MONTHS).map((months) =>
    createPeriod({
      id: `months-${months}`,
      months,
      from: rollingStart(now, months),
      to: addDays(now, 1),
    }),
  );
  const wantedYear = now.getFullYear() - (now.getMonth() < MONTHS_THAT_LOOK_BACK ? 1 : 0);
  const preferred = years.find(({ year }) => year === wantedYear) ?? years[0] ?? rolling[0];
  return { periods: [...years, ...allTime, ...rolling], defaultId: preferred.id };
}
