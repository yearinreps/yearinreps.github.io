/**
 * @file Text normalisation and delimited text (CSV, TSV) parsing.
 */

const DELIMITERS = [',', ';', '\t'];

/**
 * Removes accents from a value.
 * @param {unknown} value Any value.
 * @returns {string} Plain text without diacritics.
 */
export function stripAccents(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Lowercases, removes accents and collapses separators so names can be compared.
 * @param {unknown} value Any value.
 * @returns {string} Comparable text.
 */
export function normalize(value) {
  return stripAccents(value)
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[\u00ae\u2122]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Finds the delimiter that occurs most in the first line, ignoring quoted text.
 * @param {string} text Delimited text.
 * @returns {string} The delimiter.
 */
function detectDelimiter(text) {
  const counts = new Map(DELIMITERS.map((delimiter) => [delimiter, 0]));
  let quoted = false;
  for (const character of text.slice(0, 20000)) {
    if (character === '"') {
      quoted = !quoted;
    } else if (!quoted && character === '\n') {
      break;
    } else if (!quoted && counts.has(character)) {
      counts.set(character, counts.get(character) + 1);
    }
  }
  return DELIMITERS.reduce((best, next) => (counts.get(next) > counts.get(best) ? next : best));
}

/**
 * Parses CSV or TSV, including quoted fields that contain delimiters and line breaks.
 * @param {string} source Delimited text.
 * @returns {{rows: string[][], delimiter: string}} Non-empty rows and the delimiter used.
 */
export function parseDelimited(source) {
  let text = source.replace(/^\ufeff/, '');
  const hint = /^sep=(.)\r?\n/i.exec(text);
  text = hint ? text.slice(hint[0].length) : text;
  const delimiter = hint ? hint[1] : detectDelimiter(text);
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  const endRow = () => {
    row.push(field);
    field = '';
    if (row.length > 1 || row[0] !== '') {
      rows.push(row);
    }
    row = [];
  };

  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quoted) {
      if (character !== '"') {
        field += character;
      } else if (text[index + 1] === '"') {
        field += '"';
        index++;
      } else {
        quoted = false;
      }
    } else if (character === '"' && field === '') {
      quoted = true;
    } else if (character === delimiter) {
      row.push(field);
      field = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') {
        index++;
      }
      endRow();
    } else {
      field += character;
    }
  }
  endRow();
  return { rows, delimiter };
}
