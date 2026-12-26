// The ruined hall: what is left of a great hall on a knoll beside the way to the high castle. The roof is gone, and so is much
// of the walls, but the great window in the back wall still frames that castle for whoever comes in through the door.
// The wall on the right has broken off in steps. They lead up to the sill of the window.
//
// The hall is 10 m wide inside and 26 m long. Heights count from its floor, the front is at +z, and people come in there.

import { box, buttress } from '../castles/parts.js';
import { paint } from '../castles/shape.js';
import { pole } from '../castles/things.js';
import { ring, round, run, sweep } from '../castles/walls.js';
import { brokenWall, column, fallen } from './broken.js';

/** Weathered stone, greyer than that of the castles, with moss on whatever the rain reaches. */
export const style = {
  seed: 31,
  deep: 1.5,
  fine: 2.1,
  paints: {
    stone: paint(0xb1ab98, 0x908b7d, 0.07),
    trim: paint(0xcdc7b2, 0xb5af9b, 0.05),
    floor: paint(0xa8a392, 0x8d8979, 0.07),
    moss: paint(0x8b9259, 0x757d4b, 0.08),
    wood: paint(0x6e5238, 0x57402c, 0.1),
    cut: paint(0xc9a877, 0xb8925f, 0.08),
    char: paint(0x2b2623, 0x1f1b19, 0.1),
    cloth: paint(0x8a4a38, 0x773d2f, 0.06),
    dark: paint(0x25232a),
  },
};

const HALF = 6.2; // metres from the middle of the hall to the outer face of the walls at its sides
const LONG = 14.2; // and of those at its ends
const THICK = 1.2;
const JOIN = 0.2; // how far the walls at the sides reach into those at the ends
const SILL = 4.4; // of the great window, and the end of the climb

export function draw(shape) {
  backWall(shape);
  frontWall(shape);
  leftWall(shape);
  rightWall(shape);
  arcade(shape);
  floorStones(shape);
  rubble(shape);
  shape.place([-2.1, 0, 1.6], 0, () => campfire(shape));
}

/** A tall pointed gable with the great window in it. From outside, its left half has crumbled, and its right half has kept its steps. */
function backWall(shape) {
  shape.place([HALF, 0, -LONG], 180, () => {
    brokenWall(shape, {
      length: 2 * HALF, thick: THICK,
      tops: [
        [0, 6.1], [1.1, 7.4], [1.7, 8.6], [2.3, 10.3], [2.8, 11.7], [4.1, 12.6], [4.7, 13.9], [5.5, 15.2, 'trim'],
        [6.9, 14.1, 'trim'], [7.9, 13, 'trim'], [8.9, 11.9, 'trim'], [9.9, 10.8, 'trim'], [10.9, 9.7, 'trim'],
      ],
      openings: [{ u: HALF, y: SILL, w: 5.2, h: 6.6, arch: 0.5, bends: 4, trim: 0.42 }],
    });
    const side = run([0, 0], [2 * HALF, 0]);
    buttress(shape, side, 1.5, 1.3, [[-shape.deep, 1.3], [2.6, 1.15], [3.3, 0.7], [5.2, 0.6], [6, 0]]);
    buttress(shape, side, 10.9, 1.3, [[-shape.deep, 1.3], [2.6, 1.15], [3.3, 0.7], [7.2, 0.6], [8, 0]]);
  });
  // The stumps of two mullions stand on the sill, too low to hide the castle.
  for (const [x, y] of [[-0.9, 0.42], [0.95, 0.6]]) {
    shape.place([x, SILL, -LONG + THICK / 2], 0, () => box(shape, [-0.13, 0.13], [-0.1, y], [-0.2, 0.2], shape.paints.trim, { slope: 0.12 }));
  }
  // Below the window the wall is thicker. That makes a ledge to walk along, a little lower than the sill.
  shape.place([JOIN - HALF + THICK - 0.4, 0, THICK + 0.9 - LONG], 0, () => {
    brokenWall(shape, {
      length: 2 * (HALF - THICK) + 0.4, thick: 0.9 + 0.12, ends: [false, false], behind: false,
      tops: [[0, 2.1], [0.9, 2.9], [1.7, 3.6], [2.3, SILL - 0.04, 'floor']],
    });
  });
}

/** The wall with the door in it. Its left part has fallen. */
function frontWall(shape) {
  shape.place([-HALF, 0, LONG], 0, () => {
    brokenWall(shape, {
      length: 2 * HALF, thick: THICK,
      tops: [[0, 1.5], [0.9, 2.2], [1.8, 3.3], [2.7, 4.5], [3.4, 5.7], [4.8, 6.5], [6.9, 6.1], [8.4, 7], [10.2, 7.6]],
      openings: [{ u: HALF, y: 0, w: 3, h: 5, arch: 0.5, bends: 3, trim: 0.42, sill: false }],
    });
  });
}

/** The wall towards the evening sun: two whole windows, a third that has lost its arch, and little more beyond that. */
function leftWall(shape) {
  shape.place([-HALF, 0, THICK - LONG - JOIN], -90, () => {
    const length = 2 * (LONG - THICK + JOIN);
    const window = { y: 1.7, w: 1.9, h: 4.5, arch: 0.5, bends: 3, trim: 0.32 };
    brokenWall(shape, {
      length, thick: THICK, ends: [false, false],
      tops: [
        [0, 8.6], [2.2, 8.2], [5.4, 8.6], [7.3, 7.7], [10.1, 6.6], [10.6, 5.2], [11.4, 4.3], [12, 1.7, 'trim'], [13.9, 2.9], [14.8, 3.4], [15.7, 2.4],
        [17, 1.8], [18.4, 1.3], [19.9, 0.75], [21.9, 1.05], [23.6, 1.6],
      ],
      openings: [{ ...window, u: 4 }, { ...window, u: 8.6 }],
    });
    const side = run([0, 0], [length, 0]);
    for (const u of [1.5, 6.3, 10.9]) buttress(shape, side, u, 1, [[-shape.deep, 1.1], [2.2, 1], [2.8, 0.6], [4.3, 0.5], [5, 0]]);
  });
}

/** The wall that people can climb. From outside: one whole window on the left, then a gap, and then the steps. */
function rightWall(shape) {
  shape.place([HALF, 0, LONG - THICK + JOIN], 90, () => {
    const steps = [[12.4, 0.4], [13.5, 0.8], [14.8, 1.2], [15.7, 1.6], [16.9, 2], [18.2, 2.42], [19, 2.82], [20.3, 3.2], [21.3, 3.6], [22.6, 4], [23.6, SILL]];
    brokenWall(shape, {
      length: 2 * (LONG - THICK + JOIN), thick: THICK, ends: [false, false],
      tops: [[0, 7.2], [1.5, 6.8], [4.1, 7.3], [5.4, 6.5], [6, 5], [6.6, 3.7], [7.1, 2.3], [7.7, 1.1], [8.4, 0.3], [10.9, 0.18], ...steps.map((step) => [...step, 'floor'])],
      openings: [{ u: 3.6, y: 1.7, w: 1.9, h: 4.1, arch: 0.5, bends: 3, trim: 0.32 }],
    });
  });
}

/** Six columns once carried the roof. Two of them still stand on the left, with an arch between them. */
function arcade(shape) {
  const [x, high] = [3.3, 5.2];
  for (const z of [-7, -1]) shape.place([-x, 0, z], 0, () => column(shape, high, true));
  for (const [side, z, height] of [[1, -7, 3.3], [1, -1, 1.15], [1, 5, 0.85], [-1, 5, 2.2]]) shape.place([side * x, 0, z], 20 * z, () => column(shape, height, false));
  shape.place([-x - 0.4, 0, -7.55], -90, () => {
    brokenWall(shape, {
      length: 7.1, thick: 0.8, from: high,
      tops: [[0, 6.3], [0.35, 7.8], [0.65, 9.3], [2.3, 9.9], [4.1, 9.5], [6.4, 8.1]],
      openings: [{ u: 3.55, y: high, w: 4.95, h: 3.5, arch: 0.25, bends: 4, trim: 0.34, sill: false }],
    });
  });
}

/** Slabs of the old floor, wherever the grass has not covered them. */
function floorStones(shape) {
  const lie = [
    [-0.8, 12], [0.9, 11.8], [-0.7, 10.3], [1, 10], [2.6, 10.6], [-0.9, 8.6], [0.8, 8.3], [-2.5, 8.9], [0.1, 6.7], [1.7, 6.5], [0.9, 4.9], [2.5, 1.2], [0.8, 3.2],
    [0.9, 0.3], [0.7, -1.3], [-1, -1.6], [-0.8, -3.3], [1, -3.1], [0.7, -4.9], [-1, -5.1], [-0.7, -6.8], [1.6, -7.2], [0.2, -8.6], [2, -9.1], [-1.8, -9.4], [0.4, -10.6],
  ];
  for (const [x, z] of lie) {
    const [w, d] = [1.35 + 0.3 * shape.random(), 1.3 + 0.3 * shape.random()];
    const y = 0.06 + 0.05 * shape.random();
    shape.place([x, 0, z], 5 * (shape.random() - 0.5), () => {
      box(shape, [-w / 2, w / 2], [-0.2, y], [-d / 2, d / 2], shape.paints.floor, { light: 1.45 });
      shape.solidBox(0, 0, w, d, y);
    });
  }
}

/** Stones from the walls and the columns, inside and out. */
function rubble(shape) {
  const { stone, trim } = shape.paints;
  for (const [at, size, turn, tilt] of [
    [[7.9, 3], [1.5, 0.85, 1], 25, 9], [[7.3, 5.2], [0.9, 0.6, 0.8], -30, -14], [[9, 1], [1.1, 0.5, 0.9], 60, 6], [[3.9, -3.4], [1, 0.6, 0.8], 15, 12],
    [[-7.8, 0.9], [1.2, 0.75, 0.9], 40, -10], [[-7.3, 2.9], [0.8, 0.5, 0.7], 10, 8], [[-4, 2.7], [0.9, 0.55, 0.7], -20, 10], [[-8.2, 7.2], [1, 0.45, 0.8], 70, -7],
    [[4.4, -16.3], [1.6, 1, 1.1], 35, -12], [[2.3, -17], [1, 0.6, 0.9], -15, 9], [[6.9, -16], [0.9, 0.5, 0.8], 50, 8], [[-4.6, 15.9], [1.3, 0.7, 0.9], -25, 10], [[-6.9, 15.3], [0.8, 0.45, 0.7], 30, -9],
  ]) fallen(shape, at, size, turn, tilt);
  for (const [[x, z], turn, long] of [[[2.1, -4.6], 35, 1.1], [[3.6, 7.3], -62, 1.3]]) { // drums of the broken columns
    shape.place([x, 0, z], turn, () => {
      pole(shape, [-long / 2, 0.3, 0], [long / 2, 0.33, 0], 0.42, 8, stone, trim);
      shape.solidBox(0, 0, long, 0.8, 0.7);
    });
  }
}

/** A fire that somebody has left burning, with a log to sit on and a blanket. */
function campfire(shape) {
  const { stone, wood, cut, char, cloth } = shape.paints;
  for (let i = 0; i < 9; i++) {
    shape.place([0, 0, 0], i * 40 + 6 * shape.random(), () => {
      const [w, h] = [0.15 + 0.04 * shape.random(), 0.17 + 0.1 * shape.random()];
      box(shape, [-w, w], [-0.1, h], [0.5, 0.76], stone, { slope: 0.05, light: 1.1 });
    });
  }
  sweep(shape, ring(round(9, 0.55)), [[-0.1, 0], [0.05, 0], [0.05, -0.6]], { paint: char, fine: 0.4 });
  for (const turn of [15, 100, 190, 290]) shape.place([0, 0, 0], turn, () => pole(shape, [0.05, 0.02, 0.46], [-0.03, 0.44, 0.02], 0.055, 5, char, char));
  shape.fire([0, 0.1, 0], 0.75);
  shape.solidRound(0, 0, 0.82, 1.8); // nobody steps into it

  shape.place([-0.2, 0, 1.9], 8, () => {
    pole(shape, [-0.95, 0.2, 0], [0.95, 0.22, 0], 0.21, 7, wood, cut);
    shape.solidBox(0, 0, 1.9, 0.42, 0.42);
  });
  shape.place([-1.75, 0, 0.3], 72, () => pole(shape, [-0.42, 0.15, 0], [0.42, 0.15, 0], 0.16, 7, cloth, cloth));
}
