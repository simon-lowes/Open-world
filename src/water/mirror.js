// The picture that water reflects: a small map of the whole land, with a height and a sunlit colour at every spot.
// The water shader follows each mirrored ray over this map, so the lake shows the hills and woods that really stand
// behind it, without drawing the scene twice. Runs without a browser.
//
// The map is sharpest around its centre and gets coarser with distance: a place `d` metres from the centre sits at
// 0.5 + 0.5 * d / (|d| + REACH) of the picture's width.

import { lin, PALETTE, TREE_KINDS } from '../config.js';

export const REACH = 1000;
const SIZE = 384;
const FARTHEST = 10500;
const LEAVES = { pine: lin(PALETTE.pine), fir: lin(PALETTE.fir), oak: lin(PALETTE.leaf), birch: lin(PALETTE.leafGold) };

/**
 * Returns { size, centre: [x, z], data, light(time) }, where data holds red, green, blue and height for each spot. It is
 * black until light() paints it the way the land looks at one of the times of day in src/times.js.
 */
export function bakeMirror(world, centre) {
  const data = new Float32Array(SIZE * SIZE * 4);
  const ground = new Float32Array(SIZE * SIZE * 3); // colour of the land, as much of it as shows between the trees
  const facing = new Float32Array(SIZE * SIZE * 3);
  const leaves = new Float32Array(SIZE * SIZE * 3); // and of the trees on it
  const spot = (k) => {
    const u = ((k + 0.5) / SIZE) * 2 - 1;
    return Math.sign(u) * Math.min(FARTHEST, (REACH * Math.abs(u)) / (1 - Math.abs(u)));
  };
  const cell = (d) => Math.max(0, Math.min(SIZE - 1, Math.floor((0.5 + (0.5 * d) / (Math.abs(d) + REACH)) * SIZE)));

  const g = {};
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      world.groundAt(centre[0] + spot(i), centre[1] + spot(j), g);
      const k = j * SIZE + i;
      for (let c = 0; c < 3; c++) {
        ground[k * 3 + c] = g.color[c];
        facing[k * 3 + c] = g.normal[c];
      }
      data[k * 4 + 3] = g.y;
    }
  }

  // Woods stand on the land as one rough canopy.
  const cover = new Float32Array(SIZE * SIZE);
  const tops = new Float32Array(SIZE * SIZE);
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
      for (let c = 0; c < 3; c++) leaves[k * 3 + c] += LEAVES[kind.id][c] * share;
      tops[k] = Math.max(tops[k], trees.y[t] + kind.height * trees.size[t] * 0.8);
    }
  }
  for (let k = 0; k < cover.length; k++) {
    if (!cover[k]) continue;
    const share = Math.min(1, cover[k]);
    data[k * 4 + 3] += (tops[k] - data[k * 4 + 3]) * share;
    for (let c = 0; c < 3; c++) {
      ground[k * 3 + c] *= 1 - share;
      leaves[k * 3 + c] *= share / cover[k];
    }
  }

  /** In full light, the same as solid ground gets. The shader darkens it where there is shadow. */
  function light({ from, shown: { uSunlight: sun, uSkylight: sky } }) {
    for (let k = 0; k < SIZE * SIZE; k++) {
      const [x, y, z] = [k * 3, k * 3 + 1, k * 3 + 2];
      const onLand = Math.max(0, facing[x] * from[0] + facing[y] * from[1] + facing[z] * from[2]);
      for (let c = 0; c < 3; c++) data[k * 4 + c] = ground[x + c] * (sky[c] + sun[c] * onLand) + leaves[x + c] * (sky[c] + sun[c] * from[1]);
    }
  }
  return { size: SIZE, centre, data, light };
}
