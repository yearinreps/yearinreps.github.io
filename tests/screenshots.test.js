/**
 * @file Tests for turning the text of screenshots into workouts.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readScreenshotText, uniqueDrafts } from '../assets/js/import/screenshotText.js';

const TAKEN_AT = new Date(2026, 11, 23, 12);

/**
 * Reads a screenshot and keeps what matters for a comparison.
 * @param {string[]} lines Recognised lines.
 * @returns {object[]} Day, name, minutes and kilometres.
 */
function read(lines) {
  return readScreenshotText(lines.join('\n'), TAKEN_AT).map((draft) => ({
    day: `${draft.date.getDate()}-${draft.date.getMonth() + 1}`,
    name: draft.name,
    minutes: Math.round((draft.durationSeconds ?? 0) / 60),
    km: draft.distanceKm,
  }));
}

describe('reading screenshots', () => {
  it('finds titles above their date', () => {
    const drafts = read([
      '9:41 5G 87%',
      'Workouts',
      'Push Day',
      'Monday, Dec 21, 2026',
      'Time Volume Records',
      '1h 5min 5300kg 3',
      'Pull',
      'Thursday, Dec 17, 2026',
      'Time Volume Records',
      '58min 4,480kg 2',
    ]);
    assert.deepEqual(drafts, [
      { day: '21-12', name: 'Push Day', minutes: 65, km: 0 },
      { day: '17-12', name: 'Pull', minutes: 58, km: 0 },
    ]);
  });

  it('finds titles below their date and ignores pace', () => {
    const drafts = read([
      'Sam P.',
      'December 22, 2026 at 8:01 AM',
      'Morning Run',
      'Distance Pace Time',
      '5.02 km 6:11 /km 31m 2s',
      'Sam P.',
      'December 20, 2026 at 12:30 PM',
      'Lunch Ride',
      'Distance Pace Time',
      '24.60 km 4:12 /km 1h 2m',
    ]);
    assert.deepEqual(drafts, [
      { day: '22-12', name: 'Morning Run', minutes: 31, km: 5.02 },
      { day: '20-12', name: 'Lunch Ride', minutes: 62, km: 24.6 },
    ]);
  });

  it('understands relative days', () => {
    const drafts = read(['Pilates', '0:50:12 Yesterday', 'Outdoor Run', '5.02KM Sunday']);
    assert.deepEqual(
      drafts.map(({ day, name }) => [day, name]),
      [
        ['22-12', 'Pilates'],
        ['20-12', 'Outdoor Run'],
      ],
    );
  });

  it('uses the year of a month heading', () => {
    const [draft] = readScreenshotText('March 2025\nLegs\nMonday, 3 Mar\n1h 5m', TAKEN_AT);
    assert.equal(draft.date.getFullYear(), 2025);
  });

  it('reads visible sets', () => {
    const [draft] = readScreenshotText(
      ['Upper body', 'Saturday, 12 Dec', '52m 3,210 kg', '4 x Bench Press 60 kg x 5'].join('\n'),
      TAKEN_AT,
    );
    assert.equal(draft.sets.length, 4);
    assert.equal(draft.sets[0].weightKg, 60);
  });

  it('returns nothing for a page with only totals', () => {
    assert.deepEqual(read(['My stats', '124 workouts', '93h 31m total time']), []);
  });

  it('removes workouts that are on two overlapping screenshots', () => {
    const text = 'Legs\nMonday, 14 Dec 2026\n1h 5m';
    const drafts = [text, text].flatMap((page) => readScreenshotText(page, TAKEN_AT));
    assert.equal(uniqueDrafts(drafts).length, 1);
  });
});
