/**
 * @file A small form for people whose gym only shows how often they came.
 */
import { createUndatedSessions, MAX_VISITS } from '../import/visitCount.js';
import { byId, createElement, scrollToElement } from './dom.js';

const YEARS_BACK = 3;
const MAX_MINUTES = 600;

/** Collects a number of visits for one year. */
export class CountView {
  /**
   * @param {import('./store.js').RecapStore} store Store.
   */
  constructor(store) {
    this.store = store;
    const thisYear = new Date().getFullYear();
    byId('count-year').replaceChildren(
      ...Array.from({ length: YEARS_BACK }, (_, index) =>
        createElement('option', { value: thisYear - index, textContent: thisYear - index }),
      ),
    );
    byId('count-activity').replaceChildren(
      ...[...byId('calendar-activity').options].map((option) => option.cloneNode(true)),
    );
    byId('count-visits').addEventListener('input', () => this.updateButton());
    byId('count-use').addEventListener('click', () => this.submit());
    this.updateButton();
  }

  /**
   * @returns {number} Typed number of visits, 0 when it can't be used.
   */
  get count() {
    const count = Math.round(Number(byId('count-visits').value));
    return count >= 1 && count <= MAX_VISITS ? count : 0;
  }

  /** Enables the button once there is a number. */
  updateButton() {
    byId('count-use').disabled = this.count === 0;
  }

  /**
   * Opens the form, with a number that was read from a screenshot when there is one.
   * @param {{count: number, year: number}|null} [found] Number and year.
   */
  open(found = null) {
    const form = byId('count');
    form.open = true;
    if (found) {
      byId('count-visits').value = found.count;
      byId('count-year').value = found.year;
      this.updateButton();
    }
    scrollToElement(form);
  }

  /** Hands the visits to the store. */
  submit() {
    const minutes = Math.min(MAX_MINUTES, Math.max(0, Number(byId('count-minutes').value) || 0));
    const total = {
      count: this.count,
      year: Number(byId('count-year').value),
      activity: byId('count-activity').value,
      minutes,
    };
    if (total.count) {
      this.store.setVisitCount(total.year, createUndatedSessions(total));
    }
  }
}
