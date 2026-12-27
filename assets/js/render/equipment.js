/**
 * @file Gym equipment and scenery, about 800 units wide around the origin.
 *
 * All shapes use round caps, round corners and flat colour.
 */
import { FULL_TURN } from './motion.js';
import { CREAM, INK, readableOn } from './palettes.js';

const STAIRS_FRAME =
  'M-400 -330 H360 Q400 -330 400 -290 V290 Q400 330 360 330 H-360 Q-400 330 -400 290 Z';
const ROLLER_BODY = 'M-250 -150 H230 V150 H-250 C-350 150 -350 -150 -250 -150 Z';
const EZ_BAR_PATH = 'M-410 0 H-200 L-130 -70 L-60 40 H60 L130 -70 L200 0 H410';
const CORK_SPECKLES = [
  [-220, 110],
  [-120, 200],
  [-40, 100],
  [60, 190],
  [150, 110],
  [190, 220],
];
const ROAD_PATH = 'M-320 330 C-320 90 330 170 250 -40 C200 -190 -190 -90 -120 -320';
const SPRING_COLORS = ['#F0352B', '#F0352B', '#2B5BFF', '#FFC21A'];

/**
 * @typedef {import('./painter.js').Painter} Painter
 * @typedef {import('./palettes.js').Palette} Palette
 */

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
export function drawDumbbell(painter, colors) {
  painter.capsule(-90, 0, 90, 0, 34, colors.text);
  painter.mirrored(() => {
    painter.roundRect(74, -92, 62, 184, 28, colors.tertiary);
    painter.roundRect(142, -66, 48, 132, 22, colors.secondary);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawKettlebell(painter, colors) {
  painter.stroke('M-72 -20 C-116 -170 116 -170 72 -20', colors.text, 38);
  painter.roundRect(-76, 130, 152, 42, 21, colors.tertiary);
  painter.circle(0, 50, 120, colors.tertiary);
  painter.circle(0, 50, 54, CREAM);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawBarbell(painter, colors) {
  painter.capsule(-410, 0, 410, 0, 24, colors.text);
  painter.mirrored(() => {
    painter.roundRect(196, -190, 68, 380, 32, colors.primary);
    painter.roundRect(276, -150, 56, 300, 26, colors.secondary);
    painter.roundRect(344, -90, 40, 180, 20, colors.tertiary);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawPullUp(painter, colors) {
  const pull = Math.sin(painter.time * 2) * 30;
  painter.capsule(-330, -260, 330, -260, 34, colors.text);
  painter.mirrored(() => {
    painter.capsule(330, -260, 330, 300, 34, colors.tertiary);
    painter.stroke(`M110 -262 L124 ${-60 + pull} L70 ${66 + pull}`, colors.primary, 62);
    painter.circle(110, -262, 46, colors.primary);
  });
  painter.roundRect(-112, 24 + pull, 224, 236, 84, colors.secondary);
  painter.circle(0, -72 + pull, 88, colors.primary);
  painter.clipped(circlePath(0, -72 + pull, 88), () =>
    painter.capsule(-120, -102 + pull, 120, -102 + pull, 32, colors.secondary),
  );
}

/**
 * Returns the outline of a circle.
 * @param {number} x Centre.
 * @param {number} y Centre.
 * @param {number} radius Radius.
 * @returns {string} Path data.
 */
function circlePath(x, y, radius) {
  const diameter = radius * 2;
  return `M${x - radius} ${y} a${radius} ${radius} 0 1 1 ${diameter} 0
    a${radius} ${radius} 0 1 1 ${-diameter} 0 Z`;
}

/**
 * Draws a head with a fitted headband.
 * @param {Painter} painter Painter.
 * @param {number} x Centre.
 * @param {number} y Centre.
 * @param {number} radius Radius.
 * @param {string} skin Head colour.
 * @param {string} band Headband colour.
 * @param {number} [tilt] Rotation in radians.
 */
function drawAthleteHead(painter, x, y, radius, skin, band, tilt = 0) {
  painter.circle(x, y, radius, skin);
  painter.clipped(circlePath(x, y, radius), () =>
    painter.group({ x, y, rotation: tilt }, () =>
      painter.capsule(-radius * 2, -radius * 0.36, radius * 2, -radius * 0.36, radius * 0.4, band),
    ),
  );
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawBenchPress(painter, colors) {
  const lift = Math.max(0, Math.sin(painter.time * 2)) * 70;
  painter.mirrored(() => {
    painter.capsule(150, 210, 190, 330, 36, colors.text);
    painter.stroke(`M96 96 Q200 60 150 ${-110 - lift}`, colors.primary, 60);
  });
  painter.roundRect(-210, 150, 420, 80, 40, colors.secondary);
  painter.ellipse(0, 130, 150, 62, colors.tertiary);
  drawAthleteHead(painter, 0, 74, 74, colors.primary, colors.secondary, 0);
  const barbell = { ...colors, primary: colors.tertiary, tertiary: colors.secondary };
  painter.group({ y: -140 - lift, scale: 0.86 }, () => drawBarbell(painter, barbell));
  painter.mirrored(() => painter.circle(150, -140 - lift, 38, colors.primary));
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawMat(painter, colors) {
  painter.roundRect(-390, 130, 780, 56, 28, colors.secondary);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawMatCorner(painter, colors) {
  const bounce = Math.abs(Math.sin(painter.time * 2)) * 18;
  painter.group({ y: 60 }, () => {
    drawMat(painter, colors);
    painter.circle(320, 96, 96, colors.secondary);
    painter.ring(320, 96, 56, 18, colors.text);
    painter.ring(320, 96, 20, 16, colors.text);
  });
  painter.circle(-130, -20 - bounce, 196, colors.primary);
  painter.clipped(circlePath(-130, -20 - bounce, 196), () => {
    for (const y of [-120, -20, 80]) {
      painter.stroke(`M-350 ${y - bounce} q220 80 440 0`, colors.detail, 14);
    }
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawPlank(painter, colors) {
  const tremble = Math.sin(painter.time * 9) * 3;
  drawMat(painter, colors);
  painter.stroke(`M-346 96 L-300 ${64 + tremble} L120 ${tremble}`, colors.primary, 78);
  painter.stroke(`M116 ${6 + tremble} L122 98 L222 98`, colors.primary, 54);
  drawAthleteHead(painter, 222, -44 + tremble, 70, colors.primary, colors.tertiary, 0.15);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawHundred(painter, colors) {
  const pump = Math.sin(painter.time * 11) * 14;
  drawMat(painter, colors);
  painter.stroke('M-190 -30 C-120 80 0 100 60 60', colors.primary, 100);
  painter.capsule(56, 50, 300, -190, 76, colors.primary);
  drawAthleteHead(painter, -232, -92, 74, colors.primary, colors.tertiary, -0.5);
  painter.capsule(-150, 0, 120, -20 + pump, 42, colors.tertiary);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawDownwardDog(painter, colors) {
  const breath = Math.sin(painter.time * 1.6) * 10;
  painter.group({ y: 90 }, () => drawMat(painter, colors));
  painter.stroke(`M270 206 L30 ${-196 + breath}`, colors.tertiary, 82);
  painter.capsule(262, 200, 312, 200, 52, colors.primary);
  painter.stroke(`M30 ${-196 + breath} L-150 70`, colors.secondary, 104);
  painter.stroke('M-150 70 L-282 204', colors.primary, 54);
  drawAthleteHead(painter, -92, 128, 66, colors.primary, colors.tertiary, 2.6);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawStairs(painter, colors) {
  const climb = (painter.time * 0.5) % 1;
  painter.clipped(STAIRS_FRAME, () => {
    for (let index = 8; index >= -1; index--) {
      const color = index % 2 ? colors.primary : colors.secondary;
      const left = -400 + (index - climb) * 116;
      const top = 230 - (index - climb) * 84;
      painter.roundRect(left, top, 1200, 900, 26, index < 0 ? colors.secondary : color);
    }
  });
  painter.capsule(-330, 120, 250, -300, 30, colors.text);
  painter.capsule(-330, 120, -330, 250, 30, colors.text);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawBicycle(painter, colors) {
  for (const x of [-250, 250]) {
    painter.ring(x, 80, 168, 28, colors.text);
    for (let spoke = 0; spoke < 6; spoke++) {
      const angle = painter.time * 1.6 + (spoke * FULL_TURN) / 6;
      const [stepX, stepY] = [Math.cos(angle) * 148, Math.sin(angle) * 148];
      painter.capsule(x, 80, x + stepX, 80 + stepY, 7, colors.secondary);
    }
    painter.circle(x, 80, 26, colors.primary);
  }
  painter.stroke(
    `M-250 80 L-120 -130 L140 -130 L20 80 Z M-120 -130 L20 80 M140 -130 L250 80
     M140 -130 L120 -210 L200 -220 M-120 -130 L-140 -190`,
    colors.primary,
    30,
  );
  painter.capsule(-190, -196, -96, -196, 38, colors.tertiary);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawWaves(painter, colors) {
  const { primary, secondary, tertiary, text } = colors;
  [secondary, primary, text, tertiary, secondary].forEach((color, row) => {
    const y = -190 + row * 105;
    let path = `M-400 ${y + Math.sin(-400 / 74 + painter.time * 2 + row) * 28}`;
    for (let x = -380; x <= 400; x += 20) {
      path += ` L${x} ${y + Math.sin(x / 74 + painter.time * 2 + row) * 28}`;
    }
    painter.stroke(path, color, 50);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawRoad(painter, colors) {
  const { context } = painter;
  painter.stroke(ROAD_PATH, colors.text, 134);
  context.save();
  context.setLineDash([36, 50]);
  context.lineDashOffset = painter.time * 60;
  painter.stroke(ROAD_PATH, colors.primary, 14);
  context.restore();
  painter.circle(-120, -320, 62, colors.tertiary);
  painter.circle(-120, -320, 26, colors.background);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawCableStation(painter, colors) {
  const pull = Math.max(0, Math.sin(painter.time * 2)) * 80;
  painter.capsule(-250, 340, 270, 340, 46, colors.text);
  painter.capsule(-250, 330, -250, -330, 46, colors.secondary);
  painter.capsule(-250, -330, 130, -330, 46, colors.secondary);
  for (let index = 0; index < 7; index++) {
    const isLifted = index > 2;
    const y = 262 - index * 58 - (isLifted ? pull : 0);
    painter.roundRect(-340, y, 180, 46, 18, isLifted ? colors.primary : colors.tertiary);
  }
  painter.capsule(130, -300, 130, -150 + pull, 14, colors.text);
  painter.circle(130, -316, 48, colors.tertiary);
  painter.circle(130, -316, 16, colors.text);
  painter.stroke(
    `M-70 ${-80 + pull} L0 ${-140 + pull} H260 L330 ${-80 + pull}`,
    colors.primary,
    40,
  );
  painter.capsule(130, 200, 130, 330, 36, colors.text);
  painter.roundRect(10, 150, 240, 76, 38, colors.primary);
}

/**
 * Draws a runner whose limbs swing on opposite phases.
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 * @param {{speed?: number}} [options] Relative speed.
 */
function drawRunner(painter, colors, { speed = 1 } = {}) {
  const stride = painter.time * 7 * speed;
  for (let index = 0; index < 4; index++) {
    const drift = ((index * 173 - painter.time * 520 * speed) % 260) + 260;
    const x = -430 + (drift % 260) * 0.5;
    const y = -190 + index * 120;
    painter.capsule(x, y, x + 90 + 60 * speed, y, 18, colors.secondary);
  }
  const drawLeg = (phase, color) => {
    const thigh = Math.sin(phase) * 0.95;
    const shin = thigh - Math.max(0, -Math.cos(phase)) * 1.5 - 0.18;
    const knee = [-6 + Math.sin(thigh) * 150, 40 + Math.cos(thigh) * 150];
    const ankle = [knee[0] + Math.sin(shin) * 150, knee[1] + Math.cos(shin) * 150];
    painter.stroke(`M-6 40 L${knee.join(' ')} L${ankle.join(' ')}`, color, 64);
    painter.group({ x: ankle[0], y: ankle[1], rotation: -shin * 0.8 }, () =>
      painter.capsule(-6, 10, 62, 14, 54, colors.text),
    );
  };
  const drawArm = (phase, color) => {
    const swing = Math.sin(phase) * 0.9;
    const elbow = [16 + Math.sin(swing) * 100, -150 + Math.cos(swing) * 100];
    const hand = [elbow[0] + Math.cos(swing) * 92, elbow[1] - Math.sin(swing) * 92 - 26];
    painter.stroke(`M16 -150 L${elbow.join(' ')} L${hand.join(' ')}`, color, 48);
  };
  const lean = 0.1 + 0.12 * (speed - 1);
  painter.group({ x: 20, y: Math.abs(Math.sin(stride)) * -22, rotation: lean }, () => {
    drawArm(stride, colors.secondary);
    drawLeg(stride + Math.PI, colors.secondary);
    painter.capsule(0, 30, 14, -140, 112, colors.tertiary);
    painter.capsule(-4, 44, -2, 26, 106, colors.text);
    drawLeg(stride, colors.primary);
    drawArm(stride + Math.PI, colors.primary);
    drawAthleteHead(painter, 44, -270, 76, colors.primary, colors.tertiary, 0.1);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 * @param {{tilt?: number}} [options] Slope of the road in radians.
 */
function drawRider(painter, colors, { tilt = 0 } = {}) {
  painter.group({ y: 120, scale: 0.95, rotation: tilt }, () => {
    drawBicycle(painter, colors);
    const crank = painter.time * 3.4;
    const foot = [20 + Math.cos(crank) * 58, 80 + Math.sin(crank) * 58];
    const knee = [(foot[0] - 120) / 2 + 74, (foot[1] - 210) / 2 - 40];
    const leg = `M-120 -210 L${knee.join(' ')} L${foot.join(' ')} l40 6`;
    painter.stroke(leg, colors.text, 52);
    painter.stroke('M-120 -210 L52 -372', colors.tertiary, 108);
    painter.stroke('M52 -372 L104 -270 L190 -226', colors.text, 44);
    painter.circle(122, -444, 68, colors.text);
    painter.fill('M48 -458 C54 -548 198 -548 204 -454 Z', colors.tertiary, 20);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 * @param {{highlight?: string}} [options] Part to emphasise.
 */
function drawReformer(painter, colors, { highlight = '' } = {}) {
  const glide = Math.sin(painter.time * 1.7);
  const x = 40 + glide * 110;
  painter.capsule(-376, 230, -376, 306, 36, colors.text);
  painter.capsule(386, 230, 386, 306, 36, colors.text);
  painter.roundRect(-440, 188, 880, 46, 23, colors.text);
  SPRING_COLORS.forEach((color, row) => {
    const y = 92 + row * 27;
    const coils = Array.from({ length: 11 }, (_, coil) => {
      const coilX = -396 + ((x + 226) * (coil + 0.5)) / 11;
      return `L${coilX} ${y + (coil % 2 ? 10 : -10)}`;
    });
    const isHighlighted = highlight === 'redSpring' && row < 2;
    painter.stroke(`M-396 ${y} ${coils.join(' ')} L${x - 170} ${y}`, color, isHighlighted ? 17 : 9);
  });
  const isCarriage = highlight === 'carriage';
  const isFootbar = highlight === 'footbar';
  painter.roundRect(x - 170, 94, 400, 82, 30, isCarriage ? colors.primary : colors.secondary);
  painter.roundRect(x + 160, 20, 46, 100, 23, colors.tertiary);
  painter.stroke(
    'M-400 190 L-436 -40 L-336 -40',
    isFootbar ? colors.primary : colors.text,
    isFootbar ? 42 : 28,
  );
  const knee = [(x - 90 - 340) / 2 - 10, -20 - (110 - glide * 90) * 0.9];
  painter.capsule(x + 90, 40, x - 90, 50, 92, colors.detail);
  painter.stroke(`M${x - 90} 50 L${knee.join(' ')} L-346 -72`, colors.detail, 60);
  painter.capsule(x + 70, 20, x + 10, -120, 42, colors.detail);
  drawAthleteHead(painter, x + 180, 4, 64, colors.detail, colors.tertiary, Math.PI / 2);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawWeightStack(painter, colors) {
  const lift = Math.max(0, Math.sin(painter.time * 1.8)) * 60;
  painter.capsule(-120, -390, -120, 330, 24, colors.text);
  painter.capsule(120, -390, 120, 330, 24, colors.text);
  for (let index = 0; index < 7; index++) {
    const y = -270 + index * 88 - (index < 3 ? lift : 0);
    const color = index < 2 ? colors.secondary : colors.tertiary;
    painter.roundRect(-250, y, 500, 76, 26, index === 2 ? colors.primary : color);
    painter.circle(0, y + 38, 15, colors.background);
  }
  painter.capsule(0, -56 - lift, 330, -56 - lift, 28, colors.text);
  painter.circle(350, -56 - lift, 62, colors.secondary);
  painter.circle(350, -56 - lift, 24, colors.text);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawCollar(painter, colors) {
  const slide = Math.max(0, Math.sin(painter.time * 1.6)) * 60;
  painter.capsule(-400, 0, 400, 0, 52, colors.text);
  painter.roundRect(-330, -320, 114, 640, 54, colors.secondary);
  painter.roundRect(-204, -260, 92, 520, 44, colors.tertiary);
  painter.group({ x: 60 + slide }, () => {
    painter.stroke('M-60 -100 L-20 -240 L36 -240', colors.primary, 48);
    painter.roundRect(-126, -112, 162, 224, 52, colors.primary);
    painter.roundRect(-94, -40, 98, 80, 30, colors.background);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawHeavyPair(painter, colors) {
  for (const [x, y, rotation, phase] of [
    [-10, -160, -0.1, 0],
    [10, 160, 0.06, 1.6],
  ]) {
    const hop = Math.max(0, Math.sin(painter.time * 2 + phase)) * -26;
    painter.group({ x, y: y + hop, scale: 1.55, rotation }, () => drawDumbbell(painter, colors));
  }
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawBall(painter, colors) {
  const height = Math.abs(Math.sin(painter.time * 2.4));
  const squash = height < 0.2 ? 1 - (0.2 - height) * 0.5 : 1;
  painter.ellipse(0, 330, 230 - height * 80, 20, `${INK}33`);
  painter.group({ y: 310 - height * 190, scaleX: 2 - squash, scaleY: squash }, () => {
    painter.circle(0, -290, 290, colors.primary);
    painter.clipped(circlePath(0, -290, 290), () => {
      for (const y of [-420, -290, -160]) {
        painter.stroke(`M-320 ${y} q320 120 640 0`, colors.secondary, 24);
      }
    });
    painter.ellipse(-120, -450, 60, 32, colors.detail, -0.6);
  });
}

/**
 * @param {Painter} painter Painter.
 */
function drawChalk(painter) {
  const { context } = painter;
  context.save();
  for (let index = 0; index < 10; index++) {
    const life = (painter.time * 0.45 + index / 10) % 1;
    const radius = 22 + (index % 4) * 12 + life * 28;
    context.globalAlpha = 1 - life;
    painter.circle(Math.sin(index * 2.3) * 220, -80 - life * 300, radius, '#FFFFFF');
  }
  context.restore();
  painter.roundRect(-230, -70, 460, 350, 70, '#E5DDF0');
  painter.roundRect(-230, -70, 460, 270, 70, '#FFFFFF');
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawPaceClock(painter, colors) {
  painter.circle(0, 0, 330, colors.text);
  painter.circle(0, 0, 288, CREAM);
  for (let index = 0; index < 12; index++) {
    const angle = (index * FULL_TURN) / 12;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    painter.capsule(x * 238, y * 238, x * 252, y * 252, index % 3 ? 14 : 28, INK);
  }
  ['#FF5A36', '#5A3CF0'].forEach((color, index) => {
    const angle = painter.time * 0.9 + index * Math.PI;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    painter.capsule(0, 0, x * 200, y * 200, 28, color);
  });
  painter.circle(0, 0, 36, INK);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawSummitFlag(painter, colors) {
  const wave = Math.sin(painter.time * 4) * 20;
  painter.capsule(-40, -20, -40, -380, 26, colors.text);
  painter.fill(
    `M-30 -370 C60 ${-410 + wave} 130 ${-330 - wave} 240 ${-364 + wave}
     V${-236 + wave} C130 ${-196 - wave} 60 ${-280 + wave} -30 -240 Z`,
    colors.primary,
    26,
  );
  painter.fill('M-380 310 L-60 -30 Q-40 -50 -20 -30 L380 310 Z', colors.secondary, 60);
  painter.fill('M-122 34 L-60 -30 Q-40 -50 -20 -30 L56 34 L14 72 L-32 34 L-78 76 Z', CREAM, 24);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawLatBar(painter, colors) {
  const pull = Math.max(0, Math.sin(painter.time * 1.8)) * 80;
  painter.capsule(0, -420, 0, -70 + pull, 14, colors.text);
  painter.circle(0, -400, 62, colors.tertiary);
  painter.circle(0, -400, 22, colors.background);
  painter.group({ y: pull }, () => {
    painter.fill('M0 -110 L-34 -40 H34 Z', colors.tertiary, 26);
    painter.stroke('M-370 110 L-250 0 H250 L370 110', colors.primary, 48);
    painter.mirrored(() => {
      painter.stroke('M296 42 L370 110', colors.secondary, 74);
      painter.stroke('M316 30 L302 54 M346 58 L332 82 M374 84 L360 108', colors.background, 8);
    });
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawCableRope(painter, colors) {
  const spread = 90 + Math.max(0, Math.sin(painter.time * 2)) * 80;
  painter.capsule(0, -420, 0, -250, 14, colors.text);
  painter.ring(0, -196, 46, 26, colors.tertiary);
  painter.mirrored(() => {
    const path = `M14 -160 C40 -40 ${spread} 20 ${spread + 40} 210`;
    painter.stroke(path, colors.primary, 62);
    painter.context.save();
    painter.context.setLineDash([2, 40]);
    painter.stroke(path, colors.secondary, 30);
    painter.context.restore();
    painter.circle(spread + 48, 250, 74, colors.tertiary);
    painter.capsule(spread + 20, 236, spread + 76, 264, 16, colors.background);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawSmithHook(painter, colors) {
  const turn = Math.max(0, Math.sin(painter.time * 1.5)) * 0.5;
  painter.capsule(-170, -370, -170, 370, 86, colors.tertiary);
  for (const y of [-270, -90, 90, 270]) {
    painter.circle(-170, y, 24, colors.background);
  }
  painter.capsule(-60, 20, 400, 20, 58, colors.text);
  painter.roundRect(170, -180, 70, 400, 34, colors.secondary);
  painter.roundRect(256, -130, 54, 300, 26, colors.primary);
  painter.group({ x: -20, y: 20, rotation: turn }, () => {
    painter.stroke('M0 0 L-60 -120 C-84 -170 -140 -172 -158 -122', colors.primary, 56);
    painter.circle(0, 0, 72, colors.primary);
    painter.circle(0, 0, 28, colors.text);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawHipPad(painter, colors) {
  const lift = Math.max(0, Math.sin(painter.time * 2)) * -50;
  painter.group({ y: lift }, () => {
    painter.capsule(-410, 0, 410, 0, 26, colors.text);
    painter.mirrored(() => {
      painter.roundRect(280, -170, 64, 340, 30, colors.tertiary);
      painter.roundRect(356, -120, 42, 240, 20, colors.secondary);
    });
    painter.roundRect(-210, -84, 420, 168, 84, colors.primary);
    painter.capsule(-140, -30, 90, -30, 18, colors.detail);
    painter.roundRect(-84, 6, 168, 40, 20, colors.secondary);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawAbductor(painter, colors) {
  const open = 60 + Math.max(0, Math.sin(painter.time * 2)) * 90;
  painter.capsule(-300, 340, 300, 340, 46, colors.text);
  painter.capsule(0, 120, 0, 330, 70, colors.text);
  painter.capsule(290, 330, 290, -300, 40, colors.text);
  for (let index = 0; index < 6; index++) {
    painter.roundRect(
      210,
      236 - index * 62,
      160,
      48,
      18,
      index < 3 ? colors.tertiary : colors.primary,
    );
  }
  painter.roundRect(-140, -360, 280, 330, 90, colors.secondary);
  painter.roundRect(-170, 0, 340, 130, 65, colors.secondary);
  painter.mirrored(() => {
    painter.stroke(`M20 210 H${open + 20} V150`, colors.text, 30);
    painter.capsule(open + 20, 30, open + 20, 150, 92, colors.primary);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawLegPress(painter, colors) {
  const push = Math.max(0, Math.sin(painter.time * 1.8)) * 80;
  painter.capsule(-370, 340, 370, 340, 46, colors.text);
  painter.capsule(-40, 320, 330, -210, 40, colors.text);
  painter.capsule(330, -210, 330, 330, 40, colors.text);
  painter.capsule(-250, 260, -250, 330, 46, colors.text);
  painter.stroke('M-350 0 L-250 222 H-90', colors.secondary, 104);
  painter.group({ x: 96, y: 126, rotation: -0.96 }, () =>
    painter.group({ x: push }, () => {
      painter.roundRect(30, -210, 72, 330, 36, colors.primary);
      painter.capsule(90, -50, 260, -50, 60, colors.primary);
      painter.plate(230, -56, 132, colors.tertiary, colors.text);
    }),
  );
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawEzBar(painter, colors) {
  const rotation = Math.sin(painter.time * 1.6) * 0.06;
  painter.group({ rotation }, () => {
    painter.stroke(EZ_BAR_PATH, colors.text, 44);
    painter.mirrored(() => {
      for (let index = 0; index < 4; index++) {
        painter.capsule(
          76 + index * 14,
          2 - index * 21,
          92 + index * 14,
          13 - index * 21,
          9,
          colors.background,
        );
      }
      painter.roundRect(240, -180, 70, 360, 34, colors.primary);
      painter.roundRect(324, -138, 56, 276, 27, colors.tertiary);
    });
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawBench(painter, colors) {
  const tilt = -0.75 + Math.sin(painter.time * 1.2) * 0.08;
  painter.stroke('M-250 330 L-120 130 M250 330 L150 130 M-120 200 H170', colors.text, 40);
  painter.capsule(-310, 340, -190, 340, 44, colors.text);
  painter.capsule(190, 340, 310, 340, 44, colors.text);
  painter.roundRect(-60, 50, 340, 100, 46, colors.secondary);
  painter.capsule(20, 74, 200, 74, 12, colors.detail);
  painter.group({ x: -80, y: 100, rotation: Math.PI - tilt }, () => {
    painter.roundRect(-10, -54, 420, 104, 48, colors.primary);
    painter.capsule(60, -26, 330, -26, 12, colors.detail);
  });
  painter.circle(-70, 104, 38, colors.tertiary);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawTinyPlate(painter, colors) {
  const hop = Math.abs(Math.sin(painter.time * 2.6)) * 60;
  painter.ellipse(0, 300, 190 - hop, 20, `${INK}33`);
  painter.group({ y: 60 - hop, rotation: Math.sin(painter.time * 2.6) * 0.1 }, () => {
    painter.circle(0, 0, 220, colors.primary);
    painter.ring(0, 0, 176, 14, colors.secondary);
    painter.circle(0, 0, 40, colors.background);
    const label = { x: 0, align: 'center', weight: 800, color: readableOn(colors.primary) };
    painter.paragraph('1.25', { ...label, y: -140, size: 96 });
    painter.paragraph('kg', { ...label, y: 64, size: 70 });
  });
  painter.mirrored(() => {
    painter.capsule(270, -210, 330, -270, 22, colors.tertiary);
    painter.capsule(310, -120, 390, -140, 22, colors.secondary);
    painter.capsule(200, -290, 220, -360, 22, colors.secondary);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawFoamRoller(painter, colors) {
  const roll = Math.sin(painter.time * 1.4);
  painter.capsule(-380, 262, 380, 262, 24, colors.text);
  painter.group({ x: roll * 50, y: 90 }, () => {
    painter.fill(ROLLER_BODY, colors.primary);
    painter.clipped(ROLLER_BODY, () => {
      for (let column = 0; column < 6; column++) {
        for (let row = -2; row < 3; row++) {
          const offset = (((roll * 50) % 100) + 100) % 100;
          const y = -80 + row * 100 + offset + (column % 2) * 50;
          painter.roundRect(-262 + column * 84, y, 50, 62, 22, colors.secondary);
        }
      }
    });
    painter.ellipse(230, 0, 82, 150, colors.tertiary);
    painter.ellipse(230, 0, 44, 86, colors.text);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawYogaBlock(painter, colors) {
  const settle = Math.sin(painter.time * 1.2) * 6;
  painter.ellipse(0, 300, 330, 22, `${INK}33`);
  painter.fill('M-300 40 L-190 -90 H330 L250 40 Z', colors.tertiary, 40);
  painter.fill('M250 40 L330 -90 V150 L250 270 Z', colors.secondary, 40);
  painter.fill('M-300 40 H250 V270 H-300 Z', colors.primary, 40);
  for (const [x, y] of CORK_SPECKLES) {
    painter.circle(x, y, 14, colors.secondary);
  }
  painter.group({ y: settle }, () => {
    painter.stroke(
      'M-60 -190 C-240 -330 -60 -430 60 -330 C180 -230 60 -130 -30 -200',
      colors.text,
      40,
    );
    painter.stroke('M-60 -190 L-150 -120', colors.text, 40);
    painter.ring(-46, -196, 40, 20, colors.primary);
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawHeavyBag(painter, colors) {
  const swing = Math.sin(painter.time * 2.2) * 0.12;
  painter.capsule(-200, -410, 200, -410, 40, colors.text);
  painter.group({ y: -400, rotation: swing }, () => {
    painter.stroke('M0 0 V90 M0 90 L-90 180 M0 90 L90 180', colors.text, 18);
    painter.roundRect(-150, 160, 300, 590, 130, colors.primary);
    painter.clipped('M-150 160 H150 V750 H-150 Z', () => {
      painter.roundRect(-150, 300, 300, 90, 0, colors.secondary);
      painter.roundRect(-150, 580, 300, 40, 0, colors.tertiary);
    });
  });
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawMatchBall(painter, colors) {
  const height = Math.abs(Math.sin(painter.time * 3));
  painter.ellipse(0, 320, 200 - height * 90, 20, `${INK}33`);
  painter.group({ y: 90 - height * 180, rotation: painter.time * 1.2 }, () => {
    painter.circle(0, 0, 210, '#CBFF3C');
    painter.clipped(circlePath(0, 0, 210), () => {
      painter.ring(-250, 0, 190, 20, CREAM);
      painter.ring(250, 0, 190, 20, CREAM);
    });
  });
  painter.stroke('M-330 -190 h70 M-380 -90 h100 M-340 10 h60', colors.secondary, 22);
}

/**
 * @param {Painter} painter Painter.
 * @param {Palette} colors Colours.
 */
function drawTopStep(painter, colors) {
  const wave = Math.sin(painter.time * 5) * 12;
  const shades = [colors.tertiary, colors.secondary, colors.primary];
  shades.forEach((color, index) => {
    const x = -380 + index * 230;
    const y = 190 - index * 130;
    painter.roundRect(x, y, 230 * (3 - index) + 70, 330 - y, 40, color);
  });
  painter.capsule(210, -50, 210, -360, 26, colors.text);
  painter.fill(
    `M222 -350 Q290 ${-380 + wave} 370 ${-346 - wave} V${-240 - wave}
     Q290 ${-274 + wave} 222 -244 Z`,
    colors.secondary,
    24,
  );
}

export const EQUIPMENT = {
  abductor: drawAbductor,
  bench: drawBench,
  cableRope: drawCableRope,
  ezBar: drawEzBar,
  foamRoller: drawFoamRoller,
  heavyBag: drawHeavyBag,
  hipPad: drawHipPad,
  latBar: drawLatBar,
  legPress: drawLegPress,
  matchBall: drawMatchBall,
  smithHook: drawSmithHook,
  tinyPlate: drawTinyPlate,
  topStep: drawTopStep,
  yogaBlock: drawYogaBlock,
  ball: drawBall,
  barbell: drawBarbell,
  benchPress: drawBenchPress,
  bicycle: drawBicycle,
  cableStation: drawCableStation,
  chalk: drawChalk,
  collar: drawCollar,
  downwardDog: drawDownwardDog,
  dumbbell: drawDumbbell,
  heavyPair: drawHeavyPair,
  hundred: drawHundred,
  kettlebell: drawKettlebell,
  matCorner: drawMatCorner,
  paceClock: drawPaceClock,
  plank: drawPlank,
  pullUp: drawPullUp,
  reformer: drawReformer,
  rider: drawRider,
  road: drawRoad,
  runner: drawRunner,
  stairs: drawStairs,
  summitFlag: drawSummitFlag,
  waves: drawWaves,
  weightStack: drawWeightStack,
};
