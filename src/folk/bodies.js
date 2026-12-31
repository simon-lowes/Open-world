// What the stone folk are made of. The names match the rows in poses.js. Nothing here needs a browser.

import { lin } from '../config.js';
import { Shape } from '../plants/shape.js';
import { random } from '../world/noise.js';
import { stone } from './stones.js';

/** The colour of their stone, by the place where they lay: boulders of the slopes, cobbles of the river, blocks of the ruined hall. */
export const STONE = { slope: lin(0x7d756c), river: lin(0x747571), hall: lin(0x857f70), wet: lin(0x7a746c), pale: lin(0x918a80), ward: lin(0x787672), deep: lin(0x838d96) };

const man = {
  hood: { size: [1.08, 1.12, 0.62], seed: 11, block: 1.28, cuts: 15, moss: 0.6, mossy: [0, 0.3, 1], planes: [[0.16, 0.3, -1, 0.42], [-0.22, 0.02, -1, 0.4], [0.1, -0.3, -1, 0.44]] },
  chest: { size: [0.92, 0.66, 0.62], seed: 5, block: 1.3, cuts: 12, narrow: [0.16, 0.05] },
  hip: { size: [0.66, 0.36, 0.5], seed: 8, block: 1.32, cuts: 9, light: 0.95 },
  brow: { size: [0.46, 0.28, 0.44], seed: 21, block: 1.24, cuts: 8, moss: 0.25, mossy: [0, 1, 0.3], planes: [[0, -0.42, -1, 0.96]] },
  jaw: { size: [0.34, 0.17, 0.32], seed: 17, block: 1.35, cuts: 8, light: 0.95, planes: [[0, 0.3, -1, 0.86]] },
  armR: { size: [0.31, 0.42, 0.32], seed: 31, block: 1.28, cuts: 9, moss: 0.3, mossy: [0.4, 0.6, 0.6] },
  armL: { size: [0.36, 0.4, 0.35], seed: 37, block: 1.35, cuts: 9, moss: 0.35, mossy: [-0.4, 0.6, 0.6] },
  foreR: { size: [0.35, 0.46, 0.36], seed: 41, block: 1.24, cuts: 9 },
  foreL: { size: [0.31, 0.45, 0.35], seed: 43, block: 1.4, cuts: 10 },
  handR: { size: [0.33, 0.33, 0.2], seed: 53, block: 1.35, cuts: 8 },
  handL: { size: [0.34, 0.32, 0.2], seed: 59, block: 1.4, cuts: 8 },
  legR: { size: [0.38, 0.38, 0.4], seed: 61, block: 1.3, cuts: 9, light: 0.96 },
  legL: { size: [0.35, 0.38, 0.37], seed: 67, block: 1.3, cuts: 9, light: 0.96 },
  footR: { size: [0.38, 0.2, 0.44], seed: 71, block: 1.25, cuts: 8, light: 0.94 },
  footL: { size: [0.42, 0.21, 0.42], seed: 73, block: 1.3, cuts: 8, light: 0.94 },
  bitA: { size: [0.25, 0.17, 0.22], seed: 83, block: 1.4, cuts: 7, light: 1.03 },
  bitB: { size: [0.21, 0.2, 0.2], seed: 89, block: 1.45, cuts: 7 },
  core: { size: [0.3, 0.5, 0.28], seed: 3, block: 1.7, cuts: 8, glow: true },
};

const small = {
  hood: { size: [0.56, 0.6, 0.34], seed: 114, block: 1.28, cuts: 12, moss: 0.55, mossy: [0, 0.3, 1], planes: [[0.16, 0.3, -1, 0.42], [-0.2, -0.05, -1, 0.42]] },
  chest: { size: [0.44, 0.38, 0.38], seed: 105, block: 1.35, cuts: 9, narrow: [0.12, 0] },
  brow: { size: [0.3, 0.18, 0.28], seed: 121, block: 1.24, cuts: 7, moss: 0.25, mossy: [0, 1, 0.3], planes: [[0, -0.42, -1, 0.96]] },
  jaw: { size: [0.22, 0.11, 0.2], seed: 117, block: 1.35, cuts: 6, light: 0.95, planes: [[0, 0.3, -1, 0.86]] },
  armR: { size: [0.18, 0.24, 0.18], seed: 131, block: 1.35, cuts: 7 },
  armL: { size: [0.17, 0.25, 0.19], seed: 137, block: 1.35, cuts: 7, moss: 0.3, mossy: [-0.4, 0.6, 0.6] },
  handR: { size: [0.2, 0.2, 0.12], seed: 153, block: 1.35, cuts: 7 },
  handL: { size: [0.21, 0.19, 0.12], seed: 159, block: 1.4, cuts: 7 },
  footR: { size: [0.2, 0.13, 0.28], seed: 171, block: 1.3, cuts: 7, light: 0.95 },
  footL: { size: [0.2, 0.13, 0.28], seed: 173, block: 1.3, cuts: 7, light: 0.95 },
  core: { size: [0.14, 0.2, 0.14], seed: 3, block: 1.7, cuts: 5, glow: true },
};

/** A young fir that has taken root on a boulder. It grows along +z, away from the back that carries it. */
function sapling(tall, [rootX, rootY, rootZ]) {
  const rand = random(77);
  const shape = new Shape();
  shape.tube([[0, -0.1, 0, 0.035 * tall], [0.01, 0.4 * tall, 0, 0.026 * tall], [0, 0.9 * tall, 0, 0.008]], 5, lin(0x5d4632));
  const greens = [0x35583a, 0x2f5038, 0x3f633f].map(lin);
  [[0.2, 0.3, 0.52], [0.42, 0.24, 0.72], [0.62, 0.17, 0.88], [0.78, 0.1, 1]].forEach(([low, wide, top], k) => {
    const sides = 7 - (k > 1);
    const rim = Array.from({ length: sides }, (_, i) => {
      const a = ((i + k * 0.5) / sides) * Math.PI * 2;
      const r = wide * tall * (0.8 + 0.4 * rand());
      return [Math.cos(a) * r, (low - 0.05 * rand()) * tall, Math.sin(a) * r];
    });
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % sides];
      const out = [p[0] + q[0], 0.4, p[2] + q[2]];
      const green = greens[Math.floor(rand() * 3)].map((v) => v * (0.9 + 0.25 * rand()));
      shape.facet(p, q, [0, top * tall, 0], out, green);
      shape.facet(p, q, [0, (low + 0.06) * tall, 0], [0, -1, 0], green.map((v) => v * 0.5));
    });
  });
  const position = [];
  const color = [];
  for (const { corners, color: paint } of shape.facets) for (const [x, y, z] of corners) {
    position.push(x + rootX, rootY - z, rootZ + y);
    color.push(...paint);
  }
  return { position, color, own: position.filter((_, i) => i % 3 === 0).map(() => 0) };
}

/** The large one: the same boulders, other stones, heavier limbs, and a sapling in the moss on its back. */
const heavier = { armR: 1.12, armL: 1.12, foreR: 1.16, foreL: 1.14, handR: 1.16, handL: 1.12, legR: 1.1, legL: 1.1, footR: 1.1, footL: 1.1, hood: 1.06 };
const big = Object.fromEntries(
  Object.entries(man).map(([name, is]) => [name, { ...is, seed: is.seed + 200, size: is.size.map((v) => v * 1.75 * (heavier[name] ?? 1)), cuts: is.cuts + 3, moss: name === 'hood' ? 0.8 : is.moss }]),
);

big.hood.grows = sapling(1.15, [0.12, 0.1, 0.42]);

const slabs = {
  hood: [1.12, 1.04, 0.95], chest: [1.1, 1.02, 1.0],
  foreR: [1.45, 1.18, 0.65], foreL: [1.55, 1.18, 0.65],
  handR: [1.55, 1.3, 0.85], handL: [1.55, 1.32, 0.85],
};
const ward = Object.fromEntries(
  Object.entries(man).map(([name, is]) => [name, {
    ...is,
    seed: is.seed + 300,
    block: /^(fore|hand)/.test(name) ? 1.12 : is.block,
    moss: is.moss ? is.moss * 0.45 : undefined,
    size: is.size.map((v, k) => v * 1.15 * (slabs[name]?.[k] ?? 1)),
  }]),
);

/** Three frost-split slate fins jutting from the back slab of a deep-cold giant. */
function ridges(tall, [rx, ry, rz]) {
  const shape = new Shape();
  const paints = [0x8c969f, 0x747e87, 0x9aa4ad].map(lin);
  [[-0.28, -0.1, 0.85], [0.04, 0.06, 1.0], [0.32, -0.06, 0.78]].forEach(([ox, oy, h], idx) => {
    const top = [ox * tall, oy * tall, h * tall];
    const base = [[ox - 0.14, oy - 0.1], [ox + 0.14, oy - 0.08], [ox + 0.08, oy + 0.14], [ox - 0.12, oy + 0.12]]
      .map(([x, y]) => [x * tall, y * tall, -0.08 * tall]);
    base.forEach((p, i) => {
      const q = base[(i + 1) % 4];
      shape.facet(p, q, top, [p[0] + q[0] - 2 * top[0], p[1] + q[1] - 2 * top[1], 0.35], paints[(idx + i) % 3]);
    });
  });
  const position = [];
  const color = [];
  for (const { corners, color: paint } of shape.facets) for (const [x, y, z] of corners) {
    position.push(x + rx, ry + y, rz + z);
    color.push(...paint);
  }
  return { position, color, own: position.filter((_, i) => i % 3 === 0).map(() => 0) };
}

const elder = Object.fromEntries(
  Object.entries(man).map(([name, is]) => [name, {
    ...is,
    seed: is.seed + 400,
    block: is.glow ? is.block : 1.18,
    size: is.size.map((v) => v * 2.0 * (heavier[name] ?? 1)),
    cuts: is.cuts + 4,
    moss: is.moss ? 0.12 : undefined,
  }]),
);
elder.hood.grows = ridges(0.6, [0.04, 0.12, 0.52]);

export const BODIES = { man, small, ward, big, elder };

/** One shape for all boulders of a kind: `stone` says which boulder each corner belongs to, and `own` where its colour applies (2 on the light inside). */
export function bodyOf(kind, names) {
  const all = { position: [], normal: [], color: [], stone: [] };
  names.forEach((name, i) => {
    const is = BODIES[kind][name];
    const tone = is.glow ? 1 : 0.88 + 0.22 * ((is.seed * 0.618) % 1); // no two boulders of quite the same shade
    for (const made of [stone(is), is.grows]) {
      if (!made) continue;
      all.position.push(...made.position);
      all.color.push(...made.color.map((v) => v * tone));
      for (let k = 0; k < made.own.length; k++) all.stone.push(i, is.glow ? 2 : made.own[k]);
    }
  });
  const p = all.position;
  for (let i = 0; i < p.length; i += 9) {
    const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
    const v = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    for (let k = 0; k < 3; k++) all.normal.push(...n.map((x) => x / l));
  }
  return all;
}
