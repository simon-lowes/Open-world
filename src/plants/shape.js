// Tools for making plants and rocks out of flat triangles. Nothing here needs a browser, so tests can measure the shapes.
//
// A finished shape is a Float32Array with 20 numbers for every triangle, laid out the way the shader reads it:
//   three corners, each x, y, z, sway   sway is how many metres the corner moves in a full gust of wind
//   normal x, y, z, leaf                leaf is 1 where the plant's own colour applies and 0 where the colour is fixed
//   colour r, g, b, 0                   in linear light

import Delaunator from '../../vendor/delaunator/delaunator.js';

export const NUMBERS_PER_TRIANGLE = 20;

export const mix = (a, b, t) => a + (b - a) * t;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const middle = (points) => points.reduce((sum, p) => add(sum, p, 1 / points.length), [0, 0, 0]);

export class Shape {
  facets = [];

  /**
   * Add a flat triangle whose bright side looks towards `out`.
   * `soft` blends its normal towards `out`, which makes a crown read as one round mass.
   * `light` is how bright a leaf is, from 0 to 1.
   */
  facet(a, b, c, out, color, { leaf = 0, soft = 0, light = 0.5 } = {}) {
    const n = cross(add(b, a, -1), add(c, a, -1));
    this.facets.push({ corners: dot(n, out) < 0 ? [a, c, b] : [a, b, c], out, color, leaf, soft, light });
  }

  /** A stem or branch: a tube through rings given as [x, y, z, radius]. The last ring may have radius 0. */
  tube(rings, sides, color, turn = 0) {
    const corner = ([x, y, z, r], i) => {
      const a = turn + (i / sides) * Math.PI * 2;
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    };
    for (let k = 0; k + 1 < rings.length; k++) {
      for (let i = 0; i < sides; i++) {
        const [a, b, c, d] = [corner(rings[k], i), corner(rings[k], i + 1), corner(rings[k + 1], i), corner(rings[k + 1], i + 1)];
        const mid = middle([a, b, c, d]);
        const out = [mid[0] - (rings[k][0] + rings[k + 1][0]) / 2, 0, mid[2] - (rings[k][2] + rings[k + 1][2]) / 2];
        const paint = typeof color === 'function' ? color(k, i) : color;
        this.facet(a, b, c, out, paint);
        if (rings[k + 1][3] > 0) this.facet(b, d, c, out, paint);
      }
    }
  }

  /** Pack everything for the shader. `sway(x, y, z)` gives the metres a corner moves in a full gust. */
  pack(sway = () => 0) {
    const data = new Float32Array(this.facets.length * NUMBERS_PER_TRIANGLE);
    this.facets.forEach(({ corners, out, color, leaf, soft }, i) => {
      const [a, b, c] = corners;
      const flat = unit(cross(add(b, a, -1), add(c, a, -1)));
      const normal = soft ? unit(add(flat, unit(out), soft)) : flat;
      const o = i * NUMBERS_PER_TRIANGLE;
      corners.forEach((p, k) => data.set([...p, sway(...p)], o + k * 4));
      data.set([...normal, leaf, ...color, 0], o + 12);
    });
    return data;
  }
}

/** Join directions, given as unit vectors, into a closed skin of triangles: [[i, j, k]]. The first must point straight down. */
function wrap(directions) {
  // Seen from its lowest point a ball unrolls onto a plane, where joining neighbours is a solved problem.
  const flat = directions.slice(1).flatMap(([x, y, z]) => [x / (1 + y), z / (1 + y)]);
  const { triangles: t, hull } = new Delaunator(Float64Array.from(flat));
  const triangles = [];
  for (let i = 0; i < t.length; i += 3) triangles.push([t[i] + 1, t[i + 1] + 1, t[i + 2] + 1]);
  hull.forEach((a, i) => triangles.push([0, a + 1, hull[(i + 1) % hull.length] + 1]));
  return triangles;
}

/** A ball made of `count` points, spread evenly but not in rows. n points give 2n - 4 triangles. */
export function ball(count, rand) {
  const directions = [[0, -1, 0]];
  for (let i = 1; i < count; i++) {
    const y = 1 - (2 * (i - 0.5 + (rand() - 0.5) * 0.35)) / count;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963 + ((rand() - 0.5) * 1.4) / Math.sqrt(count * Math.max(0.1, r * r));
    directions.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return { directions, triangles: wrap(directions) };
}

/**
 * A coarser ball: an icosahedron. Of its 20 triangles it leaves out so many as `drop` says, those that look away
 * from `axis` first. `tumble` turns it, from 0 for a corner exactly on top to 1 for any way up.
 */
export function die(drop, axis, tumble, rand) {
  const upright = [[0, -1, 0]];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    upright.push([Math.cos(a) * 0.894, i % 2 ? 0.447 : -0.447, Math.sin(a) * 0.894]);
  }
  upright.push([0, 1, 0]);
  const up = unit([(rand() - 0.5) * tumble, 0.5 - rand() * tumble, (rand() - 0.5) * tumble]);
  const side = unit(cross(up, [0.31, 0.2, 0.93]));
  const front = cross(side, up);
  const directions = upright.map(([x, y, z]) => add(add(side.map((v) => v * x), up, y), front, z));
  const facing = (t) => dot(axis, middle(t.map((i) => directions[i])));
  return { directions, triangles: wrap(upright).sort((a, b) => facing(a) - facing(b)).slice(drop) };
}

/** The coarsest ball: a square above a wider square, ten triangles in all, open underneath. */
export function gem(rand) {
  const turn = rand() * Math.PI * 2;
  const directions = Array.from({ length: 8 }, (_, i) => {
    const a = turn + ((i >> 1) + (i & 1) / 2 + (rand() - 0.5) * 0.3) * (Math.PI / 2);
    const [r, y] = i & 1 ? [0.66, i & 2 ? 0.95 : 0.66] : [1, -0.4];
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  const sides = directions.map((_, i) => [i, (i + 1) % 8, (i + 2) % 8]);
  return { directions, triangles: [...sides, [1, 3, 7], [3, 5, 7]] };
}
