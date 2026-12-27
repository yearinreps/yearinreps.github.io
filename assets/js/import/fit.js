/**
 * @file Reads FIT files, the binary format of Garmin, Wahoo, Coros, Suunto and Polar watches.
 *
 * Only session summaries are decoded. Route points and heart rate records are skipped.
 */
import { categorizeActivity } from './activities.js';
import { ImportError } from './errors.js';
import { createSession } from './session.js';

const FIT_EPOCH_SECONDS = 631065600;
const SESSION_MESSAGE = 18;
const FIELD = {
  startTime: 2,
  sport: 5,
  subSport: 6,
  elapsedTime: 7,
  timerTime: 8,
  distance: 9,
  ascent: 22,
};
const HEADER_FLAG = { compressedTime: 0x80, definition: 0x40, developerFields: 0x20 };
const SPORTS = {
  1: 'Running',
  2: 'Cycling',
  4: 'Fitness',
  5: 'Swimming',
  6: 'Basketball',
  7: 'Soccer',
  8: 'Tennis',
  10: 'Strength training',
  11: 'Walking',
  12: 'Skiing',
  13: 'Skiing',
  14: 'Snowboarding',
  15: 'Rowing',
  16: 'Mountaineering',
  17: 'Hiking',
  19: 'Kayaking',
  21: 'E-bike',
  30: 'Skating',
  31: 'Climbing',
  37: 'Paddling',
  47: 'Boxing',
  62: 'HIIT',
};
const SUB_SPORTS = {
  14: 'Stair stepper',
  16: 'Stair climbing',
  19: 'Stretching',
  20: 'Strength training',
  26: 'Cardio',
  43: 'Yoga',
  44: 'Pilates',
  70: 'HIIT',
};

/**
 * Reads a message definition.
 * @param {DataView} view File content.
 * @param {number} start Position after the record header.
 * @param {boolean} hasDeveloperFields Whether custom fields follow.
 * @returns {{definition: object, next: number}} Definition and position of the next record.
 */
function readDefinition(view, start, hasDeveloperFields) {
  const littleEndian = view.getUint8(start + 1) === 0;
  const definition = {
    littleEndian,
    message: view.getUint16(start + 2, littleEndian),
    fields: new Map(),
    size: 0,
  };
  let position = start + 5;
  for (let remaining = view.getUint8(start + 4); remaining > 0; remaining--) {
    const size = view.getUint8(position + 1);
    definition.fields.set(view.getUint8(position), { offset: definition.size, size });
    definition.size += size;
    position += 3;
  }
  if (hasDeveloperFields) {
    const count = view.getUint8(position);
    position++;
    for (let index = 0; index < count; index++) {
      definition.size += view.getUint8(position + 1);
      position += 3;
    }
  }
  return { definition, next: position };
}

/**
 * Reads an unsigned field, treating the "all bits set" marker as missing.
 * @param {DataView} view File content.
 * @param {number} start Start of the message.
 * @param {object} definition Message definition.
 * @param {number} id Field id.
 * @returns {number|null} Field value.
 */
function readField(view, start, definition, id) {
  const field = definition.fields.get(id);
  if (!field || ![1, 2, 4].includes(field.size)) {
    return null;
  }
  const read = { 1: 'getUint8', 2: 'getUint16', 4: 'getUint32' }[field.size];
  const value = view[read](start + field.offset, definition.littleEndian);
  return value === 2 ** (field.size * 8) - 1 ? null : value;
}

/**
 * Converts a session message.
 * @param {(id: number) => number|null} field Reads a field by id.
 * @returns {import('./session.js').Session|null} Null when the start time is missing.
 */
function toSession(field) {
  const startTime = field(FIELD.startTime);
  if (!startTime) {
    return null;
  }
  const name = SUB_SPORTS[field(FIELD.subSport)] ?? SPORTS[field(FIELD.sport)] ?? 'Activity';
  return createSession({
    start: new Date((startTime + FIT_EPOCH_SECONDS) * 1000),
    name,
    category: categorizeActivity(name),
    durationSeconds: (field(FIELD.timerTime) ?? field(FIELD.elapsedTime) ?? 0) / 1000,
    distanceKm: (field(FIELD.distance) ?? 0) / 100000,
    elevationM: field(FIELD.ascent) ?? 0,
    source: 'fit',
  });
}

/**
 * Reads the sessions in a FIT file.
 * @param {ArrayBuffer} buffer File content.
 * @returns {import('./session.js').Session[]} Sessions.
 */
export function readFitFile(buffer) {
  const view = new DataView(buffer);
  const headerSize = view.getUint8(0);
  const end = Math.min(view.byteLength, headerSize + view.getUint32(4, true));
  const definitions = new Map();
  const sessions = [];
  let position = headerSize;
  while (position < end) {
    const header = view.getUint8(position);
    position++;
    const isCompressed = Boolean(header & HEADER_FLAG.compressedTime);
    if (!isCompressed && header & HEADER_FLAG.definition) {
      const { definition, next } = readDefinition(
        view,
        position,
        Boolean(header & HEADER_FLAG.developerFields),
      );
      definitions.set(header & 15, definition);
      position = next;
      continue;
    }
    const definition = definitions.get(isCompressed ? (header >> 5) & 3 : header & 15);
    if (!definition) {
      break;
    }
    if (definition.message === SESSION_MESSAGE) {
      const start = position;
      const session = toSession((id) => readField(view, start, definition, id));
      if (session) {
        sessions.push(session);
      }
    }
    position += definition.size;
  }
  if (!sessions.length) {
    throw new ImportError('empty');
  }
  return sessions;
}
