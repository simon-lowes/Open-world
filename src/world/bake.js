// Works out where the sun reaches, once, when the world is made.
//
// For every spot on a fine grid it finds the height below which that spot lies in shadow. Shadows are carried
// from the sunny side to the shady side in one sweep: each spot's shadow height is that of its neighbour towards
// the sun, or the top of whatever stands there, minus what sunlight drops over the distance between them.

import { SUN_DIR, TREE_KINDS } from '../config.js';
import { Grid } from './curves.js';
import { clamp, smooth } from './noise.js';

const STEP = 2;
const WEST = -1300;
const NORTH = -1850;
const ACROSS = 1300;
const DOWN = 1750;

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

/** The sweep described at the top. The sun stands to the west, so it runs from west to east. */
function sweep(tops, before) {
  const { x0, z0, step, nx, nz, data } = tops;
  const shade = new Grid(x0, z0, step, nx, nz);
  const s = shade.data;
  const aside = -SUN_DIR[2] / SUN_DIR[0]; // rows moved per column when stepping towards the sun
  const drop = (step * SUN_DIR[1]) / Math.abs(SUN_DIR[0]);
  for (let j = 0; j < nz; j++) s[j * nx] = before ? before.at(x0, z0 + j * step) : -1e4;
  for (let i = 1; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const from = j + aside;
      const a = Math.floor(from);
      const k = j * nx + i;
      if (a < 0 || a + 1 >= nz) {
        s[k] = before ? before.at(x0 + i * step, z0 + j * step) : -1e4;
        continue;
      }
      const f = from - a;
      const p = a * nx + i - 1;
      const q = p + nx;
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
 * @returns `height`: grid of shadow heights over the valley; `ground`: two bytes for each point, how much sun the
 * ground there gets and how open it is to the sky. Also stores sunlight for each triangle of the land in `land.sun`.
 */
export function bakeSunlight({ land, buildings, trees }) {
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
  const wideShade = sweep(wide, null);
  land.sun = new Uint8Array(count);
  for (let t = 0; t < count; t++) {
    const [a, b, c] = [triangles[t * 3], triangles[t * 3 + 1], triangles[t * 3 + 2]];
    const mx = (x[a] + x[b] + x[c]) / 3;
    const mz = (z[a] + z[b] + z[c]) / 3;
    land.sun[t] = 255 * (1 - smooth(-6, 30, wideShade.at(mx, mz) - wide.at(mx, mz)));
  }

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
  const shade = sweep(tops, wideShade);

  const cover = new Float32Array(ground.data.length);
  for (let k = 0; k < cover.length; k++) cover[k] = Math.min(12, tops.data[k] - ground.data[k]);
  blur(cover, ACROSS, DOWN, 2);
  const bytes = new Uint8Array(ground.data.length * 2);
  for (let k = 0; k < cover.length; k++) {
    bytes[k * 2] = 255 * (1 - smooth(-0.5, 1.1, shade.data[k] - ground.data[k]));
    bytes[k * 2 + 1] = 255 * (1 - 0.32 * smooth(0, 9, cover[k]));
  }
  return { height: shade, ground: bytes };
}
