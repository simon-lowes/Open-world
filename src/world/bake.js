// Works out where the sun reaches, for the direction that the light comes from at a time of day.
//
// For every spot on a fine grid it finds the height below which that spot lies in shadow. Shadows are carried
// from the sunny side to the shady side in one sweep: each spot's shadow height is that of its neighbour towards
// the sun, or the top of whatever stands there, minus what sunlight drops over the distance between them.

import { TREE_KINDS } from '../config.js';
import { TIMES } from '../times.js';
import { Grid } from './curves.js';
import { clamp, smooth } from './noise.js';

const STEP = 2;
const WEST = -1300;
const NORTH = -2550;
const ACROSS = 1300;
const DOWN = 2100;

/** Write the height of triangles into a grid, keeping what is highest. */
function raise(grid, count, corner) {
  const { x0, z0, step, nx, nz, data } = grid;
  const p = new Float64Array(9);
  for (let t = 0; t < count; t++) {
    corner(t, p);
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / step));
    const i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / step));
    const j0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z0) / step));
    const j1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - z0) / step));
    if (i0 > i1 || j0 > j1) continue;
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 1e-6) continue;
    for (let j = j0; j <= j1; j++) {
      const z = z0 + j * step;
      for (let i = i0; i <= i1; i++) {
        const x = x0 + i * step;
        const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
        const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
        if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
        const y = ay + (by - ay) * u + (cy - ay) * v;
        const k = j * nx + i;
        if (y > data[k]) data[k] = y;
      }
    }
  }
}

/** The sweep described at the top. `from` is the unit vector towards the sun. Outside the grid `before` says how it is. */
function sweep(tops, before, from) {
  const { x0, z0, step, nx, nz, data } = tops;
  const shade = new Grid(x0, z0, step, nx, nz);
  const s = shade.data;
  // It goes from row to row, away from the sun. A row runs across the light as nearly as the grid allows.
  const eastWest = Math.abs(from[0]) >= Math.abs(from[2]);
  const [rows, length, row, next] = eastWest ? [nx, nz, 1, nx] : [nz, nx, nx, 1];
  const [towards, across] = eastWest ? [from[0], from[2]] : [from[2], from[0]];
  const aside = across / Math.abs(towards); // how far along the row the light comes from, for every row towards the sun
  const drop = (step * from[1]) / Math.abs(towards);
  const outside = (k) => (before ? before.at(x0 + (k % nx) * step, z0 + Math.floor(k / nx) * step) : -1e4);
  for (let n = 0; n < rows; n++) {
    const start = (towards < 0 ? n : rows - 1 - n) * row;
    const back = towards < 0 ? -row : row;
    for (let j = 0; j < length; j++) {
      const k = start + j * next;
      const origin = j + aside;
      const a = Math.floor(origin);
      if (n === 0 || a < 0 || a + 1 >= length) {
        s[k] = outside(k);
        continue;
      }
      const f = origin - a;
      const p = start + back + a * next;
      const q = p + next;
      s[k] = Math.max(data[p] * (1 - f) + data[q] * f, s[p] * (1 - f) + s[q] * f) - drop;
    }
  }
  return shade;
}

/** Average over a square, by running sums, in place. */
function blur(data, nx, nz, r) {
  const line = new Float32Array(Math.max(nx, nz));
  const pass = (count, length, start, stride) => {
    for (let n = 0; n < count; n++) {
      const at = start(n);
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += data[at + clamp(i, 0, length - 1) * stride];
      for (let i = 0; i < length; i++) {
        line[i] = sum / (2 * r + 1);
        sum += data[at + Math.min(i + r + 1, length - 1) * stride] - data[at + Math.max(i - r, 0) * stride];
      }
      for (let i = 0; i < length; i++) data[at + i * stride] = line[i];
    }
  };
  pass(nz, nx, (n) => n * nx, 1);
  pass(nx, nz, (n) => n, nx);
}

/**
 * Gets everything ready that throws shadows. Returns `tops`, a grid with the highest thing at every spot of the valley: the
 * ground, a roof or the crown of a tree. And `from(direction)`, which works out the light from there:
 *   height   grid of shadow heights over the valley
 *   ground   two bytes for each of its points: how much sun the ground there gets, and how open it is to the sky
 * Also stores in `land.suns` how much sun each triangle of the land gets, as one byte for each time of day in src/times.js.
 */
export function createSunlight({ land, buildings, trees }) {
  const { x, z, height, triangles, count } = land;
  const landCorner = (t, p) => {
    for (let k = 0; k < 3; k++) {
      const c = triangles[t * 3 + k];
      p[k * 3] = x[c];
      p[k * 3 + 1] = height[c];
      p[k * 3 + 2] = z[c];
    }
  };

  // Mountains first, on a coarse grid of the whole world.
  const wide = new Grid(-11200, -11200, 56, 401, 401);
  raise(wide, count, landCorner);
  const overMountains = new Map(); // from a direction to what the sweep over them has found
  const mountains = (from) => {
    const key = String(from);
    if (!overMountains.has(key)) overMountains.set(key, sweep(wide, null, from));
    return overMountains.get(key);
  };
  land.suns = new Uint8Array(count * 4);
  Object.values(TIMES).forEach(({ from }, n) => {
    const shade = mountains(from);
    for (let t = 0; t < count; t++) {
      const [a, b, c] = [triangles[t * 3], triangles[t * 3 + 1], triangles[t * 3 + 2]];
      const mx = (x[a] + x[b] + x[c]) / 3;
      const mz = (z[a] + z[b] + z[c]) / 3;
      land.suns[t * 4 + n] = 255 * (1 - smooth(-6, 30, shade.at(mx, mz) - wide.at(mx, mz)));
    }
  });

  // Then the valley in detail, with buildings and trees standing on it.
  const ground = new Grid(WEST, NORTH, STEP, ACROSS, DOWN);
  raise(ground, count, landCorner);
  const tops = new Grid(WEST, NORTH, STEP, ACROSS, DOWN);
  tops.data.set(ground.data);
  for (const { positions } of buildings) {
    raise(tops, positions.length / 9, (t, p) => {
      for (let k = 0; k < 9; k++) p[k] = positions[t * 9 + k];
    });
  }
  for (let n = 0; n < trees.count; n++) {
    const kind = TREE_KINDS[trees.kind[n]];
    const pointed = kind.radius / kind.height < 0.2;
    const r = kind.radius * trees.size[n];
    const top = trees.y[n] + kind.height * trees.size[n];
    const crown = trees.y[n] + kind.crown * trees.size[n];
    const i0 = Math.max(0, Math.ceil((trees.x[n] - r - WEST) / STEP));
    const i1 = Math.min(ACROSS - 1, Math.floor((trees.x[n] + r - WEST) / STEP));
    const j0 = Math.max(0, Math.ceil((trees.z[n] - r - NORTH) / STEP));
    const j1 = Math.min(DOWN - 1, Math.floor((trees.z[n] + r - NORTH) / STEP));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(WEST + i * STEP - trees.x[n], NORTH + j * STEP - trees.z[n]) / r;
        if (d >= 1) continue;
        const y = pointed ? top - (top - crown) * d : crown + (top - crown) * (0.4 + 0.6 * Math.sqrt(1 - d * d));
        const k = j * ACROSS + i;
        if (y > tops.data[k]) tops.data[k] = y;
      }
    }
  }
  const cover = new Float32Array(ground.data.length);
  for (let k = 0; k < cover.length; k++) cover[k] = Math.min(12, tops.data[k] - ground.data[k]);
  blur(cover, ACROSS, DOWN, 2);
  const horizon = Float32Array.from(tops.data);
  blur(horizon, ACROSS, DOWN, 6);
  const open = new Uint8Array(cover.length);
  for (let k = 0; k < cover.length; k++) {
    const enclose = Math.max(0, horizon[k] - ground.data[k]);
    open[k] = Math.round(255 * (1 - 0.28 * smooth(0, 9, cover[k]) - 0.14 * smooth(1.2, 14, enclose)));
  }

  return {
    tops,
    from(direction) {
      const shade = sweep(tops, mountains(direction), direction);
      const bytes = new Uint8Array(ground.data.length * 2);
      for (let k = 0; k < open.length; k++) {
        bytes[k * 2] = Math.round(255 * (1 - smooth(-0.55, 1.15, shade.data[k] - ground.data[k])));
        bytes[k * 2 + 1] = open[k];
      }
      return { height: shade, ground: bytes };
    },
  };
}
