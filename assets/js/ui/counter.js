/**
 * @file Adds one to the totals of the site. The request holds nothing about the visitor or their
 * workouts. The browser keeps the answer for a while, which is why nobody is counted twice.
 */
import { config } from '../config.js';

let hasCountedRecap = false;

/**
 * Asks the counter to add one. The site works the same when that fails.
 * @param {string} path What to count.
 */
function addOne(path) {
  if (!config.counterUrl || !config.brand.includes(location.hostname.replace(/^www\./, ''))) {
    return;
  }
  fetch(config.counterUrl + path, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  }).catch(() => {});
}

/** Counts somebody who visits the site, whichever page they open first. */
export function countVisitor() {
  addOne('/visit');
}

/**
 * Counts a recap made from own workouts, once per visit.
 * @param {boolean} usesHevy Whether the workouts came from a connected Hevy account.
 */
export function countRecap(usesHevy) {
  if (!hasCountedRecap) {
    hasCountedRecap = true;
    addOne('/recap');
    if (usesHevy) {
      addOne('/hevy-recap');
    }
  }
}
