/**
 * @file Error type shared by every file reader.
 */

/** Signals that a file could not be read, with a code that maps to a message for the visitor. */
export class ImportError extends Error {
  /**
   * @param {string} code Key of the message in the language file.
   * @param {object} [details] Extra context, such as the parsed rows for manual column mapping.
   */
  constructor(code, details = {}) {
    super(code);
    this.name = 'ImportError';
    this.code = code;
    this.details = details;
  }
}
