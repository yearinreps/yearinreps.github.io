/**
 * @file Number, unit and duration formatting.
 *
 * @typedef {object} Units
 * @property {'kg'|'lb'} weight Weight unit.
 * @property {'km'|'mi'} distance Distance unit.
 */
import { KG_PER_LB, KM_PER_MILE } from './import/numbers.js';

const METRES_PER_FOOT = 0.3048;
const DECIMALS_BELOW = 100;

/**
 * Creates the formatters for one language and set of units.
 * @param {string} locale Locale such as "en-GB".
 * @param {Units} units Units to show.
 * @returns {object} Formatting functions.
 */
export function createFormatter(locale, units) {
  const number = (value, decimals = 0) =>
    Number(value).toLocaleString(locale, { maximumFractionDigits: decimals });
  const compact = (value) => number(value, value < DECIMALS_BELOW ? 1 : 0);
  const weightValue = (kilograms) => (units.weight === 'lb' ? kilograms / KG_PER_LB : kilograms);
  const distanceValue = (kilometres) =>
    units.distance === 'mi' ? kilometres / KM_PER_MILE : kilometres;
  const elevationValue = (metres) => (units.distance === 'mi' ? metres / METRES_PER_FOOT : metres);
  return {
    units,
    number,
    weightValue,
    distanceValue,
    elevationValue,
    percent: (share) => Math.round(share * 100),
    weight: (kilograms) => `${compact(weightValue(kilograms))} ${units.weight}`,
    distance: (kilometres) => `${compact(distanceValue(kilometres))} ${units.distance}`,
    elevation: (metres) =>
      `${number(elevationValue(metres))} ${units.distance === 'mi' ? 'ft' : 'm'}`,
    duration: (seconds) => {
      const minutes = Math.round(seconds / 60);
      const hours = Math.floor(minutes / 60);
      return hours ? `${number(hours)}h ${minutes % 60}m` : `${minutes}m`;
    },
    pace: (secondsPerKm) => {
      const seconds = Math.round(secondsPerKm * (units.distance === 'mi' ? KM_PER_MILE : 1));
      return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    },
    date: (date) =>
      date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
    dayAndMonth: (date) => date.toLocaleDateString(locale, { day: 'numeric', month: 'long' }),
  };
}
