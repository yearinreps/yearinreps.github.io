/**
 * @file Playful profiles: spirit animal, matching exercise, type and overall vibe.
 *
 * Every rule looks only at what someone does and when. Nothing here infers gender, body or health.
 */
import { maxBy, sumBy } from './collections.js';

const MIN_SETS_FOR_LIFTER_RULES = 60;
const MIN_SESSIONS_FOR_TIME_RULES = 8;
const STEADY_VISITS_PER_WEEK = 1.5;
const HEAVY_REPS = 6.5;
const UPPER_BODY = ['back', 'chest', 'shoulders', 'arms'];
const LOWER_BODY = ['legs', 'glutes'];
const STUDIO = ['pilates', 'yoga', 'mobility', 'dance'];
const KIND_BY_CATEGORY = {
  swim: 'paceClock',
  row: 'paceClock',
  stairs: 'topStep',
  hike: 'summitFlag',
  walk: 'summitFlag',
  climb: 'chalk',
  combat: 'heavyBag',
  racket: 'matchBall',
  yoga: 'yogaBlock',
  mobility: 'foamRoller',
};
const COMMON_KIT_WEIGHT = { ball: 0.35, pin: 0.6, collar: 0.8, heavyPair: 0.8 };
const MANY_PERSONAL_BESTS = 0.35;
const EXERCISE_BY_MUSCLE = {
  glutes: 'hipThrust',
  legs: 'squat',
  back: 'pullUp',
  chest: 'benchPress',
  shoulders: 'overheadPress',
  arms: 'bicepCurl',
  core: 'plank',
};

/**
 * Adds up shares for several ids.
 * @param {{[id: string]: number}} shares Share per id.
 * @param {string[]} ids Ids to include.
 * @returns {number} Combined share.
 */
export function combinedShare(shares, ids) {
  return sumBy(ids, (id) => shares[id]);
}

/**
 * Counts the categories that take up a meaningful part of the training time.
 * @param {object} summary Training summary.
 * @param {number} minimumShare Smallest share to count.
 * @returns {number} Number of categories.
 */
function categoriesAbove(summary, minimumShare) {
  return summary.mix.filter(({ share }) => share >= minimumShare).length;
}

/**
 * Scores how well each animal fits. A score of 1 is a full match.
 * @param {object} summary Training summary.
 * @returns {{[animal: string]: number}} Score per animal.
 */
function scoreAnimals(summary) {
  const { categoryShare, muscleShare, daypartCounts, sessionCount } = summary;
  const shareOf = (...ids) => combinedShare(categoryShare, ids);
  const lifting = shareOf('strength', 'hiit');
  const isLifter = summary.liftSetCount > MIN_SETS_FOR_LIFTER_RULES;
  const hasRhythm = sessionCount >= MIN_SESSIONS_FOR_TIME_RULES && summary.timeOfDayCount > 0;
  const timeShare = (daypart) =>
    hasRhythm ? (daypartCounts[daypart] ?? 0) / summary.timeOfDayCount : 0;
  const isHilly = summary.elevationM > 1000 && summary.distanceKm > 0;
  const hilliness = isHilly ? summary.elevationM / summary.distanceKm / 22 : 0;
  const heaviness = summary.averageReps <= HEAVY_REPS ? 1.25 : HEAVY_REPS / summary.averageReps;
  const isRegular = sessionCount >= 12 && summary.weekCount >= 8;
  const regularity = summary.isUndated
    ? Math.min(1, summary.sessionsPerWeek / STEADY_VISITS_PER_WEEK)
    : (summary.weekRate / 0.97) ** 3;
  return {
    axolotl: shareOf('swim', 'row') / 0.4,
    goose: shareOf('ride') / 0.45,
    hare: shareOf('run') / 0.45,
    goat: Math.max(shareOf('stairs', 'hike', 'climb', 'walk') / 0.45, hilliness),
    flamingo: shareOf(...STUDIO) / 0.4,
    octopus: Math.max(categoriesAbove(summary, 0.08) / 4, summary.exerciseCount / 110),
    frog: isLifter
      ? (combinedShare(muscleShare, LOWER_BODY) / 0.52) * Math.min(1, lifting / 0.5)
      : 0,
    gorilla: isLifter
      ? (combinedShare(muscleShare, UPPER_BODY) / 0.68) * Math.min(1, lifting / 0.5)
      : 0,
    bear: isLifter && summary.averageReps ? heaviness * Math.min(1, lifting / 0.6) : 0,
    rooster: timeShare('early') / 0.5,
    owl: timeShare('night') / 0.35,
    tortoise: isRegular ? regularity : 0,
    cat: sessionCount < MIN_SESSIONS_FOR_TIME_RULES ? 1.05 : 0.8,
  };
}

/**
 * Picks the spirit animal with the highest score.
 * @param {object} summary Training summary.
 * @returns {string} Animal id.
 */
export function pickAnimal(summary) {
  const [[animal]] = Object.entries(scoreAnimals(summary)).sort(([, a], [, b]) => b - a);
  return animal;
}

/**
 * Describes the overall style of training, used for wording.
 * @param {object} summary Training summary.
 * @returns {string} Vibe id.
 */
export function pickVibe(summary) {
  const shareOf = (...ids) => combinedShare(summary.categoryShare, ids);
  const studio = shareOf(...STUDIO);
  const topShare = summary.mix[0]?.share ?? 0;
  if (studio < 0.55 && topShare < 0.55 && categoriesAbove(summary, 0.15) >= 3) {
    return 'hybrid';
  }
  const candidates = [
    ['studio', studio],
    ['runner', shareOf('run')],
    ['rider', shareOf('ride')],
    ['swimmer', shareOf('swim')],
    ['outdoors', shareOf('hike', 'walk', 'climb')],
    ['lifter', shareOf('strength', 'hiit')],
  ];
  return candidates.find(([, share]) => share > 0.45)?.[0] ?? 'hybrid';
}

/**
 * Picks the exercise that matches someone's way of training.
 * @param {object} summary Training summary.
 * @returns {string} Exercise id.
 */
export function pickExercise(summary) {
  const { mainCategory, countByCategory, distanceByCategory } = summary;
  const byCategory = {
    ride: 'hillClimb',
    swim: 'tumbleTurn',
    row: 'tumbleTurn',
    stairs: 'lastFloor',
    pilates: 'hundred',
    dance: 'hundred',
    yoga: 'downwardDog',
    mobility: 'downwardDog',
    hike: 'farmersCarry',
    walk: 'farmersCarry',
    climb: 'farmersCarry',
  };
  if (mainCategory === 'run') {
    const averageKm = (distanceByCategory.run ?? 0) / (countByCategory.run || 1);
    return averageKm >= 7 ? 'longRun' : 'intervals';
  }
  if (byCategory[mainCategory]) {
    return byCategory[mainCategory];
  }
  if (summary.vibe !== 'lifter' && categoriesAbove(summary, 0.15) >= 3) {
    return 'farmersCarry';
  }
  if (!summary.liftSetCount) {
    return 'getUp';
  }
  if (summary.averageReps && summary.averageReps <= HEAVY_REPS) {
    return 'deadlift';
  }
  return EXERCISE_BY_MUSCLE[summary.muscles[0]?.id ?? 'core'];
}

/**
 * Picks the runner type.
 * @param {object} summary Training summary.
 * @param {number} averageKm Average distance per run.
 * @returns {string} Kind id.
 */
function pickRunnerKind(summary, averageKm) {
  const secondsPerKm =
    (summary.secondsByCategory?.run ?? Infinity) / summary.distanceByCategory.run;
  if (averageKm >= 7) {
    return 'distance';
  }
  return averageKm <= 3.5 || secondsPerKm < 285 ? 'sprinter' : 'cruiser';
}

/**
 * Picks the rider type.
 * @param {object} summary Training summary.
 * @param {number} averageKm Average distance per ride.
 * @returns {string} Kind id.
 */
function pickRiderKind(summary, averageKm) {
  if (summary.elevationM / summary.distanceByCategory.ride >= 12) {
    return 'climber';
  }
  return averageKm >= 40 ? 'longHauler' : 'spinner';
}

/**
 * Picks the reformer part for pilates, yoga and dance.
 * @param {object} summary Training summary.
 * @returns {string} Kind id.
 */
function pickStudioKind(summary) {
  if (summary.sessionsPerWeek >= 2.5) {
    return 'redSpring';
  }
  return summary.weekRate >= 0.75 ? 'carriage' : 'footbar';
}

/**
 * Picks the piece of gym kit that belongs to the exercises someone does most.
 *
 * Common kit counts for less, so that the specific and more recognisable choices win.
 * @param {object} summary Training summary.
 * @returns {string|null} Kind id.
 */
function pickGymKit({ liftSetCount, kitCounts, personalBests, sessionCount }) {
  if (liftSetCount < 30) {
    return null;
  }
  if (personalBests / sessionCount >= MANY_PERSONAL_BESTS) {
    return 'tinyPlate';
  }
  const weighted = Object.entries(kitCounts).map(([kit, count]) => ({
    kit,
    score: count * (COMMON_KIT_WEIGHT[kit] ?? 1),
  }));
  return maxBy(weighted, ({ score }) => score)?.kit ?? null;
}

/**
 * Picks the runner type, rider type, reformer part or piece of gym kit.
 * @param {object} summary Training summary.
 * @returns {string|null} Kind id, or null when there is too little to go on.
 */
export function pickKind(summary) {
  const { mainCategory, distanceByCategory, countByCategory } = summary;
  if (summary.sessionCount < 5) {
    return null;
  }
  const averageKm = (distanceByCategory[mainCategory] ?? 0) / (countByCategory[mainCategory] || 1);
  if (mainCategory === 'run' && averageKm) {
    return pickRunnerKind(summary, averageKm);
  }
  if (mainCategory === 'ride') {
    return averageKm ? pickRiderKind(summary, averageKm) : 'spinner';
  }
  if (KIND_BY_CATEGORY[mainCategory]) {
    return KIND_BY_CATEGORY[mainCategory];
  }
  if (STUDIO.includes(mainCategory)) {
    return pickStudioKind(summary);
  }
  return pickGymKit(summary);
}
