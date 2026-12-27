// The great lamp on the high castle's tower: a table with eight sides, three empty cups and an iron crown, all of it under
// rime. Shapes only; nothing here needs a browser. The middle of its foot is at 0.

import { lin } from '../config.js';
import { clamp } from '../world/noise.js';

const [STONE, TRIM, DEEP, IRON] = [0xb39f86, 0xc9b79c, 0x4a433e, 0x3a393c].map(lin);

const ROUND = 2 * Math.PI;
const CUP = 0.94; // height of the bottom of a cup

/** Where the summerstones stand in it. */
export const CUPS = [0, 1, 2].map((i) => {
  const turn = (i / 3) * ROUND + 0.5;
  return [Math.cos(turn) * 0.36, CUP, Math.sin(turn) * 0.36];
});

/** How high above its foot the great flame begins. */
export const WICK = 0.95;

/** { position, normal, color } with three numbers for every corner, and `frost`: how much rime lies there when it is cold. */
export function tableShape() {
  const out = { position: [], normal: [], color: [], frost: [] };
  let n = 0;

  /** Rings [height, radius, paint of what is above it] around an upright line, each corner put into place by `at`. */
  function turned(rings, sides, paint, { turn = 0, rime = 1, at = (p) => p } = {}) {
    const corner = ([y, r], i) => {
      const a = ((i + turn) / sides) * ROUND;
      return at([Math.cos(a) * r, y, Math.sin(a) * r]);
    };
    const facet = (a, b, c, color) => {
      const [u, v] = [b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])];
      const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const long = Math.hypot(...normal);
      if (long < 1e-9) return; // where a ring has shrunk to a point
      const shade = 0.95 + 0.1 * (((n++ * 7) % 5) / 4);
      const frost = rime * clamp((normal[1] / long - 0.35) / 0.5, 0, 1);
      for (const p of [a, b, c]) {
        out.position.push(...p);
        out.normal.push(...normal.map((x) => x / long));
        out.color.push(...color.map((x) => x * shade));
        out.frost.push(frost);
      }
    };
    for (let k = 0; k + 1 < rings.length; k++) {
      for (let i = 0; i < sides; i++) {
        const [a, b, c, d] = [corner(rings[k], i), corner(rings[k], i + 1), corner(rings[k + 1], i), corner(rings[k + 1], i + 1)];
        facet(a, c, b, rings[k][2] ?? paint);
        facet(b, c, d, rings[k][2] ?? paint);
      }
    }
  }

  // The table: a foot, a waist, and a rim around a shallow bowl.
  turned([[-0.05, 0.86], [0.14, 0.86, TRIM], [0.14, 0.72], [0.2, 0.62], [0.74, 0.54], [0.82, 0.7, TRIM], [0.96, 0.74, TRIM], [0.96, 0.6], [0.88, 0.5, DEEP], [0.86, 0]], 8, STONE, { turn: 0.5 });
  for (const [x, , z] of CUPS) {
    turned([[0.86, 0.15], [1, 0.19], [1, 0.15], [0.92, 0.11], [0.92, 0]], 7, IRON, { rime: 0.65, at: ([px, py, pz]) => [px + x, py, pz + z] });
  }
  // The crown: eight bent bars that keep the wind and the birds off.
  const path = [[0.7, 0.94], [0.78, 1.25], [0.68, 1.62], [0.86, 1.82]];
  for (let i = 0; i < 8; i++) {
    const [cos, sin] = [Math.cos(((i + 0.5) / 8) * ROUND), Math.sin(((i + 0.5) / 8) * ROUND)];
    for (let k = 0; k + 1 < path.length; k++) {
      const [[r0, y0], [r1, y1]] = [path[k], path[k + 1]];
      const at = ([x, t, z]) => {
        const r = r0 + (r1 - r0) * t + x;
        return [cos * r - sin * z, y0 + (y1 - y0) * t, sin * r + cos * z];
      };
      turned([[0, 0.022], [1, 0.02]], 4, IRON, { turn: 0.5, at });
    }
  }
  return out;
}
