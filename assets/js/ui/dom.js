/**
 * @file Helpers for building and finding elements. Text is always set as text, never as HTML.
 */

/**
 * Finds an element that must exist.
 * @param {string} id Element id.
 * @returns {HTMLElement} Element.
 */
export function byId(id) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing element #${id}`);
  }
  return element;
}

/**
 * Creates an element.
 * @param {string} tag Tag name.
 * @param {object} [properties] Properties, attributes and "on" event handlers.
 * @param {(Node|string|null)[]} [children] Children.
 * @returns {HTMLElement} Element.
 */
export function createElement(tag, properties = {}, children = []) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(properties)) {
    if (name.startsWith('on')) {
      element.addEventListener(name.slice(2).toLowerCase(), value);
    } else if (name in element) {
      element[name] = value;
    } else {
      element.setAttribute(name, value);
    }
  }
  element.append(...children.filter((child) => child !== null));
  return element;
}

/**
 * Tells whether the visitor prefers less motion.
 * @returns {boolean} Preference.
 */
export function prefersReducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Scrolls to an element, smoothly unless the visitor prefers less motion.
 * @param {HTMLElement} element Target.
 * @param {ScrollLogicalPosition} [block] Vertical alignment.
 */
export function scrollToElement(element, block = 'start') {
  element.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block });
}

/**
 * Creates a choice that looks like a pill.
 * @param {string} label Visible text.
 * @param {object} input Properties of the input element.
 * @returns {HTMLElement} Label element.
 */
export function createChip(label, input) {
  return createElement('label', { className: input.disabled ? 'chip chip--disabled' : 'chip' }, [
    createElement('input', input),
    createElement('span', { textContent: label }),
  ]);
}

/**
 * Creates a round colour choice.
 * @param {string} label Accessible name.
 * @param {string} color Colour.
 * @param {object} input Properties of the radio button.
 * @param {string[]} [accents] Extra colours shown inside the swatch.
 * @returns {HTMLElement} Label element.
 */
export function createSwatch(label, color, input, accents = []) {
  const sample = createElement('span');
  sample.style.background = color;
  accents.forEach((accent, index) => sample.style.setProperty(`--accent-${index + 1}`, accent));
  return createElement('label', { className: 'swatch', title: label }, [
    createElement('input', { type: 'radio', ariaLabel: label, ...input }),
    sample,
  ]);
}
