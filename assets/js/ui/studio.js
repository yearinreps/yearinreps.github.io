/**
 * @file The picture studio: choose a story, change colours, build the overlay, save and share.
 */
import { describeCard } from '../cards/index.js';
import { overlayStats } from '../cards/overlay.js';
import { PALETTES } from '../render/palettes.js';
import { byId, createChip, createElement, createSwatch, scrollToElement } from './dom.js';
import {
  canShare,
  createOverlay,
  createPicture,
  createVideo,
  download,
  drawStill,
  loadPhoto,
  releaseCanvas,
  share,
  supportedVideoType,
} from './exporter.js';
import { isAppleTouchDevice, isInAppBrowser } from './platform.js';

const OVERLAY = 'overlay';
const DEFAULT_CARD = 'pass';
const PREVIEW_BACKGROUND = '#6E6379';
const THUMBNAIL = { width: 216, height: 384 };
const TEXT_COLORS = { white: '#FFFFFF', black: '#1A0A26' };
const ACCENT_COLORS = {
  lime: '#CBFF3C',
  pink: '#FF8CC6',
  orange: '#FF5A36',
  yellow: '#FFD84A',
  blue: '#8ADFFF',
  violet: '#7C68FF',
  ...TEXT_COLORS,
};
const NARROW_SCREEN = 900;

/** Screen for saving and sharing stories. */
export class Studio {
  /**
   * @param {import('./store.js').RecapStore} store Store.
   * @param {(message: string) => void} notify Shows a short message.
   */
  constructor(store, notify) {
    this.store = store;
    this.notify = notify;
    this.cardId = DEFAULT_CARD;
    this.video = null;
    this.preparedPictures = null;
    this.previewRequest = 0;
    this.savesToPhotos = isAppleTouchDevice() || isInAppBrowser();
    this.preview = byId('preview');
    this.listen();
  }

  /** Connects the controls. */
  listen() {
    const { overlay } = this.store;
    const onOverlayChange = (id, eventName, update) =>
      byId(id).addEventListener(eventName, ({ target }) => {
        update(target);
        this.schedulePreview();
      });
    onOverlayChange('overlay-title', 'change', ({ checked }) => {
      overlay.showsTitle = checked;
    });
    onOverlayChange('overlay-calendar', 'change', ({ checked }) => {
      overlay.showsCalendar = checked;
    });
    onOverlayChange('overlay-size', 'input', ({ value }) => {
      overlay.scale = value / 100;
    });
    onOverlayChange('overlay-position', 'input', ({ value }) => {
      overlay.position = value / 100;
    });
    byId('photo-input').addEventListener('change', (event) => this.addPhoto(event.target));
    byId('photo-remove').addEventListener('click', () => this.setPhoto(null));
    byId('palette-apply').addEventListener('click', () => this.applyPaletteToAll());
    byId('palette-reset').addEventListener('click', () => this.resetPalettes());
    byId('share-button').addEventListener('click', () => this.saveCard(this.cardId, share));
    byId('save-button').addEventListener('click', () => this.saveCard(this.cardId, download));
    byId('video-button').addEventListener('click', () => this.recordVideo());
    byId('video-save').addEventListener('click', () => this.deliver([this.video], share));
    byId('save-all-button').addEventListener('click', () => this.saveAll());
  }

  /** Names the buttons after what happens on this device. */
  labelButtons() {
    const { saveOrShare, saveAllToPhotos, saveAllAsZip } = this.store.text.interface;
    if (this.savesToPhotos) {
      byId('share-button').textContent = saveOrShare;
    }
    byId('save-all-button').textContent = this.savesToPhotos ? saveAllToPhotos : saveAllAsZip;
  }

  /** Shows the studio with fresh pictures. */
  open() {
    byId('overlay-calendar').closest('label').hidden = this.store.summary.isUndated;
    byId('home').hidden = true;
    byId('studio').hidden = false;
    this.drawThumbnails();
    const canKeep = this.cardId === OVERLAY || this.store.cards.includes(this.cardId);
    this.choose(canKeep ? this.cardId : DEFAULT_CARD);
    scrollTo(0, 0);
    byId('studio-title').focus({ preventScroll: true });
  }

  /** Returns to the front page. */
  close() {
    byId('studio').hidden = true;
    byId('home').hidden = false;
    byId('start').scrollIntoView();
  }

  /** Draws a small picture of every story. */
  drawThumbnails() {
    const { text, cards } = this.store;
    const thumbnails = [OVERLAY, ...cards].map((cardId) => {
      const canvas = createElement('canvas', THUMBNAIL);
      requestAnimationFrame(() => this.drawInto(canvas, cardId));
      const button = createElement(
        'button',
        {
          type: 'button',
          className: 'thumbnail',
          'data-card': cardId,
          onClick: () => {
            this.choose(cardId);
            if (innerWidth < NARROW_SCREEN) {
              scrollToElement(this.preview);
            }
          },
        },
        [canvas, createElement('span', { textContent: text.cards[cardId].name })],
      );
      return button;
    });
    byId('thumbnails').replaceChildren(...thumbnails);
  }

  /**
   * Draws a card or the overlay into a canvas of any size.
   * @param {HTMLCanvasElement} canvas Target.
   * @param {string} cardId Card id, or "overlay".
   */
  drawInto(canvas, cardId) {
    if (cardId !== OVERLAY) {
      drawStill(canvas, this.store, cardId);
      return;
    }
    const context = canvas.getContext('2d');
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (canvas !== this.preview) {
      context.fillStyle = PREVIEW_BACKGROUND;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    const overlay = createOverlay(this.store);
    context.drawImage(overlay, 0, 0, canvas.width, canvas.height);
    releaseCanvas(overlay);
  }

  /** Redraws at most once per frame while a slider moves. */
  schedulePreview() {
    cancelAnimationFrame(this.previewRequest);
    this.previewRequest = requestAnimationFrame(() => this.drawPreview());
  }

  /** Redraws the large preview and the matching thumbnail. */
  drawPreview() {
    const { store, preview, cardId } = this;
    const isOverlay = cardId === OVERLAY;
    this.preparedPictures = null;
    this.labelButtons();
    this.drawInto(preview, cardId);
    preview.classList.toggle('is-transparent', isOverlay && !store.overlay.photo);
    preview.ariaLabel = isOverlay
      ? store.text.cards.overlay.name
      : describeCard(cardId, store.recap);
    const thumbnail = document.querySelector(`[data-card="${cardId}"] canvas`);
    if (thumbnail) {
      this.drawInto(thumbnail, cardId);
    }
  }

  /**
   * Selects a story.
   * @param {string} cardId Card id, or "overlay".
   */
  choose(cardId) {
    this.cardId = cardId;
    const isOverlay = cardId === OVERLAY;
    const isShareable = canShare() || this.savesToPhotos;
    for (const thumbnail of document.querySelectorAll('.thumbnail')) {
      thumbnail.ariaPressed = String(thumbnail.dataset.card === cardId);
    }
    byId('card-name').textContent = this.store.text.cards[cardId].name;
    byId('palette-controls').hidden = isOverlay;
    byId('overlay-controls').hidden = !isOverlay;
    byId('video-button').hidden = isOverlay || !supportedVideoType();
    byId('video-save').hidden = true;
    byId('share-button').hidden = !isShareable;
    byId('share-hint').hidden = !isShareable;
    byId('save-button').hidden = this.savesToPhotos;
    byId('save-button').classList.toggle('button--outline', isShareable);
    if (isOverlay) {
      this.renderOverlayControls();
    } else {
      this.renderPalettes();
    }
    this.drawPreview();
  }

  /** Shows the colour choices of the current story. */
  renderPalettes() {
    const { store, cardId } = this;
    const swatches = PALETTES.map(({ id, background, primary, secondary }) => {
      const input = {
        name: 'palette',
        checked: store.paletteOf(cardId) === id,
        onChange: () => {
          store.paletteByCard.set(cardId, id);
          this.drawPreview();
        },
      };
      return createSwatch(store.text.palettes[id], background, input, [primary, secondary]);
    });
    byId('palettes').replaceChildren(...swatches);
  }

  /** Shows the choices for the photo overlay. */
  renderOverlayControls() {
    const { overlay, recap, text } = this.store;
    const stats = overlayStats(recap);
    const chips = stats.map(({ id, label }) =>
      createChip(label, {
        type: 'checkbox',
        checked: overlay.stats.includes(id),
        onChange: ({ target }) => {
          const chosen = new Set(overlay.stats);
          chosen[target.checked ? 'add' : 'delete'](id);
          overlay.stats = stats.map((stat) => stat.id).filter((statId) => chosen.has(statId));
          this.drawPreview();
        },
      }),
    );
    byId('overlay-stats').replaceChildren(...chips);
    const renderColors = (elementId, setting, colors) => {
      const swatches = Object.entries(colors).map(([name, color]) => {
        const input = {
          name: setting,
          checked: overlay[setting] === color,
          onChange: () => {
            overlay[setting] = color;
            this.drawPreview();
          },
        };
        return createSwatch(text.overlayColors[name], color, input);
      });
      byId(elementId).replaceChildren(...swatches);
    };
    renderColors('text-colors', 'textColor', TEXT_COLORS);
    renderColors('accent-colors', 'accentColor', ACCENT_COLORS);
    byId('photo-remove').hidden = !overlay.photo;
  }

  /**
   * Places the overlay on a photo.
   * @param {HTMLInputElement} input File input.
   */
  async addPhoto(input) {
    const [file] = input.files;
    if (!file) {
      return;
    }
    try {
      this.setPhoto(await loadPhoto(file));
    } catch {
      this.notify(this.store.text.errors.type);
    }
    input.value = '';
  }

  /**
   * Changes or removes the photo.
   * @param {HTMLCanvasElement|null} photo Photo.
   */
  setPhoto(photo) {
    const { overlay } = this.store;
    if (overlay.photo) {
      releaseCanvas(overlay.photo);
    }
    overlay.photo = photo;
    this.choose(OVERLAY);
  }

  /** Uses the current colours for every story. */
  applyPaletteToAll() {
    const palette = this.store.paletteOf(this.cardId);
    for (const cardId of this.store.cards) {
      this.store.paletteByCard.set(cardId, palette);
    }
    this.drawThumbnails();
    this.choose(this.cardId);
  }

  /** Restores the original colours. */
  resetPalettes() {
    this.store.paletteByCard.clear();
    this.drawThumbnails();
    this.choose(this.cardId);
  }

  /**
   * Saves or shares one story.
   * @param {string} cardId Card id, or "overlay".
   * @param {(files: File[]) => Promise<boolean|void>} method Share or download.
   */
  async saveCard(cardId, method) {
    try {
      await this.deliver([await createPicture(this.store, cardId)], method);
    } catch {
      this.notify(this.store.text.interface.saveFailed);
    }
  }

  /**
   * Hands files over and reports the result.
   * @param {File[]} files Files.
   * @param {(files: File[]) => Promise<boolean|void>} method Share or download.
   */
  async deliver(files, method) {
    const { saved, saveFailed } = this.store.text.interface;
    try {
      const wasDelivered = await method(files);
      if (wasDelivered !== false) {
        this.notify(saved);
      }
    } catch {
      this.notify(saveFailed);
    }
  }

  /**
   * Saves every story. A phone only opens its share menu right after a tap, and making the pictures
   * takes longer than that, so there the button asks for a second tap.
   */
  async saveAll() {
    if (this.preparedPictures) {
      await this.deliver(this.preparedPictures, share);
      return;
    }
    const button = byId('save-all-button');
    const { making, position, saveFailed, saveReady } = this.store.text.interface;
    const { cards } = this.store;
    button.disabled = true;
    try {
      const files = [];
      for (const cardId of cards) {
        button.textContent = `${making} ${position(files.length + 1, cards.length)}`;
        files.push(await createPicture(this.store, cardId));
      }
      this.labelButtons();
      if (this.savesToPhotos) {
        this.preparedPictures = files;
        button.textContent = saveReady(files.length);
      } else {
        await this.deliver(files, download);
      }
    } catch {
      this.labelButtons();
      this.notify(saveFailed);
    } finally {
      button.disabled = false;
    }
  }

  /** Records the current story and offers it for saving. */
  async recordVideo() {
    const button = byId('video-button');
    const label = button.textContent;
    const { recording, saveFailed } = this.store.text.interface;
    button.disabled = true;
    button.textContent = recording;
    try {
      this.video = await createVideo(this.store, this.cardId);
      byId('video-save').hidden = false;
    } catch {
      this.notify(saveFailed);
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }
}
