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
const WEEKDAY = new RegExp(
  `(?<!\\p{L})(?:${[
    '(?:sun|mon|tues?|wed(?:nes)?|thur?s?|fri|sat(?:ur)?)(?:day)?',
    '(?:maan|dins|woens|donder|vrij|zater|zon)dag',
    '(?:mon|diens|donners|frei|sams|sonn)tag|mittwoch|sonnabend',
    '(?:lun|mar|mercre|jeu|vendre|same)di|dimanche',
    'lunes|martes|mi[e\u00e9]rcoles|jueves|viernes|s[a\u00e1]bado|domingo',
    '(?:luned|marted|mercoled|gioved|venerd)[i\u00ec]|sabato|domenica',
  ].join('|')})(?!\\p{L})[,.]?`,
  'giu',
);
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
const GYM_VISIT =
  /\bcheck[ -]?ins?\b|\bvisit(?:s|es|as?)?\b|\b(?:club|gym)bezoek|\bbezoek(?:en)?\b|\bbesuche?\b|\bentradas?\b/i;
const GYM = 'Gym';
const TIME_RANGE =
  /\b([01]?\d|2[0-3]):(\d{2})\s?(?:-|\u2013|to|tot|bis|\u00e0)\s?([01]?\d|2[0-3]):(\d{2})\b(?!:)/i;
const TWO_TIMES = /\b([01]\d|2[0-3]):(\d{2}) ([01]\d|2[0-3]):(\d{2})\b(?!:)/;
const HOUR_WORDS = /\b(?:uur|std|stunden?|heures?|horas?|ore)\b/gi;
const MINUTE_WORDS = /\bminut\p{L}*/giu;
const MAX_NAME_LENGTH = 40;
const MAX_SETS = 20;
const USUAL_SHARE = 0.8;
const SHORTEST_GAP_SECONDS = 0.05;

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
    .replace(/\b(\d{1,2}) ?de (?=\p{L})/giu, '$1 ')
    .replace(/\b(\d{1,2})(?=\p{L}{3,9}\.? \d{4}\b)/gu, '$1 ')
    .replace(/ de (?=20\d{2}\b)/gi, ' ')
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
  const relative =
    /\b(today|yesterday|vandaag|gisteren)\b|\b(\d{1,2}) (?:days? ago|dagen geleden)\b/i.exec(line);
  if (relative) {
    const days = relative[2] ? Number(relative[2]) : Number(/^[yg]/i.test(relative[1]));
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
    .replace(HOUR_WORDS, 'h')
    .replace(MINUTE_WORDS, 'min')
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
 * Finds the times of checking in and checking out.
 * @param {string} line Clean line.
 * @returns {{hours: number, minutes: number, seconds: number}|null} Start and duration.
 */
function findTimeRange(line) {
  const match = TIME_RANGE.exec(line) ?? TWO_TIMES.exec(line);
  if (!match) {
    return null;
  }
  const [startHour, startMinute, endHour, endMinute] = match.slice(1).map(Number);
  const minutes = endHour * 60 + endMinute - startHour * 60 - startMinute;
  return minutes > 0 ? { hours: startHour, minutes: startMinute, seconds: minutes * 60 } : null;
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
 * Compares lists in which a title and duration stand above their date with lists in which they
 * stand below it. In between two dates both look the same, so the edges of the page decide.
 * @param {string[]} lines Clean lines.
 * @param {number[]} anchors Indexes of dated lines.
 * @returns {number} Above zero when dates come last, below zero when they come first.
 */
function compareEdges(lines, anchors) {
  const isMeasured = (line) =>
    Boolean(line && !isTitle(line) && (findDuration(line) || DISTANCE.test(line)));
  const isBlock = (title, measured) =>
    !anchors.includes(title) &&
    !anchors.includes(measured) &&
    isTitle(lines[title]) &&
    isMeasured(lines[measured]);
  const above = anchors.filter((index) => isBlock(index - 2, index - 1)).length;
  const below = anchors.filter((index) => isBlock(index + 1, index + 2)).length;
  return above - below;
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
  const range = [rest, title, ...details].map(findTimeRange).find(Boolean) ?? null;
  const clock =
    findClock(rest) ??
    (range && { ...range, rest }) ??
    findClock(details.find((line) => GYM_VISIT.test(line)) ?? '');
  const restOfLine = clock && findClock(rest) ? clock.rest : rest;
  if (clock) {
    date.setHours(clock.hours, clock.minutes);
  }
  const measured = [restOfLine, title, ...details];
  const durationSeconds = range?.seconds ?? measured.map(findDuration).find(Boolean) ?? null;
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
 * Splits a page into drafts.
 * @param {string[]} lines Clean lines.
 * @param {Map<number, {date: Date, rest: string}>} dates Dated lines by index.
 * @param {boolean} datesComeLast Whether every block ends with its date.
 * @returns {WorkoutDraft[]} Drafts in the order of the page.
 */
function readBlocks(lines, dates, datesComeLast) {
  const anchors = [...dates.keys()];
  if (datesComeLast) {
    return anchors.map((anchor, position) => {
      const block = lines.slice(position ? anchors[position - 1] + 1 : 0, anchor);
      const titleIndex = block.findLastIndex(isTitle);
      return buildDraft(dates.get(anchor), block[titleIndex] ?? '', block.slice(titleIndex + 1));
    });
  }
  const titlesFirst = titlesComeFirst(lines, anchors);
  return anchors.map((anchor, position) => {
    const next = anchors[position + 1] ?? lines.length + 1;
    const dated = dates.get(anchor);
    const inline = nameFrom(dated.rest);
    const neighbour = lines[anchor + (titlesFirst ? -1 : 1)];
    const hasOwnTitle = !inline && !dates.has(anchor + (titlesFirst ? -1 : 1));
    const title = hasOwnTitle && isTitle(neighbour) ? neighbour : inline;
    const isTitleAbove = titlesFirst && !inline;
    const end = isTitleAbove && isTitle(lines[next - 1]) ? next - 1 : next;
    const details = lines.slice(anchor + 1, Math.max(anchor + 1, end));
    return buildDraft(dated, title, details);
  });
}

/**
 * Splits recognised text into lines and finds the dates.
 * @param {string} text Recognised text, one line per row on the screen.
 * @param {Date} takenAt Moment the screenshot was taken, for words such as "yesterday".
 * @returns {{lines: string[], dates: Map<number, {date: Date, rest: string}>}} Page.
 */
function readPage(text, takenAt) {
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
  return { lines, dates };
}

/**
 * Decides whether dates come last in a list, from all the pictures of that list together.
 * @param {string[]} texts Recognised texts.
 * @param {Date} takenAt Moment the pictures were taken.
 * @returns {boolean} Whether every workout ends with its date.
 */
export function findDatesLast(texts, takenAt) {
  const scores = texts.map((text) => {
    const { lines, dates } = readPage(text, takenAt);
    return compareEdges(lines, [...dates.keys()]);
  });
  return scores.reduce((total, score) => total + score, 0) > 0;
}

/**
 * Finds the workouts in the text of one screenshot.
 * @param {string} text Recognised text, one line per row on the screen.
 * @param {Date} takenAt Moment the screenshot was taken, for words such as "yesterday".
 * @param {boolean} [datesComeLast] Whether every workout ends with its date.
 * @returns {WorkoutDraft[]} Drafts in the order of the screenshot, empty when no dates were found.
 */
export function readScreenshotText(text, takenAt, datesComeLast = findDatesLast([text], takenAt)) {
  const { lines, dates } = readPage(text, takenAt);
  const drafts = readBlocks(lines, dates, datesComeLast);
  if (!lines.some((line) => GYM_VISIT.test(line))) {
    return drafts;
  }
  return drafts.map((draft) =>
    categorizeActivity(draft.name) === 'other' ? { ...draft, name: GYM } : draft,
  );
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

/**
 * Tells how much of a history list was understood.
 * @param {WorkoutDraft[]} drafts Drafts of one picture.
 * @returns {number} Higher is better.
 */
export function rateDrafts(drafts) {
  return drafts.reduce(
    (score, { name, durationSeconds, distanceKm }) =>
      score +
      2 +
      Number(Boolean(durationSeconds || distanceKm)) +
      Number(Boolean(name)) * 0.5 +
      Number(categorizeActivity(name) !== 'other'),
    0,
  );
}

/**
 * Leaves out dates that break the order of the list, because those were misread.
 * @param {WorkoutDraft[]} drafts Drafts of one frame, from top to bottom.
 * @returns {WorkoutDraft[]} The longest part that is in order.
 */
function keepInOrder(drafts) {
  const longest = (isBefore) => {
    const chains = [];
    for (const draft of drafts) {
      const best = chains
        .filter((chain) => isBefore(chain.at(-1).date, draft.date))
        .reduce((known, chain) => (chain.length > known.length ? chain : known), []);
      chains.push([...best, draft]);
    }
    return chains.reduce((known, chain) => (chain.length > known.length ? chain : known), []);
  };
  const newestFirst = longest((above, below) => above >= below);
  const oldestFirst = longest((above, below) => above <= below);
  return newestFirst.length >= oldestFirst.length ? newestFirst : oldestFirst;
}

/**
 * Lets the frames vote on a duration. When it is a tie the longest one wins, because digits get
 * lost more often than added.
 * @param {(number|null)[]} durations Durations read in different frames.
 * @returns {number|null} Seconds.
 */
function voteOnDuration(durations) {
  const votes = new Map();
  for (const seconds of durations.filter(Boolean)) {
    votes.set(seconds, (votes.get(seconds) ?? 0) + 1);
  }
  const [winner] = [...votes].sort(([a, first], [b, second]) => second - first || b - a);
  return winner?.[0] ?? null;
}

/**
 * Combines everything the frames say about one day.
 * @param {WorkoutDraft[][]} versions Drafts of that day, per frame.
 * @returns {WorkoutDraft[]} Best version.
 */
function mergeDay(versions) {
  const [best] = [...versions].sort((a, b) => rateDrafts(b) - rateDrafts(a));
  const similar = versions.filter(({ length }) => length === best.length);
  return best.map((draft, index) => ({
    ...draft,
    durationSeconds: voteOnDuration(similar.map((version) => version[index].durationSeconds)),
  }));
}

/**
 * Combines the frames of a recording. A workout is in several frames and can be cut off at the edge
 * of the screen, so every day is taken from the frame that shows it best. A date that was seen
 * once, without the duration that the rest of the list has, was misread.
 * @param {WorkoutDraft[][]} frames Drafts per frame.
 * @returns {WorkoutDraft[]} Drafts, oldest first.
 */
export function mergeFrames(frames) {
  const versionsByDay = new Map();
  for (const drafts of frames.map(keepInOrder)) {
    for (const day of new Set(drafts.map(dayOf))) {
      const sameDay = drafts.filter((draft) => dayOf(draft) === day);
      versionsByDay.set(day, [...(versionsByDay.get(day) ?? []), sameDay]);
    }
  }
  const isMeasured = ({ durationSeconds, distanceKm }) => Boolean(durationSeconds || distanceKm);
  const days = [...versionsByDay.values()].map((versions) => ({
    drafts: mergeDay(versions),
    isSeenOnce: versions.length === 1,
  }));
  const all = days.flatMap(({ drafts }) => drafts);
  const usuallyMeasured = all.filter(isMeasured).length > all.length * USUAL_SHARE;
  return days
    .flatMap(({ drafts, isSeenOnce }) =>
      usuallyMeasured && isSeenOnce ? drafts.filter(isMeasured) : drafts,
    )
    .sort((a, b) => a.date - b.date);
}

/**
 * Finds the moments between frames that have no day in common.
 * @param {{time: number, drafts: WorkoutDraft[]}[]} frames Frames in order.
 * @returns {number[]} Seconds from the start.
 */
export function findGaps(frames) {
  return frames.slice(1).flatMap((frame, index) => {
    const before = frames[index];
    const days = new Set(before.drafts.map(dayOf));
    const isConnected = frame.drafts.some((draft) => days.has(dayOf(draft)));
    const isWide = frame.time - before.time > SHORTEST_GAP_SECONDS;
    return isConnected || !isWide ? [] : [(before.time + frame.time) / 2];
  });
}

/**
 * Names the day of a draft.
 * @param {WorkoutDraft} draft Draft.
 * @returns {string} Day.
 */
function dayOf({ date }) {
  return date.toDateString();
}
