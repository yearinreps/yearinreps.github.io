/**
 * @file Shows the added files, their questions and the available periods.
 */
import { createFormatter } from '../format.js';
import { mapColumns } from '../import/columns.js';
import { byId, createChip, createElement, scrollToElement } from './dom.js';
import { ScreenshotReview } from './screenshotReview.js';

const SAMPLE_LENGTH = 18;

/** Opens the calendar and brings it into view. */
function openCalendar() {
  const calendar = byId('calendar');
  calendar.open = true;
  scrollToElement(calendar);
}

/** Keeps the file list and period choices in sync with the store. */
export class FilesView {
  /**
   * @param {import('./store.js').RecapStore} store Store.
   * @param {(found: {count: number, year: number}|null) => void} openCount Opens the form for a
   *   number of visits.
   */
  constructor(store, openCount) {
    this.store = store;
    this.openCount = openCount;
    this.text = store.text.interface;
    this.reviews = new ScreenshotReview(store);
    store.addEventListener('change', () => this.render());
  }

  /** Redraws the list. */
  render() {
    const { files, mergedCount, periods, periodId, summary, sessions, units } = this.store;
    byId('file-list').replaceChildren(...files.map((entry) => this.createItem(entry)));
    byId('merged-note').textContent = mergedCount ? this.text.merged(mergedCount) : '';
    byId('setup').hidden = sessions.length === 0;
    byId('period-options').replaceChildren(
      ...periods.map((period) =>
        createChip(this.store.text.periodName(period), {
          type: 'radio',
          name: 'period',
          checked: period.id === periodId,
          disabled: period.count === 0,
          onChange: () => this.store.choosePeriod(period.id),
        }),
      ),
    );
    byId('period-note').textContent = summary
      ? this.text.workouts(summary.sessionCount)
      : this.text.noWorkouts;
    byId('play-button').disabled = !summary;
    byId('studio-button').disabled = !summary;
    for (const input of document.querySelectorAll('[data-unit]')) {
      input.checked = units[input.dataset.unit] === input.value;
    }
  }

  /**
   * Shows how far a large file has been read.
   * @param {import('./store.js').AddedFile} entry Entry.
   * @param {number} fraction Progress from 0 to 1.
   */
  showProgress(entry, fraction) {
    const status = document.querySelector(`[data-entry="${entry.id}"] .file-status`);
    if (status) {
      const label = entry.recording ? this.text.readingRecording : this.text.reading;
      status.textContent = `${label} ${Math.round(fraction * 100)}%`;
    }
  }

  /**
   * Creates one list item.
   * @param {import('./store.js').AddedFile} entry Entry.
   * @returns {HTMLElement} List item.
   */
  createItem(entry) {
    const { status, result, error, name } = entry;
    const removeButton = createElement('button', {
      type: 'button',
      className: 'remove-button',
      ariaLabel: this.text.remove(name),
      textContent: '\u00d7',
      onClick: () => this.store.remove(entry),
    });
    if (status === 'review') {
      const [heading, form] = this.reviews.itemsFor(entry);
      return createElement('li', { className: 'file file--review', 'data-entry': entry.id }, [
        heading,
        removeButton,
        form,
      ]);
    }
    const isReady = status === 'ready';
    const isUnread = status === 'failed' && error.details.rows;
    const isPicture = Boolean(entry.pictures ?? entry.recording);
    const visits = status === 'failed' ? (error.details.visits ?? null) : null;
    return createElement('li', { className: `file file--${status}`, 'data-entry': entry.id }, [
      createElement('div', { className: 'file-main' }, [
        createElement('strong', { textContent: name }),
        createElement('span', { className: 'file-status', textContent: this.describe(entry) }),
      ]),
      removeButton,
      isReady && result.needsWeightUnit ? this.createWeightPicker(entry) : null,
      isReady && result.needsDistanceUnit ? this.createDistancePicker(entry) : null,
      isReady && result.skippedRows
        ? createElement('p', {
            className: 'file-note',
            textContent: this.text.skipped(result.skippedRows),
          })
        : null,
      isUnread ? this.createColumnMapper(entry) : null,
      isReady && isPicture
        ? this.createAction(this.text.reviewAgain, () => this.store.reviewAgain(entry))
        : null,
      status === 'failed' && isPicture
        ? createElement('p', { className: 'actions' }, [
            this.createAction(
              visits ? this.text.useNumber(visits.count, visits.year) : this.text.typeNumber,
              () => this.openCount(visits),
            ),
            this.createAction(this.text.openCalendar, () => openCalendar()),
          ])
        : null,
    ]);
  }

  /**
   * Creates a small button below a file.
   * @param {string} label Label.
   * @param {() => void} onClick Handler.
   * @returns {HTMLElement} Button.
   */
  createAction(label, onClick) {
    return createElement('button', {
      type: 'button',
      className: 'button button--small button--outline',
      textContent: label,
      onClick,
    });
  }

  /**
   * Describes the state of an entry.
   * @param {import('./store.js').AddedFile} entry Entry.
   * @returns {string} Description.
   */
  describe({ status, result, error, sessions, recording }) {
    const { text } = this.store;
    if (status === 'reading') {
      return recording ? this.text.readingRecording : this.text.reading;
    }
    if (status === 'failed') {
      return text.errors[error.code] ?? text.errors.failed;
    }
    const { date } = createFormatter(text.locale, this.store.units);
    if (result.source === 'count') {
      return this.text.workouts(sessions.length);
    }
    const starts = sessions.map(({ start }) => start).sort((a, b) => a - b);
    const source = text.sources[result.source.split(':')[0]] ?? text.sources.generic;
    const range = this.text.range(date(starts[0]), date(starts.at(-1)));
    return `${source}, ${this.text.workouts(sessions.length)}, ${range}`;
  }

  /**
   * Creates a unit question.
   * @param {string} label Question.
   * @param {string} current Current unit.
   * @param {string[]} options Units.
   * @param {(unit: string) => void} onChoose Handler.
   * @returns {HTMLElement} Label with a select element.
   */
  createUnitPicker(label, current, options, onChoose) {
    const choices = options.map((unit) =>
      createElement('option', { value: unit, textContent: unit, selected: unit === current }),
    );
    const select = createElement(
      'select',
      { onChange: ({ target }) => onChoose(target.value) },
      choices,
    );
    return createElement('label', { className: 'unit-picker' }, [`${label} `, select]);
  }

  /**
   * Asks for the weight unit of a file.
   * @param {import('./store.js').AddedFile} entry Entry.
   * @returns {HTMLElement} Picker.
   */
  createWeightPicker(entry) {
    const onChoose = (weight) => {
      this.store.units = { ...this.store.units, weight };
      this.store.read(entry, { weightUnit: weight });
    };
    return this.createUnitPicker(this.text.weightUnit, entry.weightUnit, ['kg', 'lb'], onChoose);
  }

  /**
   * Asks for the distance unit of a file.
   * @param {import('./store.js').AddedFile} entry Entry.
   * @returns {HTMLElement} Picker.
   */
  createDistancePicker(entry) {
    const { distanceUnit } = entry.result;
    return this.createUnitPicker(this.text.distanceUnit, distanceUnit, ['km', 'mi', 'm'], (unit) =>
      this.store.read(entry, { distanceUnit: unit }),
    );
  }

  /**
   * Lets the visitor point out the columns of an unfamiliar file.
   * @param {import('./store.js').AddedFile} entry Entry.
   * @returns {HTMLElement} Form.
   */
  createColumnMapper(entry) {
    const [header, sample = []] = entry.error.details.rows;
    const guessed = mapColumns(header);
    const selects = Object.entries(this.text.columns).map(([field, label]) => {
      const options = header.map((name, index) => {
        const example = String(sample[index] ?? '').slice(0, SAMPLE_LENGTH);
        return createElement('option', {
          value: index,
          textContent: example ? `${name || index + 1} (${example})` : name || index + 1,
          selected: guessed[field]?.index === index,
        });
      });
      const missing = createElement('option', { value: '', textContent: this.text.missingColumn });
      const select = createElement('select', { name: field }, [missing, ...options]);
      return { field, label, select };
    });
    const read = () => {
      const chosen = selects
        .filter(({ select }) => select.value !== '')
        .map(({ field, select }) => {
          const index = Number(select.value);
          const unit = guessed[field]?.index === index ? guessed[field].unit : '';
          return [field, { index, unit }];
        });
      const columns = Object.fromEntries(chosen);
      if (columns.date) {
        this.store.read(entry, { columns });
      }
    };
    return createElement('div', { className: 'column-mapper' }, [
      ...selects.map(({ label, select }) => createElement('label', {}, [label, select])),
      createElement('button', {
        type: 'button',
        className: 'button button--small',
        textContent: this.text.readFile,
        onClick: read,
      }),
    ]);
  }
}
