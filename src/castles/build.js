// Builds a castle: its shape as flat triangles, what you can bump into, and where its flags fly and its fires burn.

import { inCastle } from '../layout.js';
import { glowOf, lightUp } from './glow.js';
import * as high from './high.js';
import * as lake from './lake.js';
import * as near from './near.js';
import { Shape } from './shape.js';
import * as watch from './watch.js';

const PLANS = { near, lake, high, watch };

/** Put up any building on its site, by a plan that gives its style and draws it. Everything comes back in world coordinates. */
export function build(site, { style, draw }) {
  const shape = new Shape(site, style);
  draw(shape);
  lightUp(shape, 0, shape.fires.map(glowOf));
  return {
    id: site.id,
    site,
    positions: new Float32Array(shape.positions),
    normals: new Float32Array(shape.normals),
    colors: new Float32Array(shape.colors),
    panes: new Uint8Array(shape.panes),
    colliders: shape.colliders,
    flags: shape.flags,
    fires: shape.fires,
  };
}

/** `site` is an entry of CASTLES in src/layout.js. `gate` is the spot in front of the castle's gate. */
export function buildCastle(site) {
  const plan = PLANS[site.id];
  const { gate } = plan.style;
  const [x, z] = inCastle(site, 0, gate.z + 6);
  return { ...build(site, plan), gate: { x, y: site.y + gate.y, z } };
}
