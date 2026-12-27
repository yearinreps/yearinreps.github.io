/**
 * @file Differences between devices that change how a picture can be saved.
 */

const APPLE_DEVICE = /iPhone|iPad|iPod|Macintosh/;
const IN_APP_BROWSER =
  /Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance|Snapchat|Pinterest|LinkedInApp|Twitter|\bLine\//i;

/**
 * Recognises an iPhone or iPad. An iPad introduces itself as a Mac, but it has a touch screen.
 * @param {{userAgent: string, maxTouchPoints: number}} [device] Browser details.
 * @returns {boolean} Whether saved downloads end up in Files instead of Photos.
 */
export function isAppleTouchDevice({ userAgent, maxTouchPoints } = navigator) {
  return APPLE_DEVICE.test(userAgent) && maxTouchPoints > 1;
}

/**
 * Recognises the small browsers inside social apps, which often block downloads.
 * @param {{userAgent: string}} [device] Browser details.
 * @returns {boolean} Whether the page is opened inside another app.
 */
export function isInAppBrowser({ userAgent } = navigator) {
  return IN_APP_BROWSER.test(userAgent);
}
