/**
 * @file Wording and number formatting of the private stats page.
 */
const LOCALE = 'en-GB';

/**
 * Formats a number.
 * @param {number} value Number.
 * @param {number} [decimals] Most decimals to show.
 * @returns {string} Text such as "1,284".
 */
export function formatNumber(value, decimals = 0) {
  return value.toLocaleString(LOCALE, { maximumFractionDigits: decimals });
}

/**
 * Formats a day.
 * @param {string} day Day as YYYY-MM-DD.
 * @param {object} [parts] Parts to show.
 * @returns {string} Text such as "2 January".
 */
export function formatDay(day, parts = { day: 'numeric', month: 'long' }) {
  return new Date(day).toLocaleDateString(LOCALE, { ...parts, timeZone: 'UTC' });
}

/**
 * Picks the singular or plural.
 * @param {number} count Number.
 * @param {string} one Singular.
 * @param {string} many Plural.
 * @returns {string} Number with its noun.
 */
export function plural(count, one, many) {
  return `${formatNumber(count)} ${count === 1 ? one : many}`;
}

/**
 * Lists the key figures of the report. Figures that need more data stay out until there is enough.
 * @param {object} figures Figures.
 * @returns {{label: string, value: string, detail: string}[]} Key figures.
 */
export function listKeyFigures({ visitors, recaps, recapsPerHundred, perDay, busiest, week }) {
  return [
    { label: 'Visitors', value: formatNumber(visitors), detail: 'in total' },
    { label: 'Recaps created', value: formatNumber(recaps), detail: 'in total' },
    recapsPerHundred !== null && {
      label: 'Recap rate',
      value: formatNumber(recapsPerHundred),
      detail: 'recaps per 100 visitors',
    },
    { label: 'Last 7 days', value: formatNumber(week.visitors), detail: 'visitors' },
    {
      label: 'Daily average',
      value: formatNumber(perDay, perDay < 10 ? 1 : 0),
      detail: 'visitors a day',
    },
    busiest && {
      label: 'Busiest day',
      value: formatNumber(busiest.visitors),
      detail: `visitors on ${formatDay(busiest.day)}`,
    },
  ].filter(Boolean);
}

/**
 * Describes the recaps with a connected Hevy account. Only for the page, not for the picture.
 * @param {object} figures Figures.
 * @returns {{label: string, value: string, detail: string}} Key figure.
 */
export function describeHevyRecaps({ hevyRecaps }) {
  return {
    label: 'With Hevy login',
    value: formatNumber(hevyRecaps),
    detail: 'of all recaps',
  };
}

/**
 * Writes the totals as one sentence, for a resume or a post.
 * @param {object} figures Figures.
 * @returns {string} Sentence.
 */
export function describeTotals({ visitors, recaps }) {
  return `${plural(visitors, 'visitor', 'visitors')} and ${plural(recaps, 'recap', 'recaps')} made on yearinreps.com.`;
}
