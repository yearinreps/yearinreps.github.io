/**
 * @file Writes uncompressed zip files. Pictures are already compressed, so storing is enough.
 */
const LOCAL_HEADER = { signature: 0x04034b50, size: 30 };
const DIRECTORY_HEADER = { signature: 0x02014b50, size: 46 };
const END_OF_DIRECTORY = { signature: 0x06054b50, size: 22 };
const ZIP_VERSION = 20;
const FIRST_ZIP_DATE = 0x21;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value;
});

/**
 * Calculates the checksum that zip files use.
 * @param {Uint8Array} bytes Content.
 * @returns {number} CRC-32.
 */
export function crc32(bytes) {
  let checksum = 0xffffffff;
  for (const byte of bytes) {
    checksum = CRC_TABLE[(checksum ^ byte) & 255] ^ (checksum >>> 8);
  }
  return (checksum ^ 0xffffffff) >>> 0;
}

/**
 * Writes a header.
 * @param {{signature: number, size: number}} type Header type.
 * @param {[number, 2|4, number][]} fields Offset, byte length and value.
 * @returns {ArrayBuffer} Header bytes.
 */
function createHeader({ signature, size }, fields) {
  const view = new DataView(new ArrayBuffer(size));
  view.setUint32(0, signature, true);
  for (const [offset, length, value] of fields) {
    if (length === 2) {
      view.setUint16(offset, value, true);
    } else {
      view.setUint32(offset, value, true);
    }
  }
  return view.buffer;
}

/**
 * Bundles files in a zip archive.
 * @param {File[]} files Files.
 * @param {string} name Archive name.
 * @returns {Promise<File>} Zip file.
 */
export async function createZip(files, name) {
  const encoder = new TextEncoder();
  const contents = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const path = encoder.encode(file.name);
    const checksum = crc32(bytes);
    contents.push(
      createHeader(LOCAL_HEADER, [
        [4, 2, ZIP_VERSION],
        [12, 2, FIRST_ZIP_DATE],
        [14, 4, checksum],
        [18, 4, bytes.length],
        [22, 4, bytes.length],
        [26, 2, path.length],
      ]),
      path,
      bytes,
    );
    directory.push(
      createHeader(DIRECTORY_HEADER, [
        [4, 2, ZIP_VERSION],
        [6, 2, ZIP_VERSION],
        [14, 2, FIRST_ZIP_DATE],
        [16, 4, checksum],
        [20, 4, bytes.length],
        [24, 4, bytes.length],
        [28, 2, path.length],
        [42, 4, offset],
      ]),
      path,
    );
    offset += LOCAL_HEADER.size + path.length + bytes.length;
    directorySize += DIRECTORY_HEADER.size + path.length;
  }
  const end = createHeader(END_OF_DIRECTORY, [
    [8, 2, files.length],
    [10, 2, files.length],
    [12, 4, directorySize],
    [16, 4, offset],
  ]);
  return new File([...contents, ...directory, end], name, { type: 'application/zip' });
}
