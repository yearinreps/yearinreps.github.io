/**
 * @file A calendar for people without an export: tap the days, or fill the same days every week.
 */
import { createFormatter } from '../format.js';
import { categorizeActivity } from '../import/activities.js';
import { createSession } from '../import/session.js';
import { dayNumber, weekdayIndex } from '../stats/calendar.js';
import { byId, createChip, createElement } from './dom.js';

const MINUTES = { minimum: 1, maximum: 600, fallback: 45 };

/** Collects training days that are entered by hand. */
export class CalendarView {
  /**
   * @param {import('./store.js').RecapStore} store Store.
   */
  constructor(store) {
    this.store = store;
    this.year = new Date().getFullYear();
    this.marked = new Map();
    byId('calendar-previous').addEventListener('click', () => this.changeYear(-1));
    byId('calendar-next').addEventListener('click', () => this.changeYear(1));
    byId('calendar-use').addEventListener('click', () => this.submit());
    byId('calendar-clear').addEventListener('click', () => this.clear());
    byId('calendar-fill').addEventListener('click', () => this.fillWeeks());
    byId('calendar').addEventListener('toggle', () => this.render());
    this.weekdays = this.createWeekdayChoices();
    this.updateFillButton();
  }

  /**
   * Creates the choices for the same days every week.
   * @returns {HTMLInputElement[]} Checkboxes, Monday first.
   */
  createWeekdayChoices() {
    const chips = this.store.text.weekdays.map((name) => {
      const chip = createChip(name.slice(0, 3), {
        type: 'checkbox',
        ariaLabel: name,
        onChange: () => this.updateFillButton(),
      });
      return chip;
    });
    byId('calendar-weekdays').replaceChildren(...chips);
    return chips.map((chip) => chip.querySelector('input'));
  }

  /** Enables filling once a weekday is chosen. */
  updateFillButton() {
    byId('calendar-fill').disabled = !this.weekdays.some(({ checked }) => checked);
  }

  /** Marks the chosen weekdays from the start of the year until today. Marked days stay as they are. */
  fillWeeks() {
    const today = new Date();
    const date = new Date(this.year, 0, 1);
    while (date.getFullYear() === this.year && date <= today) {
      const key = dayNumber(date);
      if (this.weekdays[weekdayIndex(date)].checked && !this.marked.has(key)) {
        this.marked.set(key, this.createEntry(new Date(date)));
      }
      date.setDate(date.getDate() + 1);
    }
    this.render();
  }

  /** Removes all marks. */
  clear() {
    this.marked.clear();
    this.render();
  }

  /**
   * Shows another year.
   * @param {number} step Years to move.
   */
  changeYear(step) {
    this.year += step;
    this.render();
  }

  /** Redraws the year. */
  render() {
    byId('calendar-year').textContent = this.year;
    byId('calendar-next').disabled = this.year >= new Date().getFullYear();
    byId('calendar-months').replaceChildren(
      ...this.store.text.months.map((name, month) => this.createMonth(name, month)),
    );
    this.renderCount();
  }

  /** Updates the number of marked days. */
  renderCount() {
    const { marked, workouts } = this.store.text.interface;
    const count = this.marked.size;
    byId('calendar-count').textContent = count ? marked(workouts(count)) : '';
    byId('calendar-use').disabled = count === 0;
    byId('calendar-clear').hidden = count === 0;
  }

  /**
   * Creates one month.
   * @param {string} name Month name.
   * @param {number} month Zero-based month.
   * @returns {HTMLElement} Month.
   */
  createMonth(name, month) {
    const offset = weekdayIndex(new Date(this.year, month, 1));
    const length = new Date(this.year, month + 1, 0).getDate();
    const letters = this.store.text.weekdays.map((weekday) =>
      createElement('span', {
        className: 'calendar-letter',
        'aria-hidden': 'true',
        textContent: weekday[0],
      }),
    );
    const blanks = Array.from({ length: offset }, () => createElement('span'));
    const days = Array.from({ length }, (_, index) =>
      this.createDay(new Date(this.year, month, index + 1)),
    );
    return createElement('div', {}, [
      createElement('h3', { className: 'calendar-month', textContent: name }),
      createElement('div', { className: 'calendar-grid' }, [...letters, ...blanks, ...days]),
    ]);
  }

  /**
   * Creates one day.
   * @param {Date} date Day.
   * @returns {HTMLElement} Toggle button.
   */
  createDay(date) {
    const key = dayNumber(date);
    const { dayAndMonth } = createFormatter(this.store.text.locale, this.store.units);
    const button = createElement('button', {
      type: 'button',
      textContent: date.getDate(),
      disabled: date > new Date(),
      ariaLabel: dayAndMonth(date),
      ariaPressed: String(this.marked.has(key)),
      onClick: () => {
        if (!this.marked.delete(key)) {
          this.marked.set(key, this.createEntry(date));
        }
        button.ariaPressed = String(this.marked.has(key));
        this.renderCount();
      },
    });
    return button;
  }

  /**
   * Creates a session from the current activity and duration.
   * @param {Date} start Day.
   * @returns {import('../import/session.js').Session} Session.
   */
  createEntry(start) {
    const activity = byId('calendar-activity').value;
    const typed = Number(byId('calendar-minutes').value) || MINUTES.fallback;
    const minutes = Math.min(MINUTES.maximum, Math.max(MINUTES.minimum, typed));
    return createSession({
      start,
      hasTime: false,
      name: activity,
      category: categorizeActivity(activity),
      durationSeconds: minutes * 60,
      source: 'calendar',
    });
  }

  /** Hands the marked days to the store. */
  submit() {
    if (this.marked.size) {
      this.store.setCalendarSessions([...this.marked.values()]);
    }
  }
}
