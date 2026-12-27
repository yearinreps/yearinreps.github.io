/**
 * @file Reads dropped files and folders. Safari on a Mac unpacks a downloaded zip by itself, so
 * people often have a folder where the app promised them a zip.
 */
import { selectWorkoutFiles } from '../import/folder.js';
import { createZip } from './zip.js';

const MAX_FILES = 4000;

/**
 * Lists the direct content of a folder.
 * @param {FileSystemDirectoryEntry} folder Folder.
 * @returns {Promise<FileSystemEntry[]>} Files and folders inside.
 */
async function listFolder(folder) {
  const reader = folder.createReader();
  const entries = [];
  let batch;
  do {
    batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
    entries.push(...batch);
  } while (batch.length && entries.length < MAX_FILES);
  return entries;
}

/**
 * Collects every file in a folder, including the folders inside it.
 * @param {FileSystemDirectoryEntry} folder Folder.
 * @returns {Promise<File[]>} Files.
 */
async function collectFiles(folder) {
  const files = [];
  const folders = [folder];
  while (folders.length && files.length < MAX_FILES) {
    for (const entry of await listFolder(folders.shift())) {
      if (entry.isDirectory) {
        folders.push(entry);
      } else {
        files.push(await new Promise((resolve, reject) => entry.file(resolve, reject)));
      }
    }
  }
  return files;
}

/**
 * Turns a folder into the files worth reading. Loose files are bundled, so the folder shows up as
 * one source.
 * @param {FileSystemDirectoryEntry} folder Folder.
 * @returns {Promise<File[]>} Files to read.
 */
async function openFolder(folder) {
  const files = selectWorkoutFiles(await collectFiles(folder));
  return files.length === 1 ? files : [await createZip(files, folder.name)];
}

/**
 * Lists everything the visitor dropped.
 * @param {DataTransfer} transfer Dropped data.
 * @returns {Promise<File[]>} Files to read.
 */
export async function readDroppedFiles(transfer) {
  const files = [...transfer.files];
  const entries = [...transfer.items].map((item) => item.webkitGetAsEntry?.()).filter(Boolean);
  const folders = entries.filter(({ isDirectory }) => isDirectory);
  if (!folders.length) {
    return files;
  }
  const folderNames = new Set(folders.map(({ name }) => name));
  const opened = await Promise.all(folders.map(openFolder));
  return [...files.filter(({ name }) => !folderNames.has(name)), ...opened.flat()];
}
