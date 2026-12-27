/**
 * @file Finds dates inside running text such as notes and screenshots, also without a year.
 */
import { parseDate } from './dates.js';

const MONTH_NAMES = [
  'jan(?:uary|uari|uar|vier)?|ene(?:ro)?|gen(?:naio)?',
  'feb(?:ruary|ruari|ruar|rero|braio)?|fevr?(?:ier)?',
  'mar(?:ch|s|zo)?|mrt|maart|m[a\u00e4]rz|mrz',
  'apr(?:il|ile)?|abr(?:il)?|avr(?:il)?',
  'may(?:o)?|mei|mai|mag(?:gio)?',
  'june?|juni|juin|junio|giu(?:gno)?',
  'july?|juli|juil(?:let)?|julio|lug(?:lio)?',
  'aug(?:ust|ustus)?|ago(?:sto)?|ao[u\u00fb]t',
  'sept?(?:ember|embre|tember)?|set(?:tembre)?',
  'oct(?:ober|obre|ubre)?|okt(?:ober)?|ott(?:obre)?',
  'nov(?:ember|embre|iembre)?',
  'dec(?:ember)?|dez(?:ember)?|d[e\u00e9]c(?:embre)?|dic(?:iembre|embre)?',
].join('|');
const SHORT_DATE = /(?<![\d.,:/-])\d{1,2}[/-]\d{1,2}(?![\d.,:/-])/;
const DATE_PATTERNS = [
  /(?<!\d)\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(?!\d)/,
  /(?<!\d)\d{1,2}[-/.]\d{1,2}[-/.](?:\d{4}|\d{2})(?!\d)/,
  new RegExp(
    `(?<!\\d)\\d{1,2}(?:st|nd|rd|th)?\\.? (?:${MONTH_NAMES})\\b\\.?(?:,? ?\\d{4}\\b)?`,
    'i',
  ),
  new RegExp(`\\b(?:${MONTH_NAMES})\\.? \\d{1,2}(?:st|nd|rd|th)?\\b(?!:)(?:,? \\d{4}\\b)?`, 'i'),
  SHORT_DATE,
];
const MONTH_HEADER = new RegExp(`^(${MONTH_NAMES})\\.?,? (\\d{4})$`, 'i');

/**
 * Finds the first date in a line. Without a written year it is the most recent day that has passed.
 * @param {string} line Line of text.
 * @param {'dmy'|'mdy'} order How to read ambiguous dates.
 * @param {Date} now Latest possible day.
 * @param {number|null} [knownYear] Year mentioned earlier, for example in a heading.
 * @returns {{date: Date, rest: string}|null} The date and the line without it.
 */
export function findDate(line, order, now, knownYear = null) {
  for (const pattern of DATE_PATTERNS) {
    const match = pattern.exec(line);
    if (match) {
      const text = match[0].replace(/(\d)(?:st|nd|rd|th)/i, '$1').trim();
      const hasYear = /\d{4}/.test(text) || (text.match(/[-/.]/g) ?? []).length === 2;
      const separator = pattern === SHORT_DATE ? '/' : ' ';
      const inYear = (year) => parseDate(hasYear ? text : `${text}${separator}${year}`, order);
      const year = knownYear ?? now.getFullYear();
      const moment = inYear(year);
      const isAhead = moment && !hasYear && !knownYear && moment.date > now;
      const past = isAhead ? inYear(year - 1) : moment;
      if (past) {
        return { date: past.date, rest: line.replace(match[0], ' ') };
      }
    }
  }
  return null;
}

/**
 * Reads the year from a heading such as "December 2026".
 * @param {string} line Line of text.
 * @returns {number|null} Year, or null when the line is no month heading.
 */
export function yearFromHeading(line) {
  const match = MONTH_HEADER.exec(line.trim());
  return match ? Number(match[2]) : null;
}
