/**
 * @file Picks the files worth reading from an unpacked export.
 */
const STRAVA_LIST = /^activities\.csv$/i;
const HEALTH_EXPORT = /^(?!.*cda).*\.xml$/i;
const WORKOUT_FILE = /\.(csv|tsv|txt|gpx|tcx|json|fit|xlsx)(\.gz)?$/i;

/**
 * Prefers the one file that holds everything, and otherwise keeps every readable file.
 * @param {File[]} files Content of the folder.
 * @returns {File[]} Files to read.
 */
export function selectWorkoutFiles(files) {
  const strava = files.find(({ name }) => STRAVA_LIST.test(name));
  if (strava) {
    return [strava];
  }
  const [healthExport] = files
    .filter(({ name }) => HEALTH_EXPORT.test(name))
    .sort((a, b) => b.size - a.size);
  return healthExport ? [healthExport] : files.filter(({ name }) => WORKOUT_FILE.test(name));
}
