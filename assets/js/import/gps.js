/**
 * @file Reads GPX and TCX activity files.
 */
import { categorizeActivity } from './activities.js';
import { parseDate } from './dates.js';
import { ImportError } from './errors.js';
import { createSession } from './session.js';
import { elementsByName, parseXml } from './xml.js';

const EARTH_DIAMETER_KM = 12742;
const RADIANS = Math.PI / 180;
const ELEVATION_NOISE_M = 3;

/**
 * Reads the text of a direct child element.
 * @param {Element} parent Parent element.
 * @param {string} name Local name of the child.
 * @returns {string} Text, empty when absent.
 */
function childText(parent, name) {
  return [...parent.children].find(({ localName }) => localName === name)?.textContent ?? '';
}

/**
 * Calculates the distance between two points with the haversine formula.
 * @param {{latitude: number, longitude: number}} from First point in degrees.
 * @param {{latitude: number, longitude: number}} to Second point in degrees.
 * @returns {number} Distance in kilometres.
 */
export function haversineKm(from, to) {
  const latitudeStep = Math.sin(((to.latitude - from.latitude) * RADIANS) / 2) ** 2;
  const longitudeStep = Math.sin(((to.longitude - from.longitude) * RADIANS) / 2) ** 2;
  const scale = Math.cos(from.latitude * RADIANS) * Math.cos(to.latitude * RADIANS);
  return EARTH_DIAMETER_KM * Math.asin(Math.sqrt(latitudeStep + scale * longitudeStep));
}

/**
 * Adds up climbing while ignoring small sensor noise.
 * @param {number[]} elevations Elevations in metres.
 * @returns {number} Total ascent in metres.
 */
export function totalAscent(elevations) {
  let reference = elevations[0];
  let ascent = 0;
  for (const elevation of elevations) {
    if (elevation < reference) {
      reference = elevation;
    } else if (elevation - reference > ELEVATION_NOISE_M) {
      ascent += elevation - reference;
      reference = elevation;
    }
  }
  return ascent;
}

/**
 * Reads one GPX track.
 * @param {Element} track Track element.
 * @returns {import('./session.js').Session|null} Null when the track has no times.
 */
function readTrack(track) {
  const points = elementsByName(track, 'trkpt').map((point) => ({
    latitude: Number(point.getAttribute('lat')),
    longitude: Number(point.getAttribute('lon')),
    elevation: Number.parseFloat(childText(point, 'ele')),
    time: childText(point, 'time'),
  }));
  const start = parseDate(points[0]?.time);
  const end = parseDate(points.at(-1)?.time);
  if (points.length < 2 || !start || !end) {
    return null;
  }
  const name = childText(track, 'name') || childText(track, 'type');
  return createSession({
    start: start.date,
    name,
    category: categorizeActivity(childText(track, 'type') || name),
    durationSeconds: (end.date - start.date) / 1000,
    distanceKm: points
      .slice(1)
      .reduce((total, point, index) => total + haversineKm(points[index], point), 0),
    elevationM: totalAscent(points.map(({ elevation }) => elevation).filter(Number.isFinite)),
    source: 'gps',
  });
}

/**
 * Reads one TCX activity.
 * @param {Element} activity Activity element.
 * @returns {import('./session.js').Session|null} Null when the start is unreadable.
 */
function readTcxActivity(activity) {
  const start = parseDate(childText(activity, 'Id'));
  if (!start) {
    return null;
  }
  const laps = elementsByName(activity, 'Lap');
  const sumOf = (name) =>
    laps.reduce((total, lap) => total + (Number.parseFloat(childText(lap, name)) || 0), 0);
  const sport = activity.getAttribute('Sport') ?? '';
  return createSession({
    start: start.date,
    name: sport,
    category: categorizeActivity(sport),
    durationSeconds: sumOf('TotalTimeSeconds'),
    distanceKm: sumOf('DistanceMeters') / 1000,
    source: 'gps',
  });
}

/**
 * Reads all activities from a GPX or TCX file.
 * @param {string} text File content.
 * @returns {import('./session.js').Session[]} Sessions.
 */
export function readGpsFile(text) {
  const xml = parseXml(text);
  const sessions = [
    ...elementsByName(xml, 'Activity').map(readTcxActivity),
    ...elementsByName(xml, 'trk').map(readTrack),
  ].filter(Boolean);
  if (!sessions.length) {
    throw new ImportError('empty');
  }
  return sessions;
}
