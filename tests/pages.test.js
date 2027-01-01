/**
 * @file Tests that every page can be found by search engines and that links and pictures exist.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { config } from '../assets/js/config.js';

const SITE = 'https://yearinreps.com/';
const TITLE_LENGTH = 60;
const DESCRIPTION_LENGTH = 160;

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const exists = (name) => existsSync(new URL(`../${name}`, import.meta.url));

const pages = readdirSync(new URL('..', import.meta.url))
  .filter((name) => name.endsWith('.html'))
  .map((name) => ({ name, html: read(name) }));
const publicPages = pages.filter(({ html }) => !html.includes('content="noindex"'));

/**
 * Finds the first match of a pattern in a page.
 * @param {string} html Page.
 * @param {RegExp} pattern Pattern with one group.
 * @returns {string} Text of the group, empty when nothing matches.
 */
function find(html, pattern) {
  return pattern.exec(html)?.[1] ?? '';
}

describe('pages', () => {
  it('have their own title and description that fit in a search result', () => {
    const titles = publicPages.map(({ html }) => find(html, /<title>([^<]+)<\/title>/));
    const descriptions = publicPages.map(({ html }) =>
      find(html, /name="description"\s+content="([^"]+)"/),
    );
    for (const [index, { name }] of publicPages.entries()) {
      assert.ok(titles[index] && titles[index].length <= TITLE_LENGTH, name);
      assert.ok(descriptions[index] && descriptions[index].length <= DESCRIPTION_LENGTH, name);
    }
    assert.equal(new Set(titles).size, publicPages.length);
    assert.equal(new Set(descriptions).size, publicPages.length);
  });

  it('are in the sitemap under their own address, except the private ones', () => {
    const listed = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
    const addresses = publicPages.map(({ html }) => find(html, /rel="canonical" href="([^"]+)"/));
    assert.deepEqual(listed.toSorted(), addresses.toSorted());
  });

  it('may reach the counter when they count the visitor', () => {
    const { counterUrl } = config;
    for (const { name, html } of pages.filter(({ html }) => html.includes('js/site.js'))) {
      assert.match(find(html, /connect-src ([^;]+);/), new RegExp(`^${counterUrl}( |$)`), name);
    }
  });

  it('only point to files that exist', () => {
    for (const { name, html } of pages) {
      const links = [...html.matchAll(/(?:href|src|content)="([^"#:]+\.\w+|https:[^"]+)[^"]*"/g)]
        .map(([, link]) => link.replace(SITE, ''))
        .filter((link) => link && !link.startsWith('https:'));
      for (const link of links) {
        assert.ok(exists(link), `${name}: ${link}`);
      }
    }
  });
});
