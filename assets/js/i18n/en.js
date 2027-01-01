/**
 * @file English wording. To add a language, copy this file, translate the text and import the
 * copy in main.js. Dates and numbers follow the locale automatically.
 */

/**
 * Picks the singular or plural form.
 * @param {number} count Number of things.
 * @param {string} one Singular form.
 * @param {string} many Plural form.
 * @returns {string} The matching form.
 */
function plural(count, one, many) {
  return count === 1 ? one : many;
}

/**
 * Names a rolling period.
 * @param {number} months Number of months.
 * @returns {string} "month" or "6 months".
 */
function monthSpan(months) {
  return months === 1 ? 'month' : `${months} months`;
}

export default {
  code: 'en',
  locale: 'en-GB',
  weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  months: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  periodName: ({ year, months, isAllTime }) =>
    isAllTime ? 'All time' : String(year ?? `Last ${monthSpan(months)}`),
  periodSlug: ({ year, months, isAllTime }) =>
    isAllTime ? 'all-time' : String(year ?? `${months}-months`),
  categories: {
    strength: 'Lifting',
    run: 'Running',
    ride: 'Cycling',
    swim: 'Swimming',
    walk: 'Walking',
    hike: 'Hiking',
    yoga: 'Yoga',
    pilates: 'Pilates',
    mobility: 'Stretching',
    stairs: 'Stairs',
    row: 'Rowing',
    climb: 'Climbing',
    dance: 'Dancing',
    combat: 'Fighting',
    racket: 'Racket sports',
    team: 'Team sports',
    winter: 'Winter sports',
    hiit: 'Conditioning',
    other: 'Other moves',
  },
  muscles: {
    glutes: 'Glutes',
    core: 'Core',
    legs: 'Legs',
    back: 'Back',
    shoulders: 'Shoulders',
    chest: 'Chest',
    arms: 'Arms',
  },
  sources: {
    strong: 'Strong',
    hevy: 'Hevy',
    lyfta: 'Lyfta',
    strava: 'Strava',
    garmin: 'Garmin',
    fitnotes: 'FitNotes',
    samsung: 'Samsung Health',
    technogym: 'Technogym',
    apple: 'Apple Health',
    gps: 'GPS file',
    fit: 'Watch file',
    json: 'App archive',
    notes: 'Your notes',
    template: 'Year in Reps template',
    calendar: 'Your calendar',
    screenshot: 'Screenshot',
    count: 'Number of visits',
    generic: 'Workout file',
    zip: 'Zip archive',
    demo: 'Example',
  },

  cards: {
    opening: {
      name: 'Opening',
      rollingTitle: ({ months, isAllTime }) => {
        if (isAllTime) {
          return ['All', 'time'];
        }
        return months === 1 ? ['30', 'days'] : [String(months), 'months'];
      },
      vibes: {
        lifter: 'Your year under the bar',
        runner: 'Your year on your feet',
        rider: 'Your year on two wheels',
        studio: 'Your year on the mat',
        swimmer: 'Your year in the water',
        outdoors: 'Your year outside',
        hybrid: 'Your year in motion',
      },
      rolling: 'Your training, replayed',
      personal: (visitor) => `${visitor}\u2019s year in reps`,
      personalRolling: (visitor) => `${visitor}\u2019s training, replayed`,
      total: (count, formatted) =>
        `${formatted} ${plural(count, 'workout', 'workouts')} went into this.`,
      since: (count, formatted, month, year) =>
        `${formatted} ${plural(count, 'workout', 'workouts')} since ${month} ${year}.`,
    },
    workouts: {
      name: 'Workouts',
      unit: (count) => plural(count, 'workout', 'workouts'),
      few: 'Every one of them counts.',
      perWeek: (average) => `About ${average} a week.`,
      growth: (extra) => `${extra} more than the same stretch before it.`,
    },
    time: {
      name: 'Time',
      unit: (hours) => plural(hours, 'hour', 'hours'),
      days: (days, hours) => {
        const rest = hours ? ` and ${hours} ${plural(hours, 'hour', 'hours')}` : '';
        return `Back to back that is ${days} ${plural(days, 'day', 'days')}${rest} of moving.`;
      },
      films: (count) => `Or ${count} films. You picked this.`,
      short: 'All of it time you kept for yourself.',
    },
    weekday: {
      name: 'Favourite day',
      favorite: (count, day) => `Your day. ${count} of your workouts happened on a ${day}.`,
      tie: 'Your week has more than one favourite, and this is one of them.',
    },
    clock: {
      name: 'Time of day',
      dayparts: {
        early: {
          title: 'Up before the birds',
          line: 'This is when you train most, while the street is still asleep.',
        },
        morning: { title: 'Morning mover', line: 'Workout first, then the rest of the day.' },
        midday: { title: 'Lunch hour regular', line: 'You train most in the middle of the day.' },
        afternoon: {
          title: 'Afternoon shift',
          line: 'You show up when everyone else reaches for coffee.',
        },
        evening: { title: 'After hours', line: 'The working day ends and your workout starts.' },
        night: {
          title: 'Night shift',
          line: 'The lights are low and you still have sets to do.',
        },
      },
    },
    month: {
      name: 'Busiest month',
      line: (count) => `${count} ${plural(count, 'workout', 'workouts')}, your busiest month.`,
      combinedLine: (count) =>
        `${count} ${plural(count, 'workout', 'workouts')} in this month, all years together.`,
    },
    mix: {
      name: 'Your mix',
      title: 'One bar, all you',
      byTime: 'This is how your training time was loaded.',
      byCount: 'This is how your workouts were loaded.',
    },
    volume: {
      name: 'Weight lifted',
      unit: { kg: 'kilos lifted', lb: 'pounds lifted' },
      comparisons: {
        washingMachine: (count) => `About ${count} washing machines, carried by you.`,
        piano: (count) => `About ${count} grand pianos, moved by you.`,
        car: (count) => `About ${count} family cars, picked up by you.`,
        bus: (count) => `About ${count} double-decker buses, picked up by you.`,
        plane: (count) => `About ${count} empty passenger jets, picked up by you.`,
      },
    },
    distance: {
      name: 'Distance',
      unit: { km: 'kilometres covered', mi: 'miles covered' },
      trip: (from, to, times) =>
        times > 1
          ? `That is ${from} to ${to}, ${times} times, in a straight line.`
          : `Enough to get from ${from} to ${to} in a straight line.`,
    },
    climb: {
      name: 'Climbing',
      unit: { km: 'metres climbed', mi: 'feet climbed' },
      eiffel: (count) => `${count} Eiffel Towers, on your own legs.`,
      everest: (count) => `${count} times sea level to the top of Everest.`,
    },
    exercises: {
      name: 'Greatest hits',
      title: 'Your greatest hits',
      sets: (count, formatted) => `${formatted} ${plural(count, 'set', 'sets')}`,
    },
    corner: {
      name: 'Your corner',
      whereSetsWent: 'Where your sets went',
      stations: {
        cables: {
          title: 'Pays rent at the cables',
          line: 'If someone is looking for you, they check the cable station.',
        },
        smith: {
          title: 'Smith machine resident',
          line: 'You and that bar have an understanding.',
        },
        barbell: { title: 'Lives by the rack', line: 'Barbell first. Everything else can queue.' },
        dumbbells: {
          title: 'Dumbbell row local',
          line: 'You know exactly which pair is always missing.',
        },
        kettlebells: { title: 'Kettlebell keeper', line: 'Small footprint, big swing.' },
        machines: {
          title: 'Machine floor regular',
          line: 'The seat settings know you by heart.',
        },
        mat: {
          title: 'Owner of the mat corner',
          line: 'Best spot in the building and you got there first.',
        },
        bar: { title: 'Hangs around the bar', line: 'The pull-up one.' },
      },
    },
    progress: {
      name: 'Glow up',
      title: 'Glow up',
      lift: (exercise, percent) =>
        `${exercise} went up ${percent}% from your first workout to your heaviest.`,
      distance: (percent) => `Your longest run went ${percent}% further than your first three.`,
      labels: {
        lift: { from: 'first', to: 'heaviest' },
        distance: { from: 'early', to: 'longest' },
      },
    },
    records: {
      name: 'Records',
      title: 'For the trophy shelf',
      heaviest: (exercise) => `heaviest set, ${exercise}`,
      longest: 'longest workout',
      biggestDay: 'lifted in one day',
      personalBests: (count) => plural(count, 'new personal best', 'new personal bests'),
      reps: 'reps in total',
      farthest: {
        run: 'longest run',
        ride: 'longest ride',
        hike: 'longest hike',
        swim: 'longest swim',
        row: 'longest row',
      },
      pace: (unit) => `best average pace per ${unit}`,
    },
    streak: {
      name: 'Streak',
      unit: {
        days: (count) => plural(count, 'day in a row', 'days in a row'),
        weeks: (count) => plural(count, 'week in a row', 'weeks in a row'),
      },
      line: {
        days: 'Your longest run of training days.',
        weeks: 'With at least one workout every single week.',
      },
    },
    kind: {
      name: 'Your type',
      lead: {
        run: 'Your running type',
        ride: 'Your riding type',
        studio: 'If you were part of a reformer, you would be',
        gym: 'If you were a piece of the gym, you would be',
        other: 'If you were a piece of kit, you would be',
      },
      kinds: {
        distance: {
          title: 'Long distance',
          line: (average) =>
            `${average} on an average run. You settle in and the rest looks after itself.`,
        },
        sprinter: {
          title: 'Sprinter',
          line: () => 'Short and fast. You are home before the kettle boils.',
        },
        cruiser: {
          title: 'Easy cruiser',
          line: (average) =>
            `${average} on an average run, at a pace where you can still tell a story.`,
        },
        climber: {
          title: 'Climber',
          line: () => 'Flat roads bore you. You look for the hill on the map first.',
        },
        longHauler: {
          title: 'Long hauler',
          line: (average) =>
            `${average} on an average ride. The coffee stop is part of the training.`,
        },
        spinner: {
          title: 'Smooth spinner',
          line: () => 'Light legs and a steady rhythm. You could do this all day.',
        },
        redSpring: {
          title: 'Red spring',
          line: () => 'The strong one. Everybody feels it when you join in.',
        },
        carriage: {
          title: 'The carriage',
          line: () => 'Always gliding, always in control, and you come back every time.',
        },
        footbar: {
          title: 'The footbar',
          line: () => 'The steady thing everyone pushes off from.',
        },
        paceClock: {
          title: 'Pace clock',
          line: () => 'You keep perfect time and never make a fuss about it.',
        },
        summitFlag: {
          title: 'Summit flag',
          line: () => 'Planted at the top, looking pleased with the view.',
        },
        topStep: {
          title: 'The top step',
          line: () => 'Always one more to go, and you always take it.',
        },
        heavyBag: {
          title: 'The heavy bag',
          line: () => 'Takes everything thrown at it and swings right back.',
        },
        matchBall: {
          title: 'The match ball',
          line: () => 'Quick, bouncy and always back in play.',
        },
        yogaBlock: {
          title: 'The cork block',
          line: () => 'Quiet support. Everything feels closer when you are around.',
        },
        foamRoller: {
          title: 'The foam roller',
          line: () => 'People make faces when they see you and thank you afterwards.',
        },
        latBar: {
          title: 'The lat pulldown bar',
          line: () => 'Wide, a bit bent at the ends, and everyone wants a turn.',
        },
        cableRope: {
          title: 'The cable rope',
          line: () => 'Two ends, no nonsense. You always finish by pulling them apart.',
        },
        smithHook: {
          title: 'The Smith hook',
          line: () => 'One small turn of the wrist and everything is safe.',
        },
        hipPad: {
          title: 'The hip thrust pad',
          line: () => 'The soft part of a very serious lift.',
        },
        abductor: {
          title: 'The knee pads',
          line: () => 'On the abductor. You open up and everyone else holds their breath.',
        },
        legPress: {
          title: 'The leg press sled',
          line: () => 'You move heavy things uphill and make it look relaxing.',
        },
        ezBar: {
          title: 'The EZ bar',
          line: () => 'A little bent in all the right places. Kind to the wrists.',
        },
        bench: {
          title: 'The good bench',
          line: () => 'The one without the wobble. People walk past three others for you.',
        },
        tinyPlate: {
          title: 'The tiny plate',
          line: () => 'Small, easy to lose, and behind every single personal best.',
        },
        pin: {
          title: 'The pin',
          line: () => 'Small move, big difference. Nothing goes up without you.',
        },
        collar: {
          title: 'The collar',
          line: () => 'You hold the heavy stuff together and people sleep better for it.',
        },
        heavyPair: {
          title: 'The heavy pair',
          line: () => 'Always in use, always asked for.',
        },
        ball: {
          title: 'The big ball',
          line: () => 'Looks playful. Has humbled stronger people than you would think.',
        },
        chalk: {
          title: 'The chalk',
          line: () => 'You show up, the grip gets better, and you leave a mark.',
        },
      },
    },
    exercise: {
      name: 'You as an exercise',
      lead: 'If you were an exercise, you would be',
      exercises: {
        longRun: {
          title: 'The Sunday long run',
          line: 'Patient, a little stubborn, and happiest once the first half hour is over.',
        },
        intervals: {
          title: 'Track intervals',
          line: 'Short, sharp and already thinking about the next one.',
        },
        hillClimb: { title: 'The hill climb', line: 'You see a slope and quietly change gear.' },
        tumbleTurn: {
          title: 'The tumble turn',
          line: 'You reach the wall, flip, and carry on like nothing happened.',
        },
        lastFloor: {
          title: 'The last floor',
          line: 'Everyone wants to stop here. You press the button for one more.',
        },
        hundred: {
          title: 'The Hundred',
          line: 'Looks calm from the outside. Anyone who has tried it knows better.',
        },
        downwardDog: {
          title: 'Downward dog',
          line: 'Hips high, shoulders calm. The world looks better upside down.',
        },
        farmersCarry: {
          title: 'Farmer\u2019s carry',
          line: 'You pick up whatever the day hands you and keep walking.',
        },
        getUp: {
          title: 'Turkish get-up',
          line: 'A bit of everything, held together by good control.',
        },
        deadlift: { title: 'The deadlift', line: 'Few words, few reps, a lot of weight.' },
        hipThrust: {
          title: 'The hip thrust',
          line: 'You built something on purpose and it shows in every set.',
        },
        squat: {
          title: 'The squat',
          line: 'The one everyone respects and you simply keep doing.',
        },
        pullUp: {
          title: 'The pull-up',
          line: 'You pull your own weight, and the group\u2019s when needed.',
        },
        benchPress: {
          title: 'The bench press',
          line: 'A classic. People ask about you first.',
        },
        overheadPress: { title: 'Overhead press', line: 'Straight up, no detours.' },
        bicepCurl: {
          title: 'The bicep curl',
          line: 'You enjoy yourself and you see no reason to apologise for it.',
        },
        plank: { title: 'The plank', line: 'Everything else holds together because you do.' },
      },
    },
    animal: {
      name: 'Spirit animal',
      lead: 'Your gym spirit animal',
      animals: {
        goat: {
          title: 'Mountain goat',
          line: ({ stairHours }) =>
            stairHours
              ? `${stairHours} hours of going up. Others see stairs, you see a snack.`
              : 'You keep going up. Others see a hill, you see a snack.',
        },
        hare: {
          title: 'Hare',
          line: ({ runDistance }) =>
            `${runDistance} on foot. You were built to be somewhere else already.`,
        },
        flamingo: {
          title: 'Flamingo',
          line: () =>
            'Balance, control and excellent posture. You make hard things look like standing still.',
        },
        octopus: {
          title: 'Octopus',
          line: ({ exerciseCount }) =>
            exerciseCount > 40
              ? `${exerciseCount} different exercises. Eight arms would honestly help.`
              : 'You do a bit of everything and somehow never drop anything.',
        },
        goose: {
          title: 'Wild goose',
          line: ({ rideDistance }) =>
            `${rideDistance} on the bike. Long distances, good company, strong opinions.`,
        },
        frog: {
          title: 'Frog',
          line: ({ lowerBodyPercent }) =>
            `${lowerBodyPercent}% of your sets were for legs and glutes. You are ready to leap.`,
        },
        gorilla: {
          title: 'Gorilla',
          line: ({ upperBodyPercent }) =>
            `${upperBodyPercent}% of your sets were for the upper body. Calm face, serious pull.`,
        },
        bear: { title: 'Bear', line: () => 'Heavy sets, long rests. Nobody hurries a bear.' },
        rooster: {
          title: 'Rooster',
          line: () => 'You train before most alarms go off, and you might mention it.',
        },
        owl: {
          title: 'Night owl',
          line: () => 'You do your best work after dark, when the gym goes quiet.',
        },
        tortoise: {
          title: 'Tortoise',
          line: ({ weekPercent, perWeek }) =>
            weekPercent
              ? `You trained in ${weekPercent}% of the weeks. Slow and steady has excellent results.`
              : `About ${perWeek} visits a week. Slow and steady has excellent results.`,
        },
        cat: {
          title: 'Cat',
          line: () =>
            'You show up when you feel like it, do it well, and leave without explaining.',
        },
        axolotl: {
          title: 'Axolotl',
          line: () => 'Most at home in the water, smiling the whole way.',
        },
      },
    },
    pass: {
      name: 'Training pass',
      title: 'Training pass',
      rows: {
        workouts: 'Workouts',
        time: 'Time',
        volume: 'Lifted',
        distance: 'Distance',
        streak: 'Best streak',
        weekday: 'Favourite day',
        perWeek: 'Per week',
        exercises: 'Exercises',
        month: 'Busiest month',
      },
      isBasically: 'Is basically',
      barcode: 'Barcode made from your own workouts',
      streak: {
        days: (count) => `${count} ${plural(count, 'day', 'days')}`,
        weeks: (count) => `${count} ${plural(count, 'week', 'weeks')}`,
      },
    },
    overlay: {
      name: 'Photo overlay',
      gymTitle: ({ year, months, isAllTime }) =>
        isAllTime
          ? 'All my time in the gym'
          : `My ${year ?? `last ${monthSpan(months)}`} in the gym`,
      title: ({ year, months, isAllTime }) => {
        if (isAllTime) {
          return 'All my training';
        }
        return year ? `My ${year} in training` : `My last ${monthSpan(months)}`;
      },
      stats: {
        workouts: 'Workouts',
        time: 'Time',
        volume: 'Volume',
        distance: 'Distance',
        climb: 'Climbed',
        exercises: 'Different exercises',
        weekday: 'Favourite day',
        streak: 'Longest streak',
        reps: 'Reps',
        personalBests: 'Personal bests',
        animal: 'Spirit animal',
      },
      gymWeekday: 'Favourite gym day',
    },
  },

  palettes: {
    night: 'Night',
    lime: 'Lime',
    bubblegum: 'Bubblegum',
    plate: 'Red plate',
    violet: 'Violet',
    pool: 'Pool',
    butter: 'Butter',
    chalk: 'Chalk',
  },
  overlayColors: {
    white: 'White',
    black: 'Black',
    lime: 'Lime',
    pink: 'Pink',
    orange: 'Orange',
    yellow: 'Yellow',
    blue: 'Blue',
    violet: 'Violet',
  },
  errors: {
    empty: 'This file has no workouts in it. Check that you exported your workout history.',
    columns: 'Tell us which column is which and we can read this one.',
    dates:
      'The dates in this file are written in a way we don\u2019t know. Pick the date column below, or change the dates to look like 2026-01-31. Setting your app to English and exporting again also helps.',
    measurements: 'This file has body measurements. Go back to your app and export your workouts.',
    zip: 'This zip file won\u2019t open. Try downloading the export again.',
    zipnothing:
      'We found no workout file inside this zip. Unzip it and add the workout file by itself.',
    type: 'This kind of file can\u2019t be read. Look for a CSV, Excel, zip, GPX, TCX, FIT or JSON export, use a screenshot or a screen recording, or tap your days on the calendar.',
    big: 'This file is too large to open here.',
    oldbrowser:
      'Your browser is too old to open zipped exports. Update it, or unzip the file first.',
    notes:
      'We couldn\u2019t find dates in this text. Put one workout per line and start each line with a date.',
    screenshot:
      'We found no dated workouts in this picture. Use the list with your past workouts or visits. Does your app only show a number? Type it in instead.',
    recording:
      'This video won\u2019t play here. Make a new screen recording on your phone and add it straight from your photos.',
    recordingnothing:
      'We found no dates in this recording. Scroll through the list with your past workouts or visits, so that every date comes by.',
    picture:
      'This picture won\u2019t open here. Make a screenshot on your phone or save it as JPG or PNG.',
    reader:
      'The screenshot reader couldn\u2019t start. Check your connection and try again, or update your browser. The calendar always works.',
    hevy: 'Hevy didn\u2019t send your workouts. Connect again, or add your Hevy export here.',
    hevybusy: 'Hevy is busy right now. Connect again in five minutes.',
    hevyempty: 'There are no workouts in this Hevy account yet.',
    failed:
      'This file couldn\u2019t be read. Try exporting it again, or add your days on the calendar.',
  },
  interface: {
    reading: 'Reading',
    readingRecording: 'Reading your recording, keep this page open.',
    recordingName: 'Screen recording',
    hevyAccount: 'Your Hevy account',
    hevyDeclined: 'Hevy is not connected',
    visitsIn: (year) => `Visits in ${year}`,
    typeNumber: 'Type how often you went',
    useNumber: (count, year) => `Use ${count} visits in ${year}`,
    workouts: (count) => `${count} ${plural(count, 'workout', 'workouts')}`,
    range: (from, to) => `${from} to ${to}`,
    remove: (name) => `Remove ${name}`,
    merged: (count) =>
      `${count} ${plural(count, 'workout was', 'workouts were')} in there more than once, so ${plural(count, 'it is', 'they are')} counted once.`,
    skipped: (count) => `${count} ${plural(count, 'row', 'rows')} without a readable date skipped.`,
    weightUnit: 'Weights in this file are in',
    distanceUnit: 'Distances in this file are in',
    noWorkouts: 'No workouts in this period',
    columns: {
      date: 'Date',
      type: 'Activity',
      exercise: 'Exercise',
      workout: 'Workout name',
      duration: 'Duration',
      distance: 'Distance',
      weight: 'Weight',
      reps: 'Reps',
    },
    screenshots: (count) => `${count} screenshots`,
    reviewTitle: (workouts) => `We found ${workouts}. Is this right?`,
    reviewHint: 'Reading pictures can go wrong, so fix or remove what is off.',
    reviewList: 'Look through the list',
    reviewShow: 'Look at the picture',
    reviewShowRecording: 'Look at the recording',
    reviewPicture: (number) => `Screenshot ${number}`,
    reviewDate: 'Date',
    reviewActivity: 'Activity',
    reviewMinutes: 'Minutes',
    reviewDistance: (unit) => `Distance (${unit})`,
    reviewSets: (count) => `${count} ${plural(count, 'set', 'sets')} read as well`,
    reviewRemove: (name) => `Remove ${name || 'this workout'}`,
    reviewAdd: 'Add a workout',
    reviewAccept: 'Looks good, add them',
    reviewAgain: 'Change these workouts',
    openCalendar: 'Open the calendar',
    defaultActivity: 'Gym',
    missingColumn: 'Not in this file',
    readFile: 'Read this file',
    marked: (workouts) => `${workouts} marked`,
    position: (current, total) => `${current} of ${total}`,
    pause: 'Pause',
    play: 'Play',
    saved: 'Saved',
    linkCopied: 'Link copied',
    saveFailed: 'Saving didn\u2019t work. Please try again.',
    saveOrShare: 'Save or share',
    saveAllAsZip: 'Save all as zip',
    saveAllToPhotos: 'Save all pictures',
    saveReady: (count) => `Ready, save ${count} pictures`,
    making: 'Making your pictures',
    recording: 'Recording, keep this tab open',
  },
};
