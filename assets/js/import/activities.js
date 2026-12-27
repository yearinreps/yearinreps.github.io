/**
 * @file Classifies activity and exercise names into training categories.
 */
import { normalize } from './text.js';

const CATEGORY_PATTERNS = [
  ['stairs', /stair|stepper|step machine|trappen/],
  ['pilates', /pilates|reformer|\bbarre\b/],
  ['yoga', /yoga|vinyasa|ashtanga|hatha/],
  ['swim', /swim|zwem|schwimm|natation|natacion|nuoto|aqua|openwater|open water/],
  [
    'ride',
    /ride|cycl|bike|biking|fiets|radfahr|\brad\b|velo|ciclis|bici|spinning|peloton|zwift|gravel/,
  ],
  ['row', /rowing|\brower\b|roei|rudern|ergometer|canoe|kayak|paddl|\bsup\b/],
  [
    'run',
    /\brun|running|treadmill|jog|hardlopen|hardloop|lauf|course a pied|correr|carrera|corsa|loopband|parkrun|\btrail\b/,
  ],
  ['hike', /hik|wandern|randonnee|senderismo|escursion|mountaineer/],
  ['walk', /walk|wandel|spazier|marche|caminata|camminata|\bsteps\b/],
  ['climb', /climb|boulder|klim|kletter|escalad/],
  ['dance', /danc|dans|zumba|tanz|ballet|pole fit/],
  ['combat', /box|martial|mma|judo|karate|jiu|bjj|muay|taekwondo|wrestl|fencing|kickbox/],
  ['racket', /tennis|padel|squash|badminton|pickleball|racquet|table tennis/],
  [
    'team',
    /soccer|football|voetbal|hockey|basketball|volleyball|rugby|handball|korfbal|cricket|baseball|lacrosse/,
  ],
  ['winter', /ski|snowboard|skat|schaats/],
  [
    'hiit',
    /hiit|crossfit|interval|circuit|functional|bootcamp|hyrox|elliptical|crosstrainer|cross training|jump rope|skipping|cardio/,
  ],
  [
    'mobility',
    /stretch|mobility|flexib|foam roll|cooldown|cool down|warm ?up|meditat|breath|recovery/,
  ],
  ['strength', /weight|strength|kracht|kraft|muscul|gym|lift|fuerza|pesi|core|workout|fitness/],
];

const LIFTS_THAT_SOUND_LIKE_CARDIO =
  /upright row|seated row|bent over|barbell row|cable row|dumbbell row|t bar|row \(|lateral|lunge|farmer|sled|bicycle crunch|crab walk|band walk|step ?up|box jump|box squat/;
const CARDIO_EXERCISE =
  /^(stair|running|run\b|treadmill|cycling|spinning|rowing|swimming|walking|hiking|elliptical|yoga|pilates class|boxing|climbing|skating|skiing|snowboarding|jump rope|aerobics|hiit)|stair ?(stepper|climber|master|mill)|stationary bike|air bike|assault bike|rowing machine|rower/;

/**
 * Classifies the name of a whole activity.
 * @param {string} name Activity name, in any supported language.
 * @returns {string} Category id, "other" when unknown.
 */
export function categorizeActivity(name) {
  const readable = String(name ?? '')
    .replace(/^HKWorkoutActivityType/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2');
  const text = normalize(readable);
  const match = CATEGORY_PATTERNS.find(([, pattern]) => pattern.test(text));
  return match ? match[0] : 'other';
}

/**
 * Classifies one exercise inside a gym log, separating cardio machines from lifts.
 * @param {string} name Exercise name.
 * @returns {string} "lift", or the category of the cardio or mobility work.
 */
export function categorizeExercise(name) {
  const text = normalize(name);
  if (LIFTS_THAT_SOUND_LIKE_CARDIO.test(text)) {
    return 'lift';
  }
  if (/stretch|mobility|foam roll/.test(text)) {
    return 'mobility';
  }
  if (!CARDIO_EXERCISE.test(text)) {
    return 'lift';
  }
  const category = categorizeActivity(text);
  return ['strength', 'other'].includes(category) ? 'hiit' : category;
}
