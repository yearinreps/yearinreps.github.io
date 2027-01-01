/**
 * @file Turns a table from any app into sessions.
 *
 * @typedef {object} TableOptions
 * @property {string} [delimiter] Delimiter of the source file.
 * @property {'kg'|'lb'} [weightUnit] Unit for files that do not mention one.
 * @property {'km'|'mi'|'m'} [distanceUnit] Unit for files that do not mention one.
 * @property {import('./columns.js').ColumnMap} [columns] Column choices made by the visitor.
 */

/**
 * @typedef {object} ImportResult
 * @property {string} source App id.
 * @property {import('./session.js').Session[]} sessions Sessions found.
 * @property {number} [skippedRows] Rows without a readable date.
 * @property {boolean} [needsWeightUnit] Whether the visitor should confirm the weight unit.
 * @property {boolean} [needsDistanceUnit] Whether the visitor should confirm the distance unit.
 * @property {string} [distanceUnit] Unit that was assumed.
 */
import { categorizeActivity } from './activities.js';
import {
  detectSource,
  hasBodyMeasurements,
  mapColumns,
  startAtHeader,
  startAtWidestRow,
} from './columns.js';
import { detectDateOrder, parseDate, parseDuration } from './dates.js';
import { ImportError } from './errors.js';
import { KG_PER_LB, KM_PER_MILE, parseNumber } from './numbers.js';
import { createSession, createSet } from './session.js';
import { readStravaRows } from './strava.js';
import { normalize } from './text.js';

const KM_PER_UNIT = { km: 1, mi: KM_PER_MILE, m: 0.001, ft: 0.0003048 };
const METRES_PER_FOOT = 0.3048;
const IMPLAUSIBLE_SPEED_KMH = 120;
const SAMSUNG_ACTIVITIES = {
  1001: 'Walking',
  1002: 'Running',
  9001: 'Pilates',
  9002: 'Yoga',
  10001: 'Stretching',
  11007: 'Cycling',
  13001: 'Hiking',
  14001: 'Swimming',
  15002: 'Weight machine',
  15003: 'Exercise bike',
  15005: 'Treadmill',
  15006: 'Elliptical',
};

/** Reads the rows of one table, keeping the column layout and units in one place. */
class TableReader {
  /**
   * @param {string[][]} rows Rows including the header.
   * @param {string} source App id.
   * @param {import('./columns.js').ColumnMap} columns Recognised columns.
   * @param {TableOptions} options Reader options.
   */
  constructor(rows, source, columns, options) {
    this.rows = rows.slice(1).filter((row) => row.length > 1);
    this.source = source;
    this.columns = columns;
    this.commaIsDecimal = options.delimiter === ';';
    this.weightUnit = columns.weight?.unit || options.weightUnit || 'kg';
    this.distanceUnit =
      columns.distance?.unit || options.distanceUnit || this.defaultDistanceUnit();
    this.dateOrder = detectDateOrder(this.rows.slice(0, 500).map((row) => this.cell(row, 'date')));
    this.durationUnit = columns.duration?.unit || this.guessDurationUnit();
    this.skippedRows = 0;
  }

  /**
   * @returns {boolean} Whether each row is one set instead of one activity.
   */
  get hasSets() {
    const { exercise, reps, weight, setType, setOrder, seconds } = this.columns;
    return Boolean(exercise && (reps || weight || setType || setOrder || seconds));
  }

  /**
   * @returns {string} Distance unit to assume when the file does not say.
   */
  defaultDistanceUnit() {
    if (this.source === 'samsung') {
      return 'm';
    }
    return this.weightUnit === 'lb' && this.source !== 'garmin' ? 'mi' : 'km';
  }

  /**
   * Infers the unit of bare duration numbers from their typical size.
   * @returns {string} Unit id.
   */
  guessDurationUnit() {
    const values = this.rows
      .map((row) => this.cell(row, 'duration'))
      .filter((value) => /^[\d.,\s]+$/.test(value))
      .map((value) => parseNumber(value))
      .filter((value) => value > 0)
      .sort((a, b) => a - b);
    const median = values[values.length >> 1] ?? 0;
    if (median > 60000) {
      return 'ms';
    }
    return median > 0 && median < 300 ? 'min' : 's';
  }

  /**
   * @param {string[]} row Table row.
   * @param {string} field Field name.
   * @returns {string} Cell text, empty when the column is missing.
   */
  cell(row, field) {
    const column = this.columns[field];
    return column ? String(row[column.index] ?? '').trim() : '';
  }

  /**
   * @param {string[]} row Table row.
   * @param {string} field Field name.
   * @returns {number} Numeric value, 0 when absent.
   */
  number(row, field) {
    return parseNumber(this.cell(row, field), this.commaIsDecimal) ?? 0;
  }

  /**
   * @param {string[]} row Table row.
   * @returns {number} Weight in kilograms.
   */
  weightKg(row) {
    const rowUnit = this.cell(row, 'weightUnit');
    const isPounds = rowUnit ? /lb|pound/i.test(rowUnit) : this.weightUnit === 'lb';
    return Math.max(0, this.number(row, 'weight') * (isPounds ? KG_PER_LB : 1));
  }

  /**
   * @param {string[]} row Table row.
   * @returns {number} Distance in kilometres.
   */
  distanceKm(row) {
    const rowUnit = this.cell(row, 'distanceUnit').toLowerCase();
    const named = ['km', 'mi', 'f'].find((prefix) => rowUnit.startsWith(prefix));
    const unit = rowUnit ? { km: 'km', mi: 'mi', f: 'ft' }[named] || 'm' : this.distanceUnit;
    return this.number(row, 'distance') * KM_PER_UNIT[unit];
  }

  /**
   * @param {string[]} row Table row.
   * @returns {number} Climbing in metres.
   */
  elevationM(row) {
    const unit = this.columns.elevation?.unit;
    const isFeet = unit === 'ft' || (!unit && this.distanceUnit === 'mi');
    return Math.max(0, this.number(row, 'elevation') * (isFeet ? METRES_PER_FOOT : 1));
  }

  /**
   * @param {string[]} row Table row.
   * @param {Date} start Start of the session.
   * @returns {number|null} Session duration in seconds.
   */
  durationSeconds(row, start) {
    const end = parseDate(this.cell(row, 'end'), this.dateOrder)?.date;
    if (this.hasSets) {
      return end > start
        ? (end - start) / 1000
        : parseDuration(this.cell(row, 'duration'), this.durationUnit);
    }
    return (
      parseDuration(this.cell(row, 'duration'), this.durationUnit) ??
      parseDuration(this.cell(row, 'seconds'), this.columns.seconds?.unit) ??
      (end > start ? (end - start) / 1000 : null)
    );
  }

  /**
   * Visits every row that has a readable date and counts the others.
   * @param {(row: string[], moment: import('./dates.js').Moment) => void} visit Row handler.
   */
  forEachDatedRow(visit) {
    for (const row of this.rows) {
      const moment = parseDate(this.cell(row, 'date'), this.dateOrder);
      if (moment) {
        visit(row, moment);
      } else {
        this.skippedRows++;
      }
    }
  }

  /**
   * Groups set rows into gym sessions.
   * @returns {import('./session.js').Session[]} Sessions.
   */
  readSets() {
    const drafts = new Map();
    this.forEachDatedRow((row, { date, hasTime }) => {
      const name = this.cell(row, 'workout');
      const key = `${date.getTime()}|${name}`;
      if (!drafts.has(key)) {
        drafts.set(key, {
          start: date,
          hasTime,
          name,
          durationSeconds: this.durationSeconds(row, date),
          sets: [],
          source: this.source,
        });
      }
      const exercise = this.cell(row, 'exercise');
      const setOrder = normalize(this.cell(row, 'setOrder'));
      if (exercise && !/rest|note/.test(setOrder)) {
        drafts.get(key).sets.push(
          createSet({
            exercise,
            weightKg: this.weightKg(row),
            reps: this.number(row, 'reps'),
            seconds:
              parseDuration(this.cell(row, 'seconds'), this.columns.seconds?.unit || 's') ?? 0,
            distanceKm: this.distanceKm(row),
            isWarmup: setOrder === 'w' || /warm/.test(normalize(this.cell(row, 'setType'))),
          }),
        );
      }
    });
    return [...drafts.values()]
      .filter((draft) => draft.sets.length || draft.durationSeconds)
      .map(createSession);
  }

  /**
   * Reads tables with one activity per row.
   * @returns {import('./session.js').Session[]} Sessions.
   */
  readActivities() {
    const sessions = [];
    this.forEachDatedRow((row, { date, hasTime }) => {
      const name = this.cell(row, 'workout');
      const rawType = this.cell(row, 'type') || this.cell(row, 'exercise') || name;
      const type = (this.source === 'samsung' && SAMSUNG_ACTIVITIES[rawType]) || rawType;
      const byType = categorizeActivity(type);
      const byName = categorizeActivity(name);
      const isVague = ['other', 'strength'].includes(byType) && byName !== 'other';
      const category = isVague ? byName : byType;
      let distanceKm = this.distanceKm(row);
      if (this.source === 'garmin' && category === 'swim' && distanceKm > 50) {
        distanceKm /= 1000;
      }
      sessions.push(
        createSession({
          start: date,
          hasTime,
          name: name || type,
          category,
          durationSeconds: this.durationSeconds(row, date),
          distanceKm,
          elevationM: this.elevationM(row),
          source: this.source,
        }),
      );
    });
    return sessions;
  }
}

/**
 * Repairs files whose unlabelled distances turn out to be metres.
 * @param {import('./session.js').Session[]} sessions Sessions to correct in place.
 */
function correctMetreDistances(sessions) {
  const withDistance = sessions.filter(({ distanceKm }) => distanceKm);
  const tooFast = withDistance.filter(
    ({ distanceKm, durationSeconds }) =>
      durationSeconds && distanceKm / (durationSeconds / 3600) > IMPLAUSIBLE_SPEED_KMH,
  );
  if (tooFast.length > withDistance.length / 2) {
    for (const session of sessions) {
      session.distanceKm /= 1000;
    }
  }
}

/**
 * Reads a table from any supported app.
 * @param {string[][]} allRows Rows including the header.
 * @param {TableOptions} [options] Reader options.
 * @returns {ImportResult} Sessions and follow-up questions.
 */
export function readTable(allRows, options = {}) {
  const rows = options.columns ? startAtWidestRow(allRows) : startAtHeader(allRows);
  if (rows.length < 2) {
    throw new ImportError('empty');
  }
  const source = options.columns ? 'generic' : detectSource(rows[0]);
  if (source === 'strava') {
    return { source, sessions: readStravaRows(rows.slice(1)) };
  }
  const columns = options.columns ?? mapColumns(rows[0]);
  const hasContent = ['exercise', 'type', 'workout', 'duration', 'distance'].some(
    (field) => columns[field],
  );
  if (!hasContent && hasBodyMeasurements(rows[0])) {
    throw new ImportError('measurements');
  }
  if (!columns.date || !hasContent) {
    throw new ImportError('columns', { rows: startAtWidestRow(allRows) });
  }
  const reader = new TableReader(rows, source, columns, options);
  const sessions = reader.hasSets ? reader.readSets() : reader.readActivities();
  if (!sessions.length) {
    throw new ImportError(reader.skippedRows ? 'dates' : 'empty', { rows });
  }
  const hasLabelledDistance = Boolean(columns.distance?.unit || columns.distanceUnit);
  if (!hasLabelledDistance) {
    correctMetreDistances(sessions);
  }
  return {
    source,
    sessions,
    skippedRows: reader.skippedRows,
    needsWeightUnit: Boolean(columns.weight && !columns.weight.unit && !columns.weightUnit),
    needsDistanceUnit:
      !reader.hasSets && !hasLabelledDistance && sessions.some(({ distanceKm }) => distanceKm),
    distanceUnit: reader.distanceUnit,
  };
}
