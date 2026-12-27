/**
 * @file Reads the first worksheet of an Excel file.
 */
import { readEntryText } from './archive.js';
import { ImportError } from './errors.js';
import { elementsByName, parseXml } from './xml.js';

/**
 * Converts a cell reference such as "AB12" to a zero-based column index.
 * @param {string} reference Cell reference.
 * @returns {number} Column index, -1 when the reference is missing.
 */
function columnIndex(reference) {
  const letters = /^[A-Z]+/.exec(reference ?? '')?.[0] ?? '';
  return [...letters].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

/**
 * Reads the text of a cell.
 * @param {Element} cell Cell element.
 * @param {string[]} sharedStrings Strings shared by all sheets.
 * @returns {string} Cell text.
 */
function cellText(cell, sharedStrings) {
  const type = cell.getAttribute('t');
  const joinText = (element) =>
    elementsByName(element, 't')
      .map((node) => node.textContent)
      .join('');
  if (type === 'inlineStr') {
    return joinText(cell);
  }
  const value = elementsByName(cell, 'v')[0]?.textContent ?? '';
  return type === 's' ? (sharedStrings[Number(value)] ?? '') : value;
}

/**
 * Reads the rows of the first worksheet.
 * @param {import('./archive.js').ArchiveEntry[]} entries Entries of the xlsx archive.
 * @returns {Promise<string[][]>} Rows of cell text.
 */
export async function readSpreadsheetRows(entries) {
  const findEntry = (pattern) => entries.find(({ name }) => pattern.test(name));
  const sheetEntry = findEntry(/worksheets\/sheet1\.xml$/) ?? findEntry(/worksheets\/.*\.xml$/);
  if (!sheetEntry) {
    throw new ImportError('empty');
  }
  const stringsEntry = findEntry(/sharedStrings\.xml$/);
  const sharedStrings = stringsEntry
    ? elementsByName(parseXml(await readEntryText(stringsEntry)), 'si').map((item) =>
        elementsByName(item, 't')
          .map((node) => node.textContent)
          .join(''),
      )
    : [];
  const sheet = parseXml(await readEntryText(sheetEntry));
  return elementsByName(sheet, 'row')
    .map((row) => {
      const cells = [];
      elementsByName(row, 'c').forEach((cell, position) => {
        const index = columnIndex(cell.getAttribute('r'));
        cells[index < 0 ? position : index] = cellText(cell, sharedStrings);
      });
      return Array.from(cells, (value) => value ?? '');
    })
    .filter((row) => row.some((value) => value !== ''));
}
