// What the people who fled into the lake castle have put up in its yard, and what they brought along.
// Each thing is drawn at the origin of the current part.

import { box } from './parts.js';
import { paint } from './shape.js';
import { crate, pole } from './things.js';
import { rect, ring, round, sweep } from './walls.js';

const CANVAS = paint(0xe9dfc4, 0xdccfae, 0.04);
const ROPE = paint(0xa89467);
const SOUP = paint(0xb9b45e, 0xa6a350, 0.06);
const EARTH = paint(0x6f573d, 0x5f4a34, 0.08);
const STEM = paint(0xe8ead0, 0xd8dfb8, 0.04);
const LEAF = paint(0x4f8a4a, 0x3f7741, 0.1);
const NET = paint(0x8a8460, 0x767253, 0.12);
const LOG = paint(0xc9a877, 0xb8925f, 0.08); // where it is cut

/** A quad that is seen from both sides. */
function sheet(shape, a, b, c, d, paint, light = 1) {
  shape.quad(a, b, c, d, shape.shade(paint, 20, light));
  shape.quad(d, c, b, a, shape.shade(paint, 20, light * 0.9));
}

/** A fire in a ring of stones, and over it a great iron pot of soup that hangs from three poles. */
export function cookfire(shape) {
  const { trim, wood, iron, dark } = shape.paints;
  sweep(shape, ring(round(9, 0.95)), [[-0.2, 0.05], [0.27, 0], [0.27, -0.28, trim], [0.03, -0.32, dark], [0.03, -0.88, dark]], { fine: 1.6 });
  for (const turn of [15, 80, 140]) shape.place([0, 0.15, 0], turn, () => pole(shape, [-0.52, 0, 0.05], [0.5, 0.05, -0.04], 0.085, 6, wood));
  for (const turn of [40, 160, 280]) shape.place([0, 0, 0], turn, () => pole(shape, [0, -0.1, 1.25], [0, 2.95, -0.12], 0.05, 5, wood));
  pole(shape, [0, 1.95, 0], [0, 2.75, 0], 0.025, 4, iron);
  for (const x of [-1, 1]) pole(shape, [x * 0.6, 1.48, 0], [0, 2, 0], 0.022, 4, iron);
  sweep(shape, ring(round(10, 0.62)), [[0.74, -0.6], [0.74, -0.36], [0.92, -0.08], [1.2, 0], [1.42, -0.06], [1.46, 0.03], [1.52, 0.03], [1.52, -0.07], [1.44, -0.09, dark], [1.44, -0.6, SOUP]], { paint: iron });
  shape.solidRound(0, 0, 1.3, 2.95);
  shape.fire([0, 0.14, 0], 0.72);
}

/** A tent in broad stripes. It opens to the front, at z = 0, where its flaps hang almost shut. */
export function tent(shape, cloth, { wide = 2.7, long = 3.2, high = 2.15 } = {}) {
  const { wood, dark } = shape.paints;
  const [stripes, foot] = [5, -0.05];
  const line = [[wide / 2, foot], [wide * 0.22, high * 0.52], [0, high]]; // half of its cross-section: canvas sags a little
  for (const side of [-1, 1]) {
    for (let i = 0; i < stripes; i++) {
      const [front, back] = [(-i * long) / stripes, (-(i + 1) * long) / stripes];
      for (let k = 0; k < 2; k++) {
        const [[x0, y0], [x1, y1]] = [line[k], line[k + 1]];
        const corners = [[side * x0, y0, front], [side * x0, y0, back], [side * x1, y1, back], [side * x1, y1, front]];
        shape.quad(...(side > 0 ? corners : corners.reverse()), shape.shade(i % 2 ? CANVAS : cloth, 20, k ? 1.04 : 0.96));
      }
    }
    const [[x0, y0], [x1, y1], [, top]] = line;
    const edge = side > 0 ? 0.28 : 0.12; // how far the edge of each flap hangs from the middle
    const flap = [[side * edge, y0, 0.1], [side * x0, y0, 0], [side * x1, y1, 0], [0, top, 0], [side * edge * 0.5, y1, 0.06]];
    for (let i = 1; i + 1 < flap.length; i++) shape.tri(...(side > 0 ? [flap[0], flap[i], flap[i + 1]] : [flap[0], flap[i + 1], flap[i]]), shape.shade(CANVAS, 20, 0.94));
    const end = [[0, y0, -long], [side * x0, y0, -long], [side * x1, y1, -long], [0, top, -long]];
    for (const i of [1, 2]) shape.tri(...(side > 0 ? [end[0], end[i + 1], end[i]] : [end[0], end[i], end[i + 1]]), shape.shade(CANVAS, 20, 0.8));
  }
  shape.tri([-wide * 0.42, foot, -0.22], [wide * 0.42, foot, -0.22], [0, high * 0.9, -0.22], shape.shade(dark, 20, 0.7));
  pole(shape, [0, high + 0.02, 0.32], [0, high + 0.02, -long - 0.2], 0.04, 5, wood);
  pole(shape, [0.02, -0.1, 0.16], [0, high + 0.12, 0.16], 0.045, 5, wood);
  shape.solidBox(0, 0.1 - long / 2, wide + 0.3, long + 0.2, 2.6); // nobody stands on a tent, or slips between two of them
}

/** Something to wear, or to sleep under, hung out to dry: pieces of cloth, each from u0 to u1 along the line and from v0 to v1 below it. */
const CLOTHES = {
  sheet: [[-0.6, 0.6, 0, 1.45]],
  blanket: [[-0.45, 0.45, 0, 1.15]],
  shirt: [[-0.3, 0.3, 0, 0.8], [-0.56, -0.3, 0.02, 0.5], [0.3, 0.56, 0.02, 0.5]],
  legs: [[-0.26, 0.26, 0, 0.32], [-0.26, -0.03, 0.32, 1.02], [0.03, 0.26, 0.32, 1.02]],
  sock: [[-0.08, 0.08, 0, 0.34], [0.08, 0.2, 0.2, 0.34]],
};

/** Washing on a line between two points that sags by `sag` metres: [what it is, how far along the line from 0 to 1, paint]. */
export function washing(shape, from, to, sag, pieces) {
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const aside = [(to[2] - from[2]) / length, (from[0] - to[0]) / length]; // which way the cloth bulges
  const at = (t, down = 0, out = 0) => [
    from[0] + (to[0] - from[0]) * t + aside[0] * out,
    from[1] + (to[1] - from[1]) * t - 4 * sag * t * (1 - t) - down,
    from[2] + (to[2] - from[2]) * t + aside[1] * out,
  ];
  for (let i = 0; i < 8; i++) pole(shape, at(i / 8), at((i + 1) / 8), 0.017, 3, ROPE);
  for (const [what, t, paint] of pieces) {
    for (const [u0, u1, v0, v1] of CLOTHES[what]) {
      const folds = u1 - u0 > 0.4 ? 2 : 1;
      const point = (i, k) => {
        const [u, v] = [u0 + ((u1 - u0) * i) / folds, v0 + ((v1 - v0) * k) / 2];
        return at(t + u / length, v, (i % 2 ? 0.09 : 0) + 0.05 * k);
      };
      for (let i = 0; i < folds; i++) for (let k = 0; k < 2; k++) sheet(shape, point(i, k + 1), point(i + 1, k + 1), point(i + 1, k), point(i, k), paint, (i ? 0.92 : 1.04) - 0.03 * k);
    }
  }
}

/** A rowing boat with its nets in it, pulled up on two logs. It points to the right. */
export function boat(shape, paint) {
  const { wood } = shape.paints;
  // From the stern to the bow: how far along, half its width at the rim and at the floor, and how high each of these is.
  const ribs = [[-2.1, 0.5, 0.3, 0.98, 0.32], [-1.2, 0.74, 0.44, 0.9, 0.22], [0.2, 0.8, 0.48, 0.88, 0.2], [1.3, 0.6, 0.3, 0.97, 0.26], [2.25, 0.05, 0.03, 1.24, 0.66]];
  const [net, board] = [0.6, 0.07];
  const strake = ([x, rim, floor, top, foot], t, side, less = 0) => [x, foot + (top - foot) * t, side * (floor + (rim - floor) * (2 * t - t * t) - less)];
  for (const side of [-1, 1]) {
    const face = (a, b, c, d, paint, light) => shape.quad(...(side > 0 ? [a, b, c, d] : [d, c, b, a]), shape.shade(paint, 20, light));
    for (let i = 0; i + 1 < ribs.length; i++) {
      const [p, q] = [ribs[i], ribs[i + 1]];
      face(strake(p, 0, side), strake(q, 0, side), strake(q, 0.55, side), strake(p, 0.55, side), paint, 0.8);
      face(strake(p, 0.55, side), strake(q, 0.55, side), strake(q, 1, side), strake(p, 1, side), CANVAS, 1);
      face(strake(p, 1, side), strake(q, 1, side), strake(q, 1, side, board), strake(p, 1, side, board), wood, 1.2);
      const deep = (rib) => [rib[0], Math.max(net, rib[4]), side * Math.max(0, rib[1] * 0.98 - 0.16)];
      face(strake(p, 1, side, board), strake(q, 1, side, board), deep(q), deep(p), wood, 0.8);
      face(deep(p), deep(q), [q[0], net + 0.12, 0], [p[0], net + 0.12, 0], NET, 0.9);
    }
  }
  const stern = (t, side) => strake(ribs[0], t, side);
  shape.quad(stern(0, -1), stern(0, 1), stern(1, 1), stern(1, -1), shape.shade(wood, 20));
  const inside = (t, side) => [ribs[0][0] + 0.06, t, side * (ribs[0][1] - board)];
  shape.quad(inside(net, 1), inside(net, -1), inside(0.98, -1), inside(0.98, 1), shape.shade(wood, 20, 0.75));
  shape.quad(stern(1, -1), stern(1, 1), inside(0.98, 1), inside(0.98, -1), shape.shade(wood, 20, 1.2));
  for (const [x, half] of [[-1, 0.64], [0.55, 0.62]]) box(shape, [x - 0.14, x + 0.14], [0.76, 0.82], [-half, half], wood, { light: 1.25, under: true });
  for (const [z, turn] of [[-0.3, 4], [0.25, -5]]) { // the oars, with their blades over the stern
    shape.place([0, 0, z], turn, () => {
      pole(shape, [-2.2, 1.08, 0], [1.1, 0.94, 0], 0.032, 5, wood);
      box(shape, [-2.85, -2.15], [1.075, 1.105], [-0.09, 0.09], wood, { light: 1.15, under: true });
    });
  }
  for (const x of [-1.1, 0.9]) pole(shape, [x, 0.1, -0.95], [x, 0.1, 0.95], 0.13, 6, wood, LOG);
  shape.solidBox(0, 0, 4.5, 1.65, 0.95, 'wood');
}

/** One leek, growing. */
function leek(shape, x, z, lean) {
  const at = (u, y, v = 0) => [x + u + lean * y, y, z + v];
  pole(shape, at(0, 0.14), at(0, 0.36), 0.032, 4, STEM);
  for (const [du, dv] of [[0.15, 0.04], [-0.14, 0.05], [0.02, -0.15]]) {
    const [a, b, c, tip] = [at(-0.03 * Math.sign(dv), 0.34, 0.03 * Math.sign(du)), at(0.03 * Math.sign(dv), 0.34, -0.03 * Math.sign(du)), at(du * 0.7, 0.62, dv * 0.7), at(du * 1.5, 0.7, dv * 1.5)];
    shape.tri(a, b, c, shape.shade(LEAF, 20));
    shape.tri(b, a, c, shape.shade(LEAF, 20, 0.8));
    shape.tri(b, tip, c, shape.shade(LEAF, 20, 1.1));
    shape.tri(tip, b, c, shape.shade(LEAF, 20, 0.85));
  }
}

/** A bed of leeks with boards around it. The cook has been at it: only the last `left` of its places are still full. */
export function leekbed(shape, left) {
  const { wood } = shape.paints;
  sweep(shape, ring(rect(4.4, 1.3)), [[-0.1, 0], [0.24, 0], [0.24, -0.07], [0.17, -0.07], [0.17, -0.65, EARTH]], { paint: wood });
  const places = Array.from({ length: 24 }, (_, i) => [((i % 12) - 5.5) * 0.35, i < 12 ? -0.3 : 0.3]);
  for (const [x, z] of places.filter((_, i) => i % 12 >= 12 - left)) leek(shape, x, z, (shape.random() - 0.5) * 0.3);
  shape.solidBox(0, 0, 4.4, 1.3, 0.24);
}

/** A crate with more leeks in it than anybody wants. */
export function leekcrate(shape) {
  crate(shape, 0.78);
  for (let i = 0; i < 6; i++) {
    const [z, y, turn] = [((i % 4) - 1.5) * 0.17, i < 4 ? 0.83 : 0.93, (shape.random() - 0.5) * 24];
    shape.place([0, y, z * (i < 4 ? 1 : 0.8)], turn, () => {
      pole(shape, [-0.46, 0, 0], [-0.1, 0, 0], 0.05, 5, STEM);
      pole(shape, [-0.1, 0, 0], [0.5, -0.02, 0], 0.062, 5, LEAF);
    });
  }
}

/** A wardrobe with two doors, both shut. */
export function wardrobe(shape, paint) {
  const { gold } = shape.paints;
  box(shape, [-0.52, 0.52], [-0.05, 0.12], [-0.25, 0.23], paint, { light: 0.75 });
  box(shape, [-0.55, 0.55], [0.12, 1.86], [-0.28, 0.26], paint);
  box(shape, [-0.62, 0.62], [1.86, 2], [-0.31, 0.33], paint, { light: 1.12, under: true });
  for (const side of [-1, 1]) {
    const [inner, outer] = [side * 0.02, side * 0.5].sort((a, b) => a - b);
    box(shape, [inner, outer], [0.2, 1.78], [0.26, 0.29], paint, { light: 1.12 });
    for (const [low, high] of [[0.32, 0.86], [0.98, 1.66]]) box(shape, [inner + 0.08, outer - 0.08], [low, high], [0.29, 0.31], paint, { light: 1.26 });
    box(shape, [side * 0.075 - 0.025, side * 0.075 + 0.025], [0.9, 0.95], [0.29, 0.34], gold);
  }
  shape.solidBox(0, 0, 1.24, 0.65, 2);
}
