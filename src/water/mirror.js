// The picture that water reflects: a small map of the whole land, with a height and a sunlit colour at every spot.
// The water shader follows each mirrored ray over this map, so the lake shows the hills, woods and castle that
// really stand behind it, without drawing the scene twice. Runs without a browser.
//
// The map is sharpest around its centre and gets coarser with distance: a place `d` metres from the centre sits at
// 0.5 + 0.5 * d / (|d| + REACH) of the picture's width.

import { lin, PALETTE, SUN_DIR, TREE_KINDS } from '../config.js';

export const REACH = 1000;
const SIZE = 384;
const FARTHEST = 10500;
const WALL = lin(0xb9a384);
const LEAVES = { pine: lin(PALETTE.pine), fir: lin(PALETTE.fir), oak: lin(PALETTE.leaf), birch: lin(PALETTE.leafGold) };

/** Returns { size, centre: [x, z], data }, where data holds red, green, blue and height for each spot. */
export function bakeMirror(world, centre) {
  const data = new Float32Array(SIZE * SIZE * 4);
  const spot = (k) => {
    const u = ((k + 0.5) / SIZE) * 2 - 1;
    return Math.sign(u) * Math.min(FARTHEST, (REACH * Math.abs(u)) / (1 - Math.abs(u)));
  };
  const cell = (d) => Math.max(0, Math.min(SIZE - 1, Math.floor((0.5 + (0.5 * d) / (Math.abs(d) + REACH)) * SIZE)));

  const g = {};
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      world.groundAt(centre[0] + spot(i), centre[1] + spot(j), g);
      data.set([...lit(g.color, g.normal), g.y], (j * SIZE + i) * 4);
    }
  }

  // Woods stand on the land as one rough canopy.
  const cover = new Float32Array(SIZE * SIZE);
  const canopy = new Float32Array(SIZE * SIZE * 4);
  for (const trees of [world.trees, world.farTrees]) {
    for (let t = 0; t < trees.count; t++) {
      const kind = TREE_KINDS[trees.kind[t]];
      const [dx, dz] = [trees.x[t] - centre[0], trees.z[t] - centre[1]];
      const [i, j] = [cell(dx), cell(dz)];
      const across = (2 / SIZE) * (Math.abs(dx) + REACH) ** 2 / REACH;
      const deep = (2 / SIZE) * (Math.abs(dz) + REACH) ** 2 / REACH;
      const share = Math.min(1, (3 * (kind.radius * trees.size[t]) ** 2) / (across * deep));
      const k = j * SIZE + i;
      cover[k] += share;
      const green = LEAVES[kind.id];
      for (let c = 0; c < 3; c++) canopy[k * 4 + c] += green[c] * share;
      canopy[k * 4 + 3] = Math.max(canopy[k * 4 + 3], trees.y[t] + kind.height * trees.size[t] * 0.8);
    }
  }
  for (let k = 0; k < cover.length; k++) {
    if (!cover[k]) continue;
    const share = Math.min(1, cover[k]);
    const green = lit([0, 1, 2].map((c) => canopy[k * 4 + c] / cover[k]), [0, 1, 0]);
    for (let c = 0; c < 4; c++) data[k * 4 + c] += ((c < 3 ? green[c] : canopy[k * 4 + 3]) - data[k * 4 + c]) * share;
  }

  for (const { colliders } of world.castles) {
    for (const s of colliders) {
      const r = s.kind === 'cyl' ? s.r : Math.hypot(s.hx, s.hz);
      for (let j = cell(s.z - r - centre[1]); j <= cell(s.z + r - centre[1]); j++) {
        for (let i = cell(s.x - r - centre[0]); i <= cell(s.x + r - centre[0]); i++) {
          const [x, z] = [centre[0] + spot(i) - s.x, centre[1] + spot(j) - s.z];
          const within = s.kind === 'cyl' ? Math.hypot(x, z) < r : Math.abs(x * s.cos + z * s.sin) < s.hx && Math.abs(z * s.cos - x * s.sin) < s.hz;
          const k = (j * SIZE + i) * 4;
          if (within && s.y1 > data[k + 3]) data.set([...lit(WALL, [0, 0.8, 0]), s.y1], k);
        }
      }
    }
  }
  return { size: SIZE, centre, data };
}

/** Colour in sunlight, the same as for solid ground. The shader darkens it where there is shadow. */
function lit(color, n) {
  const sun = 1.4 * Math.max(0, n[0] * SUN_DIR[0] + n[1] * SUN_DIR[1] + n[2] * SUN_DIR[2]);
  return [color[0] * (0.23 + sun), color[1] * (0.3 + 0.83 * sun), color[2] * (0.4 + 0.61 * sun)];
}
