// The keeper's old sword, which has been a poker for thirty years. Nothing here needs a browser.

import { lin } from '../config.js';

/** Metres from the hand to the point. */
export const LONG = 0.84;

/** The blade points along +y, and the hand holds it at y = 0. Its last hand's breadth is burnt. */
export function swordShape() {
  const out = { position: [], normal: [], color: [] };
  const tri = (a, b, c, away, paint, light = 1) => {
    const u = b.map((v, i) => v - a[i]);
    const w = c.map((v, i) => v - a[i]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const flip = n[0] * away[0] + n[1] * away[1] + n[2] * away[2] < 0;
    const l = Math.hypot(...n) * (flip ? -1 : 1);
    n = n.map((v) => v / l);
    for (const p of flip ? [a, c, b] : [a, b, c]) { out.position.push(...p); out.normal.push(...n); out.color.push(...lin(paint).map((v) => v * light)); }
  };
  // The blade: two bevels each side, with nicks, darker and bluish-brown towards the burnt point.
  const cuts = [0.1, 0.26, 0.41, 0.55, 0.66, 0.74, 0.8, 0.84];
  const half = [0.026, 0.0252, 0.0238, 0.0225, 0.021, 0.0195, 0.0165, 0.006];
  const steel = [0x8a8c8b, 0x868887, 0x83847f, 0x7a7670, 0x5f564d, 0x3d3734, 0x2c2a2b];
  for (let k = 0; k + 1 < cuts.length; k++) {
    for (const f of [1, -1]) for (const s of [1, -1]) {
      const [y0, y1] = [cuts[k], cuts[k + 1]];
      const nick = (k * 7 + (s > 0 ? 3 : 0)) % 5 === 0 ? 0.0035 : 0;
      const [e0, e1] = [[s * (half[k] - (k ? nick : 0)), y0, 0], [s * half[k + 1], y1, 0]];
      const [m0, m1] = [[0, y0, f * 0.0052], [0, y1, f * (k > 5 ? 0.003 : 0.005)]];
      const away = [s * 0.25, 0, f];
      tri(e0, e1, m0, away, steel[k], 0.95 + 0.12 * ((k + (s > 0)) % 2));
      tri(e1, m1, m0, away, steel[k], 1.02);
    }
  }
  const bar = (x0, x1, y0, y1, z, paint, light = 1) => {
    const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    for (const f of [1, -1]) { tri([...c[0], f * z], [...c[1], f * z], [...c[2], f * z], [0, 0, f], paint, light); tri([...c[0], f * z], [...c[2], f * z], [...c[3], f * z], [0, 0, f], paint, light * 0.96); }
    c.forEach((p, i) => { const q = c[(i + 1) % 4]; const away = [(p[0] + q[0]) / 2 - (x0 + x1) / 2, (p[1] + q[1]) / 2 - (y0 + y1) / 2, 0]; tri([...p, z], [...q, z], [...q, -z], away, paint, light * 1.1); tri([...p, z], [...q, -z], [...p, -z], away, paint, light * 1.05); });
  };
  bar(-0.085, 0.085, 0.076, 0.1, 0.011, 0x3d3b3c); // guard: a plain iron bar
  for (let i = 0; i < 5; i++) bar(-0.0145 + 0.001 * (i % 2), 0.0145 - 0.001 * (i % 2), -0.056 + i * 0.0264, -0.031 + i * 0.0264, 0.0125 - 0.001 * (i % 2), 0x5c4433, 0.92 + 0.08 * (i % 3)); // wrapped leather
  bar(-0.022, 0.022, -0.09, -0.056, 0.016, 0x47443f); // pommel
  return out;
}
