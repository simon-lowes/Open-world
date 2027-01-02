// What people have put up and left lying about in the yards of the castles.
// Everything here is small and seen from a few steps away. Each thing is drawn at the origin of the current part.

import { box, slab } from './parts.js';
import { paint } from './shape.js';
import { rect, ring, round, sweep } from './walls.js';

const STRAW = paint(0xd2ab52, 0xb58c3c, 0.1);
const CANVAS = paint(0xe6d9b8, 0xd8c8a2, 0.04);
const SACK = paint(0xb99f73, 0xa58a60, 0.06);
const WATER = paint(0x3d7f8c, 0x34707f, 0.05);
const EARTH = paint(0x7d6244, 0x6d5439, 0.08);
const RED = paint(0xa33c2d, 0x923427, 0.05);
const FRUIT = [paint(0xb8432f), paint(0xd9912f), paint(0x8aa040), paint(0xd8c25a)];

/** A low ring of stone around a tree, filled with earth. */
export function kerb(shape) {
  const { trim } = shape.paints;
  sweep(shape, ring(round(9, 1.7)), [[-0.5, 0], [0.4, 0, trim], [0.4, -0.35, trim], [0.28, -0.35, trim], [0.28, -1.6, EARTH]]);
  shape.solidRound(0, 0, 1.7, 0.4);
}

export function barrel(shape) {
  const { wood, iron } = shape.paints;
  sweep(shape, ring(round(8, 0.36)), [[-0.1, 0], [0.22, 0.05], [0.3, 0.06, iron], [0.72, 0.06], [0.8, 0.05, iron], [1.02, 0], [1.02, -0.06, iron], [0.94, -0.06], [0.94, -0.33]], { paint: wood, fine: 2 });
  shape.solidRound(0, 0, 0.42, 1.02);
}

export function crate(shape, size) {
  const { wood } = shape.paints;
  const [half, rim] = [size / 2, size / 2 + 0.04];
  box(shape, [-half, half], [0, size - 0.1], [-half, half], wood, { light: 1.35 });
  box(shape, [-rim, rim], [size - 0.1, size], [-rim, rim], wood, { light: 1.6, under: true });
  shape.solidBox(0, 0, rim * 2, rim * 2, size, 'wood');
}

/** A full sack, tied at the top. */
export function sack(shape) {
  sweep(shape, ring(round(6, 0.34)), [[-0.1, -0.04], [0.3, 0.04], [0.62, -0.1], [0.74, -0.25], [0.88, -0.17], [0.88, -0.33]], { paint: SACK, fine: 2 });
  shape.solidRound(0, 0, 0.34, 0.74);
}

export function trough(shape) {
  const { wood } = shape.paints;
  sweep(shape, ring(rect(2.3, 0.75)), [[-0.1, -0.06], [0.62, 0, wood], [0.62, -0.09, wood], [0.5, -0.09, wood], [0.5, -0.37, WATER]], { paint: wood, fine: 0.5 });
  shape.solidBox(0, 0, 2.3, 0.75, 0.62);
}

/** Bales of straw, stacked. */
export function bales(shape) {
  for (const [x, y, z, turn] of [[-0.75, 0, 0, 3], [0.75, 0, 0.05, -4], [0, 0, -1.05, 88], [-0.1, 0.72, -0.15, 8]]) {
    shape.place([x, y, z], turn, () => box(shape, [-0.7, 0.7], [y ? 0 : -0.05, 0.72], [-0.42, 0.42], STRAW, { light: 0.95 }));
  }
  shape.solidBox(0, -0.4, 3, 1.9, 0.72);
  shape.solidBox(-0.1, -0.15, 1.5, 0.95, 1.44);
}

/** Firewood stacked against a wall behind it. Its front shows the ends of the logs. */
export function logs(shape) {
  const end = paint(0xc9a877, 0xb8925f, 0.08);
  const r = 0.2;
  for (const [row, count] of [[0, 7], [1, 6], [2, 5]]) {
    for (let i = 0; i < count; i++) {
      const [x, y] = [(i - (count - 1) / 2) * 2 * r, r + row * r * 1.75];
      const out = 0.4 + 0.12 * shape.random();
      pole(shape, [x, y, -0.6], [x, y, out], r, 6, shape.paints.wood, end);
    }
  }
  shape.solidBox(0, -0.05, 2.9, 1.1, 1.1);
}

/** The keeper's log, across the way they look. It is as solid as whoever sits on it, so nobody gets on top of either. */
export function seat(shape) {
  const { wood } = shape.paints;
  const cut = paint(0xd6b98a, 0xc4a06c, 0.05);
  pole(shape, [-0.62, 0.17, -0.15], [0.64, 0.17, -0.12], 0.2, 8, wood, wood);
  pole(shape, [-0.65, 0.17, -0.15], [0.67, 0.17, -0.12], 0.165, 8, cut, cut); // the bark ends a little earlier
  shape.solidBox(0, 0.12, 1.32, 0.95, 1.42);
}

export function bench(shape) {
  const { wood } = shape.paints;
  for (const x of [-0.75, 0.75]) box(shape, [x - 0.08, x + 0.08], [-0.1, 0.44], [-0.18, 0.18], wood);
  box(shape, [-1.05, 1.05], [0.44, 0.54], [-0.24, 0.24], wood, { light: 1.25, under: true });
  shape.solidBox(0, 0, 2.1, 0.48, 0.54, 'wood');
}

/** A man of straw on a post, to practise sword strokes on. */
export function dummy(shape) {
  const { wood, cloth } = shape.paints;
  pole(shape, [0, -0.2, 0], [0, 1.95, 0], 0.08, 5, wood);
  pole(shape, [-0.8, 1.42, 0], [0.8, 1.42, 0], 0.07, 5, wood);
  sweep(shape, ring(round(7, 0.26)), [[0.75, -0.12], [0.95, 0.02], [1.02, 0.04, cloth], [1.12, 0.03, cloth], [1.45, 0.05], [1.56, -0.12], [1.56, -0.2]], { paint: STRAW, fine: 2 });
  sweep(shape, ring(round(6, 0.17)), [[1.58, -0.08], [1.72, 0.01], [1.9, 0], [2.02, -0.14]], { paint: SACK, fine: 2 });
  shape.solidRound(0, 0, 0.35, 2);
}

/** A target of straw for archers, on three legs, with a few arrows in it. */
export function target(shape) {
  const { wood } = shape.paints;
  const [n, thick] = [12, 0.22];
  const lean = (r, i, z) => { // a point on a disc that leans back a little
    const angle = (i / n) * Math.PI * 2;
    return [r * Math.sin(angle), 1.3 + r * Math.cos(angle), z - 0.12 * r * Math.cos(angle)];
  };
  const rings = [[0.78, STRAW], [0.6, CANVAS], [0.42, RED], [0.2, CANVAS], [0]];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k + 1 < rings.length; k++) {
      const [[r, paint], [s]] = [rings[k], rings[k + 1]];
      shape.quad(lean(r, i + 1, 0), lean(r, i, 0), lean(s, i, 0), lean(s, i + 1, 0), shape.shade(paint, 20));
    }
    const r = rings[0][0];
    shape.quad(lean(r, i, 0), lean(r, i + 1, 0), lean(r, i + 1, -thick), lean(r, i, -thick), shape.shade(STRAW, 20, 0.85));
    shape.tri(lean(0, 0, -thick), lean(r, i, -thick), lean(r, i + 1, -thick), shape.shade(STRAW, 20, 0.7));
  }
  for (const side of [-1, 1]) pole(shape, [side * 0.62, -0.1, 0.12], [side * 0.3, 1.9, -thick - 0.12], 0.05, 5, wood);
  pole(shape, [0, -0.1, -1], [0, 1.8, -thick - 0.1], 0.05, 5, wood);
  for (const [x, y, out] of [[0.12, 1.42, 0.52], [-0.24, 1.2, 0.46], [0.3, 1.02, 0.5]]) {
    pole(shape, [x, y, -0.05], [x * 1.1, y + 0.05, out], 0.014, 3, wood);
    pole(shape, [x * 1.07, y + 0.035, out - 0.13], [x * 1.1, y + 0.05, out + 0.01], 0.035, 3, CANVAS);
  }
  shape.solidBox(0, -0.3, 1.5, 1.3, 2.1);
}

/** Spears and shields on a rack against the wall behind it. */
export function rack(shape) {
  const { wood, iron, cloth } = shape.paints;
  for (const x of [-1.3, 1.3]) box(shape, [x - 0.07, x + 0.07], [-0.1, 1.5], [0.1, 0.24], wood);
  for (const y of [0.45, 1.36]) box(shape, [-1.4, 1.4], [y, y + 0.1], [0.24, 0.32], wood, { light: 1.2, under: true });
  for (const [i, x] of [-1.05, -0.72, -0.4].entries()) {
    const top = 2.25 + 0.12 * (i % 2);
    pole(shape, [x, 0, 0.62], [x, top, 0.25], 0.03, 5, wood);
    pole(shape, [x, top, 0.25], [x, top + 0.14, 0.225], 0.055, 4, iron);
    shape.place([x, top + 0.14, 0.225], 0, () => sweep(shape, ring(round(4, 0.075)), [[0, 0], [0.26, -0.053]], { paint: iron }));
  }
  for (const [x, paint, mark] of [[0.2, cloth, RED], [0.92, RED, cloth]]) {
    const at = ([u, v], z = 0) => [x + u, 0.92 + v, 0.42 - 0.13 * v + z];
    const rim = [[-0.3, 0.42], [-0.3, -0.05], [0, -0.52], [0.3, -0.05], [0.3, 0.42]];
    const boss = [0, 0.05];
    rim.forEach((a, i) => { // its five pieces meet in the middle, which stands out
      const b = rim[(i + 1) % rim.length];
      shape.tri(at(a), at(b), at(boss, 0.1), shape.shade(i % 2 ? paint : mark, 20, 1 - 0.05 * i));
      shape.quad(at(b), at(a), at(a, -0.05), at(b, -0.05), shape.shade(iron, 20, 1.4));
    });
  }
  shape.solidBox(0, 0.32, 2.9, 0.72, 1.5);
}

/** An anvil on a block of wood. */
export function anvil(shape) {
  const { wood, iron } = shape.paints;
  sweep(shape, ring(round(8, 0.36)), [[-0.1, 0.03], [0.5, 0], [0.5, -0.33, paint(0xc9a877, 0xb8925f, 0.08)]], { paint: wood, fine: 2 });
  box(shape, [-0.2, 0.2], [0.5, 0.6], [-0.14, 0.14], iron, { light: 1.6 });
  box(shape, [-0.12, 0.12], [0.6, 0.72], [-0.08, 0.08], iron, { light: 1.6 });
  box(shape, [-0.3, 0.26], [0.72, 0.88], [-0.12, 0.12], iron, { light: 1.9, under: true });
  pole(shape, [0.26, 0.8, 0], [0.56, 0.84, 0], 0.055, 5, iron);
  shape.solidRound(0, 0, 0.4, 0.88);
}

/** A round pole or log between two points, with n sides and flat ends. */
export function pole(shape, from, to, r, n, paint, ends = paint) {
  const along = to.map((v, i) => v - from[i]);
  const length = Math.hypot(...along);
  const [x, y, z] = along.map((v) => v / length);
  const across = Math.hypot(x, z) < 0.1 ? [1, 0, 0] : [z / Math.hypot(x, z), 0, -x / Math.hypot(x, z)];
  const up = [y * across[2] - z * across[1], z * across[0] - x * across[2], x * across[1] - y * across[0]];
  const around = (end) => Array.from({ length: n }, (_, i) => {
    const angle = ((i + 0.5) / n) * Math.PI * 2;
    return end.map((v, k) => v + r * (across[k] * Math.cos(angle) + up[k] * Math.sin(angle)));
  });
  const [a, b] = [around(from), around(to)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    shape.quad(a[i], a[j], b[j], b[i], shape.shade(paint, a[i][1]));
  }
  const color = [shape.shade(ends, from[1]), shape.shade(ends, to[1])];
  for (let i = 1; i + 1 < n; i++) {
    shape.tri(a[0], a[i + 1], a[i], color[0]);
    shape.tri(b[0], b[i], b[i + 1], color[1]);
  }
}

/** A well with a winch, under a little roof. */
export function well(shape) {
  const { wood, trim, dark } = shape.paints;
  sweep(shape, ring(round(10, 1.25)), [[-0.5, 0.08], [0.72, 0], [0.72, 0.12, trim], [0.95, 0.12, trim], [0.95, -0.34, trim], [0.1, -0.34, dark], [0.1, -1.2, WATER]], { fine: 0.9 });
  for (const x of [-1, 1]) box(shape, [x * 1.12 - 0.1, x * 1.12 + 0.1], [0.9, 2.75], [-0.1, 0.1], wood);
  pole(shape, [-1.35, 1.9, 0], [1.35, 1.9, 0], 0.13, 6, wood);
  pole(shape, [0.1, 1.05, 0], [0.1, 1.8, 0], 0.035, 4, SACK);
  sweep(shape, ring(round(7, 0.2)), [[0.7, 0], [1.08, 0.05], [1.08, -0.18]], { paint: wood });
  roof(shape, { width: 2.3, length: 3.2, eaves: 2.5, ridge: 3.6 });
  shape.solidRound(0, 0, 1.4, 3);
}

/** A small roof with two slopes, seen from all sides. Its ridge runs from left to right. */
function roof(shape, { width, length, eaves, ridge, thick = 0.14 }) {
  const { roof, wood } = shape.paints;
  const [x, z] = [length / 2, width / 2];
  slab(shape, [[-x, eaves, z], [x, eaves, z], [x, ridge, 0], [-x, ridge, 0]], thick, roof, wood);
  slab(shape, [[x, eaves, -z], [-x, eaves, -z], [-x, ridge, 0], [x, ridge, 0]], thick, roof, wood);
}

/** A market stall under a striped awning. Its front is where the customers stand. */
export function stall(shape, cloth, first) {
  const { wood } = shape.paints;
  const [x, back, front] = [1.7, -1.1, 0.9];
  for (const side of [-1, 1]) {
    pole(shape, [side * x, -0.2, back], [side * x, 3.35, back], 0.08, 5, wood);
    pole(shape, [side * x, -0.2, front], [side * x, 2.6, front], 0.08, 5, wood);
  }
  const stripes = 6;
  for (let i = 0; i < stripes; i++) {
    const [l, r] = [i, i + 1].map((k) => (k / stripes - 0.5) * (2 * x + 0.5));
    const paint = i % 2 ? CANVAS : cloth;
    const [a, b, c, d] = [[l, 2.45, front + 0.45], [r, 2.45, front + 0.45], [r, 3.4, back - 0.1], [l, 3.4, back - 0.1]];
    const hem = [[l, 2.12, front + 0.47], [r, 2.12, front + 0.47]];
    shape.quad(a, b, c, d, shape.shade(paint, 20));
    shape.quad(d, c, b, a, shape.shade(paint, 20, 0.6));
    shape.quad(hem[0], hem[1], b, a, shape.shade(paint, 20, 0.92));
    shape.quad(a, b, hem[1], hem[0], shape.shade(paint, 20, 0.6));
  }
  box(shape, [-x, x], [0, 0.86], [0.1, front - 0.1], wood);
  box(shape, [-x - 0.1, x + 0.1], [0.86, 0.96], [-0.05, front], wood, { light: 1.25, under: true });
  for (let i = 0; i < 4; i++) {
    const at = (i - 1.5) * 0.82;
    heap(shape, at, 0.96, 0.42, 0.33, FRUIT[(first + i) % FRUIT.length]);
  }
  shape.solidBox(0, 0.4, 2 * x + 0.3, 1.1, 3); // nobody gets up under the awning
  for (const side of [-1, 1]) shape.solidRound(side * x, back, 0.1, 3.3);
}

/** A tray with a heap of something in it. */
function heap(shape, x, y, z, r, paint) {
  box(shape, [x - r, x + r], [y, y + 0.16], [z - r, z + r], shape.paints.wood, { light: 1.1 });
  const [top, h] = [y + 0.16, 0.24];
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [x + a * r * 0.85, top, z + b * r * 0.85]);
  corners.forEach((c, i) => shape.tri(c, corners[(i + 1) % 4], [x + 0.04, top + h, z - 0.05], shape.shade(paint, 20, i === 2 ? 0.8 : 1)));
}

/** A two-wheeled cart loaded with hay, resting on its shafts. */
export function cart(shape) {
  const { wood } = shape.paints;
  const tip = (x, y, z) => [x, y + (z + 0.2) * -0.12, z]; // leaning forward onto the shafts
  box(shape, [-0.75, 0.75], [0.85, 1.05], [-1.5, 1.3], wood, { at: tip, under: true });
  for (const side of [-1, 1]) {
    box(shape, [side * 0.75 - 0.06, side * 0.75 + 0.06], [1.05, 1.5], [-1.5, 1.3], wood, { at: tip, light: 1.15 });
    box(shape, [side * 0.55 - 0.05, side * 0.55 + 0.05], [0.8, 0.92], [1.3, 3.4], wood, { at: (x, y, z) => [x, y - (z - 1.3) * 0.3 - 0.15, z], under: true });
    pole(shape, [side * 0.88, 0.72, -0.2], [side * 1.02, 0.72, -0.2], 0.72, 10, wood, wood);
    pole(shape, [side * 1.02, 0.72, -0.2], [side * 1.12, 0.72, -0.2], 0.14, 6, shape.paints.iron);
  }
  sweep(shape, ring([[-0.7, 1.2], [0.7, 1.2], [0.75, -1.4], [-0.75, -1.4]]), [[1.05, -0.05], [1.65, 0.1], [2.05, -0.3], [2.15, -0.7]], { paint: STRAW, fine: 2 });
  shape.solidBox(0, -0.1, 2.3, 3, 2);
  shape.solidBox(0, 2.3, 1.3, 2, 0.75);
}
