/**
 * @file Small helpers for summing, counting and ranking.
 */

/**
 * Adds up a value over a list.
 * @template T
 * @param {T[]} items Items.
 * @param {(item: T) => number|null} valueOf Value per item.
 * @returns {number} Total.
 */
export function sumBy(items, valueOf) {
  return items.reduce((total, item) => total + (valueOf(item) || 0), 0);
}

/**
 * Finds the item with the highest value.
 * @template T
 * @param {T[]} items Items.
 * @param {(item: T) => number} valueOf Value per item.
 * @returns {T|undefined} First item with the highest value.
 */
export function maxBy(items, valueOf) {
  return items.reduce(
    (best, item) => (best === undefined || valueOf(item) > valueOf(best) ? item : best),
    undefined,
  );
}

/**
 * Adds an amount to a counter object.
 * @param {{[key: string]: number}} counter Counter to change in place.
 * @param {string|number} key Key.
 * @param {number} [amount] Amount to add.
 */
export function increment(counter, key, amount = 1) {
  counter[key] = (counter[key] ?? 0) + amount;
}

/**
 * Ranks a counter and expresses each value as a share of the total.
 * @param {{[key: string]: number}} counter Counter.
 * @returns {{id: string, share: number}[]} Shares from high to low.
 */
export function toShares(counter) {
  const total = sumBy(Object.values(counter), (value) => value) || 1;
  return Object.entries(counter)
    .sort(([, a], [, b]) => b - a)
    .map(([id, value]) => ({ id, share: value / total }));
}

/**
 * Returns the middle value of a list.
 * @param {number[]} values Values.
 * @returns {number} Upper median.
 */
export function median(values) {
  return [...values].sort((a, b) => a - b)[values.length >> 1];
}
