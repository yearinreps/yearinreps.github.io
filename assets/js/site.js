/**
 * @file Fills in publisher details and optional links, and counts the visitor. Loaded on every page.
 */
import { config } from './config.js';
import { countVisitor } from './ui/counter.js';

const links = {
  authorUrl: config.authorUrl,
  repoUrl: config.repoUrl,
  donateUrl: config.donateUrl,
  issuesUrl: config.repoUrl && `${config.repoUrl}/issues/new/choose`,
};

/**
 * Tells whether a setting holds a safe link.
 * @param {string} url Address from the settings.
 * @returns {boolean} Whether it can be used.
 */
function isSecureLink(url) {
  return url.startsWith('https://');
}

/**
 * Replaces placeholders with the publisher details, or with a visible reminder.
 */
function fillDetails() {
  for (const element of document.querySelectorAll('[data-config]')) {
    const key = element.dataset.config;
    const value = config[key].trim();
    if (!value) {
      element.textContent = `[add your ${key} in assets/js/config.js]`;
      element.className = 'missing-detail';
    } else if (key === 'email') {
      const link = document.createElement('a');
      link.href = `mailto:${value}`;
      link.textContent = value;
      element.replaceChildren(link);
    } else {
      element.textContent = value;
    }
  }
}

/**
 * Shows the parts of the page that depend on the settings.
 */
function showOptionalParts() {
  for (const element of document.querySelectorAll('[data-link]')) {
    const url = links[element.dataset.link];
    if (isSecureLink(url)) {
      element.href = url;
      element.hidden = false;
    }
  }
  for (const element of document.querySelectorAll('[data-requires]')) {
    element.hidden = !isSecureLink(links[element.dataset.requires]);
  }
  for (const element of document.querySelectorAll('[data-hevy-login]')) {
    element.hidden = !(config.hevyClientId && config.hevyIsOpen);
  }
}

fillDetails();
showOptionalParts();
countVisitor();
