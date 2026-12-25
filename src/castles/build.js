// Builds a castle: its shape as flat triangles, what you can bump into, and where its flags fly and its fires burn.

import { glowOf, lightUp } from './glow.js';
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
  lightUp(shape, 0, shape.fires.map(glowOf));

  const [x, y, z] = shape.toWorld([0, style.gate.y, style.gate.z + 6]);
  return {
    id: site.id,
    site,
    positions: new Float32Array(shape.positions),
    normals: new Float32Array(shape.normals),
    colors: new Float32Array(shape.colors),
    colliders: shape.colliders,
    flags: shape.flags,
    fires: shape.fires,
    gate: { x, y, z },
  };
}
