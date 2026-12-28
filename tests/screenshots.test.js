/**
 * @file Tests for turning the text of screenshots into workouts.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  findGaps,
  mergeFrames,
  readScreenshotText,
  uniqueDrafts,
} from '../assets/js/import/screenshotText.js';
import { findShift } from '../assets/js/import/screenRecording.js';
import { createUndatedSessions, findVisitCount } from '../assets/js/import/visitCount.js';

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

describe('gym visits', () => {
  it('finds dates below the title and duration, and leaves the club out', () => {
    const drafts = read([
      'My history',
      'Club visit Rotterdam North',
      '69 min',
      '21 December 2026',
      'Club visit Rotterdam South',
      '66 min',
      '19December 2026',
    ]);
    assert.deepEqual(drafts, [
      { day: '21-12', name: 'Gym', minutes: 69, km: 0 },
      { day: '19-12', name: 'Gym', minutes: 66, km: 0 },
    ]);
  });

  it('keeps a title and duration with the date above them', () => {
    const drafts = read([
      'Friday 18 December 2026',
      'Reformer Pilates',
      '50 min',
      'Wednesday 16 December 2026',
      'Yoga Flow',
      '45 min',
    ]);
    assert.deepEqual(drafts, [
      { day: '18-12', name: 'Reformer Pilates', minutes: 50, km: 0 },
      { day: '16-12', name: 'Yoga Flow', minutes: 45, km: 0 },
    ]);
  });

  it('works out the duration from checking in and out', () => {
    const [draft] = readScreenshotText('Check-in history\n14.12.2026 18:03 19:21', TAKEN_AT);
    assert.equal(draft.durationSeconds, 78 * 60);
    assert.equal(draft.date.getHours(), 18);
  });

  it('reads visit lists in other languages', () => {
    const pages = [
      'Meine Besuche\nMontag, 14. Dezember 2026\n18:03 - 19:15 Uhr',
      'Mijn bezoeken\nmaandag 14 december\n1 uur 12 min',
      'Mes visites\nlundi 14 d\u00e9cembre 2026\n1 heure 12 minutes',
      'Mis visitas\nlunes, 14 de diciembre de 2026\n72 minutos',
    ];
    for (const page of pages) {
      assert.deepEqual(read(page.split('\n')), [{ day: '14-12', name: 'Gym', minutes: 72, km: 0 }]);
    }
  });

  it('finds a yearly total, and ignores totals without a year', () => {
    const found = findVisitCount('In 2026\nstapte je de club binnen\n126\nkeer', TAKEN_AT);
    assert.deepEqual(found, { count: 126, year: 2026 });
    assert.equal(findVisitCount('Totaal 1058 bezoeken', TAKEN_AT), null);
  });

  it('spreads visits without dates over the year so far', () => {
    const total = { count: 126, year: 2026, activity: 'Gym', minutes: 60 };
    const sessions = createUndatedSessions(total, TAKEN_AT);
    assert.equal(sessions.length, 126);
    assert.ok(sessions.every(({ start, isUndated }) => isUndated && start <= TAKEN_AT));
  });
});

describe('screen recordings', () => {
  const frame = (...days) =>
    readScreenshotText(
      [
        'My visits',
        ...days.flatMap((day) => ['Club visit', '60 min', `${day} December 2026`]),
      ].join('\n'),
      TAKEN_AT,
    );

  it('counts a visit once when it is in several frames', () => {
    const drafts = mergeFrames([frame(21, 19, 17), frame(19, 17, 14)]);
    assert.deepEqual(
      drafts.map(({ date }) => date.getDate()),
      [14, 17, 19, 21],
    );
  });

  it('leaves out a date that breaks the order', () => {
    const drafts = mergeFrames([frame(21, 9, 17, 14)]);
    assert.equal(drafts.length, 3);
  });

  it('lets the frames vote on a duration', () => {
    const readAs = (minutes) =>
      readScreenshotText(`Club visit\n${minutes} min\n17 December 2026`, TAKEN_AT);
    const [visit] = mergeFrames([readAs(6), readAs(56), readAs(56)]);
    assert.equal(visit.durationSeconds, 56 * 60);
  });

  it('looks again where two frames have nothing in common', () => {
    const frames = [
      { time: 1, drafts: frame(21, 19) },
      { time: 2, drafts: frame(19, 17) },
      { time: 4, drafts: frame(11, 9) },
    ];
    assert.deepEqual(findGaps(frames), [3]);
  });

  it('measures how far a list scrolled', () => {
    const [width, rows] = [40, 276];
    const list = Float32Array.from({ length: width * 400 }, (_, index) => (index * 7919) % 251);
    const view = (top) => list.slice(top * width, (top + rows) * width);
    assert.equal(findShift(view(10), view(47), 0).shift, 37);
    assert.equal(findShift(view(10), view(10), 0).shift, 0);
  });
});
