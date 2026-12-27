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
});

describe('stories', () => {
  const summary = summarizeDefault(createDemoSessions(NOW));

  it('draws every available story', () => {
    const ids = availableCards(summary);
    assert.ok(ids.length > 10);
    ids.forEach((id) => checkCard(id, summary));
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
});
