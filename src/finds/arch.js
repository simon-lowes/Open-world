// The pass arch: a stout stone mountain gateway spanning the trail at the crest of the northern pass.
// People walk straight under its vault along the path, or climb the steps on its east pier up to the lookout walk
// overlooking both the southern valley and the high tarn.

import { arched, battlements, box, buttress, flight, floor, parapet } from '../castles/parts.js';
import { paint } from '../castles/shape.js';
import { panels, rect, ring, run, sweep, wall } from '../castles/walls.js';

/** Cool weathered granite matching the northern mountain pass. */
export const style = {
  seed: 73,
  deep: 4,
  fine: 1.1,
  paints: {
    stone: paint(0x9a9c99, 0x7e8282, 0.07),
    trim: paint(0xc1bdb0, 0xa8a497, 0.05),
    floor: paint(0x8a877f, 0x77746c, 0.06),
    wood: paint(0x7c5436, 0x64432b, 0.12, 0.9),
    iron: paint(0x323338),
    dark: paint(0x1f2026, 0x262830),
  },
};

const HALF_W = 6.2; // outer half-width of the gateway block along x
const HALF_D = 2.6; // outer half-depth along z (5.2 m deep)
const DECK = 7.4; // height of the lookout walk atop the arch
const OPENING_W = 4.8; // clear width under the arch (>= 4.6 m)
const OPENING_H = 6.0; // crown height of the arch (>= 5.8 m)
const PIER_W = HALF_W - OPENING_W / 2; // 3.8 m wide piers flanking the road

export function draw(shape) {
  // Slab paving straight through the vault so the ground matches the stone threshold cleanly.
  const lines = [HALF_D + 1.2, HALF_D - 0.5, 0, -HALF_D + 0.5, -HALF_D - 1.2].map((z) => (u) => [u - OPENING_W / 2 - 0.2, 0.04, z]);
  panels(shape, { length: OPENING_W + 0.4 }, lines, [0, 1, 2, 3].map(() => ({ paint: shape.paints.floor, size: 1.8, light: 1.15 })));

  // Main gateway masonry with pierced barrel arch on front and back faces. Front opening draws the single exact tunnel through the arch.
  const sides = ring(rect(2 * HALF_W, 2 * HALF_D));
  const open = () => {};
  const archOpen = (side, depth) => arched(side, 0, -0.1, OPENING_W, OPENING_H + 0.1, { bends: 4, trim: 0.48, depth, sill: false, back: open });
  sweep(shape, sides, [[-shape.deep, 0], ...parapet(DECK, { out: 0.55, rise: 1.0, thick: 0.6 }), [DECK, -Math.min(HALF_W, HALF_D), shape.paints.floor]], {
    openings: [archOpen(0, HALF_D + 0.02), archOpen(2, HALF_D + 0.02)],
    fine: 0.85,
  });
  battlements(shape, sides, DECK, { out: 0.55, rise: 1.0, thick: 0.6, tooth: 0.85, pitch: 2.6, cover: 0.55, corbels: 2.0 });

  // Heavy wind-bracing buttresses on the front and back faces of both piers. Pass unmitered run() sides so cheeks align flush with the front face.
  for (const sideIdx of [0, 2]) {
    const face = run(sides[sideIdx].a, sides[sideIdx].b);
    for (const u of [1.5, 2 * HALF_W - 1.5]) {
      buttress(shape, face, u, 1.35, [[-shape.deep, 1.55], [2.2, 1.35], [3.6, 0.75], [5.8, 0.65], [6.8, 0]]);
    }
  }

  // Solid colliders: left and right piers from ground to parapet top, overhead lintel leaving clear arch underneath, and parapet walls.
  for (const sx of [-1, 1]) {
    shape.solidBox(sx * (HALF_W - PIER_W / 2), 0, PIER_W, 2 * HALF_D, DECK + 1.85);
  }
  shape.upon(OPENING_H - OPENING_W / 2, 0, () => {
    shape.solidBox(0, 0, OPENING_W + 0.2, 2 * HALF_D, DECK);
  });
  // Solid front/back/side parapet curbs so nobody can step off the top walk.
  shape.upon(DECK, 0, () => {
    shape.solidBox(0, HALF_D + 0.25, 2 * HALF_W + 1.1, 0.6, DECK + 1.85);
    shape.solidBox(0, -HALF_D - 0.25, 2 * HALF_W + 1.1, 0.6, DECK + 1.85);
    shape.solidBox(-HALF_W - 0.25, 0, 0.6, 2 * HALF_D + 1.1, DECK + 1.85);
    shape.solidBox(HALF_W + 0.25, 0, 0.6, 2 * HALF_D + 1.1, DECK + 1.85);
  });

  // Note: ground floor level deck kept pure so trail passes cleanly through the archway without protruding steps.
}
