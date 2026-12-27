/**
 * @file Makes the back button of a phone or browser close the open screen instead of the page.
 */

const OPEN_SCREEN = 'open-screen';

/** Keeps one extra step in the browser history while the player or the studio is open. */
export class BackButton {
  /**
   * @param {() => void} onBack Closes whatever is open.
   */
  constructor(onBack) {
    addEventListener('popstate', onBack);
  }

  /** Call when a screen opens. */
  enter() {
    if (history.state !== OPEN_SCREEN) {
      history.pushState(OPEN_SCREEN, '');
    }
  }

  /** Call when a screen is closed with a button, so that no unused step stays behind. */
  leave() {
    if (history.state === OPEN_SCREEN) {
      history.back();
    }
  }
}
