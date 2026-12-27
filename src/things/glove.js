// The player's right glove and sleeve, as numbers. Nothing here needs a browser.

import { lin } from '../config.js';
import { stone } from '../folk/stones.js';

/** Where the wrist sits in the hand's own frame. */
export const WRIST = [0.034, -0.014, 0.052];

/**
 * The glove round the grip, the cuff and the sleeve. The grip runs along y through the middle, and the blade's edges look to
 * -x and +x. `arm` is 1 for the corners of the arm, which turns about its own wrist.
 */
export function gloveShape() {
  const out = { position: [], color: [] };
  const [leather, worn, cuff, sleeve, seam] = [0x68503d, 0x7b614b, 0x54402f, 0x716c5c, 0x5f5b4e].map(lin);
  const block = (size, seed, [x, y, z], paint, [a, b, c]) => {
    const made = stone({ size, seed, block: 1.32, cuts: 7 });
    const [ca, sa, cb, sb, cc, sc] = [a, b, c].flatMap((v) => [Math.cos((v * Math.PI) / 180), Math.sin((v * Math.PI) / 180)]);
    for (let i = 0; i < made.position.length; i += 3) {
      let [px, py, pz] = made.position.slice(i, i + 3);
      [px, py] = [px * cc - py * sc, px * sc + py * cc];
      [py, pz] = [py * ca - pz * sa, py * sa + pz * ca];
      [px, pz] = [px * cb + pz * sb, -px * sb + pz * cb];
      out.position.push(px + x, py + y, pz + z);
      out.color.push(...paint.map((v, k) => v * made.color[i + k]));
    }
  };
  // Seen from behind: the back of the hand on the right, the fingers closing round from there, the thumb lying over them.
  block([0.062, 0.1, 0.088], 7, [0.026, 0.008, 0.016], leather, [0, -18, -4]);
  [0.044, 0.017, -0.01, -0.036].forEach((y, i) => {
    block([0.05, 0.027, 0.046], 20 + i, [0.018, y, -0.034], worn, [0, 30, 0]);
    block([0.036, 0.026, 0.05], 30 + i, [-0.02, y - 0.001, -0.016], leather, [0, -12, 0]);
  });
  block([0.026, 0.062, 0.03], 41, [-0.014, 0.036, 0.024], worn, [-14, 0, 34]);
  const hand = out.position.length / 3;
  // The arm is a part of its own: the wrist is at 0 and the elbow is down along -y.
  const tube = (path, sides, paints) => {
    const rings = path.map(([x, y, z, r], k) => {
      const [p, q] = [path[Math.max(0, k - 1)], path[Math.min(path.length - 1, k + 1)]];
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const l = Math.hypot(...d);
      const w = d.map((v) => v / l);
      const u = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [w[2], 0, -w[0]];
      const m = Math.hypot(...u) || 1;
      const s = u.map((v) => v / m);
      const t = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]];
      return Array.from({ length: sides }, (_, i) => {
        const a = ((i + 0.3 * k) / sides) * Math.PI * 2;
        return [x, y, z].map((v, c) => v + (s[c] * Math.cos(a) + t[c] * Math.sin(a)) * r);
      });
    });
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const [a, b, c, d] = [rings[k][i], rings[k][j], rings[k + 1][i], rings[k + 1][j]];
      for (const [n, tri] of [[a, c, b], [b, c, d]].entries()) {
        out.position.push(...tri.flat());
        const shade = 0.94 + 0.12 * (((i * 3 + k * 5 + n * 2) % 7) / 6);
        for (let v = 0; v < 3; v++) out.color.push(...paints[k].map((x) => x * shade));
      }
    }
  };
  tube([[0, 0.035, 0, 0.03], [0, -0.03, 0, 0.036], [0, -0.075, 0, 0.047], [0, -0.09, 0, 0.049], [0, -0.094, 0, 0.03]], 8, [leather, cuff, seam, seam]);
  tube([[0, -0.07, 0, 0.054], [0, -0.16, 0, 0.058], [0.004, -0.32, 0, 0.068], [0, -0.55, 0, 0.082]], 8, [sleeve, sleeve, sleeve]);
  out.arm = out.position.filter((_, i) => i % 3 === 0).map((_, i) => (i < hand ? 0 : 1));
  return out;
}
