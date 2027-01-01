/**
 * @file Swaps a login code of Hevy for a temporary key. Hevy wants a secret for this, which has to
 * stay on a server. Nothing is stored, and only the key goes back to the browser.
 */

const TOKEN_URL = 'https://hevy.com/api/token';
const MAX_CODE_LENGTH = 2048;

/**
 * Asks Hevy for a key that works for an hour.
 * @param {Request} request Request with the login code.
 * @param {object} env Settings.
 * @param {string} [env.HEVY_CLIENT_ID] Public id of the app.
 * @param {string} [env.HEVY_CLIENT_SECRET] Secret of the app.
 * @returns {Promise<{status: number, body?: {accessToken: string}}>} Answer for the browser.
 */
export async function swapLoginCode(request, { HEVY_CLIENT_ID, HEVY_CLIENT_SECRET }) {
  if (!HEVY_CLIENT_ID || !HEVY_CLIENT_SECRET) {
    return { status: 503 };
  }
  const code = new URLSearchParams(await request.text()).get('code');
  if (!code || code.length > MAX_CODE_LENGTH) {
    return { status: 400 };
  }
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { Accept: 'application/json', 'User-Agent': 'YearInReps (+https://yearinreps.com)' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: HEVY_CLIENT_ID,
      client_secret: HEVY_CLIENT_SECRET,
    }),
  }).catch(() => null);
  if (!response?.ok) {
    return { status: 502 };
  }
  const { access_token: accessToken } = await response.json();
  return accessToken ? { status: 200, body: { accessToken } } : { status: 502 };
}
