// Tools for making plants and rocks out of flat triangles. Nothing here needs a browser, so tests can measure the shapes.
//
// A finished shape is a Float32Array with 20 numbers for every triangle, laid out the way the shader reads it:
//   three corners, each x, y, z, sway   sway is how many metres the corner moves in a full gust of wind
//   normal x, y, z, leaf                leaf is 1 where the plant's own colour applies and 0 where the colour is fixed
//   colour r, g, b, 0                   in linear light

export const NUMBERS_PER_TRIANGLE = 20;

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

/** The skin around a set of points that all lie on it: every triangle with all other points on one side. */
function skin(points) {
  const triangles = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      for (let k = j + 1; k < points.length; k++) {
        const n = cross(add(points[j], points[i], -1), add(points[k], points[i], -1));
        const level = dot(n, points[i]);
        const above = points.filter((p, q) => q !== i && q !== j && q !== k && dot(n, p) > level).length;
        if (above === 0 || above === points.length - 3) triangles.push([i, j, k]);
      }
    }
  }
  return triangles;
}

/** Turn points about the middle, so that what was up looks in a random direction. */
function tumble(points, rand) {
  const up = unit([rand() - 0.5, rand() - 0.5, rand() - 0.5]);
  const side = unit(cross(up, [0.31, 0.2, 0.93]));
  const front = cross(side, up);
  return points.map(([x, y, z]) => middle([side, up, front].map((v, i) => v.map((c) => c * 3 * [x, y, z][i]))));
}

/** A ring of `count` points, not quite even. */
const ring = (count, radius, y, turn, rand) =>
  Array.from({ length: count }, (_, i) => {
    const a = turn + ((i + (rand() - 0.5) * 0.3) / count) * Math.PI * 2;
    return [Math.cos(a) * radius, y, Math.sin(a) * radius];
  });

/** A ball with `count` corners, spread evenly but not in rows. n corners give 2n - 4 triangles. */
export function ball(count, rand) {
  const points = Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5 + (rand() - 0.5) * 0.35)) / count;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963 + ((rand() - 0.5) * 1.4) / Math.sqrt(count * Math.max(0.1, r * r));
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  const directions = tumble(points, rand);
  return { directions, triangles: skin(directions) };
}

/** The upper side of a coarse ball: an icosahedron without those `drop` triangles that look away from `axis` most. */
export function dome(drop, axis, rand) {
  const wide = 2 / Math.sqrt(5);
  const points = [[0, -1, 0], [0, 1, 0]];
  for (let i = 0; i < 10; i++) points.push([Math.cos((i * Math.PI) / 5) * wide, i % 2 ? wide / 2 : -wide / 2, Math.sin((i * Math.PI) / 5) * wide]);
  const directions = tumble(points, rand);
  const facing = (t) => dot(axis, middle(t.map((i) => directions[i])));
  return { directions, triangles: skin(directions).sort((a, b) => facing(a) - facing(b)).slice(drop) };
}

/** The coarsest crown, eleven triangles: narrow and flat underneath, widest halfway up, with a short ridge on top. */
export function bud(rand) {
  const turn = rand() * Math.PI * 2;
  const directions = [...ring(3, 0.72, -0.72, turn, rand), ...ring(3, 1, 0, turn + Math.PI / 3, rand), ...ring(2, 0.5, 0.82, turn + rand(), rand)];
  return { directions, triangles: skin(directions).filter((t) => t.some((i) => i > 2)) };
}
