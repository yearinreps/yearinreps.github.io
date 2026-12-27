/**
 * @file Knowledge about exercises: muscle groups, gym stations and display names.
 */
import { normalize } from '../import/text.js';

const MUSCLE_PATTERNS = [
  ['mobility', /stretch|mobility|foam/],
  [
    'glutes',
    /hip thrust|glute|kickback.*(machine|cable)|abduct|side ?way march|clam|donkey|fire hydrant|bridge|sumo|curtsy/,
  ],
  [
    'core',
    /crunch|plank|ab wheel|abdominal|\babs?\b|sit ?up|russian|knee raise|leg raise|side bend|twist|hollow|dead bug|mountain climber|standing march|toes to bar|woodchop|pallof|core|v ?up|l sit|shoulder taps/,
  ],
  [
    'legs',
    /squat|leg press|leg extension|leg curl|hamstring|lunge|calf|deadlift|dead lift|good morning|step ?up|adductor|quad|nordic|wall sit|box jump|hack|pistol/,
  ],
  [
    'back',
    /row|pull ?up|chin ?up|pull ?down|pullover|back extension|hyperextension|dead hang|shrug|lat\b|superman/,
  ],
  [
    'shoulders',
    /shoulder|overhead|lateral raise|front raise|face pull|reverse fly|rear delt|arnold|military|upright|handstand|\bpress up\b.*pike|around the world/,
  ],
  ['chest', /bench|chest|push ?up|press ?up|\bfly\b|flye|pec\b|dip|incline press|floor press/],
  ['arms', /curl|tricep|bicep|skull|pushdown|push down|forearm|wrist|hammer|arm /],
];

const STATION_PATTERNS = [
  ['cables', /cable|pulley|pushdown|face pull|rope/],
  ['smith', /smith/],
  ['barbell', /barbell|bench press \(b|deadlift|squat rack|power clean|snatch/],
  ['dumbbells', /dumbbell|\bdb\b|goblet|arnold/],
  ['kettlebells', /kettlebell|\bkb\b/],
  ['machines', /machine|leg press|plate loaded|hack squat|train ?more|basic ?fit/],
  [
    'mat',
    /pilates|plank|crunch|stretch|russian|leg raise|knee raise|push ?up|sit ?up|bridge|yoga|mountain climber|march|dead bug/,
  ],
  ['bar', /pull ?up|chin ?up|dead hang|dip|toes to bar|captain/],
];

const KIT_PATTERNS = [
  ['latBar', /pull ?down/],
  ['cableRope', /face pull|push ?down|rope|triceps? extension/],
  ['smithHook', /smith/],
  ['hipPad', /hip thrust|glute bridge/],
  ['abductor', /abduct|adduct/],
  ['legPress', /leg press|hack squat|calf press/],
  ['chalk', /pull ?up|chin ?up|dead hang|muscle ?up/],
  ['ezBar', /(bicep|hammer|preacher|ez|barbell|dumbbell) curl|skull/],
  ['bench', /bench|chest press|\bfly\b/],
  ['heavyPair', /dumbbell|\bdb\b|kettlebell|goblet/],
  ['collar', /barbell|deadlift|squat|clean|snatch/],
  ['pin', /machine|extension|leg curl|row|press/],
  ['ball', /crunch|plank|raise|twist|march|pilates|push ?up|sit ?up|bridge|dead bug/],
];

/**
 * Finds the first pattern that matches an exercise.
 * @param {[string, RegExp][]} patterns Ordered patterns.
 * @param {string} exercise Exercise name.
 * @returns {string|null} Id of the pattern.
 */
function classify(patterns, exercise) {
  const text = normalize(exercise);
  return patterns.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

/**
 * Returns the main muscle group of an exercise.
 * @param {string} exercise Exercise name.
 * @returns {string|null} Muscle group id.
 */
export function muscleOf(exercise) {
  return classify(MUSCLE_PATTERNS, exercise);
}

/**
 * Returns the part of the gym where an exercise is done.
 * @param {string} exercise Exercise name.
 * @returns {string|null} Station id.
 */
export function stationOf(exercise) {
  return classify(STATION_PATTERNS, exercise);
}

/**
 * Returns the piece of gym kit an exercise makes you think of.
 * @param {string} exercise Exercise name.
 * @returns {string|null} Kit id.
 */
export function kitOf(exercise) {
  return classify(KIT_PATTERNS, exercise);
}

/**
 * Shortens an exercise name for display and keeps gym names off the cards.
 *
 * "Hip Thrust (Machine, my gym)" becomes "Hip Thrust".
 * @param {string} exercise Exercise name as logged.
 * @returns {string} Display name.
 */
export function displayName(exercise) {
  const short = exercise
    .replace(/\s*[([].*$/, '')
    .replace(/\s+[/|].*$/, '')
    .replace(/\s+[-\u2013]\s+.*$/, '')
    .trim();
  const name = short || exercise.replace(/[()[\]]/g, '').trim();
  return name.charAt(0).toUpperCase() + name.slice(1);
}
