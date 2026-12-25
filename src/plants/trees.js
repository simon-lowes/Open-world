// The shapes of the four kinds of tree: three variants of each, at three levels of detail.
// Sizes come from TREE_KINDS, because shadows and collisions use the same numbers.

import { lin, PALETTE, TREE_KINDS } from '../config.js';
import { lerp, random } from '../world/noise.js';
import { add, ball, bud, dome, middle, Shape } from './shape.js';

export const VARIANTS = 3;
const TURN = Math.PI * 2;
const BURIED = -0.7; // trunks start below the ground, so none floats on a slope

const bark = lin(0x6b5138);
const paleBark = lin(PALETTE.birchTrunk);
const darkBark = [0.05, 0.043, 0.038];

/** Leaves deep inside are dark and cool, leaves at the top and the outside bright and warm. */
const leafShade = (s) => [lerp(0.6, 1.28, s), lerp(0.7, 1.2, s), lerp(0.8, 0.92, s)];

/** Stretch the leaves to fill the size that TREE_KINDS promises, then colour each facet. */
function finishLeaves(shape, kind, rand) {
  const leaves = shape.facets.filter((f) => f.leaf);
  const corners = [...new Set(leaves.flatMap((f) => f.corners))];
  const low = Math.min(...corners.map((p) => p[1]));
  const high = Math.max(...corners.map((p) => p[1]));
  const wide = Math.max(...corners.map((p) => Math.hypot(p[0], p[2])));
  for (const p of corners) {
    p[0] *= kind.radius / wide;
    p[2] *= kind.radius / wide;
    p[1] = lerp(kind.crown, kind.height, (p[1] - low) / (high - low));
  }
  for (const f of leaves) {
    const [x, y, z] = middle(f.corners);
    const up = (y - kind.crown) / (kind.height - kind.crown);
    const s = 0.3 * up + 0.16 * (Math.hypot(x, z) / kind.radius) + 0.54 * f.light + (rand() - 0.5) * 0.3;
    f.color = leafShade(Math.min(1, Math.max(0, s)));
  }
}

/** Every side of a trunk close by has its own tone. */
const roughBark = (rand) => () => {
  const light = 0.8 + rand() * 0.45;
  return bark.map((v) => v * light);
};

/** A sliver, enough of a trunk for a tree more than 700 m away. */
const farTrunk = (shape, half, top, color) => shape.facet([-half, BURIED, 0], [half, BURIED, 0], [0, top, 0], [0, 0, 1], color);

// ---------------------------------------------------------------- conifers

/** Conifers are tiers of boughs. `outline` gives the radius from the lowest tier (0) to the tip (1). */
const CONIFERS = {
  pine: {
    outline: (t) => 0.2 + 0.86 * Math.sin(Math.PI * (0.24 + 0.72 * t)),
    tiers: [9, 6, 3],
    boughs: (t) => (t > 0.75 ? 4 : 5),
    drop: (t, r) => 0.5 + r * lerp(0.5, 0.36, t),
    pad: true,
    loose: 0.5,
    notch: 0.8,
  },
  fir: {
    outline: (t) => 0.13 + 0.87 * (1 - t) ** 0.9,
    tiers: [14, 7, 3],
    boughs: (t) => (t < 0.35 ? 8 : t < 0.7 ? 7 : 5),
    drop: (t, r) => 1.2 + r * 0.6,
    pad: false,
    loose: 0.2,
    notch: 0.72,
  },
};

/** A bough: a kite folded along its ridge, from the trunk out to a drooping tip. A pad has a humped back as well. */
function bough(shape, [x, y, z], angle, length, drop, half, pad, light) {
  const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
  const at = (along, across, down) => [x + dx * along - dz * across, y - down, z + dz * along + dx * across];
  const root = at(0, 0, 0);
  const tip = at(length, 0, drop);
  const left = at(length * 0.58, -half, drop * 0.66 + length * 0.12);
  const right = at(length * 0.58, half, drop * 0.66 + length * 0.12);
  const out = [dx * 0.5, 1, dz * 0.5];
  if (pad) {
    const hump = at(length * 0.5, 0, drop * 0.25 - length * 0.08);
    shape.facet(root, left, hump, out, null, { leaf: 1, soft: 0.25, light: light - 0.12 });
    shape.facet(root, hump, right, out, null, { leaf: 1, soft: 0.25, light: light - 0.12 });
    shape.facet(left, tip, hump, out, null, { leaf: 1, soft: 0.25, light: light + 0.12 });
    shape.facet(hump, tip, right, out, null, { leaf: 1, soft: 0.25, light: light + 0.12 });
  } else {
    shape.facet(root, left, tip, out, null, { leaf: 1, soft: 0.25, light });
    shape.facet(root, tip, right, out, null, { leaf: 1, soft: 0.25, light });
  }
}

/** A whole tier at once, for trees further away: a low pyramid with a jagged rim, cut back by `notch` at every other point. */
function skirt(shape, root, points, radius, drop, notch, light, rand) {
  const [x, y, z] = root;
  const turn = rand() * TURN;
  const rim = Array.from({ length: points }, (_, i) => {
    const a = turn + ((i + (rand() - 0.5) * 0.4) / points) * TURN;
    const long = i % 2 === 0;
    const r = radius * (long ? 1 : notch) * (0.88 + rand() * 0.24);
    return [x + Math.cos(a) * r, y - drop * (long ? 1 : 0.82), z + Math.sin(a) * r];
  });
  rim.forEach((p, i) => {
    const q = rim[(i + 1) % points];
    const m = middle([p, q]);
    shape.facet(root, p, q, [m[0] - x, radius * 0.7, m[2] - z], null, { leaf: 1, soft: 0.45, light });
  });
}

function conifer(kind, seed, level) {
  const { height, radius, crown, trunk } = kind;
  const { outline, tiers, boughs, drop, pad, loose, notch } = CONIFERS[kind.id];
  const rand = random(seed);
  const shape = new Shape();
  const bend = [(rand() - 0.5) * 2 * loose, (rand() - 0.5) * 2 * loose];
  const axis = (y) => [bend[0] * (y / height) ** 2, y, bend[1] * (y / height) ** 2];

  const count = tiers[level];
  const lowest = crown + drop(0, radius * outline(0));
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const r = radius * outline(level === 2 ? t * 0.8 : t);
    const y = lerp(lowest, height, t + (i % (count - 1) ? ((rand() - 0.5) * loose) / count : 0));
    const gap = (height - lowest) / (count - 1);
    const least = level > 0 ? gap * 1.6 : t > 0.8 ? gap * 1.1 : 0; // enough to hide the gap to the tier below
    if (level > 0) {
      const [points, cut, light] = level === 1 ? [6, notch, 0.65] : [i < 2 ? 4 : 3, 0.9, 0.8];
      skirt(shape, axis(y), points, r, Math.max(least, drop(t, r)), cut, light, rand);
      continue;
    }
    const n = boughs(t);
    const turn = rand() * TURN;
    for (let k = 0; k < n; k++) {
      const length = r * (1.05 - rand() * lerp(0.25, 0.5, loose));
      const angle = turn + ((k + (rand() - 0.5) * 0.45) / n) * TURN;
      const root = axis(y + (i < count - 1 ? (rand() - 0.5) * loose : 0));
      const half = length * 0.58 * Math.tan(Math.PI / n) * (pad ? 0.95 : 1.12);
      bough(shape, root, angle, length, Math.max(least, drop(t, length)), half, pad, 0.35 + rand() * 0.4);
    }
  }
  finishLeaves(shape, kind, rand);

  if (level === 0) {
    const stem = [[BURIED, 1.4], [0.6, 1], [height * 0.45, 0.62], [height * 0.93, 0.15]];
    shape.tube(stem.map(([y, k]) => [...axis(y), trunk * k]), 6, roughBark(rand));
  } else if (level === 1) {
    shape.tube([[...axis(BURIED), trunk * 1.2], [...axis(height * 0.6), 0]], 3, bark);
  } else {
    farTrunk(shape, trunk * 1.2, crown + 3, bark);
  }
  return shape;
}

// ---------------------------------------------------------------- broadleaf trees

/**
 * A crown that billows like a cloud: overlapping balls given as [x, y, z, radius, stretch].
 * `stretch` makes a ball taller or flatter. Triangles hidden inside another ball are left out.
 */
function billow(shape, puffs, makeBall, rand) {
  const inside = (p, [x, y, z, r, tall]) => Math.hypot(p[0] - x, (p[1] - y) / tall, p[2] - z) < r * 0.8;
  puffs.forEach((puff, i) => {
    const [x, y, z, r, tall] = puff;
    const { directions, triangles } = makeBall(puff, i);
    const corners = directions.map((d) => {
      const far = r * (0.9 + rand() * 0.2);
      return [x + d[0] * far, y + d[1] * far * tall, z + d[2] * far];
    });
    for (const three of triangles.map((t) => t.map((i) => corners[i]))) {
      const m = middle(three);
      const samples = [m, ...three.map((p) => middle([p, p, p, m]))];
      if (samples.every((p) => puffs.some((other) => other !== puff && inside(p, other)))) continue;
      const out = add(m, [x, y, z], -1);
      shape.facet(...three, out, null, { leaf: 1, soft: 0.55, light: 0.5 + 0.5 * (out[1] / (r * tall)) });
    }
  });
}

/** Broadleaf crowns at the three levels: many fine puffs, the four biggest drawn coarsely, or a single one. */
function crownOf(shape, puffs, whole, level, rand) {
  if (level === 0) billow(shape, puffs, ([, , , r]) => ball(Math.round(8 + r * 3.3), rand), rand);
  else if (level === 1) billow(shape, puffs.slice(0, 4), ([x, , z, r], i) => (r > 2 ? dome(8, [x / r, 0.6, z / r], rand) : ball(i ? 7 : 10, rand)), rand);
  else billow(shape, [whole], () => bud(rand), rand);
}

function oak(kind, seed, level) {
  const { radius, crown, trunk } = kind;
  const rand = random(seed);
  const shape = new Shape();
  const turn = rand() * TURN;
  const around = (i, n) => turn + ((i + (rand() - 0.5) * 0.45) / n) * TURN;
  const puffs = [[0, 8.0, 0, 3.6, 0.95]];
  for (let i = 0; i < 3; i++) {
    const a = around(i, 3);
    const r = 2.5 + rand() * 0.6;
    puffs.push([Math.cos(a) * (radius - r), 5.7 + rand() * 1.1, Math.sin(a) * (radius - r), r, 0.85]);
  }
  for (let i = 0; i < 5; i++) {
    const a = around(i + 0.5, 5);
    const r = 1.5 + rand() * 0.5;
    const high = i % 2;
    const d = high ? 2.3 : radius - r - 0.2;
    puffs.push([Math.cos(a) * d, high ? 9.2 + rand() * 0.8 : 5.4 + rand() * 1.6, Math.sin(a) * d, r, 0.9]);
  }
  crownOf(shape, puffs, [0, 7.6, 0, 4.4, 0.95], level, rand);
  finishLeaves(shape, kind, rand);

  if (level === 0) {
    const top = [(rand() - 0.5) * 0.8, crown + 1.4, (rand() - 0.5) * 0.8];
    shape.tube([[0, BURIED, 0, trunk * 1.7], [0, 0.5, 0, trunk * 1.05], [top[0] * 0.4, 2.2, top[2] * 0.4, trunk * 0.8], [...top, trunk * 0.62]], 6, roughBark(rand));
    for (const [x, y, z] of puffs.slice(1, 4)) {
      shape.tube([[top[0] * 0.4, 2.2, top[2] * 0.4, 0.25], [x * 0.8, y - 0.6, z * 0.8, 0.12]], 3, roughBark(rand), turn);
    }
  } else if (level === 1) {
    shape.tube([[0, BURIED, 0, trunk * 1.3], [0, crown + 5, 0, 0]], 3, bark);
  } else {
    farTrunk(shape, trunk * 1.2, crown + 6, bark);
  }
  return shape;
}

function birch(kind, seed, level) {
  const { crown, trunk } = kind;
  const rand = random(seed);
  const shape = new Shape();
  const turn = rand() * TURN;
  const puffs = [[0, 8.6, 0, 1.9, 1.75]];
  for (let i = 0; i < 6; i++) {
    const t = [0.12, 0.45, 0.78, 0.28, 0.6, 0.92][i];
    const a = turn + i * 2.3 + (rand() - 0.5) * 0.6;
    const r = lerp(1.45, 0.95, t) + rand() * 0.25;
    const d = (2.9 - r) * (0.2 + 0.8 * Math.sin(Math.PI * (0.15 + 0.8 * t))) * (0.8 + rand() * 0.2);
    puffs.push([Math.cos(a) * d, lerp(crown + 1.6, 11.6, t), Math.sin(a) * d, r, 1.2]);
  }
  crownOf(shape, puffs, [0, 8.6, 0, 2.6, 1.7], level, rand);
  finishLeaves(shape, kind, rand);

  if (level === 0) {
    const lean = [(rand() - 0.5) * 0.7, (rand() - 0.5) * 0.7];
    const heights = [BURIED, 0.5, 0.75, 1.7, 1.85, 3.0, 3.2, 4.3, 7];
    const stem = heights.map((y) => [lean[0] * (y / 7) ** 2, y, lean[1] * (y / 7) ** 2, trunk * lerp(1.1, 0.55, Math.max(0, y) / 7)]);
    shape.tube(stem, 5, (k) => (k % 2 === 1 && rand() < 0.6 ? darkBark : paleBark));
  } else if (level === 1) {
    shape.tube([[0, BURIED, 0, trunk * 1.3], [0, crown + 6, 0, 0]], 3, paleBark);
  } else {
    farTrunk(shape, trunk * 1.2, crown + 6, paleBark);
  }
  return shape;
}

const MAKERS = { pine: conifer, fir: conifer, oak, birch };

/** Every tree shape: one entry per kind and variant, each with its three levels of detail, finest first. */
export function treeShapes() {
  return TREE_KINDS.flatMap((kind, k) =>
    Array.from({ length: VARIANTS }, (_, v) =>
      [0, 1, 2].map((level) => MAKERS[kind.id](kind, 100 + k * 40 + v * 7, level).pack((x, y) => 0.5 * Math.max(0, y / kind.height) ** 2)),
    ),
  );
}
