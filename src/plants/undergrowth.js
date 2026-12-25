// The shapes of what covers the ground: grass, tall meadow grass, ferns, reeds and flowers. Size 1 is life size.
// Three levels of detail again: the first for right in front of your feet, the last for the far edge of the grass.

import { lin } from '../config.js';
import { lerp, random } from '../world/noise.js';
import { Shape } from './shape.js';

const TURN = Math.PI * 2;
const stem = lin(0x64803a);
const cattail = lin(0x8a5f38);
const pollen = lin(0xe0b23c);
const straw = [1.5, 1.32, 0.95];

/** Leaves of ground plants take the colour of the ground, darker at the foot and lighter at the tip. */
const tone = (t) => [lerp(0.8, 1.4, t), lerp(0.82, 1.32, t), lerp(0.85, 1.0, t)];

/** Blades are lit like the ground they stand on, so their normals point almost straight up. */
const skyward = (angle) => [Math.cos(angle) * 0.2, 1, Math.sin(angle) * 0.2];

/** One blade of grass, bending outwards as it rises. A fine one has a knee; a coarse one is a single triangle. */
function blade(shape, foot, angle, height, width, lean, fine, light = 1) {
  const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
  const at = (out, across, y) => [foot[0] + dx * out - dz * across, y, foot[1] + dz * out + dx * across];
  const [a, b, tip] = [at(0, -width / 2, 0), at(0, width / 2, 0), at(lean, 0, height)];
  const look = { leaf: 1, soft: 40 };
  const paint = (t) => tone(t).map((v) => v * light);
  if (!fine) {
    shape.facet(a, b, tip, skyward(angle), paint(0.5), look);
    return;
  }
  const knee = at(lean * 0.3, -width * 0.36, height * 0.58);
  shape.facet(a, b, knee, skyward(angle), paint(0.15), look);
  shape.facet(b, tip, knee, skyward(angle), paint(0.85), look);
}

const scatter = (rand, spread) => {
  const a = rand() * TURN;
  const r = Math.sqrt(rand()) * spread;
  return [Math.cos(a) * r, Math.sin(a) * r];
};

function grass(seed, level) {
  const rand = random(seed);
  const shape = new Shape();
  const blades = [12, 8, 4][level];
  for (let i = 0; i < blades; i++) {
    const foot = scatter(rand, 0.12);
    const angle = Math.atan2(foot[1], foot[0]) + (rand() - 0.5) * 1.4;
    const fine = level === 0 && i < 4; // the longest blades are the ones that bend
    const height = level === 0 ? lerp(0.42, 0.16, i / blades) + rand() * 0.1 : 0.22 + rand() * 0.24;
    const width = [fine ? 0.028 : 0.022, 0.05, 0.11][level] * (0.8 + rand() * 0.4);
    blade(shape, foot, angle, height, width, height * (0.25 + rand() * 0.55), fine, 0.88 + rand() * 0.24);
  }
  return shape;
}

function tallGrass(seed, level) {
  const rand = random(seed);
  const shape = new Shape();
  const blades = [7, 5, 2][level];
  for (let i = 0; i < blades; i++) {
    const height = 0.36 + rand() * 0.32;
    blade(shape, scatter(rand, 0.14), rand() * TURN, height, [0.03, 0.05, 0.11][level], height * (0.2 + rand() * 0.4), level === 0 && i < 3, 0.86 + rand() * 0.24);
  }
  // Seed heads nodding on thin stalks: slivers with a point at both ends.
  for (let i = 0; i < [3, 3, 2][level]; i++) {
    const foot = scatter(rand, 0.12);
    const angle = rand() * TURN;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const height = 0.68 + rand() * 0.34;
    const lean = height * (0.1 + rand() * 0.25);
    const wide = [0.022, 0.035, 0.07][level];
    const at = (t, along, across) => [foot[0] + dx * (lean * t + along) - dz * across, height * t, foot[1] + dz * (lean * t + along) + dx * across];
    if (level === 0) blade(shape, foot, angle, height, 0.014, lean, false, 0.95);
    shape.facet(at(0.7, 0, 0), at(0.9, 0.01, wide), at(1.1, 0.06, 0), skyward(angle), straw, { leaf: 1, soft: 40 });
  }
  return shape;
}

/** Narrow fronds in a rosette. They rise from the middle, bend, and droop at the tip. */
function fern(seed, level) {
  const rand = random(seed);
  const shape = new Shape();
  const fronds = [8, 4, 4][level];
  for (let i = 0; i < fronds; i++) {
    const angle = ((i + (rand() - 0.5) * 0.5) / fronds) * TURN;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const at = (out, across, y) => [dx * out - dz * across, y, dz * out + dx * across];
    const upright = i % 2;
    const long = (upright ? 0.42 : 0.62) + rand() * 0.16;
    const bend = (upright ? 0.46 : 0.3) + rand() * 0.08;
    const wide = [0.075, 0.12, 0.17][level];
    const [root, left, right] = [at(0, 0, 0), at(long * 0.36, -wide, bend * 0.86), at(long * 0.56, wide, bend * 1.06)];
    const look = { leaf: 1, soft: 1.2 };
    const out = [dx * 0.4, 1, dz * 0.4];
    shape.facet(root, left, right, out, tone(level === 2 ? 0.45 : 0.1 + rand() * 0.2), look);
    if (level < 2) shape.facet(left, at(long, 0, bend * 0.62), right, out, tone(0.6 + rand() * 0.3), look);
  }
  return shape;
}

function reeds(seed, level) {
  const rand = random(seed);
  const shape = new Shape();
  const cattails = [2, 1, 0][level] * (seed % 2); // every other clump has them
  const blades = [12 - 3 * cattails, 6, 4][level];
  for (let i = 0; i < blades; i++) {
    const height = 0.9 + rand() * 0.85;
    blade(shape, scatter(rand, 0.26), rand() * TURN, height, [0.045, 0.07, 0.13][level], height * (0.08 + rand() * 0.24), level === 0 && i < 4, 0.92 + rand() * 0.16);
  }
  for (let i = 0; i < cattails; i++) {
    const [x, z] = scatter(rand, 0.2);
    const height = 1.45 + rand() * 0.4;
    shape.facet([x - 0.01, 0, z], [x + 0.01, 0, z], [x, height, z], [0, 1, 0.2], tone(0.6), { leaf: 1, soft: 40 });
    // Two halves of a spindle, set at an angle so that one of them always shows.
    for (const side of [0, 2].slice(level)) {
      const out = [x + Math.cos(side) * 0.04, height - 0.13, z + Math.sin(side) * 0.04];
      shape.facet([x, height - 0.36, z], out, [x, height - 0.02, z], [0, 1, 0], cattail, { soft: 40 });
    }
  }
  return shape;
}

/** Flowers on thin stalks. `petals` points around the rim, `cup` how far the rim rises above the middle. */
function flower(seed, level, { petals, cup, radius, height, heart }) {
  const rand = random(seed);
  const shape = new Shape();
  const heads = [2, 3, 3][level];
  for (let i = 0; i < heads; i++) {
    const foot = scatter(rand, 0.17);
    const angle = rand() * TURN;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const tall = height * (0.75 + rand() * 0.45);
    const top = [foot[0] + dx * tall * 0.2, tall, foot[1] + dz * tall * 0.2];
    if (level < 2) shape.facet([foot[0] - 0.008, 0, foot[1]], [foot[0] + 0.008, 0, foot[1]], top, [0, 1, 0], stem, { soft: 40 });

    // The head nods the way the stalk leans, so that some of them always face us.
    const [c, s] = [Math.cos(0.75), Math.sin(0.75)];
    const face = [dx * s, c, dz * s];
    const on = (along, across, up) => [0, 1, 2].map((k) => top[k] + [dx * c, -s, dz * c][k] * along + [-dz, 0, dx][k] * across + face[k] * up);
    const n = [petals, 3, 3][level];
    const wide = radius * [1, 1.25, 1.6][level];
    const rim = Array.from({ length: n }, (_, k) => {
      const a = ((k + (rand() - 0.5) * 0.3) / n) * TURN;
      return on(Math.cos(a) * wide, Math.sin(a) * wide, cup * wide);
    });
    if (level === 0) {
      rim.forEach((p, k) => shape.facet(top, p, rim[(k + 1) % n], [0, 1, 0], [1, 1, 1].map((v) => v * (1.12 + 0.2 * rand())), { leaf: 1, soft: 3 }));
      const h = wide * 0.4;
      if (heart) shape.facet(on(h, 0, h * 0.4), on(-h * 0.6, h * 0.8, h * 0.4), on(-h * 0.6, -h * 0.8, h * 0.4), [0, 1, 0], pollen, { soft: 3 });
    } else {
      shape.facet(...rim, [0, 1, 0], [1.2, 1.2, 1.2], { leaf: 1, soft: 3 });
    }
  }
  return shape;
}

const daisy = (seed, level) => flower(seed, level, { petals: 5, cup: 0.1, radius: 0.06, height: 0.38, heart: true });
const bell = (seed, level) => flower(seed, level, { petals: 5, cup: 0.8, radius: 0.044, height: 0.44, heart: false });

const KINDS = [
  ['grass', grass, 3],
  ['tallGrass', tallGrass, 2],
  ['fern', fern, 2],
  ['reeds', reeds, 2],
  ['daisy', daisy, 2],
  ['bell', bell, 2],
];

/** For each kind of ground plant: the number of its first shape in the list below, and how many shapes it has. */
export const UNDERGROWTH = {};
let total = 0;
for (const [name, , count] of KINDS) {
  UNDERGROWTH[name] = { first: total, count };
  total += count;
}

/** Every ground plant, each at three levels of detail, finest first. The wind bends them more the taller they are. */
export const undergrowthShapes = () =>
  KINDS.flatMap(([, make, count], k) =>
    Array.from({ length: count }, (_, v) => [0, 1, 2].map((level) => make(500 + k * 20 + v, level).pack((x, y) => 0.28 * Math.min(1, y) ** 1.5))),
  );
