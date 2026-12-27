/**
 * @file Easing functions.
 */
export const FULL_TURN = Math.PI * 2;

/**
 * Limits a value to a range.
 * @param {number} value Value.
 * @param {number} minimum Lower bound.
 * @param {number} maximum Upper bound.
 * @returns {number} Limited value.
 */
export function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

/**
 * Interpolates between two values.
 * @param {number} from Value at 0.
 * @param {number} to Value at 1.
 * @param {number} progress Progress.
 * @returns {number} Interpolated value.
 */
export function mix(from, to, progress) {
  return from + (to - from) * progress;
}

/**
 * Starts fast and slows down.
 * @param {number} progress Progress from 0 to 1.
 * @returns {number} Eased progress.
 */
export function easeOut(progress) {
  return 1 - (1 - clamp(progress, 0, 1)) ** 3;
}

/**
 * Starts slowly, speeds up and slows down again.
 * @param {number} progress Progress from 0 to 1.
 * @returns {number} Eased progress.
 */
export function easeInOut(progress) {
  return progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
}

/**
 * Overshoots and settles, like the end of a repetition.
 * @param {number} progress Progress, clamped to 0 and 1 at the ends.
 * @returns {number} Eased progress.
 */
export function spring(progress) {
  if (progress <= 0) {
    return 0;
  }
  return progress >= 1 ? 1 : 1 - 2 ** (-9 * progress) * Math.cos(progress * 9.5);
}
