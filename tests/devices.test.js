/**
 * @file Tests for the differences between devices and for unpacked exports.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { selectWorkoutFiles } from '../assets/js/import/folder.js';
import { isAppleTouchDevice, isInAppBrowser } from '../assets/js/ui/platform.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';

/**
 * Creates files with a name and a size.
 * @param {Record<string, number>} sizes Size per name.
 * @returns {{name: string, size: number}[]} Files.
 */
function folderWith(sizes) {
  return Object.entries(sizes).map(([name, size]) => ({ name, size }));
}

describe('devices', () => {
  it('tells an iPhone and an iPad from a Mac', () => {
    assert.equal(isAppleTouchDevice({ userAgent: IPHONE, maxTouchPoints: 5 }), true);
    assert.equal(isAppleTouchDevice({ userAgent: MAC, maxTouchPoints: 5 }), true);
    assert.equal(isAppleTouchDevice({ userAgent: MAC, maxTouchPoints: 0 }), false);
  });

  it('recognises the browser inside a social app', () => {
    assert.equal(isInAppBrowser({ userAgent: `${IPHONE} Mobile/15E148 Instagram 400.0` }), true);
    assert.equal(isInAppBrowser({ userAgent: `${IPHONE} Version/18.6 Safari/604.1` }), false);
  });
});

describe('unpacked exports', () => {
  it('uses the activity list of a Strava folder', () => {
    const files = folderWith({ 'profile.csv': 9, 'ride.gpx': 9, 'activities.csv': 9 });
    assert.deepEqual(selectWorkoutFiles(files), [files[2]]);
  });

  it('uses the main file of a health export', () => {
    const files = folderWith({ 'export_cda.xml': 900, 'export.xml': 800, 'route.gpx': 9 });
    assert.deepEqual(selectWorkoutFiles(files), [files[1]]);
  });

  it('keeps every readable file of another folder', () => {
    const files = folderWith({ 'run.fit.gz': 9, 'photo.jpg': 9, 'gym.csv': 9 });
    assert.deepEqual(selectWorkoutFiles(files), [files[0], files[2]]);
  });
});
