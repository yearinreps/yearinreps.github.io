/**
 * @file Reads workouts straight from a Hevy account that the visitor connected.
 *
 * The workouts travel from Hevy to this browser. The counter server only swaps the login code for
 * a temporary key, because Hevy asks for a secret that cannot be public.
 */
import { config } from '../config.js';
import { ImportError } from './errors.js';
import { createSession, createSet } from './session.js';

const WORKOUTS_URL = 'https://api.hevyapp.com/v1/workouts';
const PAGE_SIZE = 10;
const MAX_PAGES = 900;
const REQUESTS_AT_ONCE = 6;
const MINUTE_MS = 60000;
const TOO_MANY_REQUESTS = 429;

/**
 * Requests JSON and turns every problem into a message for the visitor.
 * @param {string} url Address.
 * @param {RequestInit} options Request options.
 * @returns {Promise<object>} Answer.
 */
async function requestJson(url, options) {
  let response;
  try {
    response = await fetch(url, { ...options, credentials: 'omit', cache: 'no-store' });
  } catch {
    throw new ImportError('hevy');
  }
  if (!response.ok) {
    throw new ImportError(response.status === TOO_MANY_REQUESTS ? 'hevybusy' : 'hevy');
  }
  return response.json();
}

/**
 * Turns a workout from Hevy into a session.
 *
 * Seconds are dropped from the start, as in the export of Hevy, so that a workout that is in both
 * counts once.
 * @param {object} workout Workout as Hevy sends it.
 * @returns {import('./session.js').Session} Session.
 */
function toSession(workout) {
  const start = new Date(workout.start_time);
  const seconds = Math.round((new Date(workout.end_time) - start) / 1000);
  return createSession({
    start: new Date(Math.floor(start.getTime() / MINUTE_MS) * MINUTE_MS),
    name: workout.title ?? '',
    durationSeconds: seconds > 0 ? seconds : null,
    source: 'hevy',
    sets: (workout.exercises ?? []).flatMap(({ title, sets }) =>
      sets.map((set) =>
        createSet({
          exercise: title,
          weightKg: set.weight_kg ?? 0,
          reps: set.reps ?? 0,
          seconds: set.duration_seconds ?? 0,
          distanceKm: (set.distance_meters ?? 0) / 1000,
          isWarmup: set.type === 'warmup',
        }),
      ),
    ),
  });
}

/**
 * Turns workouts from Hevy into sessions and leaves out those without a date or content.
 * @param {object[]} workouts Workouts as Hevy sends them.
 * @returns {import('./session.js').Session[]} Sessions.
 */
export function toSessions(workouts) {
  return workouts
    .filter(({ start_time: start }) => !Number.isNaN(Date.parse(start)))
    .map(toSession)
    .filter(({ sets, durationSeconds }) => sets.length || durationSeconds);
}

/**
 * Collects every page of workouts, a few at a time.
 * @param {string} accessToken Temporary key.
 * @param {(fraction: number) => void} onProgress Progress callback.
 * @returns {Promise<object[]>} Workouts.
 */
async function fetchWorkouts(accessToken, onProgress) {
  const options = { headers: { Authorization: `Bearer ${accessToken}` } };
  const fetchPage = (page) =>
    requestJson(`${WORKOUTS_URL}?page=${page}&pageSize=${PAGE_SIZE}`, options);
  const first = await fetchPage(1);
  const pageCount = Math.min(first.page_count ?? 1, MAX_PAGES);
  const pages = [first.workouts ?? []];
  let nextPage = 2;
  const fetchNext = async () => {
    while (nextPage <= pageCount) {
      const page = nextPage;
      nextPage++;
      pages[page - 1] = (await fetchPage(page)).workouts ?? [];
      onProgress(Math.min(1, nextPage / pageCount));
    }
  };
  await Promise.all(Array.from({ length: REQUESTS_AT_ONCE }, fetchNext));
  return pages.flat();
}

/**
 * Reads all workouts of the connected account.
 * @param {string} code Login code from Hevy, which works once.
 * @param {(fraction: number) => void} [onProgress] Progress callback.
 * @returns {Promise<import('./table.js').ImportResult>} Import result.
 */
export async function readHevyAccount(code, onProgress = () => {}) {
  const { accessToken } = await requestJson(`${config.counterUrl}/hevy`, {
    method: 'POST',
    body: new URLSearchParams({ code }),
  });
  const sessions = toSessions(await fetchWorkouts(accessToken, onProgress));
  if (!sessions.length) {
    throw new ImportError('hevyempty');
  }
  return { source: 'hevy', sessions };
}
