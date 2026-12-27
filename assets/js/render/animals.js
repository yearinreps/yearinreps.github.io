/**
 * @file Thirteen spirit animals, each in a space of about 1000 by 1000 units around the origin.
 *
 * House style: one clear silhouette, big friendly eyes, rosy cheeks, a small smile and a
 * sweatband that is cut to the exact shape of the head. Everybody is drawn from head to toe.
 */
import { drawDumbbell } from './equipment.js';
import { CREAM, INK } from './palettes.js';

const BAR_COLOR = '#1E0B38';
const DRAWING_SIZE = 1000;
const BEAK = '#FFB02E';
const SHADE = `${INK}26`;

/**
 * Draws a pair of trainers.
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {number} gap Distance from the centre to each shoe.
 * @param {string} color Colour of the shoes.
 */
function drawTrainers(painter, gap, color) {
  painter.mirrored(() => {
    painter.fill(`M${gap - 50} 470 V430 Q${gap} 392 ${gap + 40} 432 L${gap + 74} 470 Z`, color, 34);
    painter.capsule(gap - 54, 482, gap + 78, 482, 24, CREAM);
  });
}

/**
 * Draws bird feet.
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {number} x Centre.
 * @param {number} gap Distance from the centre to each foot.
 */
function drawBirdFeet(painter, x, gap) {
  painter.group({ x }, () =>
    painter.mirrored(() =>
      painter.stroke(`M${gap} 430 V478 M${gap - 40} 486 L${gap} 466 L${gap + 40} 486`, BEAK, 26),
    ),
  );
}

/**
 * Draws a complete, softly rounded body with arms and shoes.
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} body Body.
 * @param {number} body.halfWidth Half of the width at the hips.
 * @param {number} body.top Height of the neck.
 * @param {string} body.coat Colour of the coat.
 * @param {string} [body.belly] Colour of the belly, none by default.
 * @param {string} [body.shoes] Colour of the shoes, none by default.
 * @param {boolean} [body.hasArms] Whether to draw relaxed arms.
 */
function drawBody(painter, { halfWidth, top, coat, belly, shoes, hasArms = true }) {
  const neck = halfWidth * 0.45;
  const swing = Math.sin(painter.time * 2) * 8;
  if (hasArms) {
    painter.mirrored((side) => {
      const handX = halfWidth + 34 + swing * side;
      const path = `M${halfWidth - 60} ${top + 90} Q${halfWidth + 40} ${top + 110} ${handX} ${top + 200}`;
      painter.stroke(path, coat, 62);
    });
  }
  painter.fill(
    `M0 ${top} C${neck} ${top} ${halfWidth} ${top + 70} ${halfWidth} 350
     C${halfWidth} 430 ${halfWidth * 0.75} 456 0 456 C${-halfWidth * 0.75} 456 ${-halfWidth} 430
     ${-halfWidth} 350 C${-halfWidth} ${top + 70} ${-neck} ${top} 0 ${top} Z`,
    coat,
  );
  if (belly) {
    painter.ellipse(0, 370, halfWidth * 0.52, 78, belly);
  }
  if (shoes) {
    drawTrainers(painter, halfWidth * 0.46, shoes);
  }
}

/**
 * Draws a head with a sweatband that follows its outline.
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {string} outline Head outline as path data.
 * @param {string} headColor Head colour.
 * @param {object} band Sweatband.
 * @param {number} band.y Height of its centre line.
 * @param {number} band.width Thickness.
 * @param {number} [band.x] Horizontal centre.
 * @param {number} [band.arch] How far the middle rises above the ends.
 * @param {string} band.color Colour.
 */
function drawHead(painter, outline, headColor, { x = 0, y, width, arch = 40, color }) {
  painter.fill(outline, headColor);
  painter.clipped(outline, () => {
    const path = `M${x - 420} ${y + arch * 2} Q${x} ${y - arch * 2} ${x + 420} ${y + arch * 2}`;
    painter.stroke(path, color, width);
    painter.stroke(path, CREAM, width * 0.24);
  });
}

/**
 * Draws rosy cheeks.
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {number} y Height.
 * @param {number} gap Distance from the centre.
 * @param {string} color Colour.
 */
function drawCheeks(painter, y, gap, color) {
  painter.ellipse(-gap, y, 40, 26, color);
  painter.ellipse(gap, y, 40, 26, color);
}

/**
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawGoat(painter, { coat, accent, band }) {
  drawBody(painter, { halfWidth: 176, top: 200, coat, belly: CREAM, shoes: band });
  painter.group({ y: Math.sin(painter.time * 2) * 6 - 40 }, () => {
    painter.mirrored(() => {
      painter.stroke('M84 -230 C104 -350 200 -410 296 -372', band, 76);
      painter.ellipse(240, -84, 100, 46, coat, 0.35);
      painter.ellipse(250, -80, 56, 22, accent, 0.35);
    });
    painter.fill('M-40 240 C-36 300 -16 330 0 330 C16 330 36 300 40 240 Z', accent, 20);
    const head = `M-204 -100 C-204 -270 -110 -316 0 -316 C110 -316 204 -270 204 -100
      C204 100 126 264 0 264 C-126 264 -204 100 -204 -100 Z`;
    drawHead(painter, head, coat, { y: -186, width: 70, color: accent });
    painter.ellipse(0, 152, 112, 90, CREAM);
    painter.smile(0, 146, 32);
    painter.eyes(0, -22, 98);
  });
}

/**
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawHare(painter, { coat, accent, band }) {
  const twitch = Math.sin(painter.time * 2.4) * 0.04;
  drawBody(painter, { halfWidth: 168, top: 210, coat, belly: CREAM, shoes: band });
  painter.mirrored((side) => {
    painter.group({ x: 90, y: -130, rotation: 0.14 - twitch * side }, () => {
      painter.ellipse(0, -160, 70, 210, coat);
      painter.ellipse(0, -150, 30, 142, accent);
    });
  });
  const head = `M-246 50 C-246 -110 -140 -196 0 -196 C140 -196 246 -110 246 50
    C246 196 140 270 0 270 C-140 270 -246 196 -246 50 Z`;
  drawHead(painter, head, coat, { y: -86, width: 70, color: band });
  painter.eyes(0, 44, 106);
  painter.ellipse(0, 110, 22, 16, INK);
  painter.smile(0, 142, 30);
  drawCheeks(painter, 126, 164, accent);
}

/**
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawFlamingo(painter, { coat, accent, band }) {
  painter.group({ y: 470, rotation: Math.sin(painter.time * 1.6) * 0.018 }, () => {
    painter.stroke('M40 -290 V-6 H92', band, 26);
    painter.stroke('M96 -290 L180 -184 L52 -146', band, 26);
    painter.stroke(
      'M-90 -410 C-290 -480 -290 -660 -170 -710 C-54 -754 -40 -830 -96 -856',
      coat,
      84,
    );
    painter.fill(
      `M-150 -450 C-110 -580 130 -600 230 -520 C290 -480 340 -480 384 -498
       C384 -360 260 -250 90 -250 C-60 -250 -170 -330 -150 -450 Z`,
      coat,
      24,
    );
    painter.fill('M70 -440 C140 -490 230 -470 276 -416 C216 -350 120 -350 70 -440 Z', accent, 22);
    painter.fill(
      'M-190 -892 C-296 -900 -326 -830 -304 -766 C-276 -790 -240 -800 -186 -806 Z',
      CREAM,
      16,
    );
    painter.fill(
      'M-318 -814 C-322 -790 -316 -774 -304 -766 C-292 -778 -278 -786 -262 -792 Z',
      INK,
      14,
    );
    const head = 'M-228 -852 a102 102 0 1 1 204 0 a102 102 0 1 1 -204 0 Z';
    drawHead(painter, head, coat, { x: -126, y: -908, width: 44, arch: 22, color: band });
    painter.eyes(-146, -846, 0, 0.8);
  });
}

/**
 * Two raised arms and six lower ones: eight in total.
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawOctopus(painter, { coat, accent, band }) {
  const wave = (index) => Math.sin(painter.time * 1.7 + index * 0.9) * 14;
  const liftY = -20 + wave(6);
  painter.stroke(`M-170 150 C-310 220 -430 130 -412 ${liftY - 34}`, coat, 86);
  painter.stroke(`M170 150 C310 220 420 130 398 ${-20 + wave(7)}`, coat, 86);
  [-250, -150, -50, 50, 150, 250].forEach((x, index) => {
    const bend = wave(index);
    const footX = x * 1.18 + bend;
    const footY = 400 - Math.abs(x) * 0.34;
    painter.stroke(`M${x * 0.7} 140 C${x * 0.74} 270 ${footX} 280 ${footX} ${footY}`, coat, 80);
  });
  const head = `M-270 80 C-310 -230 -196 -400 0 -400 C196 -400 310 -230 270 80
    C256 220 -256 220 -270 80 Z`;
  drawHead(painter, head, coat, { y: -170, width: 80, arch: 46, color: band });
  painter.eyes(0, 4, 112, 1.12);
  painter.smile(0, 74, 36);
  drawCheeks(painter, 78, 188, accent);
  painter.group({ x: -412, y: liftY - 40, scale: 0.48, rotation: -0.12 }, () =>
    drawDumbbell(painter, { text: BAR_COLOR, secondary: band, tertiary: accent }),
  );
  painter.circle(-412, liftY - 34, 40, coat);
}

/**
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawGoose(painter, { coat, accent, band }) {
  const nod = Math.sin(painter.time * 2) * 8;
  drawBirdFeet(painter, 60, 74);
  painter.fill(
    `M-230 330 C-230 220 -60 186 110 206 C250 222 330 240 396 190
     C440 330 360 440 140 440 H-90 C-190 440 -230 400 -230 330 Z`,
    CREAM,
    30,
  );
  painter.fill('M20 310 C120 262 240 280 290 330 C230 400 90 404 20 310 Z', accent, 24);
  painter.stroke(`M-120 340 C-186 150 -130 10 ${-110 + nod} -150`, CREAM, 156);
  painter.group({ x: nod }, () => {
    painter.fill(
      'M-200 -214 C-290 -214 -364 -190 -372 -164 C-330 -132 -260 -128 -200 -138 Z',
      band,
      22,
    );
    painter.circle(-104, -190, 136, CREAM);
    painter.fill('M-246 -250 C-246 -384 -170 -434 -96 -430 C-6 -424 44 -350 40 -250 Z', coat, 28);
    painter.stroke('M-150 -424 C-182 -376 -190 -316 -188 -250', accent, 30);
    painter.eyes(-146, -176, 0);
  });
}

/**
 * Two haunches behind and two front legs: four in total.
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawFrog(painter, { coat, accent, band }) {
  const squat = Math.max(0, Math.sin(painter.time * 2)) * 16;
  painter.mirrored(() => {
    painter.ellipse(236, 316, 140, 120, coat, 0.35);
    painter.capsule(230, 420, 330, 420, 56, coat);
  });
  painter.group({ y: squat }, () => {
    painter.ellipse(0, 280, 220, 180, coat);
    painter.ellipse(0, 306, 92, 118, CREAM);
  });
  painter.mirrored(() => painter.stroke(`M150 ${250 + squat} C160 330 154 380 128 426`, coat, 58));
  painter.group({ y: squat }, () => {
    painter.circle(-154, -186, 100, coat);
    painter.circle(154, -186, 100, coat);
    const head = `M-300 0 C-300 -150 -166 -204 0 -204 C166 -204 300 -150 300 0
      C300 134 166 190 0 190 C-166 190 -300 134 -300 0 Z`;
    drawHead(painter, head, coat, { y: -92, width: 64, arch: 22, color: band });
    painter.eyes(0, -196, 154, 1.1);
    painter.smile(0, 50, 100);
    drawCheeks(painter, 56, 214, accent);
  });
}

/**
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawGorilla(painter, { coat, accent, band }) {
  const breath = Math.sin(painter.time * 1.6) * 6;
  painter.mirrored(() =>
    painter.stroke(`M170 230 C${330 + breath} 220 370 330 340 430`, coat, 128),
  );
  drawBody(painter, { halfWidth: 236, top: 150, coat, shoes: band, hasArms: false });
  painter.ellipse(0, 330, 128, 92, accent);
  painter.mirrored(() => {
    painter.circle(236, -64, 60, coat);
    painter.circle(236, -64, 30, accent);
  });
  const head = `M-232 -60 C-244 -316 -130 -404 0 -404 C130 -404 244 -316 232 -60
    C244 110 150 222 0 222 C-150 222 -244 110 -232 -60 Z`;
  drawHead(painter, head, coat, { y: -226, width: 74, color: band });
  painter.fill(
    `M-168 -34 C-172 -150 -56 -170 0 -110 C56 -170 172 -150 168 -34
     C196 108 122 178 0 178 C-122 178 -196 108 -168 -34 Z`,
    accent,
  );
  painter.eyes(0, -20, 82);
  painter.smile(0, 84, 44);
}

/**
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawBear(painter, { coat, accent, band }) {
  const lift = Math.max(0, Math.sin(painter.time * 1.6)) * 20;
  painter.mirrored(() => painter.capsule(140, 300, 250, 272 - lift, 74, coat));
  drawBody(painter, {
    halfWidth: 206,
    top: 170,
    coat,
    belly: CREAM,
    shoes: band,
    hasArms: false,
  });
  painter.group({ y: -lift }, () => {
    painter.capsule(-420, 270, 420, 270, 24, painter.palette.text);
    painter.mirrored(() => {
      painter.roundRect(366, 124, 72, 292, 34, band);
      painter.circle(256, 272, 68, coat);
    });
  });
  painter.mirrored(() => {
    painter.circle(192, -270, 90, coat);
    painter.circle(192, -270, 46, accent);
  });
  const head = `M-276 -50 C-276 -220 -150 -320 0 -320 C150 -320 276 -220 276 -50
    C276 110 150 196 0 196 C-150 196 -276 110 -276 -50 Z`;
  drawHead(painter, head, coat, { y: -186, width: 72, color: band });
  painter.ellipse(0, 76, 118, 90, CREAM);
  painter.ellipse(0, 40, 38, 27, INK);
  painter.smile(0, 90, 30);
  painter.eyes(0, -36, 128);
  drawCheeks(painter, 50, 192, accent);
}

/**
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawRooster(painter, { coat, accent, band }) {
  drawBirdFeet(painter, 0, 70);
  painter.mirrored(() => painter.fill('M150 230 Q300 260 262 380 Q190 380 150 320 Z', accent, 30));
  drawBody(painter, { halfWidth: 200, top: 140, coat, hasArms: false });
  painter.group({ y: 100, rotation: Math.sin(painter.time * 2.2) * 0.025 }, () => {
    painter.circle(-86, -356, 66, band);
    painter.circle(86, -356, 66, band);
    painter.circle(0, -396, 80, band);
    const head = `M-200 80 C-222 -140 -170 -340 0 -340 C170 -340 222 -140 200 80
      C190 140 110 150 66 104 C30 146 -30 146 -66 104 C-110 150 -190 140 -200 80 Z`;
    drawHead(painter, head, CREAM, { y: -240, width: 66, arch: 28, color: accent });
    painter.ellipse(0, -14, 34, 54, band);
    painter.fill('M-54 -96 Q0 -138 54 -96 L0 -34 Z', BEAK, 22);
    painter.eyes(0, -128, 108);
  });
}

/**
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawOwl(painter, { coat, accent, band }) {
  drawBirdFeet(painter, 0, 80);
  drawBody(painter, { halfWidth: 224, top: 20, coat, hasArms: false });
  painter.ellipse(0, 300, 136, 130, CREAM);
  painter.mirrored(() => painter.stroke('M204 180 C262 240 262 320 216 380', accent, 74));
  painter.group({ rotation: Math.sin(painter.time * 0.9) * 0.04 }, () => {
    const head = `M-272 -372 C-226 -342 -150 -330 0 -330 C150 -330 226 -342 272 -372
      C286 -376 296 -366 298 -350 C330 -110 230 100 0 100 C-230 100 -330 -110 -298 -350
      C-296 -366 -286 -376 -272 -372 Z`;
    drawHead(painter, head, coat, { y: -252, width: 66, arch: 18, color: band });
    painter.circle(-112, -80, 116, CREAM);
    painter.circle(112, -80, 116, CREAM);
    painter.eyes(0, -80, 104, 1.3);
    painter.fill('M-26 -34 H26 L0 14 Z', BEAK, 22);
  });
}

/**
 * Two legs on the near side and two shaded ones behind: four in total.
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawTortoise(painter, { coat, accent, band }) {
  const step = Math.sin(painter.time * 1.8) * 10;
  for (const [x, direction] of [
    [-130, -1],
    [60, 1],
  ]) {
    painter.capsule(x, 240, x + step * direction, 320, 96, coat);
    painter.capsule(x, 240, x + step * direction, 320, 96, SHADE);
  }
  painter.capsule(-250, 240, -250 + step, 330, 110, coat);
  painter.capsule(170, 240, 170 - step, 330, 110, coat);
  painter.capsule(-350, 226, -408, 252, 48, coat);
  painter.stroke(`M170 210 C300 220 316 100 ${330 + step / 2} 20`, coat, 124);
  painter.fill('M-390 240 C-400 -160 -200 -300 -50 -300 C120 -300 290 -160 280 240 Z', accent, 24);
  painter.plate(-55, 10, 182, band, accent);
  painter.roundRect(-426, 200, 744, 70, 35, CREAM);
  painter.group({ x: step / 2 }, () => {
    const head = 'M210 -70 a136 136 0 1 1 272 0 a136 136 0 1 1 -272 0 Z';
    drawHead(painter, head, coat, { x: 346, y: -142, width: 52, arch: 26, color: band });
    painter.eyes(372, -62, 52, 0.86);
    painter.smile(372, -6, 24);
  });
}

/**
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawCat(painter, { coat, accent, band }) {
  const sway = Math.sin(painter.time * 1.6) * 30;
  painter.stroke(`M120 420 C320 440 360 320 ${300 + sway} 230`, coat, 58);
  drawBody(painter, { halfWidth: 164, top: 170, coat, belly: CREAM, shoes: band });
  painter.mirrored(() => {
    painter.fill('M230 -120 L222 -310 L84 -240 Z', coat, 64);
    painter.fill('M202 -210 L198 -276 L146 -244 Z', accent, 28);
  });
  const head = `M-290 -10 C-290 -170 -160 -256 0 -256 C160 -256 290 -170 290 -10
    C290 134 160 210 0 210 C-160 210 -290 134 -290 -10 Z`;
  drawHead(painter, head, coat, { y: -140, width: 70, arch: 34, color: band });
  painter.eyes(0, 4, 116, 1.08);
  painter.ellipse(0, 68, 20, 14, INK);
  painter.stroke('M-44 98 Q-22 122 0 98 Q22 122 44 98', INK, 11);
  drawCheeks(painter, 82, 180, accent);
}

/**
 * Three gills on each side and two arms.
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {object} colors Coat, accent and band colours.
 */
function drawAxolotl(painter, { coat, accent, band }) {
  painter.mirrored(() => {
    [-0.6, -0.08, 0.44].forEach((angle, index) => {
      const rotation = angle + Math.sin(painter.time * 2 + index) * 0.06;
      painter.group({ x: 240, y: -30 + index * 58, rotation }, () =>
        painter.capsule(0, 0, 176, 0, 66, accent),
      );
    });
  });
  drawBody(painter, { halfWidth: 164, top: 190, coat, belly: CREAM, shoes: band });
  const head = `M-324 10 C-324 -200 -170 -266 0 -266 C170 -266 324 -200 324 10
    C324 170 176 244 0 244 C-176 244 -324 170 -324 10 Z`;
  drawHead(painter, head, coat, { y: -130, width: 72, arch: 32, color: band });
  painter.eyes(0, 14, 164, 1.08);
  painter.smile(0, 78, 70);
  drawCheeks(painter, 92, 236, accent);
}

const ANIMALS = {
  goat: drawGoat,
  hare: drawHare,
  flamingo: drawFlamingo,
  octopus: drawOctopus,
  goose: drawGoose,
  frog: drawFrog,
  gorilla: drawGorilla,
  bear: drawBear,
  rooster: drawRooster,
  owl: drawOwl,
  tortoise: drawTortoise,
  cat: drawCat,
  axolotl: drawAxolotl,
};

const HORIZONTAL_OFFSET = { tortoise: -28, goose: -30, flamingo: -24 };

export const ANIMAL_IDS = Object.keys(ANIMALS);

/**
 * Picks coat colours. The monochrome palette borrows colours, so animals are never grey.
 * @param {import('./palettes.js').Palette} palette Palette.
 * @returns {{coat: string, accent: string, band: string}} Colours for an animal.
 */
export function animalColors(palette) {
  if (palette.id === 'chalk') {
    return { coat: '#FF5A36', accent: '#FF9ACD', band: '#5A3CF0' };
  }
  return { coat: palette.primary, accent: palette.secondary, band: palette.tertiary };
}

/**
 * Draws an animal.
 * @param {import('./painter.js').Painter} painter Painter.
 * @param {string} id Animal id.
 * @param {object} options Placement.
 * @param {number} options.x Centre.
 * @param {number} options.y Centre.
 * @param {number} options.size Height of the space the animal may use.
 * @param {object} [options.colors] Coat, accent and band colours.
 * @param {number} [options.reveal] Progress of the entrance, from 0 to 1.
 */
export function drawAnimal(
  painter,
  id,
  { x, y, size, colors = animalColors(painter.palette), reveal = 1 },
) {
  if (reveal <= 0) {
    return;
  }
  const scale = size / DRAWING_SIZE;
  const squash = 1 + (1 - reveal) * 0.25;
  painter.group({ x, y: y + size / 2, scaleX: scale * squash, scaleY: scale * reveal }, () =>
    painter.group({ x: HORIZONTAL_OFFSET[id] ?? 0, y: -DRAWING_SIZE / 2 }, () =>
      ANIMALS[id](painter, colors),
    ),
  );
}
