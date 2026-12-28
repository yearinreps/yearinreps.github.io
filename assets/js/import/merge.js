/**
 * @file Combines sessions from several apps and counts every workout once.
 */
const DAY_MS = 86400000;
const MAX_START_GAP_SECONDS = 600;
const RELATED_CATEGORIES = {
  strength: ['hiit', 'mobility', 'pilates', 'stairs'],
  hiit: ['stairs'],
  run: ['walk', 'hike'],
  walk: ['hike'],
  yoga: ['pilates', 'mobility'],
  pilates: ['mobility'],
};

/**
 * Tells whether two apps could have given the same workout these categories.
 * @param {string} first Category id.
 * @param {string} second Category id.
 * @returns {boolean} Whether they are compatible.
 */
function areRelated(first, second) {
  return (
    first === second ||
    [first, second].includes('other') ||
    Boolean(RELATED_CATEGORIES[first]?.includes(second)) ||
    Boolean(RELATED_CATEGORIES[second]?.includes(first))
  );
}

/**
 * Compares sessions of which at least one has no time of day.
 * @param {import('./session.js').Session} first First session.
 * @param {import('./session.js').Session} second Second session.
 * @returns {boolean} Whether they describe the same workout.
 */
function matchByDay(first, second) {
  const sameDay = first.start.toDateString() === second.start.toDateString();
  if (!sameDay || first.category !== second.category) {
    return false;
  }
  if (first.source === second.source) {
    return (
      first.fileId !== second.fileId &&
      first.name === second.name &&
      first.durationSeconds === second.durationSeconds &&
      first.distanceKm === second.distanceKm &&
      first.sets.length === second.sets.length
    );
  }
  if (first.durationSeconds && second.durationSeconds) {
    const longest = Math.max(first.durationSeconds, second.durationSeconds);
    return Math.abs(first.durationSeconds - second.durationSeconds) < 0.2 * longest;
  }
  if (first.distanceKm && second.distanceKm) {
    return Math.abs(first.distanceKm - second.distanceKm) < 0.05 * first.distanceKm;
  }
  return true;
}

/**
 * Compares sessions that both have a time of day.
 * @param {import('./session.js').Session} first First session.
 * @param {import('./session.js').Session} second Second session.
 * @returns {boolean} Whether they describe the same workout.
 */
function matchByTime(first, second) {
  const gapSeconds = Math.abs(first.start - second.start) / 1000;
  if (first.source === second.source) {
    return gapSeconds < 2 && first.fileId !== second.fileId;
  }
  if (!areRelated(first.category, second.category)) {
    return false;
  }
  if (gapSeconds <= MAX_START_GAP_SECONDS) {
    return true;
  }
  if (!first.durationSeconds || !second.durationSeconds) {
    return false;
  }
  const endOf = (session) => session.start.getTime() + session.durationSeconds * 1000;
  const overlapMs = Math.min(endOf(first), endOf(second)) - Math.max(first.start, second.start);
  return overlapMs > 500 * Math.min(first.durationSeconds, second.durationSeconds);
}

/**
 * Keeps the most detailed version of a workout and fills its gaps from the other one.
 * @param {import('./session.js').Session} first First version.
 * @param {import('./session.js').Session} second Second version.
 * @returns {import('./session.js').Session} Combined session.
 */
function mergePair(first, second) {
  const secondIsRicher =
    second.sets.length > first.sets.length ||
    (second.sets.length === first.sets.length && second.distanceKm > first.distanceKm);
  const [richer, other] = secondIsRicher ? [second, first] : [first, second];
  return {
    ...richer,
    durationSeconds: richer.durationSeconds || other.durationSeconds,
    distanceKm: richer.distanceKm || other.distanceKm,
    elevationM: richer.elevationM || other.elevationM,
  };
}

/**
 * Merges the sessions of all added files.
 * @param {import('./session.js').Session[][]} lists Sessions per file.
 * @returns {{sessions: import('./session.js').Session[], mergedCount: number}} Sorted sessions.
 */
export function mergeSessions(lists) {
  const merged = [];
  let mergedCount = 0;
  const sorted = lists.flat().sort((a, b) => a.start - b.start);
  for (const session of sorted) {
    let index = merged.length - 1;
    const isRecent = () => index >= 0 && session.start - merged[index].start < DAY_MS;
    const isSame = () => {
      if (merged[index].isUndated || session.isUndated) {
        return false;
      }
      const match = merged[index].hasTime && session.hasTime ? matchByTime : matchByDay;
      return match(merged[index], session);
    };
    while (isRecent() && !isSame()) {
      index--;
    }
    if (isRecent()) {
      merged[index] = mergePair(merged[index], session);
      mergedCount++;
    } else {
      merged.push(session);
    }
  }
  return { sessions: merged, mergedCount };
}
