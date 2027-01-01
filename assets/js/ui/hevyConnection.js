/**
 * @file Sends the visitor to Hevy to log in and recognises them when they come back.
 *
 * A random value is kept in this tab while the visitor is away. It proves that the answer belongs to
 * a login that started here, and it is removed as soon as the answer arrives.
 */
import { config } from '../config.js';

const AUTHORIZE_URL = 'https://hevy.com/oauth/authorize';
const RETURN_URL = 'https://yearinreps.com/';
const STATE_KEY = 'hevy-login';

/**
 * Starts the login on the website of Hevy.
 */
export function connectHevy() {
  const state = crypto.randomUUID();
  sessionStorage.setItem(STATE_KEY, state);
  const address = new URL(AUTHORIZE_URL);
  address.search = new URLSearchParams({
    client_id: config.hevyClientId,
    redirect_uri: RETURN_URL,
    state,
  });
  location.assign(address);
}

/**
 * Takes the answer of Hevy out of the address, so that it is gone from the address bar and history.
 * @returns {{code: string}|{error: 'declined'|'failed'}|null} Answer, or null for other visitors.
 */
export function takeHevyAnswer() {
  const answer = new URLSearchParams(location.search);
  const state = answer.get('state');
  if (!state) {
    return null;
  }
  const expected = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  history.replaceState(null, '', location.pathname);
  if (answer.has('error')) {
    return { error: 'declined' };
  }
  const code = answer.get('code');
  return code && state === expected ? { code } : { error: 'failed' };
}
