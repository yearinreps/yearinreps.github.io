/**
 * @file Locale-tolerant number parsing and unit constants.
 */

export const KG_PER_LB = 0.45359237;
export const KM_PER_MILE = 1.609344;

/**
 * Parses numbers written with either a decimal point or a decimal comma.
 * @param {unknown} value Raw cell value.
 * @param {boolean} [commaIsDecimal] Treat "5,021" as 5.021 instead of 5021.
 * @returns {number|null} The number, or null when the cell holds none.
 */
export function parseNumber(value, commaIsDecimal = false) {
  let text = String(value ?? '')
    .trim()
    .replace(/[\s\u00a0']/g, '');
  if (!text || /^-+$/.test(text)) {
    return null;
  }
  const comma = text.lastIndexOf(',');
  const point = text.lastIndexOf('.');
  if (comma > -1 && point > -1) {
    text = comma > point ? text.replace(/\./g, '').replace(',', '.') : text.replace(/,/g, '');
  } else if (comma > -1) {
    const looksLikeThousands = !commaIsDecimal && /^-?\d{1,3}(,\d{3})+$/.test(text);
    text = looksLikeThousands ? text.replace(/,/g, '') : text.replace(',', '.');
  }
  const number = Number.parseFloat(text);
  return Number.isFinite(number) ? number : null;
}
