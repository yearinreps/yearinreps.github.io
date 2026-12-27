/**
 * @file Loads the application and explains what to do when the browser cannot run it.
 */
try {
  await import('./main.js');
} catch (error) {
  document.getElementById('start-error').hidden = false;
  throw error;
}
