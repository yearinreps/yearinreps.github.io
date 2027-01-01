/**
 * @file Tests for the Hevy login and the workouts that come with it.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { swapLoginCode } from '../counter/src/hevy.js';
import { readHevyAccount } from '../assets/js/import/hevyAccount.js';
import { readFile, readPastedText } from '../assets/js/import/index.js';
import { mergeSessions } from '../assets/js/import/merge.js';

const SETTINGS = { HEVY_CLIENT_ID: 'id', HEVY_CLIENT_SECRET: 'secret' };
const PAGE_COUNT = 9;

/**
 * Creates a workout as Hevy sends it.
 * @param {number} day Day of January.
 * @returns {object} Workout.
 */
function createWorkout(day) {
  const start = new Date(2026, 0, day, 18, 5, 42);
  const set = { weight_kg: 60, reps: 8, distance_meters: null, duration_seconds: null };
  return {
    title: 'Push',
    start_time: start.toISOString(),
    end_time: new Date(start.getTime() + 3600e3).toISOString(),
    exercises: [
      {
        title: 'Bench Press (Barbell)',
        sets: [
          { ...set, type: 'warmup', weight_kg: 20 },
          { ...set, type: 'normal' },
        ],
      },
      {
        title: 'Treadmill',
        sets: [{ ...set, weight_kg: null, reps: null, distance_meters: 1500 }],
      },
    ],
  };
}

/**
 * Creates a request from the website with a login code.
 * @param {string} code Login code.
 * @returns {Request} Request.
 */
function createLogin(code) {
  return new Request('https://count.yearinreps.com/hevy', {
    method: 'POST',
    body: new URLSearchParams({ code }),
  });
}

describe('hevy account', () => {
  afterEach(() => mock.restoreAll());

  it('collects every page with the temporary key', async () => {
    const calls = mock.method(globalThis, 'fetch', async (url, { headers }) => {
      if (url.endsWith('/hevy')) {
        return Response.json({ accessToken: 'key' });
      }
      assert.equal(headers.Authorization, 'Bearer key');
      const page = Number(new URL(url).searchParams.get('page'));
      return Response.json({ page_count: PAGE_COUNT, workouts: [createWorkout(page)] });
    });
    const { source, sessions } = await readHevyAccount('code');
    assert.equal(calls.mock.callCount(), PAGE_COUNT + 1);
    assert.equal(source, 'hevy');
    assert.equal(sessions.length, PAGE_COUNT);
    const [{ start, durationSeconds, distanceKm, category, sets }] = sessions;
    assert.equal(start.getTime(), new Date(2026, 0, 1, 18, 5).getTime());
    assert.deepEqual([durationSeconds, distanceKm, category], [3600, 1.5, 'strength']);
    assert.deepEqual(
      sets.map(({ weightKg, reps, isWarmup }) => [weightKg, reps, isWarmup]),
      [
        [20, 8, true],
        [60, 8, false],
        [0, 0, false],
      ],
    );
  });

  it('counts a workout once when the export is added as well', async () => {
    mock.method(globalThis, 'fetch', async (url) =>
      Response.json(
        url.endsWith('/hevy')
          ? { accessToken: 'key' }
          : { page_count: 1, workouts: [createWorkout(5)] },
      ),
    );
    const { sessions: connected } = await readHevyAccount('code');
    const { sessions: exported } = readPastedText(
      'title,start_time,end_time,exercise_title,set_index,set_type,weight_kg,reps\n' +
        'Push,"5 Jan 2026, 18:05","5 Jan 2026, 19:05",Bench Press (Barbell),0,normal,60,8\n',
    );
    const { sessions, mergedCount } = mergeSessions([
      connected.map((session) => ({ ...session, fileId: 1 })),
      exported.map((session) => ({ ...session, fileId: 2 })),
    ]);
    assert.deepEqual([sessions.length, mergedCount], [1, 1]);
  });

  it('explains what went wrong', async () => {
    const answers = [
      [async () => new Response('', { status: 502 }), 'hevy'],
      [async () => new Response('', { status: 429 }), 'hevybusy'],
      [async () => Promise.reject(new TypeError('offline')), 'hevy'],
      [async () => Response.json({ accessToken: 'key', page_count: 0, workouts: [] }), 'hevyempty'],
    ];
    for (const [answer, code] of answers) {
      mock.method(globalThis, 'fetch', answer);
      await assert.rejects(readHevyAccount('code'), { name: 'ImportError', code });
      mock.restoreAll();
    }
  });
});

describe('hevy login', () => {
  afterEach(() => mock.restoreAll());

  it('returns the temporary key and nothing else', async () => {
    const { mock: calls } = mock.method(globalThis, 'fetch', async () =>
      Response.json({ access_token: 'key', refresh_token: 'refresh', username: 'jane' }),
    );
    assert.deepEqual(await swapLoginCode(createLogin('code'), SETTINGS), {
      status: 200,
      body: { accessToken: 'key' },
    });
    const [url, { body }] = calls.calls[0].arguments;
    assert.equal(url, 'https://hevy.com/api/token');
    assert.deepEqual(Object.fromEntries(body), {
      grant_type: 'authorization_code',
      code: 'code',
      client_id: 'id',
      client_secret: 'secret',
    });
  });

  it('refuses requests it cannot use', async () => {
    mock.method(globalThis, 'fetch', async () => new Response('', { status: 400 }));
    assert.deepEqual(await swapLoginCode(createLogin('code'), {}), { status: 503 });
    assert.deepEqual(await swapLoginCode(createLogin(''), SETTINGS), { status: 400 });
    assert.deepEqual(await swapLoginCode(createLogin('wrong'), SETTINGS), { status: 502 });
    mock.restoreAll();
    mock.method(globalThis, 'fetch', async () => Promise.reject(new TypeError('offline')));
    assert.deepEqual(await swapLoginCode(createLogin('code'), SETTINGS), { status: 502 });
  });
});

describe('Hevy export', () => {
  const HEADER =
    'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type';

  /**
   * Reads a file the way the site does.
   * @param {string} content Content.
   * @returns {Promise<object>} Import result.
   */
  function readExport(content) {
    return readFile(new File([content], 'workout_data.csv', { type: 'text/csv' }), {});
  }

  it('reads pounds and miles', async () => {
    const { source, sessions } = await readExport(
      `${HEADER},weight_lbs,reps,distance_miles,duration_seconds,rpe\n` +
        'Push,"28 Mar 2026, 17:29","28 Mar 2026, 18:35",,Bench Press (Barbell),,,0,normal,100,8,,,\n' +
        'Push,"28 Mar 2026, 17:29","28 Mar 2026, 18:35",,Treadmill,,,0,normal,,,1,600,\n',
    );
    assert.equal(source, 'hevy');
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0].durationSeconds, 3960);
    assert.equal(sessions[0].sets[0].weightKg.toFixed(2), '45.36');
    assert.equal(sessions[0].distanceKm.toFixed(2), '1.61');
  });

  it('explains what to do with body measurements', async () => {
    const file = 'date,weight_kg,fat_percent,neck_cm\n"28 Mar 2026, 00:00",72.5,,\n';
    await assert.rejects(readExport(file), { code: 'measurements' });
  });
});
