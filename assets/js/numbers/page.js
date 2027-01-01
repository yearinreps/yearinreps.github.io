/**
 * @file The private stats page. Shows the totals of the counter to whoever has the code.
 */
import { config } from '../config.js';
import { loadFonts } from '../render/painter.js';
import { byId, createElement } from '../ui/dom.js';
import { canShare, download } from '../ui/exporter.js';
import { drawGrowth, layOutChart, LINES } from './growthChart.js';
import { drawReport, REPORT_HEIGHT, REPORT_WIDTH } from './report.js';
import {
  describeHevyRecaps,
  describeTotals,
  formatDay,
  formatNumber,
  listKeyFigures,
  plural,
} from './text.js';
import { summarizeTotals } from './totals.js';

const CODE_KEY = 'year-in-reps-stats-code';
const PICTURE_NAME = 'year-in-reps-statistics.png';
const CHART_HEIGHT = 300;
const CHART_FONT = 15;
const MESSAGE_MS = 2600;
const MESSAGES = {
  401: 'That code is not right. Check it and try again.',
  503: 'This page is not available yet.',
  other: 'The counter can\u2019t be reached. Check your connection and try again.',
};

let figures = null;
let messageTimer = 0;

/**
 * Reads the code that was saved on this device.
 * @returns {string} Code, empty when there is none.
 */
function savedCode() {
  try {
    return localStorage.getItem(CODE_KEY) ?? '';
  } catch {
    return '';
  }
}

/**
 * Saves the code on this device, or forgets it.
 * @param {string} code Code, empty to forget it.
 */
function saveCode(code) {
  try {
    if (code) {
      localStorage.setItem(CODE_KEY, code);
    } else {
      localStorage.removeItem(CODE_KEY);
    }
  } catch {
    byId('gate-message').textContent = 'This browser can\u2019t remember the code.';
  }
}

/**
 * Asks the counter for something as the owner.
 * @param {string} path Path.
 * @param {string} code Private code.
 * @param {RequestCache} cache How to use the browser cache.
 * @returns {Promise<Response>} Answer.
 */
function askAsOwner(path, code, cache) {
  return fetch(config.counterUrl + path, {
    cache,
    credentials: 'omit',
    headers: { Authorization: `Bearer ${code}` },
    referrerPolicy: 'no-referrer',
  });
}

/**
 * Makes this browser keep an answer of the counter, so that the visits of the owner don't count.
 * @param {string} code Private code.
 */
function leaveOwnVisitsOut(code) {
  for (const path of ['/visit', '/recap', '/hevy-recap']) {
    askAsOwner(path, code, 'reload').catch(() => {});
  }
}

/**
 * Shows a short message.
 * @param {string} message Message.
 */
function showMessage(message) {
  const element = byId('message');
  element.textContent = message;
  element.classList.add('is-visible');
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => element.classList.remove('is-visible'), MESSAGE_MS);
}

/** Shows the key figures. */
function showKeyFigures() {
  byId('key-figures').replaceChildren(
    ...[...listKeyFigures(figures), describeHevyRecaps(figures)].map(({ label, value, detail }) =>
      createElement('div', {}, [
        createElement('dt', { textContent: label }),
        createElement('dd', {}, [
          createElement('strong', { textContent: value }),
          createElement('span', { textContent: detail }),
        ]),
      ]),
    ),
  );
  const { today, week, previousWeek } = figures;
  const change = previousWeek && week.visitors - previousWeek.visitors;
  const sentences = [
    `Today: ${plural(today.visitors, 'visitor', 'visitors')} and ${plural(today.recaps, 'recap', 'recaps')}.`,
    change
      ? `This week had ${formatNumber(Math.abs(change))} ${change > 0 ? 'more' : 'fewer'} visitors than the week before.`
      : '',
  ];
  byId('summary').textContent = sentences.join(' ').trim();
}

/**
 * Draws the growth chart at the size of the page.
 * @param {number|null} [selected] Index of the day under the mouse or finger.
 */
function showGrowth(selected = null) {
  const canvas = byId('growth');
  const { growth } = figures;
  const width = canvas.clientWidth;
  const scale = Math.max(2, devicePixelRatio);
  canvas.width = Math.round(width * scale);
  canvas.height = CHART_HEIGHT * scale;
  const context = canvas.getContext('2d');
  context.scale(scale, scale);
  const box = { x: 0, y: 0, width, height: CHART_HEIGHT };
  drawGrowth(context, growth, box, CHART_FONT, selected);
  const { day, visitors, recaps } = growth[selected ?? growth.length - 1];
  const moment = selected === null ? 'Now' : formatDay(day);
  byId('growth-readout').textContent =
    `${moment}: ${plural(visitors, 'visitor', 'visitors')}, ${plural(recaps, 'recap', 'recaps')}`;
}

/** Connects the growth chart to the mouse, the finger and the size of the window. */
function connectGrowth() {
  const canvas = byId('growth');
  const select = ({ clientX }) => {
    const { growth } = figures;
    const { left, width } = canvas.getBoundingClientRect();
    const box = { x: 0, y: 0, width, height: CHART_HEIGHT };
    const area = layOutChart(growth, box, CHART_FONT);
    const share = (clientX - left - area.left) / (area.right - area.left);
    const last = growth.length - 1;
    showGrowth(Math.min(last, Math.max(0, Math.round(share * last))));
  };
  canvas.addEventListener('pointermove', select);
  canvas.addEventListener('pointerdown', select);
  canvas.addEventListener('pointerleave', () => showGrowth());
  addEventListener('resize', () => {
    if (figures && !byId('numbers').hidden) {
      showGrowth();
    }
  });
  byId('legend').replaceChildren(
    ...LINES.map(({ label, color }) => {
      const line = createElement('span', { className: 'legend-line' });
      line.style.background = color;
      return createElement('span', {}, [line, label]);
    }),
  );
}

/**
 * Draws the bars of one total and shows the value of the bar under the finger or mouse.
 * @param {'visitors'|'recaps'} kind Total.
 * @param {string} one Singular noun.
 * @param {string} many Plural noun.
 */
function showChart(kind, one, many) {
  const { chart } = figures;
  const highest = Math.max(1, ...chart.map((day) => day[kind]));
  const total = chart.reduce((sum, day) => sum + day[kind], 0);
  const readout = byId(`readout-${kind}`);
  const summary = `${plural(total, one, many)} in the last 30 days`;
  const bars = chart.map((day) => {
    const bar = createElement('span', { className: day[kind] ? 'bar' : 'bar bar--empty' });
    bar.style.setProperty('--share', day[kind] / highest);
    const show = () => {
      readout.textContent = `${formatDay(day.day)}: ${plural(day[kind], one, many)}`;
    };
    const slot = createElement('span', { className: 'bar-slot' }, [bar]);
    slot.addEventListener('pointerenter', show);
    slot.addEventListener('pointerdown', show);
    return slot;
  });
  const element = byId(`chart-${kind}`);
  element.replaceChildren(...bars);
  element.setAttribute('aria-label', `${summary}, at most ${formatNumber(highest)} on one day`);
  element.onpointerleave = () => {
    readout.textContent = summary;
  };
  readout.textContent = summary;
  byId(`highest-${kind}`).textContent = formatNumber(highest);
  byId(`from-${kind}`).textContent = formatDay(chart[0].day, { day: 'numeric', month: 'short' });
}

/** Fills the table, newest day first. */
function showTable() {
  const cells = ({ day, visitors, recaps, hevyRecaps = 0 }) => [
    createElement('th', { scope: 'row', textContent: formatDay(day) }),
    createElement('td', { textContent: formatNumber(visitors) }),
    createElement('td', { textContent: formatNumber(recaps) }),
    createElement('td', { textContent: formatNumber(hevyRecaps) }),
  ];
  const rows = figures.every.toReversed().map((day) => createElement('tr', {}, cells(day)));
  const { visitors, recaps } = figures.baseline;
  const before = [
    createElement('th', { scope: 'row', textContent: 'Before the counter' }),
    createElement('td', { textContent: formatNumber(visitors) }),
    createElement('td', { textContent: formatNumber(recaps) }),
    createElement('td', { textContent: formatNumber(0) }),
  ];
  byId('days').replaceChildren(...rows, createElement('tr', {}, before));
}

/** Shows all figures. */
function showNumbers() {
  byId('gate').hidden = true;
  byId('numbers').hidden = false;
  showKeyFigures();
  showGrowth();
  showChart('visitors', 'visitor', 'visitors');
  showChart('recaps', 'recap', 'recaps');
  showTable();
}

/**
 * Loads the totals, and shows the form when that fails.
 * @param {string} code Private code.
 * @returns {Promise<boolean>} Whether the code was right.
 */
async function load(code) {
  const response = await askAsOwner('/stats', code, 'no-store').catch(() => null);
  if (!response?.ok) {
    byId('gate').hidden = false;
    byId('numbers').hidden = true;
    byId('gate-message').textContent = MESSAGES[response?.status] ?? MESSAGES.other;
    return false;
  }
  figures = summarizeTotals(await response.json());
  showNumbers();
  return true;
}

/** Saves the picture, through the share menu on a phone. */
async function savePicture() {
  const canvas = createElement('canvas', { width: REPORT_WIDTH, height: REPORT_HEIGHT });
  drawReport(canvas.getContext('2d'), figures);
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
  const files = [new File([blob], PICTURE_NAME, { type: 'image/png' })];
  if (matchMedia('(pointer: coarse)').matches && canShare(files)) {
    await navigator.share({ files }).catch(() => {});
  } else {
    await download(files);
  }
}

/** Connects the form and the buttons. */
function connect() {
  byId('gate-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const code = byId('code').value.trim();
    if (code && (await load(code))) {
      saveCode(code);
      leaveOwnVisitsOut(code);
      byId('code').value = '';
      byId('gate-message').textContent = '';
      byId('numbers-title').focus();
    }
  });
  byId('save').addEventListener('click', savePicture);
  byId('copy').addEventListener('click', async () => {
    const sentence = describeTotals(figures);
    await navigator.clipboard.writeText(sentence).then(
      () => showMessage('Copied'),
      () => showMessage(sentence),
    );
  });
  byId('refresh').addEventListener('click', async () => {
    if (await load(savedCode())) {
      showMessage('Up to date');
    }
  });
  byId('lock').addEventListener('click', () => {
    saveCode('');
    byId('numbers').hidden = true;
    byId('gate').hidden = false;
    byId('gate-message').textContent = '';
    byId('code').focus();
  });
}

connect();
connectGrowth();
await loadFonts();
if (savedCode()) {
  leaveOwnVisitsOut(savedCode());
  await load(savedCode());
} else {
  byId('gate').hidden = false;
}
