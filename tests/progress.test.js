/**
 * @file Tests for the numbers on the progress story.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSession, createSet } from '../assets/js/import/session.js';
import { findProgress } from '../assets/js/stats/progress.js';

/**
 * Creates weekly gym sessions with one exercise.
 * @param {number[][]} weights Weights of the sets, per week.
 * @returns {object[]} Sorted sessions.
 */
function createSquats(weights) {
  return weights.map((kilos, week) =>
    createSession({
      start: new Date(2026, 0, 5 + week * 7, 18),
      name: 'Gym',
      sets: kilos.map((weightKg) => createSet({ exercise: 'Squat (Barbell)', weightKg, reps: 5 })),
      source: 'test',
    }),
  );
}

/**
 * Creates weekly runs.
 * @param {number[]} distances Distances in kilometres.
 * @returns {object[]} Sorted sessions.
 */
function createRuns(distances) {
  return distances.map((distanceKm, week) =>
    createSession({
      start: new Date(2026, 0, 4 + week * 7, 9),
      name: 'Run',
      category: 'run',
      durationSeconds: distanceKm * 360,
      distanceKm,
      source: 'test',
    }),
  );
}

describe('progress', () => {
  it('compares the first workout with the heaviest one', () => {
    const squats = createSquats([[40, 60], [50], [70], [65], [90, 80], [75]]);
    const { kind, exercise, from, to, growth } = findProgress(squats, false);
    assert.deepEqual(
      { kind, exercise, from, to },
      { kind: 'lift', exercise: 'Squat', from: 60, to: 90 },
    );
    assert.equal(growth, 0.5);
  });

  it('says nothing when the first workout was the heaviest', () => {
    assert.equal(findProgress(createSquats([[90], [80], [85], [80], [70]]), false), null);
  });

  it('compares the first three runs with the longest one', () => {
    const { kind, from, to } = findProgress(createRuns([5, 8, 6, 12, 7, 10]), true);
    assert.deepEqual({ kind, from, to }, { kind: 'distance', from: 8, to: 12 });
  });
});
