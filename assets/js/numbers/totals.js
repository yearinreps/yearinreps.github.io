/**
 * @file Turns the daily totals of the counter into the figures on the private stats page.
 *
 * @typedef {{day: string, visitors: number, recaps: number, hevyRecaps: number}} DayTotal
 */
const DAY_MS = 86400000;
const CHART_DAYS = 30;
const WEEK = 7;
const ENOUGH_VISITORS = 20;
const ENOUGH_DAYS = 3;

/**
 * Moves a day forwards or backwards.
 * @param {string} day Day as YYYY-MM-DD.
 * @param {number} count Number of days.
 * @returns {string} Day as YYYY-MM-DD.
 */
export function addDays(day, count) {
  return new Date(Date.parse(day) + count * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Fills the days without visitors with zeros.
 * @param {DayTotal[]} days Counted days.
 * @param {string} from First day.
 * @param {string} to Last day.
 * @returns {DayTotal[]} Every day in the period.
 */
function fillDays(days, from, to) {
  const known = new Map(days.map((total) => [total.day, total]));
  const length = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
  return Array.from({ length: Math.max(0, length) }, (_, index) => {
    const day = addDays(from, index);
    return known.get(day) ?? { day, visitors: 0, recaps: 0, hevyRecaps: 0 };
  });
}

/**
 * Adds up the visitors and the recaps.
 * @param {DayTotal[]} days Days.
 * @returns {{visitors: number, recaps: number}} Sums.
 */
function sumDays(days) {
  return days.reduce(
    (sum, { visitors, recaps }) => ({
      visitors: sum.visitors + visitors,
      recaps: sum.recaps + recaps,
    }),
    { visitors: 0, recaps: 0 },
  );
}

/**
 * Adds the days up, starting from the totals before the counter.
 * @param {DayTotal[]} days Every day in order.
 * @param {{visitors: number, recaps: number}} baseline Totals from before the counter.
 * @returns {DayTotal[]} Totals at the end of every day, with the starting point first.
 */
function accumulate(days, baseline) {
  const growth = [{ day: addDays(days[0].day, -1), ...baseline }];
  for (const { day, visitors, recaps } of days) {
    const before = growth.at(-1);
    growth.push({ day, visitors: before.visitors + visitors, recaps: before.recaps + recaps });
  }
  return growth;
}

/**
 * Calculates every figure on the page. Figures that need more data are null until there is enough.
 * @param {object} data Answer of the counter.
 * @param {string} data.today Today as YYYY-MM-DD.
 * @param {{visitors: number, recaps: number}} data.baseline Totals from before the counter.
 * @param {DayTotal[]} data.days Counted days, oldest first.
 * @returns {object} Figures.
 */
export function summarizeTotals({ today, baseline, days }) {
  const every = fillDays(days, days[0]?.day ?? today, today);
  const counted = sumDays(every);
  const visitors = counted.visitors + baseline.visitors;
  const busiest = every.reduce((best, day) => (day.visitors > best.visitors ? day : best));
  const hasEnoughDays = every.filter((day) => day.visitors).length >= ENOUGH_DAYS;
  const previousWeek = fillDays(days, addDays(today, 1 - 2 * WEEK), addDays(today, -WEEK));
  return {
    visitors,
    recaps: counted.recaps + baseline.recaps,
    hevyRecaps: every.reduce((sum, day) => sum + (day.hevyRecaps ?? 0), 0),
    baseline,
    today: every.at(-1),
    week: sumDays(fillDays(days, addDays(today, 1 - WEEK), today)),
    previousWeek: every.length >= 2 * WEEK ? sumDays(previousWeek) : null,
    recapsPerHundred:
      counted.visitors >= ENOUGH_VISITORS
        ? Math.round((counted.recaps / counted.visitors) * 100)
        : null,
    busiest: hasEnoughDays ? busiest : null,
    perDay: counted.visitors / every.length,
    growth: accumulate(every, baseline),
    chart: fillDays(days, addDays(today, 1 - CHART_DAYS), today),
    every,
  };
}
