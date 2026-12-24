// Makes the whole world from the map: land, water, trees, castles and baked sunlight.
// Runs without a browser, so tests can walk through it.

import { TREE_KINDS } from '../config.js';
import { CASTLES, LAKE } from '../layout.js';
import { bakeSunlight } from './bake.js';
import { buildLand } from './mesh.js';
import { createWoods, layRocks, plantTrees } from './scatter.js';
import { createValley } from './valley.js';

// Until the castles are finished.
const { buildCastle } = await import('../castles/build.js').catch(() => ({ buildCastle: null }));

const BIN = 16; // metres; colliders are looked up by square
const MARGIN = 2.5; // and listed in every square they could be touched from

/** Sorts colliders into squares, so that looking them up around a point costs next to nothing. */
function indexColliders(colliders) {
  const bins = new Map();
  const none = [];
  for (const c of colliders) {
    const rx = c.kind === 'cyl' ? c.r : Math.abs(c.hx * c.cos) + Math.abs(c.hz * c.sin);
    const rz = c.kind === 'cyl' ? c.r : Math.abs(c.hx * c.sin) + Math.abs(c.hz * c.cos);
    for (let i = Math.floor((c.x - rx - MARGIN) / BIN); i <= Math.floor((c.x + rx + MARGIN) / BIN); i++) {
      for (let j = Math.floor((c.z - rz - MARGIN) / BIN); j <= Math.floor((c.z + rz + MARGIN) / BIN); j++) {
        const key = i * 65536 + j;
        const bin = bins.get(key);
        if (bin) bin.push(c);
        else bins.set(key, [c]);
      }
    }
  }
  return (x, z) => bins.get(Math.floor(x / BIN) * 65536 + Math.floor(z / BIN)) ?? none;
}

/** @param {(done: number, text: string) => void | Promise<void>} onProgress may return a promise, to let the page draw */
export async function createWorld(onProgress = () => {}) {
  await onProgress(0.05, 'Laying out the valley');
  const valley = createValley();
  const woods = createWoods(valley);
  await onProgress(0.15, 'Raising the mountains');
  const land = buildLand(valley, woods);
  await onProgress(0.6, 'Building the castles');
  let castles = [];
  try {
    if (buildCastle) castles = CASTLES.map(buildCastle);
  } catch (e) {
    console.warn('castles are not finished:', e.message);
  }
  await onProgress(0.65, 'Planting the woods');
  const { trees, farTrees } = plantTrees(valley, woods, land);
  const rocks = layRocks(valley, land);
  await onProgress(0.75, 'Letting the sun in');
  const sunlight = bakeSunlight({ land, castles, trees });

  const colliders = castles.flatMap((c) => c.colliders);
  for (let i = 0; i < trees.count; i++) {
    const kind = TREE_KINDS[trees.kind[i]];
    colliders.push({ kind: 'cyl', x: trees.x[i], z: trees.z[i], r: kind.trunk * trees.size[i], y0: trees.y[i] - 1, y1: trees.y[i] + kind.height * trees.size[i] });
  }
  for (let i = 0; i < rocks.count; i++) {
    if (rocks.size[i] < 0.6) continue;
    colliders.push({ kind: 'cyl', x: rocks.x[i], z: rocks.z[i], r: rocks.size[i] * 0.8, y0: rocks.y[i] - 1, y1: rocks.y[i] + rocks.size[i] * 0.62 });
  }

  const facet = [0, 1, 0];
  const normalOf = (t, out) => {
    for (let c = 0; c < 3; c++) out[c] = land.normals[t * 3 + c];
    return out;
  };
  return {
    land,
    valley,
    castles,
    trees,
    farTrees,
    rocks,
    sunlight,
    water: {
      channels: valley.channels,
      lakes: [{ level: LAKE.level, outline: valley.lakeOutline }],
      falls: valley.falls,
    },
    heightAt: (x, z) => land.heightAt(x, z),
    normalAt: (x, z, out = facet) => normalOf(land.find(x, z), out),
    groundAt(x, z, out = {}) {
      const t = land.find(x, z);
      out.y = land.heightOn(t, x, z);
      out.normal = normalOf(t, out.normal ?? [0, 1, 0]);
      out.color ??= [0, 0, 0];
      for (let c = 0; c < 3; c++) out.color[c] = land.colors[t * 3 + c];
      out.kind = land.kinds[t];
      return out;
    },
    waterAt: valley.waterAt,
    inside: (x, z) => valley.edge(x, z) < 26,
    collidersNear: indexColliders(colliders),
  };
}
