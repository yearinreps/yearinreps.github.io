/**
 * @file Holds everything the visitor added and chose. Nothing is saved or sent anywhere.
 *
 * @typedef {object} AddedFile
 * @property {number} id Unique id.
 * @property {string} name File name.
 * @property {'reading'|'review'|'ready'|'failed'} status Reading status.
 * @property {File} [file] Original file, kept to read it again with other units.
 * @property {string} [pastedText] Text pasted by the visitor.
 * @property {string|null} [hevyCode] Login code of Hevy, null when the login went wrong.
 * @property {Blob[]} [pictures] Screenshots that were added together, or frames of a recording.
 * @property {File} [recording] Screen recording.
 * @property {import('../import/screenshotText.js').WorkoutDraft[]} [drafts] Workouts to check.
 * @property {object} options Reader options.
 * @property {import('../import/session.js').Session[]} sessions Sessions found.
 * @property {object} [result] Import result.
 * @property {import('../import/errors.js').ImportError} [error] Why reading failed.
 */
import { availableCards, defaultPalette } from '../cards/index.js';
import { defaultOverlayStats } from '../cards/overlay.js';
import { config } from '../config.js';
import { createDemoSessions } from '../demo.js';
import { createFormatter } from '../format.js';
import { categorizeActivity } from '../import/activities.js';
import { ImportError } from '../import/errors.js';
import { readHevyAccount } from '../import/hevyAccount.js';
import {
  isPicture,
  readFile,
  readPastedText,
  readRecording,
  readScreenshots,
} from '../import/index.js';
import { mergeSessions } from '../import/merge.js';
import { isRecording } from '../import/screenRecording.js';
import { createSession } from '../import/session.js';
import { listPeriods } from '../stats/periods.js';
import { summarize } from '../stats/summary.js';

const MAX_NAME_LENGTH = 24;

/**
 * Guesses the units from the language and time zone of the device.
 * @returns {import('../format.js').Units} Units.
 */
function detectUnits() {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const isAmerican =
    navigator.language === 'en-US' && /^(America|US|Pacific\/Honolulu)/.test(timeZone);
  return isAmerican ? { weight: 'lb', distance: 'mi' } : { weight: 'kg', distance: 'km' };
}

/**
 * Hands an entry over to the right reader.
 * @param {AddedFile} entry Entry with a file, pasted text or a login code.
 * @param {object} options Reader options.
 * @param {(fraction: number) => void} onProgress Progress callback.
 * @returns {Promise<import('../import/table.js').ImportResult>} Import result.
 */
async function readEntry({ file, pastedText, hevyCode }, options, onProgress) {
  if (hevyCode === null) {
    throw new ImportError('hevy');
  }
  if (hevyCode) {
    return readHevyAccount(hevyCode, onProgress);
  }
  return pastedText === undefined
    ? readFile(file, options, onProgress)
    : readPastedText(pastedText, options);
}

/** Single source of truth for the interface. Emits "change" when the data changes. */
export class RecapStore extends EventTarget {
  /**
   * @param {object} text Language file.
   */
  constructor(text) {
    super();
    this.text = text;
    this.units = detectUnits();
    this.files = [];
    this.sessions = [];
    this.mergedCount = 0;
    this.periods = [];
    this.periodId = null;
    this.hasChosenPeriod = false;
    this.summary = null;
    this.visitorName = '';
    this.paletteByCard = new Map();
    this.overlay = {
      stats: [],
      showsTitle: true,
      showsCalendar: true,
      textColor: '#FFFFFF',
      accentColor: '#CBFF3C',
      photo: null,
      scale: 1,
      position: 0.5,
    };
    this.nextFileId = 1;
  }

  /**
   * @returns {boolean} Whether there is something to show.
   */
  get hasRecap() {
    return this.summary !== null;
  }

  /**
   * @returns {string[]} Ids of the cards the data supports.
   */
  get cards() {
    return this.summary ? availableCards(this.summary) : [];
  }

  /**
   * @returns {import('../cards/index.js').Recap} Everything a card needs.
   */
  get recap() {
    return {
      summary: this.summary,
      text: this.text,
      format: createFormatter(this.text.locale, this.units),
      visitorName: this.visitorName,
      brand: config.brand,
    };
  }

  /**
   * @returns {boolean} Whether closing the page would lose work done by hand.
   */
  get hasManualWork() {
    return this.files.some(({ status, result }) => {
      const isTyped = ['calendar', 'count', 'screenshot'].includes(result?.source);
      return status === 'review' || isTyped;
    });
  }

  /** Tells the interface that something changed. */
  notify() {
    this.dispatchEvent(new Event('change'));
  }

  /**
   * Registers a new source and removes the example.
   * @param {object} values Known properties.
   * @returns {AddedFile} The new entry.
   */
  addEntry(values) {
    const entry = { id: this.nextFileId, status: 'reading', options: {}, sessions: [], ...values };
    this.nextFileId++;
    this.files = this.files.filter(({ result }) => result?.source !== 'demo').concat(entry);
    return entry;
  }

  /**
   * Reads files one by one. Pictures are taken together, so there is one list to check.
   * @param {File[]} files Files chosen by the visitor.
   * @param {(entry: AddedFile, fraction: number) => void} onProgress Progress callback.
   */
  async addFiles(files, onProgress) {
    const pictures = files.filter(isPicture);
    const recordings = files.filter(isRecording);
    const others = files.filter((file) => !pictures.includes(file) && !recordings.includes(file));
    for (const file of others) {
      const entry = this.addEntry({ name: file.name, file });
      await this.read(entry, {}, (fraction) => onProgress(entry, fraction));
    }
    if (pictures.length) {
      const name =
        pictures.length === 1 ? pictures[0].name : this.text.interface.screenshots(pictures.length);
      const entry = this.addEntry({ name, pictures });
      await this.readPictures(entry, (fraction) => onProgress(entry, fraction));
    }
    for (const recording of recordings) {
      const entry = this.addEntry({ name: this.text.interface.recordingName, recording });
      await this.readPictures(entry, (fraction) => onProgress(entry, fraction));
    }
  }

  /**
   * Reads screenshots or a recording and leaves the result for the visitor to check.
   * @param {AddedFile} entry Entry with pictures or a recording.
   * @param {(fraction: number) => void} onProgress Progress callback.
   */
  async readPictures(entry, onProgress) {
    this.notify();
    try {
      Object.assign(
        entry,
        entry.recording
          ? await readRecording(entry.recording, onProgress)
          : { drafts: await readScreenshots(entry.pictures, onProgress) },
      );
      entry.status = 'review';
    } catch (error) {
      entry.error = error instanceof ImportError ? error : new ImportError('reader');
      entry.status = 'failed';
    }
    this.notify();
  }

  /**
   * Accepts the workouts of a screenshot after the visitor checked them.
   * @param {AddedFile} entry Entry in review.
   * @param {import('../import/screenshotText.js').WorkoutDraft[]} drafts Checked workouts.
   */
  acceptDrafts(entry, drafts) {
    entry.drafts = drafts;
    entry.sessions = drafts.map(({ date, name, ...draft }) => {
      const category = categorizeActivity(name);
      return createSession({
        ...draft,
        start: date,
        name,
        category: category === 'other' ? 'strength' : category,
        source: 'screenshot',
        fileId: entry.id,
      });
    });
    entry.result = { source: 'screenshot', sessions: entry.sessions };
    entry.status = 'ready';
    this.rebuild();
  }

  /**
   * Opens the list of a screenshot again.
   * @param {AddedFile} entry Accepted entry.
   */
  reviewAgain(entry) {
    entry.status = 'review';
    this.rebuild();
  }

  /**
   * Reads pasted text.
   * @param {string} pastedText Text.
   * @returns {Promise<AddedFile>} The entry.
   */
  async addPastedText(pastedText) {
    const entry = this.addEntry({ name: this.text.sources.notes, pastedText });
    await this.read(entry);
    return entry;
  }

  /**
   * Reads the workouts of a connected Hevy account.
   * @param {string|null} hevyCode Login code, null when the login went wrong.
   * @param {(entry: AddedFile, fraction: number) => void} onProgress Progress callback.
   */
  async addHevyAccount(hevyCode, onProgress) {
    const entry = this.addEntry({ name: this.text.interface.hevyAccount, hevyCode });
    await this.read(entry, {}, (fraction) => onProgress(entry, fraction));
  }

  /**
   * Replaces the days marked on the calendar.
   * @param {import('../import/session.js').Session[]} sessions Marked days.
   */
  setCalendarSessions(sessions) {
    this.files = this.files.filter(({ result }) => result?.source !== 'calendar');
    this.addReadyEntry(this.text.sources.calendar, 'calendar', sessions);
  }

  /**
   * Replaces the visits of a year that were entered as a number.
   * @param {number} year Year of the visits.
   * @param {import('../import/session.js').Session[]} sessions Visits without a date.
   */
  setVisitCount(year, sessions) {
    this.files = this.files.filter(
      ({ result, sessions: known }) =>
        result?.source !== 'count' || known[0].start.getFullYear() !== year,
    );
    this.addReadyEntry(this.text.interface.visitsIn(year), 'count', sessions);
  }

  /**
   * @returns {boolean} Whether the recap shows the example instead of own workouts.
   */
  get isExample() {
    return this.files.some(({ result }) => result?.source === 'demo');
  }

  /**
   * @returns {boolean} Whether workouts came from a connected Hevy account.
   */
  get usesHevyAccount() {
    return this.files.some(({ status, hevyCode }) => status === 'ready' && Boolean(hevyCode));
  }

  /** Loads the example. */
  loadDemo() {
    this.files = [];
    this.addReadyEntry(this.text.sources.demo, 'demo', createDemoSessions());
  }

  /**
   * Adds sessions that need no reading.
   * @param {string} name Display name.
   * @param {string} source Source id.
   * @param {import('../import/session.js').Session[]} sessions Sessions.
   */
  addReadyEntry(name, source, sessions) {
    this.addEntry({ name, status: 'ready', sessions, result: { source, sessions } });
    this.rebuild();
  }

  /**
   * Reads an entry, again if needed with other options.
   * @param {AddedFile} entry Entry to read.
   * @param {object} [options] Options to change.
   * @param {(fraction: number) => void} [onProgress] Progress callback.
   */
  async read(entry, options = {}, onProgress = () => {}) {
    Object.assign(entry.options, options);
    entry.status = 'reading';
    this.notify();
    await new Promise((resolve) => setTimeout(resolve));
    const readerOptions = { weightUnit: this.units.weight, ...entry.options };
    try {
      entry.result = await readEntry(entry, readerOptions, onProgress);
      entry.sessions = entry.result.sessions.map((session) => ({ ...session, fileId: entry.id }));
      entry.weightUnit = readerOptions.weightUnit;
      entry.error = null;
      entry.status = 'ready';
    } catch (error) {
      entry.error = error instanceof ImportError ? error : new ImportError('failed');
      entry.sessions = [];
      entry.status = 'failed';
    }
    this.rebuild();
  }

  /**
   * Removes a source.
   * @param {AddedFile} entry Entry to remove.
   */
  remove(entry) {
    this.files = this.files.filter((file) => file !== entry);
    this.rebuild();
  }

  /** Merges all sources and refreshes the periods. */
  rebuild() {
    const ready = this.files.filter(({ status }) => status === 'ready');
    const { sessions, mergedCount } = mergeSessions(ready.map((entry) => entry.sessions));
    const { periods, defaultId } = listPeriods(sessions);
    this.sessions = sessions;
    this.mergedCount = mergedCount;
    this.periods = periods;
    const isStillValid = periods.some(({ id, count }) => id === this.periodId && count > 0);
    if (!this.hasChosenPeriod || !isStillValid) {
      this.periodId = defaultId;
      this.hasChosenPeriod = false;
    }
    this.refreshSummary();
  }

  /**
   * Switches to another period.
   * @param {string} periodId Period id.
   */
  choosePeriod(periodId) {
    this.periodId = periodId;
    this.hasChosenPeriod = true;
    this.refreshSummary();
  }

  /** Recalculates the summary and resets choices that depend on it. */
  refreshSummary() {
    const period = this.periods.find(({ id }) => id === this.periodId);
    this.summary = period ? summarize(this.sessions, period) : null;
    this.paletteByCard.clear();
    this.overlay.stats = this.summary ? defaultOverlayStats(this.recap) : [];
    this.notify();
  }

  /**
   * Changes the units shown on the cards.
   * @param {Partial<import('../format.js').Units>} units Units to change.
   */
  setUnits(units) {
    this.units = { ...this.units, ...units };
    this.notify();
  }

  /**
   * Stores the name shown on the cards.
   * @param {string} name Name typed by the visitor.
   */
  setVisitorName(name) {
    this.visitorName = name.trim().slice(0, MAX_NAME_LENGTH);
  }

  /**
   * Returns the palette of a card.
   * @param {string} cardId Card id.
   * @returns {string} Palette id.
   */
  paletteOf(cardId) {
    return this.paletteByCard.get(cardId) ?? defaultPalette(cardId, this.summary);
  }
}
