/**
 * @file Recognises what each column of an export means, whatever app or language it came from.
 *
 * @typedef {object} Column
 * @property {number} index Position in the row.
 * @property {string} unit Unit mentioned in the header, or an empty string.
 *
 * @typedef {{[field: string]: Column}} ColumnMap
 */
import { normalize, stripAccents } from './text.js';

const COLUMN_ALIASES = {
  date: [
    'start time',
    'workout timestamp',
    'workout start time',
    'start time local',
    'starttimelocal',
    'activity date',
    'workout date',
    'date',
    'start date',
    'started at',
    'start',
    'datetime',
    'datum',
    'datum van activiteit',
    'aktivitatsdatum',
    'fecha',
    'fecha de la actividad',
    "date de l'activite",
    'data',
    'data attivita',
    'day',
    'begin timestamp',
    'starttime',
  ],
  end: ['end time', 'workout end time', 'end date', 'ended at', 'finish time'],
  workout: [
    'workout name',
    'title',
    'workout',
    'activity name',
    'naam activiteit',
    'routine',
    'session',
    'name',
    'titel',
    'titulo',
    'titre',
    'class',
    'class name',
  ],
  type: [
    'fitness discipline',
    'activity type',
    'type',
    'sport',
    'activity',
    'activiteittype',
    'type activiteit',
    'aktivitatsart',
    'aktivitatstyp',
    'tipo de actividad',
    "type d'activite",
    'tipo di attivita',
    'workout type',
    'discipline',
    'activiteit',
    'exercise type',
    'activityname',
    'activitytype',
    'sport type',
  ],
  exercise: [
    'exercise name',
    'exercise title',
    'exercise',
    'oefening',
    'ejercicio',
    'ubung',
    'exercice',
    'movement',
  ],
  weight: ['weight', 'load', 'gewicht', 'peso', 'poids'],
  weightUnit: ['weight unit'],
  distanceUnit: ['distance unit'],
  reps: ['reps', 'repetitions', 'herhalingen', 'repeticiones', 'wiederholungen'],
  distance: [
    'distance',
    'afstand',
    'distanz',
    'distancia',
    'distanza',
    'total distance',
    'totaldistance',
  ],
  seconds: ['duration seconds', 'seconds', 'time', 'set duration', 'tijd', 'zeit'],
  duration: [
    'duration',
    'workout duration',
    'moving time',
    'elapsed time',
    'minutes',
    'duur',
    'dauer',
    'duracion',
    'duree',
    'durata',
    'length',
    'total time',
    'length minutes',
    'activeduration',
  ],
  elevation: [
    'elevation gain',
    'climb',
    'elevationgain',
    'altitude gain',
    'total ascent',
    'ascent',
    'elevation',
    'hoogtewinst',
    'totale stijging',
    'anstieg gesamt',
  ],
  setOrder: ['set order', 'set index', 'set'],
  setType: ['set type'],
};

const UNIT_PATTERNS = [
  ['kg', /^kg/],
  ['lb', /^(lb|pound)/],
  ['km', /^(km|kilom)/],
  ['min', /^min/],
  ['mi', /^(mi|miles?)$/],
  ['ms', /^ms$/],
  ['m', /^(m|met(er|re)s?)$/],
  ['s', /^s(ec)?/],
  ['h', /^h/],
  ['ft', /^f/],
];
const UNIT_SUFFIX =
  /[([_ ](kgs?|lbs?|pounds?|km|kilometers|miles?|mi|meters?|metres?|m|sec(?:onds)?|s|min(?:ute)?s?|h(?:ours)?|ms|ft|feet)[)\]]?$/;
const HEADER_SEARCH_DEPTH = 8;

/**
 * Splits a header cell into a comparable name and a unit.
 * @param {string} header Header cell.
 * @returns {{name: string, bareName: string, unit: string}} Name with and without its unit.
 */
export function parseHeader(header) {
  const raw = stripAccents(header)
    .toLowerCase()
    .replace(/^com\.samsung\..*\./, '');
  const suffix = UNIT_SUFFIX.exec(raw)?.[1] ?? '';
  const unit = suffix ? (UNIT_PATTERNS.find(([, pattern]) => pattern.test(suffix))?.[0] ?? '') : '';
  const name = normalize(raw.replace(/[([].*?[)\]]/g, ''));
  const bareName = name.replace(/ (kgs?|lbs?|km|miles|meters|min|sec|minutes)$/, '');
  return { name, bareName, unit };
}

/**
 * Matches header cells to known fields.
 * @param {string[]} headerRow Header cells.
 * @returns {ColumnMap} Recognised columns.
 */
export function mapColumns(headerRow) {
  const headers = headerRow.map(parseHeader);
  const taken = new Set();
  const columns = {};
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    for (const alias of aliases) {
      const index = headers.findIndex(
        ({ name, bareName }, position) =>
          !taken.has(position) && (name === alias || bareName === alias),
      );
      if (index >= 0) {
        columns[field] = { index, unit: headers[index].unit };
        taken.add(index);
        break;
      }
    }
  }
  return columns;
}

/**
 * Skips title lines that some apps put above the real header.
 * @param {string[][]} rows All rows.
 * @returns {string[][]} Rows starting at the most plausible header.
 */
export function startAtHeader(rows) {
  let bestIndex = 0;
  let bestScore = -1;
  rows.slice(0, Math.min(HEADER_SEARCH_DEPTH, rows.length - 1)).forEach((row, index) => {
    const columns = mapColumns(row);
    const score = Object.keys(columns).length + (columns.date ? 2 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  });
  return rows.slice(bestIndex);
}

/**
 * Starts at the first of the widest rows, used when no header is recognised.
 * @param {string[][]} rows All rows.
 * @returns {string[][]} Rows starting at the likely header.
 */
export function startAtWidestRow(rows) {
  const filledCells = (row) => row.filter((cell) => String(cell).trim()).length;
  const widest = Math.max(...rows.slice(0, HEADER_SEARCH_DEPTH).map(filledCells));
  return rows.slice(rows.findIndex((row) => filledCells(row) === widest));
}

/**
 * Recognises an export with body measurements, which people pick by mistake instead of workouts.
 * @param {string[]} headerRow Header cells.
 * @returns {boolean} Whether the table is about a body.
 */
export function hasBodyMeasurements(headerRow) {
  const names = headerRow.map((header) => normalize(header));
  return ['fat percent', 'neck', 'waist', 'hips'].some((part) =>
    names.some((name) => name.startsWith(part)),
  );
}

/**
 * Identifies the app that produced a table.
 * @param {string[]} headerRow Header cells.
 * @returns {string} Source id, "generic" when unknown.
 */
export function detectSource(headerRow) {
  const names = headerRow.map((header) => parseHeader(header).name);
  const has = (...wanted) =>
    wanted.every((prefix) => names.some((name) => name.startsWith(prefix)));
  const signatures = [
    ['hevy', () => has('exercise title', 'set index')],
    ['strong', () => has('exercise name', 'set order')],
    ['lyfta', () => has('exercise', 'superset id', 'set type')],
    ['strava', () => names.length > 40 && /\bid\b/.test(names[0])],
    [
      'garmin',
      () => has('activity type', 'date', 'favorite') || has('activiteittype', 'datum', 'favoriet'),
    ],
    ['fitnotes', () => has('exercise', 'category', 'weight')],
    ['template', () => has('date', 'activity', 'minutes')],
    ['samsung', () => /samsung/i.test(headerRow.join())],
  ];
  return signatures.find(([, matches]) => matches())?.[0] ?? 'generic';
}
