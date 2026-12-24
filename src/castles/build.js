// Builds a castle: its shape as flat triangles, what you can bump into, and where its flags fly.

import * as high from './high.js';
import * as lake from './lake.js';
import * as near from './near.js';
import { Shape } from './shape.js';

const PLANS = { near, lake, high };

/** `site` is an entry of CASTLES in src/layout.js. Everything comes back in world coordinates. */
export function buildCastle(site) {
  const { style, draw } = PLANS[site.id];
  const shape = new Shape(site, style);
  draw(shape);

  const p = shape.points;
  const positions = new Float32Array(p);
  const normals = new Float32Array(p.length);
  const colors = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 9) {
    const [ux, uy, uz] = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
    const [vx, vy, vz] = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
    const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...normal);
    for (let k = 0; k < 9; k++) {
      normals[i + k] = normal[k % 3] / length;
      colors[i + k] = shape.colors[i / 9][k % 3];
    }
  }
  const [x, y, z] = shape.toWorld([0, 0, style.gate + 6]);
  return { id: site.id, site, positions, normals, colors, colliders: shape.colliders, flags: shape.flags, gate: { x, y, z } };
}
