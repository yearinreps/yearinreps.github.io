/**
 * @file Loads the application and explains what to do when the browser cannot run it.
 *
 * Browsers keep files for a few minutes. Right after an update they can mix old files with new ones,
 * which don't fit together. The page then fetches its files again and reloads once.
 */

/**
 * Replaces the files the browser kept with the current ones.
 * @returns {Promise<Response[]>} Answers.
 */
function refreshFiles() {
  const files = performance
    .getEntriesByType('resource')
    .map(({ name }) => name)
    .filter((name) => name.startsWith(`${location.origin}/`) && /\.(js|css)$/.test(name));
  return Promise.all(files.map((file) => fetch(file, { cache: 'reload' })));
}

/**
 * Starts again with current files. Only tries once, which the history entry remembers.
 * @returns {Promise<boolean>} Whether the page is reloading.
 */
async function startAgain() {
  if (history.state?.hasCurrentFiles) {
    return false;
  }
  try {
    await refreshFiles();
  } catch {
    return false;
  }
  history.replaceState({ hasCurrentFiles: true }, '');
  location.reload();
  return true;
}

try {
  await import('./main.js');
  if (history.state?.hasCurrentFiles) {
    history.replaceState(null, '');
  }
} catch (error) {
  if (!(await startAgain())) {
    document.getElementById('start-error').hidden = false;
    throw error;
  }
}
