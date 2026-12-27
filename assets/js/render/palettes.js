/**
 * @file Colour sets, borrowed from bumper plates and reformer springs.
 *
 * @typedef {object} Palette
 * @property {string} id Palette id.
 * @property {string} background Card background.
 * @property {string} text Text colour.
 * @property {string} primary First accent.
 * @property {string} secondary Second accent.
 * @property {string} tertiary Third accent.
 * @property {string} detail Fourth accent.
 * @property {string} soft Slightly shifted background for large shapes.
 */
export const INK = '#1A0A26';
export const CREAM = '#FFF1DF';

/** @type {Palette[]} */
export const PALETTES = [
  {
    id: 'night',
    background: '#1E0B38',
    text: '#FFF1DF',
    primary: '#CBFF3C',
    secondary: '#FF8CC6',
    tertiary: '#FF5A36',
    detail: '#7C68FF',
    soft: '#33195A',
  },
  {
    id: 'lime',
    background: '#CBFF3C',
    text: '#1E0B38',
    primary: '#6A4DFF',
    secondary: '#FF5A36',
    tertiary: '#FF8CC6',
    detail: '#1E0B38',
    soft: '#B2E62A',
  },
  {
    id: 'bubblegum',
    background: '#FF9ACD',
    text: '#3B0A35',
    primary: '#FFF04D',
    secondary: '#E8341C',
    tertiary: '#5B2BE0',
    detail: '#FFF1DF',
    soft: '#F580BB',
  },
  {
    id: 'plate',
    background: '#FF5A36',
    text: '#2B0616',
    primary: '#FFE04A',
    secondary: '#FFC2E2',
    tertiary: '#3A1273',
    detail: '#FFF1DF',
    soft: '#EF4723',
  },
  {
    id: 'violet',
    background: '#5A3CF0',
    text: '#FFF1DF',
    primary: '#CBFF3C',
    secondary: '#FF9ACD',
    tertiary: '#FFB02E',
    detail: '#1E0B38',
    soft: '#4A2DDB',
  },
  {
    id: 'pool',
    background: '#8ADFFF',
    text: '#0C1C4D',
    primary: '#FF5A36',
    secondary: '#5A3CF0',
    tertiary: '#FFE04A',
    detail: '#FFF1DF',
    soft: '#6FCFF3',
  },
  {
    id: 'butter',
    background: '#FFD84A',
    text: '#2C0B40',
    primary: '#FF5A36',
    secondary: '#5A3CF0',
    tertiary: '#FF8CC6',
    detail: '#FFF1DF',
    soft: '#F5C72E',
  },
  {
    id: 'chalk',
    background: '#F1EDF7',
    text: '#17101F',
    primary: '#17101F',
    secondary: '#8B80A0',
    tertiary: '#C7BED6',
    detail: '#FFFFFF',
    soft: '#E1DAEC',
  },
];

/**
 * Finds a palette by id.
 * @param {string} id Palette id.
 * @returns {Palette} The palette, or the first one when the id is unknown.
 */
export function paletteById(id) {
  return PALETTES.find((palette) => palette.id === id) ?? PALETTES[0];
}

/**
 * Calculates how bright a colour looks.
 * @param {string} color Colour as #RRGGBB.
 * @returns {number} Brightness from 0 to 255.
 */
function brightness(color) {
  const value = Number.parseInt(color.slice(1), 16);
  return ((value >> 16) * 299 + ((value >> 8) & 255) * 587 + (value & 255) * 114) / 1000;
}

/**
 * Picks the text colour that is readable on a background.
 * @param {string} background Colour as #RRGGBB.
 * @returns {string} Ink or cream.
 */
export function readableOn(background) {
  return brightness(background) > 128 ? INK : CREAM;
}
