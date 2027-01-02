/**
 * @file Checks that letters on the stories stand out from their background.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { contrast, PALETTES, textAccent } from '../assets/js/render/palettes.js';

describe('Palettes', () => {
  it('have readable text', () => {
    for (const { id, text, background } of PALETTES) {
      assert.ok(contrast(text, background) >= 4.5, id);
    }
  });

  it('have readable accents for large letters', () => {
    for (const palette of PALETTES) {
      for (const accent of ['primary', 'secondary', 'tertiary']) {
        const color = textAccent(palette, accent);
        assert.ok(contrast(color, palette.background) >= 3, `${palette.id} ${accent}`);
      }
    }
  });

  it('keep the preferred accent when it is readable', () => {
    const night = PALETTES.find(({ id }) => id === 'night');
    assert.equal(textAccent(night, 'tertiary'), night.tertiary);
  });
});
