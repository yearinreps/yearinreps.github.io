/**
 * @file Small helpers around the browser's XML parser.
 */

/**
 * Parses XML text.
 * @param {string} text XML source.
 * @returns {Document} Parsed document.
 */
export function parseXml(text) {
  return new DOMParser().parseFromString(text, 'application/xml');
}

/**
 * Finds descendants by local name, ignoring namespaces.
 * @param {Document|Element} root Where to search.
 * @param {string} name Local element name.
 * @returns {Element[]} Matching elements.
 */
export function elementsByName(root, name) {
  return [...root.getElementsByTagNameNS('*', name)];
}
