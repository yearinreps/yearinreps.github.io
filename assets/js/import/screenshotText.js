/**
 * @file Turns the text of an app screenshot into workouts that the visitor can check.
 *
 * Apps draw a history as blocks: a title, a date and a few statistics. The date is the anchor of a
 * block. Whether titles stand above or below their date is decided for the screenshot as a whole.
 *
 * @typedef {object} WorkoutDraft
 * @property {Date} date Local date, with the time of day when it was visible.
 * @property {boolean} hasTime Whether the time of day was visible.
 * @property {string} name Name or activity.
 * @property {number|null} durationSeconds Duration.
 * @property {number} distanceKm Distance.
 * @property {import('./session.js').ExerciseSet[]} sets Sets that were visible.
 */
import { categorizeActivity } from './activities.js';
import { detectDateOrder, parseDuration } from './dates.js';
import { extractSets } from './notes.js';
import { KG_PER_LB, KM_PER_MILE, parseNumber } from './numbers.js';
import { createSet } from './session.js';
import { findDate, yearFromHeading } from './writtenDates.js';

const DAY_MS = 86400000;
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const WEEKDAY = /\b(?:sun|mon|tues?|wed(?:nes)?|thur?s?|fri|sat(?:ur)?)(?:day)?\b[,.]?/gi;
const FULL_WEEKDAY = new RegExp(`\\b(${WEEKDAYS.join('|')})\\b`, 'i');
const CLOCK = /\b(\d{1,2}):(\d{2})\s*([ap])\.?m\b\.?|(?<![\d:])([01]?\d|2[0-3]):([0-5]\d)\b(?!:)/i;
const DISTANCE = /(\d+(?:[.,]\d+)?)\s*(km|kilometers?|mi|miles?)\b(?!\s*\/)/i;
const PACE =
  /\d{1,2}[:'\u2019]\d{2}["\u201d]?\s*(?:min)?\s*\/\s*(?:km|mi)|[\d.,]+\s*(?:km|mi)\s*\/\s*h/gi;
const LABELS =
  /^(?:(?:time|duration|volume|records?|prs?|distance|pace|avg|average|elev(?:ation)?|gain|calories|kcal|sets?|reps?|best set|exercises?|weight|previous|kg|lbs?|km|mi|details?|notes?|heart rate|bpm|achievements?|rpe|total)\b[\s:&+.]*)+$/i;
const NAVIGATION =
  /^(?:history|workouts?|home|profile|activit(?:y|ies)|feed|search|edit|back|done|share|see all|show more|all|filter|start workout|exercises|measure|summary|calendar|you|groups|maps|record|like|comment|follow(?:ing)?)$/i;
const REST_OR_CLIMB = /\brest\b|elev|gain|climb|calor|kcal|\bbpm\b|heart/i;
const BEST_SET_ROW =
  /^(\d{1,2})\s*[x\u00d7]\s*([a-z][^\d]*?)(?:\s+([\d.,]+)\s*(kg|lbs?)\s*[x\u00d7]\s*(\d+).*)?$/i;
const MAX_NAME_LENGTH = 40;
const MAX_SETS = 20;

/**
 * Repairs the most common reading mistakes and removes decoration.
 * @param {string} line Recognised line.
 * @returns {string} Clean line.
 */
function cleanLine(line) {
  return line
    .replace(/[|_~*\u2022\u00b7>\u00bb\u00ab=]+/g, ' ')
    .replace(/\b[lI](?=\s?h(?:r|our)?\b)/g, '1')
    .replace(/(?<=\d)[oO](?=\d|\s?(?:km|kg|m|min)\b)/g, '0')
    .replace(/(?<=\d\s?h\s?)S(?=\s?m)/g, '5')
    .replace(/(?<=\d:) (?=\d{2}\b)/g, '')
    .replace(/\b(\d{1,3}) (\d{2})(?=\s?km\b)/gi, '$1.$2')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Finds a written or relative date in a line.
 * @param {string} line Clean line.
 * @param {'dmy'|'mdy'} order Date order.
 * @param {Date} takenAt Moment the screenshot was taken.
 * @param {number|null} year Year from a heading.
 * @returns {{date: Date, rest: string}|null} Date and the rest of the line.
 */
function findAnyDate(line, order, takenAt, year) {
  const written = findDate(line, order, takenAt, year);
  if (written) {
    return written;
  }
  const today = new Date(takenAt.getFullYear(), takenAt.getMonth(), takenAt.getDate());
  const daysAgo = (days) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
  const relative = /\b(today|yesterday)\b|\b(\d{1,2}) days? ago\b/i.exec(line);
  if (relative) {
    const days = relative[2] ? Number(relative[2]) : Number(/yesterday/i.test(relative[1]));
    return { date: daysAgo(days), rest: line.replace(relative[0], ' ') };
  }
  const weekday = FULL_WEEKDAY.exec(line);
  if (weekday) {
    const days = (today.getDay() - WEEKDAYS.indexOf(weekday[1].toLowerCase()) + 7) % 7;
    return { date: daysAgo(days), rest: line.replace(weekday[0], ' ') };
  }
  return null;
}

/**
 * Finds the duration in a line, ignoring rest timers, pace and climbing.
 * @param {string} line Clean line.
 * @returns {number|null} Seconds.
 */
function findDuration(line) {
  if (REST_OR_CLIMB.test(line) && !/\d\s?h|\dm \d+s|min/i.test(line)) {
    return null;
  }
  const text = line
    .replace(PACE, ' ')
    .replace(/rest\S*.*$/i, ' ')
    .replace(/(\d[hm])(?=\d)/gi, '$1 ');
  const match =
    /\d{1,2}:\d{2}:\d{2}/.exec(text) ??
    /\d+(?:[.,]\d+)?\s?(?:hours?|hrs?|h)(?:\s?(?:and\s)?\d+\s?(?:minutes?|mins?|min|m)?\b)?/i.exec(
      text,
    ) ??
    /\d+\s?(?:minutes?|mins?|min)\b(?!\s*\/)(?:\s?\d+\s?s\w*)?/i.exec(text) ??
    /\b\d+m(?: \d+s)?\b/.exec(text);
  if (!match) {
    return null;
  }
  const written = match[0].replace(/(h\w*\s?)(\d+)$/i, '$1$2 m');
  return parseDuration(written);
}

/**
 * Finds the time of day in the rest of a dated line.
 * @param {string} text Line without its date.
 * @returns {{hours: number, minutes: number, rest: string}|null} Time of day.
 */
function findClock(text) {
  const match = CLOCK.exec(text);
  if (!match) {
    return null;
  }
  const [written, hour12, minute12, half, hour24, minute24] = match;
  const hours = half
    ? (Number(hour12) % 12) + (half.toLowerCase() === 'p' ? 12 : 0)
    : Number(hour24);
  return { hours, minutes: Number(minute12 ?? minute24), rest: text.replace(written, ' ') };
}

/**
 * Keeps only the words of a line that can be a name.
 * @param {string} line Clean line.
 * @returns {string} Name, empty when nothing usable is left.
 */
function nameFrom(line) {
  const name = line
    .replace(PACE, ' ')
    .replace(WEEKDAY, ' ')
    .replace(/[\d.,:]+\s*(?:km|mi|kg|lbs?|kcal|cal|bpm|hrs?|h|mins?|m|s|sets?|reps?)?\b/gi, ' ')
    .replace(/[^\p{L}&+'\u2019/() -]/gu, ' ')
    .replace(/\b(?:at|on|the)\b\s*$|^\s*(?:at|on)\b/gi, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-/&+']+|[\s\-/&+']+$/g, '');
  const letters = name.replace(/[^\p{L}]/gu, '').length;
  const isUsable = letters >= 3 && !LABELS.test(name) && !NAVIGATION.test(name);
  return isUsable ? name.slice(0, MAX_NAME_LENGTH) : '';
}

/**
 * Tells whether a line can be a title: words, without measurements or sets.
 * @param {string|undefined} line Clean line.
 * @returns {boolean} Whether it looks like a title.
 */
function isTitle(line) {
  return Boolean(
    line &&
    nameFrom(line) &&
    !BEST_SET_ROW.test(line) &&
    !DISTANCE.test(line) &&
    !findDuration(line) &&
    !/\d\s*(?:kg|lbs?)\b/i.test(line),
  );
}

/**
 * Decides whether titles stand above their date.
 * @param {string[]} lines Clean lines.
 * @param {number[]} anchors Indexes of dated lines.
 * @returns {boolean} True when titles come first.
 */
function titlesComeFirst(lines, anchors) {
  const score = (offset) => {
    const titles = anchors.map((index) => lines[index + offset]).filter(isTitle);
    const recognised = titles.filter((title) => categorizeActivity(title) !== 'other');
    return titles.length + recognised.length / (anchors.length + 1);
  };
  return score(-1) >= score(1);
}

/**
 * Reads the sets on a line, in the notations of a history list or a workout page.
 * @param {string} line Clean line.
 * @param {string} exercise Exercise mentioned before.
 * @returns {import('./session.js').ExerciseSet[]} Sets.
 */
function readSets(line, exercise) {
  const row = BEST_SET_ROW.exec(line);
  if (row) {
    const [, count, name, weight, unit, reps] = row;
    const weightKg = (parseNumber(weight) ?? 0) * (/lb/i.test(unit ?? '') ? KG_PER_LB : 1);
    return Array.from({ length: Math.min(MAX_SETS, Number(count)) }, (_, index) =>
      createSet({
        exercise: name.trim(),
        weightKg: index === 0 ? weightKg : 0,
        reps: index === 0 ? Number(reps ?? 0) : 0,
      }),
    );
  }
  const isLoggedSet = /\d\s*(?:kg|lbs?)\s*[x\u00d7]\s*\d/i.test(line);
  return isLoggedSet && exercise
    ? extractSets(line.replace(/^\d+\s+(?=\d)|\breps?\b/gi, ''), exercise)
    : [];
}

/**
 * Builds one draft from the lines of a block.
 * @param {{date: Date, rest: string}} dated Date and the rest of its line.
 * @param {string} title Title line, possibly empty.
 * @param {string[]} details Other lines of the block.
 * @returns {WorkoutDraft} Draft.
 */
function buildDraft({ date, rest }, title, details) {
  const clock = findClock(rest);
  const restOfLine = clock ? clock.rest : rest;
  if (clock) {
    date.setHours(clock.hours, clock.minutes);
  }
  const measured = [restOfLine, title, ...details];
  const durationSeconds = measured.map(findDuration).find(Boolean) ?? null;
  const distance = measured
    .map((line) => DISTANCE.exec(line.replace(PACE, ' ')))
    .find((match) => match !== null);
  const kmPerUnit = distance && /^k/i.test(distance[2]) ? 1 : KM_PER_MILE;
  const sets = [];
  let exercise = '';
  for (const line of details) {
    const found = readSets(line, exercise);
    sets.push(...found);
    exercise = !found.length && isTitle(line) ? nameFrom(line) : exercise;
  }
  const fallback = details.find((line) => categorizeActivity(nameFrom(line)) !== 'other') ?? '';
  return {
    date,
    hasTime: clock !== null,
    name: nameFrom(title) || nameFrom(restOfLine) || nameFrom(fallback),
    durationSeconds,
    distanceKm: distance ? parseNumber(distance[1], true) * kmPerUnit : 0,
    sets,
  };
}

/**
 * Finds the workouts in the text of one screenshot.
 * @param {string} text Recognised text, one line per row on the screen.
 * @param {Date} takenAt Moment the screenshot was taken, for words such as "yesterday".
 * @returns {WorkoutDraft[]} Drafts in the order of the screenshot, empty when no dates were found.
 */
export function readScreenshotText(text, takenAt) {
  const lines = text.split('\n').map(cleanLine).filter(Boolean);
  const order = detectDateOrder(lines);
  const dates = new Map();
  let year = null;
  lines.forEach((line, index) => {
    const headingYear = yearFromHeading(line);
    year = headingYear ?? year;
    const dated = headingYear ? null : findAnyDate(line, order, takenAt, year);
    if (dated && dated.date <= takenAt) {
      dates.set(index, dated);
    }
  });
  const anchors = [...dates.keys()];
  const titlesFirst = titlesComeFirst(lines, anchors);
  return anchors.map((anchor, position) => {
    const next = anchors[position + 1] ?? lines.length + 1;
    const dated = dates.get(anchor);
    const inline = nameFrom(dated.rest);
    const neighbour = lines[anchor + (titlesFirst ? -1 : 1)];
    const hasOwnTitle = !inline && !dates.has(anchor + (titlesFirst ? -1 : 1));
    const title = hasOwnTitle && isTitle(neighbour) ? neighbour : inline;
    const isTitleAbove = titlesFirst && !inline;
    const details = lines.slice(anchor + 1, isTitleAbove ? Math.max(anchor + 1, next - 1) : next);
    return buildDraft(dated, title, details);
  });
}

/**
 * Removes workouts that are visible in more than one overlapping screenshot.
 * @param {WorkoutDraft[]} drafts Drafts of all screenshots.
 * @returns {WorkoutDraft[]} Unique drafts, oldest first.
 */
export function uniqueDrafts(drafts) {
  const byKey = new Map();
  for (const draft of drafts) {
    const day = Math.floor((draft.date - draft.date.getTimezoneOffset() * 60000) / DAY_MS);
    const key = [day, draft.name.toLowerCase(), Math.round((draft.durationSeconds ?? 0) / 60)];
    const known = byKey.get(key.join());
    if (!known || known.sets.length < draft.sets.length) {
      byKey.set(key.join(), draft);
    }
  }
  return [...byKey.values()].sort((a, b) => a.date - b.date);
}
