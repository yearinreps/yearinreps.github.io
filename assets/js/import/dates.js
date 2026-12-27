/**
 * @file Date and duration parsing for the many notations fitness apps use.
 *
 * @typedef {object} Moment
 * @property {Date} date Local date and time.
 * @property {boolean} hasTime Whether the source mentioned a time of day.
 */
import { parseNumber } from './numbers.js';
import { stripAccents } from './text.js';

const MONTH_PREFIXES = [
  ['jan', 'ene', 'gen'],
  ['feb', 'fev'],
  ['mar', 'mrt', 'maa', 'mrz'],
  ['apr', 'abr', 'avr'],
  ['may', 'mei', 'mai', 'mag'],
  ['jun', 'juin', 'giu'],
  ['jul', 'juil', 'lug'],
  ['aug', 'ago', 'aou'],
  ['sep', 'set'],
  ['oct', 'okt', 'ott', 'out'],
  ['nov'],
  ['dec', 'dez', 'dic'],
];
const DAY_MS = 86400000;
const EXCEL_EPOCH_OFFSET_DAYS = 25569;
const SECONDS_PER_UNIT = { h: 3600, min: 60, s: 1, ms: 0.001 };

const ISO_DATE =
  /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s,]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*([ap]\.?m\.?)?\s*(Z|UTC)?)?/i;
const TIME = /(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?\s?m\.?)?/i;
const NUMERIC_DATE = /^\D*?(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/;
const DAY_FIRST_NAMED = /(\d{1,2})\.?\s+(?:de\s+)?([a-z]\D*?)\.?,?\s+(?:de\s+)?(\d{4})/i;
const MONTH_FIRST_NAMED = /([a-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/i;

/**
 * Finds the month for a name or abbreviation in several European languages.
 * @param {string} name Month name.
 * @returns {number} Zero-based month, or -1.
 */
function monthFromName(name) {
  const word = stripAccents(name).toLowerCase();
  if (word.startsWith('juil')) {
    return 6;
  }
  if (word.startsWith('juin')) {
    return 5;
  }
  return MONTH_PREFIXES.findIndex((prefixes) => prefixes.some((prefix) => word.startsWith(prefix)));
}

/**
 * Builds a validated local moment.
 * @param {number} year Two or four digit year.
 * @param {number} month Zero-based month.
 * @param {number} day Day of the month.
 * @param {{hours?: number, minutes?: number, seconds?: number, meridiem?: string}|null} [time] Time of day.
 * @returns {Moment|null} Null when the parts do not form a real date.
 */
function createMoment(year, month, day, time = null) {
  const fullYear = year < 100 ? year + 2000 : year;
  let hours = time?.hours ?? 0;
  if (time?.meridiem) {
    hours = (hours % 12) + (/p/i.test(time.meridiem) ? 12 : 0);
  }
  const minutes = time?.minutes ?? 0;
  if (fullYear <= 1980 || fullYear >= 2100 || hours > 23 || minutes > 59) {
    return null;
  }
  const date = new Date(fullYear, month, day, hours, minutes, time?.seconds ?? 0);
  return date.getMonth() === month ? { date, hasTime: time !== null } : null;
}

/**
 * Converts regular expression groups into a time of day.
 * @param {(string|undefined)[]} groups Hours, minutes, seconds and meridiem.
 * @returns {object|null} Time parts, or null when no hour was matched.
 */
function timeFromGroups([hours, minutes, seconds, meridiem]) {
  if (hours === undefined) {
    return null;
  }
  return { hours: +hours, minutes: +minutes, seconds: +(seconds ?? 0), meridiem };
}

/**
 * Reads machine formats: spreadsheet serials, Unix timestamps and ISO dates.
 * @param {string} text Trimmed text.
 * @returns {Moment|null|undefined} Undefined when the text is not a machine format.
 */
function parseMachineDate(text) {
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const serial = Number.parseFloat(text);
    const utc = new Date(Math.round((serial - EXCEL_EPOCH_OFFSET_DAYS) * DAY_MS));
    const time = serial % 1 ? { hours: utc.getUTCHours(), minutes: utc.getUTCMinutes() } : null;
    return createMoment(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate(), time);
  }
  if (/^(\d{10}|\d{13})$/.test(text)) {
    return { date: new Date(text.length === 10 ? +text * 1000 : +text), hasTime: true };
  }
  const iso = ISO_DATE.exec(text);
  if (!iso) {
    return undefined;
  }
  const [, year, month, day, hours, minutes, seconds, meridiem, utcMarker] = iso;
  if (utcMarker) {
    const stamp = Date.UTC(+year, month - 1, +day, +hours, +minutes, +(seconds ?? 0));
    return { date: new Date(stamp), hasTime: true };
  }
  return createMoment(+year, month - 1, +day, timeFromGroups([hours, minutes, seconds, meridiem]));
}

/**
 * Parses a date in any supported notation.
 * @param {unknown} value Raw value.
 * @param {'dmy'|'mdy'} [order] How to read ambiguous dates such as 03/04/2026.
 * @returns {Moment|null} Null when no date is recognised.
 */
export function parseDate(value, order = 'dmy') {
  const text = String(value ?? '').trim();
  if (!text) {
    return null;
  }
  const machine = parseMachineDate(text);
  if (machine !== undefined) {
    return machine;
  }
  const timeMatch = TIME.exec(text);
  const time = timeMatch ? timeFromGroups(timeMatch.slice(1)) : null;
  const dayPart = stripAccents(timeMatch ? text.slice(0, timeMatch.index) : text);

  const numeric = NUMERIC_DATE.exec(dayPart);
  if (numeric) {
    const [first, second, year] = numeric.slice(1).map(Number);
    const monthFirst = second > 12 || (first <= 12 && order === 'mdy');
    return monthFirst
      ? createMoment(year, first - 1, second, time)
      : createMoment(year, second - 1, first, time);
  }
  const dayFirst = DAY_FIRST_NAMED.exec(dayPart);
  if (dayFirst && monthFromName(dayFirst[2]) >= 0) {
    return createMoment(+dayFirst[3], monthFromName(dayFirst[2]), +dayFirst[1], time);
  }
  const monthFirst = MONTH_FIRST_NAMED.exec(dayPart);
  if (monthFirst && monthFromName(monthFirst[1]) >= 0) {
    return createMoment(+monthFirst[3], monthFromName(monthFirst[1]), +monthFirst[2], time);
  }
  return null;
}

/**
 * Decides whether a column writes the day or the month first.
 * @param {unknown[]} values Cells of the date column.
 * @returns {'dmy'|'mdy'} The most likely order.
 */
export function detectDateOrder(values) {
  let monthFirst = 0;
  let dayFirst = 0;
  let twelveHourClock = 0;
  for (const value of values) {
    const match = NUMERIC_DATE.exec(String(value ?? '').trim());
    if (match) {
      dayFirst += +match[1] > 12 ? 1 : 0;
      monthFirst += +match[2] > 12 ? 1 : 0;
      twelveHourClock += /[ap]m/i.test(value) ? 1 : 0;
    }
  }
  const undecided = monthFirst === 0 && dayFirst === 0;
  return monthFirst > dayFirst || (undecided && twelveHourClock > 0) ? 'mdy' : 'dmy';
}

/**
 * Parses a duration such as "1h 5m", "00:52:10", "45 min" or a bare number.
 * @param {unknown} value Raw value.
 * @param {string} [unit] Unit of bare numbers: "h", "min", "s" or "ms".
 * @returns {number|null} Seconds, or null when nothing is recognised.
 */
export function parseDuration(value, unit = 's') {
  const text = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/(\d),(\d)/g, '$1.$2');
  if (!text || text === '--') {
    return null;
  }
  const full = /^(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(text);
  if (full) {
    return +full[1] * 3600 + +full[2] * 60 + +full[3];
  }
  const short = /^(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(text);
  if (short) {
    return unit === 'h' ? +short[1] * 3600 + +short[2] * 60 : +short[1] * 60 + +short[2];
  }
  if (!/[a-z]/.test(text)) {
    const number = parseNumber(text);
    return number === null ? null : number * (SECONDS_PER_UNIT[unit] ?? 1);
  }
  const parts = [
    ...text.matchAll(
      /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|uur|u|std|minutes?|mins?|m|seconds?|secs?|s)\b/g,
    ),
  ];
  if (!parts.length) {
    return null;
  }
  return parts.reduce((total, [, amount, name]) => {
    const isHours = /^(h|u|st)/.test(name);
    const isMinutes = name.startsWith('m');
    return total + amount * ((isHours && 3600) || (isMinutes && 60) || 1);
  }, 0);
}
