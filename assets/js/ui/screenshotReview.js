/**
 * @file Lets the visitor check and correct the workouts that were read from screenshots.
 */
import { KM_PER_MILE } from '../import/numbers.js';
import { createElement } from './dom.js';

const MAX_MINUTES = 1440;
const LONG_LIST = 12;

/**
 * Formats a local date for a date input.
 * @param {Date} date Date.
 * @returns {string} Date such as 2026-01-31.
 */
function toInputValue(date) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Creates the check list for entries that are in review. Edits survive a redraw of the page. */
export class ScreenshotReview {
  /**
   * @param {import('./store.js').RecapStore} store Store.
   */
  constructor(store) {
    this.store = store;
    this.text = store.text.interface;
    this.forms = new WeakMap();
  }

  /**
   * Returns the content of a list item.
   * @param {import('./store.js').AddedFile} entry Entry in review.
   * @returns {HTMLElement[]} Heading and form.
   */
  itemsFor(entry) {
    if (!this.forms.has(entry)) {
      this.forms.set(entry, this.createForm(entry));
    }
    return this.forms.get(entry);
  }

  /**
   * Creates the heading and the form.
   * @param {import('./store.js').AddedFile} entry Entry in review.
   * @returns {HTMLElement[]} Heading and form.
   */
  createForm(entry) {
    const { workouts } = this.text;
    const heading = createElement('div', { className: 'file-main' }, [
      createElement('strong', {
        textContent: this.text.reviewTitle(workouts(entry.drafts.length)),
      }),
      createElement('span', { className: 'file-status', textContent: this.text.reviewHint }),
    ]);
    const list = createElement(
      'ol',
      { className: 'review-list' },
      entry.drafts.map((draft) => this.createRow(draft)),
    );
    const addButton = createElement('button', {
      type: 'button',
      className: 'button button--small button--outline',
      textContent: this.text.reviewAdd,
      onClick: () => {
        const row = this.createRow({ date: new Date(), name: this.text.defaultActivity });
        list.append(row);
        list.closest('details')?.setAttribute('open', '');
        row.querySelector('input').focus();
      },
    });
    const form = createElement('form', { className: 'review' }, [
      this.createPictures(entry),
      entry.drafts.length > LONG_LIST ? this.createFoldedList(list) : list,
      createElement('p', { className: 'actions' }, [
        createElement('button', {
          type: 'submit',
          className: 'button button--small',
          textContent: this.text.reviewAccept,
        }),
        addButton,
      ]),
    ]);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const drafts = [...list.children].map((row) => row.readDraft());
      if (drafts.length) {
        this.forms.delete(entry);
        this.store.acceptDrafts(entry, drafts);
      }
    });
    return [heading, form];
  }

  /**
   * Folds a long list, so that the button to accept it stays in view.
   * @param {HTMLElement} list List.
   * @returns {HTMLElement} Collapsible list.
   */
  createFoldedList(list) {
    return createElement('details', { className: 'review-details' }, [
      createElement('summary', { textContent: this.text.reviewList }),
      list,
    ]);
  }

  /**
   * Shows the screenshots, so that the list can be compared with them.
   * @param {import('./store.js').AddedFile} entry Entry in review.
   * @returns {HTMLElement} Collapsible pictures.
   */
  createPictures(entry) {
    const strip = createElement('div', { className: 'review-pictures' });
    const details = createElement('details', { className: 'review-details' }, [
      createElement('summary', {
        textContent: entry.recording ? this.text.reviewShowRecording : this.text.reviewShow,
      }),
      strip,
    ]);
    details.addEventListener('toggle', () => {
      if (details.open && !strip.childElementCount) {
        strip.append(
          ...entry.pictures.map((picture, index) => {
            const image = createElement('img', { alt: this.text.reviewPicture(index + 1) });
            image.src = URL.createObjectURL(picture);
            image.addEventListener('load', () => URL.revokeObjectURL(image.src), { once: true });
            return image;
          }),
        );
      }
    });
    return details;
  }

  /**
   * Creates one editable workout.
   * @param {Partial<import('../import/screenshotText.js').WorkoutDraft>} draft Draft.
   * @returns {HTMLElement} List item with a readDraft method.
   */
  createRow(draft) {
    const { distance: unit } = this.store.units;
    const kmPerUnit = unit === 'mi' ? KM_PER_MILE : 1;
    const { sets = [], durationSeconds = null, distanceKm = 0 } = draft;
    const date = createElement('input', {
      type: 'date',
      required: true,
      max: toInputValue(new Date()),
      value: toInputValue(draft.date),
    });
    const name = createElement('input', {
      type: 'text',
      required: true,
      maxLength: 40,
      value: draft.name || this.text.defaultActivity,
    });
    const minutes = createElement('input', {
      type: 'number',
      inputMode: 'numeric',
      min: 0,
      max: MAX_MINUTES,
      value: durationSeconds ? Math.round(durationSeconds / 60) : '',
    });
    const distance = createElement('input', {
      type: 'number',
      inputMode: 'decimal',
      min: 0,
      step: 'any',
      value: distanceKm ? Number((distanceKm / kmPerUnit).toFixed(2)) : '',
    });
    const label = (text, input) => createElement('label', {}, [text, input]);
    const row = createElement('li', { className: 'review-row' }, [
      label(this.text.reviewDate, date),
      label(this.text.reviewActivity, name),
      label(this.text.reviewMinutes, minutes),
      label(this.text.reviewDistance(unit), distance),
      createElement('button', {
        type: 'button',
        className: 'remove-button',
        ariaLabel: this.text.reviewRemove(draft.name),
        textContent: '\u00d7',
        onClick: () => row.remove(),
      }),
      sets.length
        ? createElement('span', {
            className: 'review-sets',
            textContent: this.text.reviewSets(sets.length),
          })
        : null,
    ]);
    row.readDraft = () => {
      const [year, month, day] = date.value.split('-').map(Number);
      const { hasTime = false } = draft;
      const [hours, mins] = hasTime ? [draft.date.getHours(), draft.date.getMinutes()] : [0, 0];
      return {
        date: new Date(year, month - 1, day, hours, mins),
        hasTime,
        name: name.value.trim(),
        durationSeconds: Number(minutes.value) * 60 || null,
        distanceKm: Number(distance.value) * kmPerUnit,
        sets,
      };
    };
    return row;
  }
}
