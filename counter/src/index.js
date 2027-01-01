/**
 * @file A counter for Year in Reps, on Cloudflare Workers. It keeps two totals per day and nothing
 * about the people behind them: no addresses, no identifiers, no log. It also finishes the login of
 * visitors who connect Hevy, without keeping anything.
 */
import { DurableObject } from 'cloudflare:workers';
import { swapLoginCode } from './hevy.js';
import {
  COUNTERS,
  OWNER_KEEP_SECONDS,
  dayOf,
  isOwnSite,
  isRobot,
  readBaseline,
  toDays,
} from './rules.js';

const PREFLIGHT_SECONDS = 86400;
const HEVY_PATH = '/hevy';

/** Stores the totals. */
export class Totals extends DurableObject {
  /**
   * @param {object} state State with the storage.
   * @param {object} env Settings.
   */
  constructor(state, env) {
    super(state, env);
    this.sql = state.storage.sql;
    this.sql.exec(
      `CREATE TABLE IF NOT EXISTS totals (
        day TEXT, kind TEXT, count INTEGER NOT NULL, PRIMARY KEY (day, kind)
      ) WITHOUT ROWID`,
    );
  }

  /**
   * Adds one.
   * @param {string} day Day as YYYY-MM-DD.
   * @param {string} kind What to count.
   */
  add(day, kind) {
    this.sql.exec(
      `INSERT INTO totals (day, kind, count) VALUES (?, ?, 1)
        ON CONFLICT (day, kind) DO UPDATE SET count = count + 1`,
      day,
      kind,
    );
  }

  /**
   * Reads everything that was counted.
   * @returns {{day: string, kind: string, count: number}[]} Rows, sorted by day.
   */
  read() {
    return this.sql.exec('SELECT day, kind, count FROM totals ORDER BY day').toArray();
  }
}

/**
 * Checks the private code without revealing how much of it was right.
 * @param {Request} request Request.
 * @param {string} [code] Code of the owner.
 * @returns {Promise<boolean>} Whether the owner is asking.
 */
async function isOwner(request, code) {
  const given = request.headers.get('Authorization')?.replace(/^Bearer /, '');
  if (!code || !given) {
    return false;
  }
  const encoder = new TextEncoder();
  const [expected, actual] = await Promise.all(
    [code, given].map((value) => crypto.subtle.digest('SHA-256', encoder.encode(value))),
  );
  return crypto.subtle.timingSafeEqual(expected, actual);
}

/**
 * Creates an answer that only the website can read.
 * @param {string} origin Origin of the website.
 * @param {number} status Status code.
 * @param {string} cacheControl How long the browser keeps it.
 * @param {object} [body] Content.
 * @returns {Response} Answer.
 */
function answer(origin, status, cacheControl, body = {}) {
  return Response.json(body, {
    status,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/**
 * Allows the website to send the private code.
 * @param {string} origin Origin of the website.
 * @returns {Response} Answer.
 */
function answerPreflight(origin) {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'Authorization',
      'Access-Control-Allow-Methods': 'GET',
      'Access-Control-Max-Age': String(PREFLIGHT_SECONDS),
    },
  });
}

export default {
  /**
   * Handles a request.
   * @param {Request} request Request.
   * @param {object} env Settings.
   * @returns {Promise<Response>} Answer.
   */
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const { pathname } = new URL(request.url);
    const counter = COUNTERS[pathname];
    if (!isOwnSite(origin) || (!counter && !['/stats', HEVY_PATH].includes(pathname))) {
      return new Response('Not found', { status: 404 });
    }
    if (request.method === 'OPTIONS') {
      return answerPreflight(origin);
    }
    if (pathname === HEVY_PATH && request.method === 'POST') {
      const { status, body } = await swapLoginCode(request, env);
      return answer(origin, status, 'no-store', body);
    }
    if (request.method !== 'GET' || pathname === HEVY_PATH) {
      return answer(origin, 405, 'no-store');
    }
    const owner = await isOwner(request, env.STATS_CODE);
    const totals = env.TOTALS.get(env.TOTALS.idFromName('all'));
    const today = dayOf(new Date());
    if (!counter) {
      return owner
        ? answer(origin, 200, 'no-store', {
            today,
            baseline: readBaseline(env),
            days: toDays(await totals.read()),
          })
        : answer(origin, env.STATS_CODE ? 401 : 503, 'no-store');
    }
    if (owner) {
      return answer(origin, 200, `private, max-age=${OWNER_KEEP_SECONDS}`);
    }
    if (isRobot(request.headers.get('User-Agent'))) {
      return answer(origin, 200, 'no-store');
    }
    await totals.add(today, counter.kind);
    return answer(origin, 200, `private, max-age=${counter.keepSeconds}`);
  },
};
