/**
 * @file Calendar arithmetic that is safe around daylight saving time.
 */
const DAY_MS = 86400000;

/**
 * Numbers local calendar days consecutively.
 * @param {Date} date Local date.
 * @returns {number} Day number.
 */
export function dayNumber(date) {
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

/**
 * Numbers weeks consecutively, starting on Monday.
 * @param {Date} date Local date.
 * @returns {number} Week number.
 */
export function weekNumber(date) {
  return Math.floor((dayNumber(date) + 3) / 7);
}

/**
 * Returns the weekday with Monday as 0.
 * @param {Date} date Local date.
 * @returns {number} Weekday from 0 to 6.
 */
export function weekdayIndex(date) {
  return (date.getDay() + 6) % 7;
}

/**
 * Moves a date by a number of calendar days.
 * @param {Date} date Local date.
 * @param {number} days Days to add.
 * @returns {Date} Midnight of the resulting day.
 */
export function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * Lists every calendar day in a half-open range.
 * @param {Date} from First day.
 * @param {Date} to Day after the last one.
 * @returns {Date[]} Days.
 */
export function daysBetween(from, to) {
  return Array.from({ length: dayNumber(to) - dayNumber(from) }, (_, index) =>
    addDays(from, index),
  );
}

/**
 * Finds the longest run of consecutive numbers.
 * @param {number[]} values Day or week numbers, in any order.
 * @returns {number} Length of the longest run.
 */
export function longestRun(values) {
  const sorted = [...new Set(values)].sort((a, b) => a - b);
  let best = 0;
  let current = 0;
  sorted.forEach((value, index) => {
    current = value === sorted[index - 1] + 1 ? current + 1 : 1;
    best = Math.max(best, current);
  });
  return best;
}
