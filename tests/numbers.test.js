/**
 * @file Tests for the counter and the figures on the stats page.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { COUNTERS, dayOf, isOwnSite, isRobot, readBaseline, toDays } from '../counter/src/rules.js';
import { pickTicks } from '../assets/js/numbers/growthChart.js';
import { describeTotals, listKeyFigures } from '../assets/js/numbers/text.js';
import { summarizeTotals } from '../assets/js/numbers/totals.js';

const BASELINE = { visitors: 100, recaps: 40 };

describe('counter', () => {
  it('only listens to the website and leaves robots out', () => {
    assert.ok(isOwnSite('https://yearinreps.com'));
    assert.ok(!isOwnSite('https://yearinreps.com.example.org'));
    assert.ok(!isOwnSite(null));
    assert.ok(isRobot('Mozilla/5.0 (compatible; Googlebot/2.1)'));
    assert.ok(!isRobot('Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) Safari/604.1'));
  });

  it('starts a new day at midnight in Amsterdam', () => {
    assert.equal(dayOf(new Date('2026-12-28T22:59:00Z')), '2026-12-28');
    assert.equal(dayOf(new Date('2026-12-28T23:01:00Z')), '2026-12-29');
  });

  it('reads the starting totals from the settings', () => {
    const settings = { STARTING_VISITORS: '100', STARTING_RECAPS: '40' };
    assert.deepEqual(readBaseline(settings), BASELINE);
    assert.deepEqual(readBaseline({}), { visitors: 0, recaps: 0 });
  });

  it('groups the totals by day', () => {
    const rows = [
      { day: '2026-12-28', kind: 'recaps', count: 2 },
      { day: '2026-12-28', kind: 'visitors', count: 5 },
      { day: '2026-12-29', kind: 'visitors', count: 1 },
      { day: '2026-12-29', kind: 'hevyRecaps', count: 1 },
    ];
    assert.deepEqual(toDays(rows), [
      { day: '2026-12-28', visitors: 5, recaps: 2, hevyRecaps: 0 },
      { day: '2026-12-29', visitors: 1, recaps: 0, hevyRecaps: 1 },
    ]);
  });

  it('counts a browser once a year and a recap once a day', () => {
    assert.equal(COUNTERS['/visit'].keepSeconds, 31536000);
    assert.equal(COUNTERS['/recap'].keepSeconds, 86400);
    assert.equal(COUNTERS['/hevy-recap'].keepSeconds, 86400);
  });
});

describe('stats page', () => {
  it('starts with the people from before the counter', () => {
    const figures = summarizeTotals({ today: '2026-12-29', baseline: BASELINE, days: [] });
    assert.equal(figures.visitors, 100);
    assert.equal(figures.recaps, 40);
    assert.equal(figures.busiest, null);
    assert.equal(figures.recapsPerHundred, null);
    assert.equal(listKeyFigures(figures).length, 5);
    assert.equal(figures.chart.length, 30);
    assert.equal(figures.growth.length, 2);
  });

  it('calculates the figures over quiet days as well', () => {
    const days = [
      { day: '2026-12-29', visitors: 10, recaps: 4 },
      { day: '2026-12-30', visitors: 30, recaps: 10, hevyRecaps: 3 },
      { day: '2027-01-02', visitors: 20, recaps: 1 },
    ];
    const figures = summarizeTotals({ today: '2027-01-03', baseline: BASELINE, days });
    assert.equal(figures.visitors, 160);
    assert.equal(figures.hevyRecaps, 3);
    assert.equal(listKeyFigures(figures).at(-1).value, '3');
    assert.equal(figures.every.length, 6);
    assert.equal(figures.perDay, 10);
    assert.equal(figures.recapsPerHundred, 25);
    assert.equal(figures.busiest.day, '2026-12-30');
    assert.deepEqual(figures.growth.at(-1), { day: '2027-01-03', visitors: 160, recaps: 55 });
    assert.equal(listKeyFigures(figures).length, 7);
    assert.deepEqual(figures.today, { day: '2027-01-03', visitors: 0, recaps: 0, hevyRecaps: 0 });
    assert.deepEqual(figures.week, { visitors: 60, recaps: 15 });
    assert.equal(figures.previousWeek, null);
  });

  it('uses round numbers on the axis that cover every value', () => {
    for (const highest of [1, 11, 37, 99, 1284, 20350]) {
      const ticks = pickTicks(highest);
      assert.ok(ticks.at(-1) >= highest && ticks.length <= 7, `${highest}: ${ticks}`);
      assert.ok(ticks.every(Number.isInteger));
    }
  });

  it('writes a sentence to share', () => {
    const sentence = '1,284 visitors and 1 recap made on yearinreps.com.';
    assert.equal(describeTotals({ visitors: 1284, recaps: 1, hevyRecaps: 0 }), sentence);
    assert.match(
      describeTotals({ visitors: 40, recaps: 12, hevyRecaps: 3 }),
      /12 recaps made on yearinreps\.com, 3 with a connected Hevy account\.$/,
    );
  });
});
