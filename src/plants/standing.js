// Everything that stands in the valley, trees and rocks alike, as one long list the graphics card can read.
// Neighbours in the valley are neighbours in the list, so any short stretch of it is one patch of land.

import { lin, PALETTE, TREE_KINDS } from '../config.js';
import { hash } from '../world/noise.js';
import { ROCKS } from './rocks.js';
import { mix } from './shape.js';
import { VARIANTS } from './trees.js';

/** Numbers stored for one plant: x, y, z, size, turn, shape, reach, red, green, blue, slope along x, slope along z. */
export const NUMBERS_PER_PLANT = 12;

const PATCH = 32; // things looked at together when the full trees around the player are picked
const CELL = 256; // things drawn together at the middle level of detail
const REGION = 1024; // things drawn together at the far level
const ALWAYS = 1e6; // the reach of trees: they never fade away
const ROCK_REACH = 420; // small stones fade out before they turn into single flickering pixels
const LEAN = 0.6; // how far a rock on a slope leans with the ground

const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const tones = (...hex) => hex.map(lin);
const pick = (list, t) => {
  const at = Math.min(0.9999, Math.max(0, t)) * (list.length - 1);
  return blend(list[Math.floor(at)], list[Math.floor(at) + 1], at % 1);
};

const GREEN = {
  pine: tones(0x2f5a45, PALETTE.pine, PALETTE.pineLight, 0x6f8240),
  fir: tones(0x23473f, PALETTE.fir, 0x33573a, 0x466436),
  oak: tones(0x4c7032, 0x5d8036, PALETTE.leaf, 0x86993c),
  birch: tones(0x6f8f3c, 0x88a344, 0x9cae4a),
};
const AUTUMN = {
  oak: tones(0xb9963a, PALETTE.leafGold, 0xc67a30, PALETTE.leafRust),
  birch: tones(0xc2a945, PALETTE.leafGold, 0xdba63a),
};
const STONE = tones(PALETTE.rockDark, PALETTE.rock, PALETTE.scree, PALETTE.rockWarm);

/** Leaf colour of a tree: conifers go from blue-green to olive, and some broadleaf trees have turned. */
export function leafColor(kind, tint) {
  const { id } = TREE_KINDS[kind];
  if (!AUTUMN[id]) return pick(GREEN[id], tint);
  return tint < 0.72 ? pick(GREEN[id], tint / 0.72) : pick(AUTUMN[id], (tint - 0.72) / 0.28);
}

/** Place along a curve that visits every square of a 1024 by 1024 grid and only ever steps to a neighbour. */
function alongCurve(x, z) {
  let place = 0;
  for (let s = 512; s > 0; s >>= 1) {
    const right = x & s ? 1 : 0;
    const down = z & s ? 1 : 0;
    place += s * s * ((3 * right) ^ down);
    if (!down) {
      if (right) [x, z] = [1023 - x, 1023 - z];
      [x, z] = [z, x];
    }
  }
  return place;
}

/** Height of number i in the list. */
export const heightOf = (data, i) => {
  const o = i * NUMBERS_PER_PLANT;
  return data[o + 3] * (TREE_KINDS[Math.floor(data[o + 5] / VARIANTS)]?.height ?? 1);
};

/** The ball around the feet of a stretch of the list, and how tall the tallest thing in it is. */
function surround(data, from, to) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  let tall = 0;
  for (let i = from; i < to; i++) {
    for (let k = 0; k < 3; k++) {
      const v = data[i * NUMBERS_PER_PLANT + k];
      low[k] = Math.min(low[k], v);
      high[k] = Math.max(high[k], v);
    }
    tall = Math.max(tall, heightOf(data, i));
  }
  const [x, y, z] = low.map((v, k) => (v + high[k]) / 2);
  return { from, to, x, y, z, radius: Math.hypot(high[0] - x, high[1] - y, high[2] - z), tall };
}

/** @returns { data, patches, cells, regions }: the list, and small, larger and largest stretches of it that lie close together */
export function arrange({ trees, farTrees, rocks, normalAt }) {
  const count = trees.count + farTrees.count + rocks.count;
  const loose = new Float32Array(count * NUMBERS_PER_PLANT);
  let n = 0;
  const put = (list, i, shape, reach, color, slope) =>
    loose.set([list.x[i], list.y[i], list.z[i], list.size[i], list.turn[i], shape, reach, ...color, ...slope], n++ * NUMBERS_PER_PLANT);
  for (const list of [trees, farTrees]) {
    for (let i = 0; i < list.count; i++) {
      const kind = list.kind[i];
      const variant = Math.floor(hash(i, kind) * VARIANTS);
      const shade = 0.92 + 0.16 * hash(i, 99);
      put(list, i, kind * VARIANTS + variant, ALWAYS, leafColor(kind, list.tint[i]).map((v) => v * shade), [0, 0]);
    }
  }
  for (let i = 0; i < rocks.count; i++) {
    const [nx, ny, nz] = normalAt(rocks.x[i], rocks.z[i]);
    const shape = TREE_KINDS.length * VARIANTS + Math.floor(hash(i, 5) * ROCKS);
    put(rocks, i, shape, ROCK_REACH * rocks.size[i], pick(STONE, rocks.tint[i]), [(LEAN * nx) / ny, (LEAN * nz) / ny]);
  }

  // Sort along the curve.
  const [west, , north] = [0, 1, 2].map((k) => loose.reduce((v, w, o) => (o % NUMBERS_PER_PLANT === k ? Math.min(v, w) : v), Infinity));
  const [east, , south] = [0, 1, 2].map((k) => loose.reduce((v, w, o) => (o % NUMBERS_PER_PLANT === k ? Math.max(v, w) : v), -Infinity));
  const square = 1023.99 / Math.max(east - west, south - north, 1);
  const place = Float64Array.from({ length: count }, (_, i) =>
    alongCurve(Math.floor((loose[i * NUMBERS_PER_PLANT] - west) * square), Math.floor((loose[i * NUMBERS_PER_PLANT + 2] - north) * square)),
  );
  const order = Uint32Array.from({ length: count }, (_, i) => i).sort((a, b) => place[a] - place[b]);
  const data = new Float32Array(loose.length);
  order.forEach((from, to) => data.set(loose.subarray(from * NUMBERS_PER_PLANT, (from + 1) * NUMBERS_PER_PLANT), to * NUMBERS_PER_PLANT));

  const stretches = (length) =>
    Array.from({ length: Math.ceil(count / length) }, (_, i) => surround(data, i * length, Math.min(count, (i + 1) * length)));
  return { data, patches: stretches(PATCH), cells: stretches(CELL), regions: stretches(REGION) };
}
