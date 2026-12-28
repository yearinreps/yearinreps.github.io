/**
 * @file Tests for reading exports, notes and dates.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseDate, parseDuration } from '../assets/js/import/dates.js';
import { ImportError } from '../assets/js/import/errors.js';
import { readFile, readPastedText } from '../assets/js/import/index.js';
import { mergeSessions } from '../assets/js/import/merge.js';
import { parseNumber } from '../assets/js/import/numbers.js';
import { createSession } from '../assets/js/import/session.js';
import { findDate } from '../assets/js/import/writtenDates.js';

const NOW = new Date(2026, 11, 27, 20);

/**
 * Reads text as if it were a file from an app.
 * @param {string} content File content.
 * @param {string} [name] File name.
 * @returns {Promise<object>} Import result.
 */
function read(content, name = 'export.csv') {
  return readFile(new File([content], name));
}

describe('numbers, dates and durations', () => {
  it('accepts decimal points and commas', () => {
    assert.equal(parseNumber('1,234.5'), 1234.5);
    assert.equal(parseNumber('1.234,5'), 1234.5);
    assert.equal(parseNumber('5,02', true), 5.02);
    assert.equal(parseNumber('--'), null);
  });

  it('reads the notations of different apps', () => {
    const expected = new Date(2026, 0, 31).toDateString();
    for (const text of ['2026-01-31', '31/01/2026', '31 jan 2026', 'Jan 31, 2026, 6:19:00 AM']) {
      assert.equal(parseDate(text).date.toDateString(), expected, text);
    }
  });

  it('rejects days that do not exist', () => {
    assert.equal(parseDate('2026-02-30'), null);
  });

  it('reads durations', () => {
    assert.equal(parseDuration('1h 5m'), 3900);
    assert.equal(parseDuration('00:52:10'), 3130);
    assert.equal(parseDuration('45 min'), 2700);
  });

  it('assumes the most recent year when none is written', () => {
    assert.equal(findDate('12 Jan legs', 'dmy', NOW).date.getFullYear(), 2026);
    assert.equal(findDate('30 Dec legs', 'dmy', NOW).date.getFullYear(), 2025);
  });

  it('does not mistake exercises for months', () => {
    assert.equal(findDate('10 Decline press', 'dmy', NOW), null);
    assert.equal(findDate('12 Marching steps', 'dmy', NOW), null);
  });
});

describe('exports', () => {
  it('groups the sets of a gym log into sessions', async () => {
    const { source, sessions } = await read(
      [
        'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE',
        '2026-01-05 18:00:00,Legs,1h 5m,Squat (Barbell),1,60,8,0,0,,,',
        '2026-01-05 18:00:00,Legs,1h 5m,Squat (Barbell),2,65,6,0,0,,,',
        '2026-01-07 18:00:00,Push,50m,Bench Press (Barbell),1,40,10,0,0,,,',
      ].join('\n'),
    );
    assert.equal(source, 'strong');
    assert.equal(sessions.length, 2);
    assert.equal(sessions[0].sets.length, 2);
    assert.equal(sessions[0].durationSeconds, 3900);
    assert.equal(sessions[0].category, 'strength');
  });

  it('converts pounds when the header says so', async () => {
    const { sessions } = await read(
      [
        'title,start_time,end_time,exercise_title,set_index,set_type,weight_lbs,reps',
        '"Heavy day","1 Jan 2026, 21:04","1 Jan 2026, 22:04",Deadlift (Barbell),0,normal,220,5',
      ].join('\n'),
    );
    assert.ok(Math.abs(sessions[0].sets[0].weightKg - 99.79) < 0.01);
    assert.equal(sessions[0].durationSeconds, 3600);
  });

  it('asks for help with unfamiliar columns and then uses the answer', async () => {
    const content = 'Wat,Wanneer precies,Hoelang\nPadel,2026-02-03,90\nYoga,2026-02-05,45';
    const error = await read(content).then(
      () => null,
      (reason) => reason,
    );
    assert.ok(error === null || error instanceof ImportError);
    const file = new File([content], 'agenda.csv');
    const columns = {
      type: { index: 0, unit: '' },
      date: { index: 1, unit: '' },
      duration: { index: 2, unit: 'min' },
    };
    const { sessions } = await readFile(file, { columns });
    assert.deepEqual(
      sessions.map(({ category }) => category),
      ['racket', 'yoga'],
    );
  });

  it('explains why a file cannot be read', async () => {
    await assert.rejects(read(''), { code: 'empty' });
    await assert.rejects(read('nothing', 'holiday.pdf'), { code: 'type' });
  });

  it('reads loose notes with sets', () => {
    const { sessions } = readPastedText(
      '12 Jan legs 45 min\nSquat 4x8 60 kg\n14 Jan run 5 km 31 min',
    );
    assert.equal(sessions.length, 2);
    assert.equal(sessions[0].sets.length, 4);
    assert.equal(sessions[0].sets[0].exercise, 'Squat');
    assert.equal(sessions[1].distanceKm, 5);
  });
});

describe('merging', () => {
  const start = new Date(2026, 4, 1, 8);
  const session = (values) =>
    createSession({ start, name: 'Run', category: 'run', durationSeconds: 1800, ...values });

  it('counts a workout from two apps once', () => {
    const later = new Date(start.getTime() + 60000);
    const { sessions, mergedCount } = mergeSessions([
      [session({ distanceKm: 5, source: 'strava' })],
      [session({ start: later, source: 'apple' })],
    ]);
    assert.equal(sessions.length, 1);
    assert.equal(mergedCount, 1);
    assert.equal(sessions[0].distanceKm, 5);
  });

  it('keeps different workouts on one day', () => {
    const evening = new Date(2026, 4, 1, 19);
    const { sessions } = mergeSessions([
      [session({ source: 'strava' })],
      [session({ start: evening, category: 'yoga', source: 'apple' })],
    ]);
    assert.equal(sessions.length, 2);
  });
});

describe('Technogym', () => {
  it('combines the machines of one day and ignores the club', async () => {
    const machine = (on, pr, st = []) => ({
      phId: 'abc',
      on,
      facility: 'My club',
      performedData: { pr, st: st.map((set) => ({ pr: set })) },
    });
    const pair = (n, v) => ({ n, v });
    const records = [
      machine(
        '2026-12-14T18:05:00',
        [pair('Duration', 600)],
        [
          [pair('IsoWeight', 40), pair('IsoReps', 10)],
          [pair('IsoWeight', 40), pair('IsoReps', 10)],
        ],
      ),
      machine('2026-12-14T18:20:00', [pair('Duration', 1200), pair('HDistance', 3000)]),
      machine('2026-12-10T07:00:00', [pair('Duration', 900), pair('RowingDistance', 2500)]),
    ];
    const file = new File([JSON.stringify(records)], 'indooractivities.json');
    const { sessions } = await readFile(file);
    assert.equal(sessions.length, 2);
    assert.equal(sessions[1].durationSeconds, 1800);
    assert.equal(sessions[1].sets.length, 2);
    assert.equal(sessions[0].category, 'row');
    assert.doesNotMatch(JSON.stringify(sessions), /My club/);
  });
});
