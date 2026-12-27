/**
 * @file Minimal zip reader that loads only the entries that are needed.
 *
 * Export archives can be larger than the memory of a phone, so the directory at the end of the
 * file is read first and entries are streamed from disk one by one. Zip64 is supported.
 *
 * @typedef {object} ArchiveEntry
 * @property {string} name Path inside the archive.
 * @property {number} method Compression method.
 * @property {number} compressedSize Size inside the archive.
 * @property {number} size Size after extraction.
 * @property {number} offset Position of the local header.
 * @property {Blob} file Archive the entry belongs to.
 */
import { ImportError } from './errors.js';

const SIGNATURE = {
  endOfDirectory: 0x06054b50,
  zip64Locator: 0x07064b50,
  directoryEntry: 0x02014b50,
};
const ZIP64_MARKER = 0xffffffff;
const ZIP64_EXTRA_FIELD = 1;
const MAX_TAIL_BYTES = 66000;
const MAX_TEXT_BYTES = 300e6;
const METHOD = { stored: 0, deflated: 8 };

/**
 * Reads part of a blob as a DataView.
 * @param {Blob} blob Source.
 * @param {number} start First byte.
 * @param {number} [end] Byte after the last one.
 * @returns {Promise<DataView>} View on the bytes.
 */
async function viewOf(blob, start, end) {
  return new DataView(await blob.slice(start, end).arrayBuffer());
}

/**
 * Locates the central directory.
 * @param {Blob} file Archive.
 * @returns {Promise<{offset: number, size: number}>} Position of the directory.
 */
async function locateDirectory(file) {
  const tail = await viewOf(file, Math.max(0, file.size - MAX_TAIL_BYTES));
  let position = tail.byteLength - 22;
  while (position >= 0 && tail.getUint32(position, true) !== SIGNATURE.endOfDirectory) {
    position--;
  }
  if (position < 0) {
    throw new ImportError('zip');
  }
  const size = tail.getUint32(position + 12, true);
  const offset = tail.getUint32(position + 16, true);
  if (size !== ZIP64_MARKER && offset !== ZIP64_MARKER) {
    return { offset, size };
  }
  const locator = position - 20;
  if (locator < 0 || tail.getUint32(locator, true) !== SIGNATURE.zip64Locator) {
    throw new ImportError('zip');
  }
  const recordStart = Number(tail.getBigUint64(locator + 8, true));
  const record = await viewOf(file, recordStart, recordStart + 56);
  return {
    size: Number(record.getBigUint64(40, true)),
    offset: Number(record.getBigUint64(48, true)),
  };
}

/**
 * Replaces placeholder sizes with their 64-bit values.
 * @param {DataView} directory Central directory.
 * @param {number} start Start of the extra fields.
 * @param {number} end End of the extra fields.
 * @param {ArchiveEntry} entry Entry to complete in place.
 */
function applyZip64Sizes(directory, start, end, entry) {
  let position = start;
  while (position + 4 <= end) {
    const id = directory.getUint16(position, true);
    const length = directory.getUint16(position + 2, true);
    if (id === ZIP64_EXTRA_FIELD) {
      let cursor = position + 4;
      for (const field of ['size', 'compressedSize', 'offset']) {
        if (entry[field] === ZIP64_MARKER) {
          entry[field] = Number(directory.getBigUint64(cursor, true));
          cursor += 8;
        }
      }
    }
    position += 4 + length;
  }
}

/**
 * Lists the files in an archive.
 * @param {Blob} file Archive.
 * @returns {Promise<ArchiveEntry[]>} Entries, without folders and system files.
 */
export async function listEntries(file) {
  const { offset, size } = await locateDirectory(file);
  const directory = await viewOf(file, offset, offset + size);
  const decoder = new TextDecoder();
  const entries = [];
  let position = 0;
  while (
    position + 46 <= directory.byteLength &&
    directory.getUint32(position, true) === SIGNATURE.directoryEntry
  ) {
    const nameLength = directory.getUint16(position + 28, true);
    const extraLength = directory.getUint16(position + 30, true);
    const commentLength = directory.getUint16(position + 32, true);
    const extraStart = position + 46 + nameLength;
    const entry = {
      name: decoder.decode(new Uint8Array(directory.buffer, position + 46, nameLength)),
      method: directory.getUint16(position + 10, true),
      compressedSize: directory.getUint32(position + 20, true),
      size: directory.getUint32(position + 24, true),
      offset: directory.getUint32(position + 42, true),
      file,
    };
    applyZip64Sizes(directory, extraStart, extraStart + extraLength, entry);
    entries.push(entry);
    position = extraStart + extraLength + commentLength;
  }
  return entries.filter(({ name }) => !/^__MACOSX|\/$/.test(name));
}

/**
 * Pipes a stream through the browser's own decompressor.
 * @param {ReadableStream} stream Compressed bytes.
 * @param {'deflate-raw'|'gzip'} format Compression format.
 * @returns {ReadableStream} Extracted bytes.
 */
export function decompress(stream, format) {
  try {
    return stream.pipeThrough(new DecompressionStream(format));
  } catch {
    throw new ImportError('oldbrowser');
  }
}

/**
 * Opens an entry as a stream of extracted bytes.
 * @param {ArchiveEntry} entry Archive entry.
 * @returns {Promise<ReadableStream>} Extracted bytes.
 */
export async function openEntry(entry) {
  const header = await viewOf(entry.file, entry.offset, entry.offset + 30);
  const start = entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  const content = entry.file.slice(start, start + entry.compressedSize).stream();
  if (entry.method === METHOD.stored) {
    return content;
  }
  if (entry.method !== METHOD.deflated) {
    throw new ImportError('zip');
  }
  return decompress(content, 'deflate-raw');
}

/**
 * Extracts an entry as text.
 * @param {ArchiveEntry} entry Archive entry.
 * @returns {Promise<string>} File content.
 */
export async function readEntryText(entry) {
  if (entry.size > MAX_TEXT_BYTES) {
    throw new ImportError('big');
  }
  return new Response(await openEntry(entry)).text();
}
