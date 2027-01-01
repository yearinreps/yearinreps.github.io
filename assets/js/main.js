/**
 * @file Starts the application and connects its parts.
 */
import text from './i18n/en.js';
import { loadFonts } from './render/painter.js';
import { BackButton } from './ui/backButton.js';
import { CalendarView } from './ui/calendarView.js';
import { countRecap } from './ui/counter.js';
import { CountView } from './ui/countView.js';
import { byId, scrollToElement } from './ui/dom.js';
import { readDroppedFiles } from './ui/droppedFiles.js';
import { download, share } from './ui/exporter.js';
import { FilesView } from './ui/filesView.js';
import { startHero } from './ui/hero.js';
import { offerHevy, takeHevyAnswer } from './ui/hevyConnection.js';
import { connectPictureSheet } from './ui/pictureSheet.js';
import { isInAppBrowser } from './ui/platform.js';
import { Player } from './ui/player.js';
import { RecapStore } from './ui/store.js';
import { Studio } from './ui/studio.js';
import { startThanks } from './ui/thanks.js';

const MESSAGE_MS = 3200;
const TEMPLATE =
  'Date,Activity,Minutes,Distance (km)\n' +
  '2026-01-05,Reformer pilates,50,\n' +
  '2026-01-08,Run,35,5.2\n' +
  '2026-01-10,Gym,60,\n';

const store = new RecapStore(text);
const countView = new CountView(store);
const filesView = new FilesView(store, (found) => countView.open(found));
const studio = new Studio(store, showMessage);
const player = new Player(store, {
  onFinish: () => studio.open(),
  onSave: (cardId) => studio.saveCard(cardId, share),
});
const backButton = new BackButton(() => {
  if (byId('player').open) {
    byId('player').close();
  }
  if (!byId('studio').hidden) {
    studio.close();
  }
});
let messageTimer = 0;

/**
 * Shows a short message at the bottom of the screen, on top of an open dialog.
 * @param {string} message Message.
 */
function showMessage(message) {
  const element = byId('message');
  const [dialog] = document.querySelectorAll('dialog[open]');
  (dialog ?? document.body).append(element);
  element.textContent = message;
  element.classList.add('is-visible');
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => element.classList.remove('is-visible'), MESSAGE_MS);
}

/** Counts the recap, unless it is the example. */
function countOwnRecap() {
  if (!store.isExample) {
    countRecap(store.usesHevyAccount);
  }
}

/** Opens the player. */
function play() {
  countOwnRecap();
  backButton.enter();
  player.open();
}

/** Brings the next step into view: checking a screenshot first, then the settings. */
function showNextStep() {
  const review = document.querySelector('.file--review');
  if (review) {
    scrollToElement(review);
  } else if (store.sessions.length) {
    scrollToElement(byId('setup'), 'nearest');
  }
}

/**
 * Reads files chosen or dropped by the visitor.
 * @param {File[]} files Files.
 */
async function addFiles(files) {
  if (files.length) {
    await store.addFiles(files, (entry, fraction) => filesView.showProgress(entry, fraction));
    showNextStep();
  }
}

/** Continues after the visitor logged in at Hevy. */
async function continueFromHevy() {
  const answer = takeHevyAnswer();
  if (!answer) {
    return;
  }
  scrollToElement(byId('start'));
  if (answer.error === 'declined') {
    showMessage(text.interface.hevyDeclined);
    return;
  }
  await store.addHevyAccount(answer.code ?? null, (entry, fraction) =>
    filesView.showProgress(entry, fraction),
  );
  const problem = document.querySelector('.file--failed');
  if (problem) {
    scrollToElement(problem, 'center');
  } else {
    showNextStep();
  }
}

/** Connects the file input and drag and drop. */
function connectFiles() {
  const input = byId('file-input');
  const dropZone = byId('drop-zone');
  input.addEventListener('change', async () => {
    await addFiles([...input.files]);
    input.value = '';
  });
  addEventListener('dragover', (event) => {
    event.preventDefault();
    dropZone.classList.add('is-active');
  });
  addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) {
      dropZone.classList.remove('is-active');
    }
  });
  addEventListener('drop', async (event) => {
    event.preventDefault();
    dropZone.classList.remove('is-active');
    if (!byId('home').hidden) {
      await addFiles(await readDroppedFiles(event.dataTransfer));
    }
  });
}

/** Continues after the visitor accepts the workouts of a screenshot. */
function connectReview() {
  byId('file-list').addEventListener('submit', () => setTimeout(showNextStep));
}

/** Connects pasted notes and the spreadsheet template. */
function connectAlternatives() {
  const notes = byId('notes');
  byId('notes-use').addEventListener('click', async () => {
    if (notes.value.trim()) {
      const { status } = await store.addPastedText(notes.value);
      notes.value = status === 'ready' ? '' : notes.value;
      showNextStep();
    }
  });
  byId('template-button').addEventListener('click', () =>
    download([new File([TEMPLATE], 'year-in-reps-template.csv', { type: 'text/csv' })]),
  );
  byId('calendar-use').addEventListener('click', showNextStep);
  byId('count-use').addEventListener('click', showNextStep);
}

/** Connects the settings and the buttons that open the player and the studio. */
function connectRecap() {
  for (const input of document.querySelectorAll('[data-unit]')) {
    input.addEventListener('change', () => store.setUnits({ [input.dataset.unit]: input.value }));
  }
  byId('visitor-name').addEventListener('input', ({ target }) =>
    store.setVisitorName(target.value),
  );
  byId('play-button').addEventListener('click', play);
  byId('studio-button').addEventListener('click', () => {
    countOwnRecap();
    backButton.enter();
    studio.open();
  });
  byId('studio-back').addEventListener('click', () => {
    studio.close();
    backButton.leave();
  });
  byId('player').addEventListener('close', () => {
    if (byId('studio').hidden) {
      backButton.leave();
    }
  });
  byId('studio-replay').addEventListener('click', () => {
    studio.close();
    play();
  });
  byId('demo-button').addEventListener('click', () => {
    store.loadDemo();
    play();
  });
}

/** Warns before days or corrections that were entered by hand are lost. */
function protectManualWork() {
  addEventListener('beforeunload', (event) => {
    if (store.hasManualWork || calendarView.marked.size) {
      event.preventDefault();
    }
  });
}

const calendarView = new CalendarView(store);
calendarView.render();
filesView.render();
connectFiles();
connectPictureSheet();
connectReview();
connectAlternatives();
connectRecap();
offerHevy(store);
protectManualWork();
byId('in-app-note').hidden = !isInAppBrowser();
await loadFonts();
startHero(text);
startThanks(text, showMessage);
await continueFromHevy();
