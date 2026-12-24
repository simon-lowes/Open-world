// The shapes of what covers the ground: grass, tall meadow grass, ferns, reeds and flowers. Size 1 is life size.
// Three levels of detail again: the first for right in front of your feet, the last for the far edge of the grass.

import { lin } from '../config.js';
import { random } from '../world/noise.js';
import { mix, Shape } from './shape.js';

const TURN = Math.PI * 2;
const stem = lin(0x64803a);
const cattail = lin(0x6b4427);
const pollen = lin(0xe0b23c);
const straw = [1.5, 1.32, 0.95];

/** Leaves of ground plants take the colour of the ground, darker at the foot and lighter at the tip. */
const tone = (t) => [mix(0.9, 1.3, t), mix(0.92, 1.24, t), mix(0.95, 0.98, t)];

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
  const blades = [9, 7, 4][level];
  for (let i = 0; i < blades; i++) {
    const foot = scatter(rand, 0.13);
    const angle = Math.atan2(foot[1], foot[0]) + (rand() - 0.5) * 1.4;
    const height = 0.24 + rand() * 0.24;
    blade(shape, foot, angle, height, [0.045, 0.07, 0.13][level] * (0.8 + rand() * 0.4), height * (0.25 + rand() * 0.5), level === 0, 0.94 + rand() * 0.12);
  }
  return shape;
}

function tallGrass(seed, level) {
  const rand = random(seed);
  const shape = new Shape();
  const blades = [6, 5, 3][level];
  for (let i = 0; i < blades; i++) {
    const height = 0.42 + rand() * 0.3;
    blade(shape, scatter(rand, 0.14), rand() * TURN, height, [0.04, 0.07, 0.13][level], height * (0.2 + rand() * 0.4), level === 0, 0.94 + rand() * 0.12);
  }
  // Seed heads nodding on thin stalks.
  for (let i = 0; i < [4, 4, 2][level]; i++) {
    const foot = scatter(rand, 0.12);
    const angle = rand() * TURN;
    const height = 0.62 + rand() * 0.3;
    const lean = height * (0.1 + rand() * 0.25);
    const [x, z] = [foot[0] + Math.cos(angle) * lean, foot[1] + Math.sin(angle) * lean];
    const wide = [0.024, 0.036, 0.07][level];
    if (level === 0) blade(shape, foot, angle, height * 0.86, 0.014, lean * 0.8, false, 1.05);
    const [ax, az] = [-Math.sin(angle) * wide, Math.cos(angle) * wide];
    shape.facet([x - ax, height * 0.84, z - az], [x + ax, height * 0.84, z + az], [x + Math.cos(angle) * 0.05, height + 0.1, z + Math.sin(angle) * 0.05], skyward(angle), straw, { leaf: 1, soft: 40 });
  }
  return shape;
}

function fern(seed, level) {
  const rand = random(seed);
  const shape = new Shape();
  const fronds = 5;
  for (let i = 0; i < fronds; i++) {
    const angle = ((i + (rand() - 0.5) * 0.5) / fronds) * TURN;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const long = 0.5 + rand() * 0.22;
    const at = (out, across, y) => [dx * out - dz * across, y, dz * out + dx * across];
    const root = at(0.02, 0, 0);
    const tip = at(long, 0, 0.2 + rand() * 0.12);
    const [left, right] = [at(long * 0.5, -0.15, 0.27), at(long * 0.5, 0.15, 0.27)];
    const hump = at(long * 0.42, 0, 0.38);
    const look = { leaf: 1, soft: 1.2 };
    const out = [dx * 0.4, 1, dz * 0.4];
    if (level === 0) {
      shape.facet(root, left, hump, out, tone(0.05), look);
      shape.facet(root, hump, right, out, tone(0.2), look);
      shape.facet(left, tip, hump, out, tone(0.55), look);
      shape.facet(hump, tip, right, out, tone(0.75), look);
    } else if (level === 1) {
      shape.facet(root, left, tip, out, tone(0.3), look);
      shape.facet(root, tip, right, out, tone(0.6), look);
    } else {
      shape.facet(root, left, right, out, tone(0.4), look);
    }
  }
  return shape;
}

function reeds(seed, level) {
  const rand = random(seed);
  const shape = new Shape();
  const blades = [7, 7, 4][level];
  for (let i = 0; i < blades; i++) {
    const foot = scatter(rand, 0.26);
    const height = 0.95 + rand() * 0.85;
    blade(shape, foot, rand() * TURN, height, [0.05, 0.075, 0.14][level], height * (0.08 + rand() * 0.24), level === 0, 0.92 + rand() * 0.16);
  }
  for (let i = 0; i < [2, 1, 0][level]; i++) {
    const [x, z] = scatter(rand, 0.2);
    const height = 1.5 + rand() * 0.4;
    shape.facet([x - 0.012, 0, z], [x + 0.012, 0, z], [x, height, z], [0, 1, 0.2], tone(0.6), { leaf: 1, soft: 40 });
    const r = 0.035;
    shape.facet([x - r, height - 0.24, z - r], [x + r, height - 0.24, z + r], [x, height + 0.03, z], [0.7, 0.4, -0.7], cattail, { soft: 1 });
    if (level === 0) shape.facet([x - r, height - 0.24, z + r], [x + r, height - 0.24, z - r], [x, height + 0.03, z], [0.7, 0.4, 0.7], cattail, { soft: 1 });
  }
  return shape;
}

/** Three flowers on thin stalks. `petals` points around the rim, `cup` how far the rim rises above the middle. */
function flower(seed, level, { petals, cup, radius, height, heart }) {
  const rand = random(seed);
  const shape = new Shape();
  for (let i = 0; i < 3; i++) {
    const foot = scatter(rand, 0.17);
    const angle = rand() * TURN;
    const tall = height * (0.75 + rand() * 0.45);
    const lean = tall * 0.2;
    const [x, z] = [foot[0] + Math.cos(angle) * lean, foot[1] + Math.sin(angle) * lean];
    if (level < 2) shape.facet([foot[0] - 0.008, 0, foot[1]], [foot[0] + 0.008, 0, foot[1]], [x, tall, z], [0, 1, 0], stem, { soft: 40 });
    const n = [petals, 3, 3][level];
    const wide = radius * [1, 1.25, 1.6][level];
    const rim = Array.from({ length: n }, (_, k) => {
      const a = angle + ((k + (rand() - 0.5) * 0.3) / n) * TURN;
      return [x + Math.cos(a) * wide, tall + cup * wide + (rand() - 0.5) * 0.4 * wide, z + Math.sin(a) * wide];
    });
    if (level === 0) {
      rim.forEach((p, k) => shape.facet([x, tall, z], p, rim[(k + 1) % n], [0, 1, 0], [0.93 + 0.1 * rand(), 0.93 + 0.1 * rand(), 0.95], { leaf: 1, soft: 3 }));
    } else {
      shape.facet(...rim, [0, 1, 0], [1, 1, 1], { leaf: 1, soft: 3 });
    }
    if (heart && level === 0) {
      const h = wide * 0.36;
      shape.facet([x - h, tall + h * 0.5, z - h * 0.6], [x + h, tall + h * 0.5, z - h * 0.6], [x, tall + h * 0.5, z + h], [0, 1, 0], pollen, { soft: 3 });
    }
  }
  return shape;
}

const daisy = (seed, level) => flower(seed, level, { petals: 5, cup: 0.05, radius: 0.05, height: 0.36, heart: true });
const bell = (seed, level) => flower(seed, level, { petals: 5, cup: 0.9, radius: 0.036, height: 0.42, heart: false });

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
