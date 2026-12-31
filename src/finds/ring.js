// The standing stones: a weathered ring of wind-split monoliths and old quarry slabs at the head of the alpine basin,
// framing the southern pass and anchoring the final deep-cold stone giant.

import { box } from '../castles/parts.js';
import { paint } from '../castles/shape.js';
import { fallen } from './broken.js';

/** Pale frost-split granite with muted lichen on the upper stone faces. */
export const style = {
  seed: 83,
  deep: 1.8,
  fine: 1.3,
  paints: {
    stone: paint(0x9a9c9e, 0x7b7f84, 0.08),
    trim: paint(0xbec0bf, 0xa2a5a6, 0.06),
    floor: paint(0x888884, 0x747470, 0.06),
    moss: paint(0x7c8662, 0x67704f, 0.09),
  },
};

const RING_R = 8.4; // clear central arena radius (~7 m inside stone inner faces)

/** A tapered, chipped upright monolith facing inward around origin. */
function monolith(shape, width, height, depth, { lean = 0, topSlope = 0.22 } = {}) {
  const { stone, moss } = shape.paints;
  const hw = width / 2;
  const hd = depth / 2;
  const rad = (lean * Math.PI) / 180;
  const at = (x, y, z) => [x * (1 - 0.14 * (y / height)) + Math.sin(rad) * y, y, z * (1 - 0.12 * (y / height))];
  box(shape, [-hw, hw], [-shape.deep, height], [-hd, hd], stone, { at, slope: topSlope, light: 0.98 });
  // Cap slab tinted with high-altitude lichen.
  const cap = [[-hw, height - topSlope, hd], [hw, height - topSlope, hd], [hw, height, -hd], [-hw, height, -hd]].map(([x, y, z]) => at(x, y + 0.04, z));
  shape.quad(...cap, shape.shade(moss, height, 1.04));
  shape.solidBox(Math.sin(rad) * (height * 0.25), 0, width + 0.15, depth + 0.15, height - topSlope * 0.5);
}

export function draw(shape) {
  // Flat worn stone flagging ring in the middle so the deep-cold fight sits on crisp, level footing.
  const segs = 12;
  const r = 7.4;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const col = shape.shade(shape.paints.floor, 0, i % 2 ? 1.08 : 1.0);
    shape.tri([0, 0.05, 0], [r * Math.sin(a0), 0.05, r * Math.cos(a0)], [r * Math.sin(a1), 0.05, r * Math.cos(a1)], col);
  }
  shape.solidRound(0, 0, r + 0.2, 0.05);

  // Entrance gateway trilithon facing south (+z) towards the tarn and the pass.
  for (const sx of [-2.4, 2.4]) {
    shape.place([sx, 0, RING_R], 0, () => monolith(shape, 1.55, 6.2, 1.35, { topSlope: 0.08 }));
  }
  shape.place([0, 6.0, RING_R], 0, () => {
    box(shape, [-3.35, 3.35], [0, 1.15], [-0.82, 0.82], shape.paints.trim, { light: 1.05, under: true });
    shape.upon(6.0, 0, () => shape.solidBox(0, 0, 6.7, 1.65, 1.15));
  });

  // Standing monoliths spaced around the perimeter with wide gaps so nobody gets trapped.
  const standing = [
    [-40, 1.5, 5.4, 1.1, 4],
    [-82, 1.7, 6.6, 1.25, -3],
    [-128, 1.4, 4.9, 1.05, 5],
    [-166, 1.9, 7.2, 1.35, -2], // tall north capstone facing the crags
    [152, 1.55, 6.1, 1.15, 3],
    [110, 1.65, 5.2, 1.1, -4],
    [68, 1.5, 5.9, 1.2, 2],
    [34, 1.45, 4.4, 1.05, -5],
  ];
  for (const [deg, w, h, d, lean] of standing) {
    const a = (deg * Math.PI) / 180;
    shape.place([RING_R * Math.sin(a), 0, RING_R * Math.cos(a)], -deg, () => monolith(shape, w, h, d, { lean }));
  }

  // Fallen quarry blocks resting outside the ring edge to complete the ancient quarry feel.
  fallen(shape, [-7.8, 6.8], [2.4, 1.05, 1.15], 32, 8);
  fallen(shape, [8.1, -5.8], [2.6, 0.95, 1.2], -46, 12);
  fallen(shape, [-5.6, -9.2], [2.1, 0.9, 1.1], 18, 6);
  fallen(shape, [6.4, 7.8], [1.9, 0.85, 1.0], -18, 10);
}
