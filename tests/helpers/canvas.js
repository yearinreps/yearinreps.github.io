/**
 * @file A stand-in for the canvas, so that stories can be drawn and inspected in Node.
 */

globalThis.Path2D = class Path2D {
  /**
   * @param {string} [path] SVG path.
   */
  constructor(path = '') {
    if (/NaN|undefined|Infinity/.test(path)) {
      throw new Error(`Broken path: ${path}`);
    }
  }
};

/**
 * Creates a context that records text and checks every number it receives.
 * @returns {{context: object, texts: string[], depth: () => number}} Context and what was drawn.
 */
export function createCanvasContext() {
  const texts = [];
  let depth = 0;
  const target = { globalAlpha: 1, font: '10px sans-serif' };
  const methods = {
    save: () => {
      depth++;
    },
    restore: () => {
      depth--;
    },
    measureText: (text) => ({ width: String(text).length * 24 }),
    fillText: (text) => texts.push(String(text)),
  };
  const check = (name, values) => {
    if (values.some((value) => typeof value === 'number' && !Number.isFinite(value))) {
      throw new Error(`${name} received ${values.join(', ')}`);
    }
  };
  const context = new Proxy(target, {
    get: (object, name) => {
      if (name in object) {
        return object[name];
      }
      return (...values) => {
        check(String(name), values);
        return methods[name]?.(...values);
      };
    },
    set: (object, name, value) => {
      check(String(name), [value]);
      object[name] = value;
      return true;
    },
  });
  return { context, texts, depth: () => depth };
}
