// The gate of the lake castle: two leaves that swing inwards, and the eleven wardrobes that hold it shut at night. All of it
// moves as the adventure goes on, and so do the people in the yard, so none of it is a part of the castle itself (lake.js).
// Runs in Node.
//
//   shut   nobody gets in
//   ajar   the right leaf stands open. The left one stays shut, with wardrobes against it
//   open   the light burns again: both leaves stand open, and the wardrobes are out in the yard

import { build } from './build.js';
import { style } from './lake.js';
import { box } from './parts.js';
import { PEOPLE, SLEEPER } from './people.js';
import { wardrobe } from './refuge.js';
import { paint } from './shape.js';

/** How many degrees the leaves stand open: first the left one, as seen from the front, and then the right one. */
export const SWING = { shut: [0, 0], ajar: [0, 80], open: [90, 90] };

const HINGE = [2.8, 37.87]; // how far beside the middle of the way in, and how far in front of the middle of the castle
const LEAF = { wide: 2.8, high: 7.35, thick: 0.2 };
const BODY = { wide: 0.35, high: 2.6 }; // of a person: nobody gets on top of anybody

const PAINTS = [0x7a5138, 0xc08c3e, 0x46658c, 0xa87c4c, 0x9a4b3c, 0x4f8557, 0xd9cdae, 0x74496a, 0x563b2c, 0x3f7376, 0x8d6a48].map((color) => paint(color, color, 0.04));
/** Which of the wardrobes is the green one. */
export const GREEN = 5;
const STONE = paint(0x8b8a84, 0x7d7c78, 0.05);

/** Where the wardrobes stand, as [right, front, which way their doors look, in degrees from the front]. */
export const WARDROBES = {
  // Six against the left leaf, two by two, and five along the wall.
  in: [[-2.13, 37.4, 180], [-0.86, 37.4, 180], [-2.13, 36.72, 180], [-0.86, 36.72, 180], [-2.13, 36.04, 180], [-0.86, 36.04, 180], ...[34.9, 33.6, 32.3, 31, 29.7].map((front) => [-2.5, front, 90])],
  // Against the walls in the corner of the yard behind the gatehouse.
  out: [...[27, 28.25, 29.5, 30.75, 32].map((front) => [6.34, front, 90]), ...[5, 0, 1, 2, 3, 4].map((i) => [7.44 + 1.235 * i, 33.5 - 0.195 * i, 189])],
};

/** One leaf that hangs on a hinge at the origin and reaches towards the middle of the way in. `side` is 1 for the right one. */
function drawLeaf(shape, side) {
  const { wood, iron } = shape.paints;
  const { wide, high, thick } = LEAF;
  const across = [0, 0.1, 0.65, 1.2, 1.75, 2.3, wide - 0.09, wide].map((x) => -side * x).sort((a, b) => a - b);
  const rows = [0, 0.09, 0.14, 0.36, 0.41, 0.62, 0.67, 1].map((t) => t * high);
  const z = thick / 2;
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let i = 0; i + 1 < across.length; i++) {
      const [x0, x1, y0, y1] = [across[i], across[i + 1], rows[r], rows[r + 1]];
      const edge = i === 0 || i + 2 === across.length;
      shape.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], shape.shade(edge || r % 2 ? iron : wood, 20));
      shape.quad([x1, y0, -z], [x0, y0, -z], [x0, y1, -z], [x1, y1, -z], shape.shade(edge ? iron : wood, 20, r % 2 ? 1.25 : 0.95));
    }
  }
  const [left, right] = [across[0], across.at(-1)];
  shape.quad([left, 0, -z], [left, 0, z], [left, high, z], [left, high, -z], shape.shade(iron, 20));
  shape.quad([right, 0, z], [right, 0, -z], [right, high, -z], [right, high, z], shape.shade(iron, 20));
  shape.quad([left, high, z], [right, high, z], [right, high, -z], [left, high, -z], shape.shade(iron, 20, 1.2));
}

/** All the wardrobes in one of their two places. */
function drawWardrobes(shape, where) {
  WARDROBES[where].forEach(([x, z, turn], i) => shape.place([x, 0, z], turn, () => {
    wardrobe(shape, PAINTS[i]);
    if (where === 'out' && i === GREEN) for (const side of [-1, 1]) box(shape, [side * 0.18 - 0.085, side * 0.18 + 0.085], [0.12, 0.29], [0.2, 0.52], STONE, { under: true }); // somebody's feet
  }));
}

/** What stops people when both leaves stand so many degrees open. */
function solidLeaves(shape, [left, right]) {
  for (const [side, degrees] of [[-1, left], [1, right]]) {
    shape.place([side * HINGE[0], 0, HINGE[1]], -side * degrees, () => shape.solidBox((-side * LEAF.wide) / 2, 0, LEAF.wide, LEAF.thick, LEAF.high));
  }
}

/** Which way a leaf is turned in the world when it stands so many degrees open, in radians. */
export const turnOf = (leaf, degrees) => leaf.yaw - (leaf.side * degrees * Math.PI) / 180;

/**
 * `site` is the entry of the lake castle in CASTLES (src/layout.js).
 *   leaves      the left and the right one: a shape around its hinge, and { x, y, z, yaw, side }
 *   wardrobes   the shapes of all of them `in` the gateway and `out` in the yard
 *   colliders   what stops the player in any of the states, people too. set(state) says which of these are there
 */
export function buildLakeGate(site) {
  const length = Math.hypot(...site.gate);
  const [sin, cos] = site.gate.map((v) => v / length);
  const leaves = [-1, 1].map((side) => {
    const { positions, normals, colors } = build({ id: site.id, x: 0, y: 0, z: 0, gate: [0, 1] }, { style: { ...style, seed: 7 + side }, draw: (shape) => drawLeaf(shape, side) });
    const x = side * HINGE[0];
    return { positions, normals, colors, side, x: site.x + x * cos + HINGE[1] * sin, y: site.y, z: site.z - x * sin + HINGE[1] * cos, yaw: Math.atan2(sin, cos) };
  });
  const wardrobes = Object.fromEntries(['in', 'out'].map((where) => [where, build(site, { style, draw: (shape) => drawWardrobes(shape, where) })]));

  const solids = [];
  const stop = (states, colliders) => colliders.forEach((c) => solids.push({ c, top: c.y1, states }));
  const solid = (draw) => build(site, { style, draw }).colliders;
  const bodies = (when, spots) => stop(when, solid((shape) => spots.forEach(({ at, up = 0 }) => shape.solidRound(...at, BODY.wide, BODY.high + up))));
  for (const [state, swing] of Object.entries(SWING)) stop([state], solid((shape) => solidLeaves(shape, swing)));
  stop(['shut', 'ajar'], wardrobes.in.colliders);
  stop(['open'], wardrobes.out.colliders);
  bodies(['shut', 'ajar'], PEOPLE.map((p) => p.dark));
  bodies(['open'], [...PEOPLE.map((p) => p.lit), SLEEPER]);

  const gate = {
    leaves,
    wardrobes,
    colliders: solids.map(({ c }) => c),
    state: null,
    set(state) {
      if (gate.state === state) return;
      gate.state = state;
      for (const { c, top, states } of solids) c.y1 = states.includes(state) ? top : -Infinity; // what is not there reaches nobody's feet
    },
  };
  gate.set('shut');
  return gate;
}
