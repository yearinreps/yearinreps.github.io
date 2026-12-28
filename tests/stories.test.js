/**
 * @file Tests for the statistics and for drawing every story.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCanvasContext } from './helpers/canvas.js';
import { availableCards, describeCard, renderCard } from '../assets/js/cards/index.js';
import { createDemoSessions } from '../assets/js/demo.js';
import { createFormatter } from '../assets/js/format.js';
import text from '../assets/js/i18n/en.js';
import { createSession, createSet } from '../assets/js/import/session.js';
import { createUndatedSessions } from '../assets/js/import/visitCount.js';
import { ANIMAL_IDS } from '../assets/js/render/animals.js';
import { listPeriods } from '../assets/js/stats/periods.js';
import { summarize } from '../assets/js/stats/summary.js';

const NOW = new Date(2026, 11, 27, 20);
const MOMENTS = [0, 0.4, 1.2, 6.9];
const BROKEN_TEXT = /undefined|NaN|\[object|\$\{/;

/**
 * Summarises the default period.
 * @param {object[]} sessions Sessions.
 * @returns {object} Summary.
 */
function summarizeDefault(sessions) {
  const { periods, defaultId } = listPeriods(sessions, NOW);
  return summarize(
    sessions,
    periods.find(({ id }) => id === defaultId),
    NOW,
  );
}

/**
 * Repeats the example workouts for several years.
 * @param {number} yearCount Number of years.
 * @returns {object[]} Sorted sessions.
 */
function createHistory(yearCount) {
  const year = createDemoSessions(NOW).filter(({ start }) => start.getFullYear() === 2026);
  return Array.from({ length: yearCount }, (_, index) => yearCount - 1 - index).flatMap((age) =>
    year.map((session) => {
      const start = new Date(session.start);
      start.setFullYear(start.getFullYear() - age);
      return { ...session, start };
    }),
  );
}

/**
 * Draws a story at several moments and checks the result.
 * @param {string} id Card id.
 * @param {object} summary Summary.
 */
function checkCard(id, summary) {
  const format = createFormatter('en-GB', { weight: 'kg', distance: 'km' });
  const recap = { summary, text, format, visitorName: 'Sam', brand: 'example.com' };
  for (const time of MOMENTS) {
    const { context, texts, depth } = createCanvasContext();
    renderCard(context, id, recap, { time });
    assert.equal(depth(), 0, `${id} leaves the canvas changed`);
    assert.doesNotMatch(texts.join(' '), BROKEN_TEXT, id);
  }
  assert.doesNotMatch(describeCard(id, recap), BROKEN_TEXT, id);
}

describe('statistics', () => {
  it('adds up workouts, time and weight', () => {
    const sets = [
      createSet({ exercise: 'Squat (Barbell)', weightKg: 60, reps: 10 }),
      createSet({ exercise: 'Assisted Pull Up', weightKg: 30, reps: 10 }),
    ];
    const sessions = [5, 7].map((day) =>
      createSession({
        start: new Date(2026, 0, day, 18),
        name: 'Gym',
        durationSeconds: 3600,
        sets,
      }),
    );
    const summary = summarizeDefault(sessions);
    assert.equal(summary.sessionCount, 2);
    assert.equal(summary.seconds, 7200);
    assert.equal(summary.volumeKg, 1200);
  });

  it('offers the calendar year first', () => {
    const { defaultId } = listPeriods(createDemoSessions(NOW), NOW);
    assert.equal(defaultId, 'year-2026');
  });

  it('covers every workout with all time', () => {
    const sessions = createHistory(6);
    const { periods } = listPeriods(sessions, NOW);
    const allTime = periods.find(({ isAllTime }) => isAllTime);
    const summary = summarize(sessions, allTime, NOW);
    assert.equal(allTime.count, sessions.length);
    assert.equal(summary.sessionCount, sessions.length);
    assert.equal(summary.months.length, 12);
    const monthTotal = summary.months.reduce((total, { count }) => total + count, 0);
    assert.equal(monthTotal, sessions.length);
  });

  it('offers no all time without workouts', () => {
    const { periods } = listPeriods([], NOW);
    assert.ok(!periods.some(({ isAllTime }) => isAllTime));
  });
});

describe('stories', () => {
  const summary = summarizeDefault(createDemoSessions(NOW));

  it('draws every available story', () => {
    const ids = availableCards(summary);
    assert.ok(ids.length > 10);
    ids.forEach((id) => checkCard(id, summary));
  });

  it('draws all time for short and long histories', () => {
    for (const yearCount of [1, 2, 6, 15]) {
      const sessions = createHistory(yearCount);
      const { periods } = listPeriods(sessions, NOW);
      const allTime = summarize(
        sessions,
        periods.find(({ isAllTime }) => isAllTime),
        NOW,
      );
      availableCards(allTime).forEach((id) => checkCard(id, allTime));
    }
  });

  it('draws every animal, kind and exercise', () => {
    ANIMAL_IDS.forEach((animal) => checkCard('animal', { ...summary, animal }));
    Object.keys(text.cards.kind.kinds).forEach((kind) => checkCard('kind', { ...summary, kind }));
    Object.keys(text.cards.exercise.exercises).forEach((exercise) =>
      checkCard('exercise', { ...summary, exercise }),
    );
  });

  it('works with a single workout', () => {
    const single = summarizeDefault([
      createSession({
        start: new Date(2026, 5, 1),
        hasTime: false,
        name: 'Yoga',
        category: 'yoga',
      }),
    ]);
    availableCards(single).forEach((id) => checkCard(id, single));
  });

  it('says nothing about days or months when only the number of visits is known', () => {
    const total = { count: 126, year: 2026, activity: 'Gym', minutes: 60 };
    const counted = summarizeDefault(createUndatedSessions(total, NOW));
    const ids = availableCards(counted);
    ids.forEach((id) => checkCard(id, counted));
    assert.equal(counted.sessionCount, 126);
    assert.ok(ids.length >= 5);
    for (const id of ['weekday', 'month', 'clock', 'streak']) {
      assert.ok(!ids.includes(id), id);
    }
  });
});
