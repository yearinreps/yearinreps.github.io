/**
 * @file Shows pictures that can be saved by pressing and holding them, for browsers that block
 * downloads.
 */
import { byId, createElement } from './dom.js';

let addresses = [];

/** Connects the sheet. */
export function connectPictureSheet() {
  const sheet = byId('picture-sheet');
  byId('picture-sheet-close').addEventListener('click', () => sheet.close());
  sheet.addEventListener('close', () => {
    byId('picture-sheet-list').replaceChildren();
    addresses.forEach((address) => URL.revokeObjectURL(address));
    addresses = [];
  });
}

/**
 * Opens the sheet.
 * @param {File[]} files Pictures.
 */
export function showPictureSheet(files) {
  addresses = files.map((file) => URL.createObjectURL(file));
  const pictures = addresses.map((src) => createElement('img', { src, alt: '' }));
  byId('picture-sheet-list').replaceChildren(...pictures);
  byId('picture-sheet').showModal();
}
