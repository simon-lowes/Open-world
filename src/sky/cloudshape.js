// Grows one cumulus cloud and returns it as flat facets that already know their light.
//
// A cloud is a heap of overlapping blobs: big ones piled into towers, smaller ones budding from those.
// The heap is sampled on a loose grid and one skin is drawn around it, so nothing is hidden inside.
// The sun never moves, so the light on every facet is worked out here once, by looking through the
// cloud towards the sun and the open sky.

import { SUN_DIR } from '../config.js';
import { clamp, random } from '../world/noise.js';

/** Towers for a large cloud: a row of heaps, tallest somewhere off the middle, low at both ends. */
function rowTowers([wide, tall], rand) {
  const count = 6 + Math.floor(rand() * 2);
  const crown = (rand() - 0.5) * 0.9;
  return Array.from({ length: count }, (_, i) => {
    const along = ((i + 0.3 + 0.4 * rand()) / count) * 2 - 1;
    const rise = Math.max(0, 1 - Math.abs(along - crown) ** 1.5);
    const top = tall * (0.34 + 0.66 * rise * (0.72 + 0.28 * rand()));
    const aside = (rand() - 0.5) * wide * 0.26 * (1 - along * along);
    return [along * wide * 0.37, aside, top, wide * (0.13 + 0.06 * rand())];
  });
}

/** Towers for a small cloud: a loose cluster of puffs, the big ones in the middle, longer than it is wide. */
function tuftTowers([wide, tall], rand) {
  const count = 9;
  const turn = rand() * Math.PI * 2;
  const lie = rand() * Math.PI;
  return Array.from({ length: count }, (_, i) => {
    const big = 1 - i / count;
    const out = (1 - big) ** 0.6 * wide * (0.4 + 0.2 * rand());
    const around = turn + i * 2.4 + rand() * 0.9;
    const along = Math.cos(around) * out;
    const aside = Math.sin(around) * out * 0.5;
    const x = along * Math.cos(lie) - aside * Math.sin(lie);
    const z = along * Math.sin(lie) + aside * Math.cos(lie);
    return [x, z, tall * (0.3 + 0.7 * big ** 1.6), wide * (0.095 + 0.07 * big ** 1.5)];
  });
}

/** Pile blobs into towers and let smaller ones bud from their sides. Returns a list of [x, y, z, radius]. */
function growBlobs(towers, smallest, rand) {
  const blobs = [];
  const bud = (x, y, z, r, count) => {
    blobs.push([x, y, z, r]);
    const turn = rand() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const size = r * (0.34 + 0.26 * rand());
      if (size < smallest) continue;
      // Spread over the ball, a little unevenly, leaving out its underside.
      const up = -0.25 + 1.25 * ((i + rand()) / count);
      const around = turn + i * 2.4 + rand() * 0.6;
      const out = Math.sqrt(Math.max(0, 1 - up * up)) * r * 0.9;
      bud(x + Math.cos(around) * out, y + up * r * 0.9, z + Math.sin(around) * out, size, 7);
    }
  };
  for (const [x, z, top, radius] of towers) {
    // A skirt of small lobes around the foot, so the base has a scalloped edge.
    const foot = Math.sqrt(radius ** 2 - Math.max(0, radius - top) ** 2);
    for (let i = 0; i < 9; i++) {
      const around = ((i + rand()) / 9) * Math.PI * 2;
      const size = Math.max(smallest, radius * (0.22 + 0.24 * rand()));
      if (size > radius * 0.7) continue; // the tower itself is hardly bigger than a facet
      blobs.push([x + Math.cos(around) * foot * 0.95, size * 0.3 * rand(), z + Math.sin(around) * foot * 0.95, size]);
    }
    const levels = Math.max(1, Math.round(top / (radius * 0.75)));
    for (let i = 0; i < levels; i++) {
      const t = levels === 1 ? 1 : i / (levels - 1);
      const r = radius * (1 - 0.42 * t) * (0.86 + 0.28 * rand());
      const sway = radius * 0.6 * t;
      const y = levels === 1 ? top - r : radius * 0.2 + (top - r - radius * 0.2) * t;
      bud(x + (rand() - 0.5) * sway, y, z + (rand() - 0.5) * sway, r, 13);
    }
  }
  return blobs;
}

/**
 * Sample the heap on a loose grid. Values are below zero inside the cloud.
 * What hangs below the base line is `pressed` together, which leaves a flattish but billowy underside.
 */
function sampleHeap(blobs, pressed, cell, rand) {
  const soft = cell * 0.2; // how much neighbouring blobs melt together
  const reach = soft * 5;
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const [x, y, z, r] of blobs) {
    low[0] = Math.min(low[0], x - r - cell * 2);
    low[1] = Math.min(low[1], (y - r) / pressed - cell * 2);
    low[2] = Math.min(low[2], z - r - cell * 2);
    high[0] = Math.max(high[0], x + r + cell * 2);
    high[1] = Math.max(high[1], y + r + cell * 2);
    high[2] = Math.max(high[2], z + r + cell * 2);
  }
  const size = low.map((v, i) => Math.ceil((high[i] - v) / cell) + 1);
  const [nx, ny, nz] = size;
  const count = nx * ny * nz;
  const points = new Float32Array(count * 3);
  const value = new Float32Array(count);
  const wobble = cell * 0.7; // an uneven, staggered grid gives uneven facets
  for (let k = 0, n = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++, n++) {
        points[n * 3] = low[0] + (i + 0.5 * ((j + k) & 1) - 0.25) * cell + (rand() - 0.5) * wobble;
        points[n * 3 + 1] = low[1] + j * cell + (rand() - 0.5) * wobble;
        points[n * 3 + 2] = low[2] + (k + 0.5 * (j & 1) - 0.25) * cell + (rand() - 0.5) * wobble;
      }
    }
  }
  for (const [x, y, z, r] of blobs) {
    const from = [x, y, z].map((v, a) => Math.max(0, Math.floor((v - r - reach - low[a]) / cell) - 1));
    const to = [x, y, z].map((v, a) => Math.min(size[a] - 1, Math.ceil((v + r + reach - low[a]) / cell) + 1));
    for (let k = from[2]; k <= to[2]; k++) {
      for (let j = from[1]; j <= to[1]; j++) {
        for (let i = from[0]; i <= to[0]; i++) {
          const n = (k * ny + j) * nx + i;
          const up = points[n * 3 + 1];
          const dx = points[n * 3] - x;
          const dy = (up < 0 ? up * pressed : up) - y;
          const dz = points[n * 3 + 2] - z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
          if (d < reach) value[n] += Math.exp(-d / soft);
        }
      }
    }
  }
  for (let n = 0; n < count; n++) {
    value[n] = (value[n] > 0 ? -soft * Math.log(value[n]) : reach) + (rand() - 0.5) * cell * 0.08;
  }
  return { low, cell, size, points, value };
}

/**
 * One skin around the heap: a corner in every grid cell the surface passes through, joined into triangles.
 * Triangles that share a corner share the same [x, y, z] array.
 */
function skin({ size: [nx, ny, nz], points, value }) {
  const cornerOf = new Array(nx * ny * nz);
  const step = [1, nx, nx * ny];
  const edges = [];
  for (let a = 0; a < 8; a++) for (let axis = 0; axis < 3; axis++) if (!(a & (1 << axis))) edges.push([a, a | (1 << axis)]);
  const offset = Array.from({ length: 8 }, (_, a) => (a & 1) * step[0] + ((a >> 1) & 1) * step[1] + (a >> 2) * step[2]);
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const n = (k * ny + j) * nx + i;
        let inside = 0;
        for (const o of offset) if (value[n + o] < 0) inside++;
        if (inside === 0 || inside === 8) continue;
        const sum = [0, 0, 0];
        let hits = 0;
        for (const [a, b] of edges) {
          const p = n + offset[a];
          const q = n + offset[b];
          if (value[p] < 0 === value[q] < 0) continue;
          const t = value[p] / (value[p] - value[q]);
          for (let c = 0; c < 3; c++) sum[c] += points[p * 3 + c] + (points[q * 3 + c] - points[p * 3 + c]) * t;
          hits++;
        }
        cornerOf[n] = sum.map((v) => v / hits);
      }
    }
  }
  const triangles = [];
  const gap = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  for (let n = 0; n < cornerOf.length; n++) {
    if (!cornerOf[n]) continue;
    for (let axis = 0; axis < 3; axis++) {
      const inside = value[n] < 0;
      if (inside === value[n + step[axis]] < 0) continue;
      const u = step[(axis + 1) % 3];
      const v = step[(axis + 2) % 3];
      const four = [n - u - v, n - v, n, n - u].map((c) => cornerOf[c]);
      if (!inside) four.reverse();
      const [a, b, c, d] = four;
      if (gap(a, c) < gap(b, d)) triangles.push([a, b, c], [a, c, d]);
      else triangles.push([a, b, d], [b, c, d]);
    }
  }
  return triangles;
}

/** How thick the cloud is along a line, in metres of solid cloud. */
function thickness({ low, cell, size, value }, [x, y, z], dir) {
  let sum = 0;
  let step = cell * 0.7;
  for (let t = step; ; t += step, step *= 1.12) {
    const i = Math.round((x + dir[0] * t - low[0]) / cell);
    const j = Math.round((y + dir[1] * t - low[1]) / cell);
    const k = Math.round((z + dir[2] * t - low[2]) / cell);
    if (i < 0 || j < 0 || k < 0 || i >= size[0] || j >= size[1] || k >= size[2]) return sum;
    sum += step * clamp(-value[(k * size[1] + j) * size[0] + i] / cell, 0, 1);
  }
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v) => {
  const length = Math.hypot(...v) || 1;
  return v.map((n) => n / length);
};
/** The average of three lists of numbers. */
const middle = ([a, b, c]) => a.map((v, i) => (v + b[i] + c[i]) / 3);
/** Direction a triangle faces. Its length is twice the triangle's area. */
const across = (a, b, c) => {
  const [ex, ey, ez] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [fx, fy, fz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx];
};
/** False for a triangle that shows its back to all of the given points, and so to everything between them. */
const canBeSeen = ([a, b, c], points) => {
  const facing = across(a, b, c);
  return points.some((p) => dot(facing, [p[0] - a[0], p[1] - a[1], p[2] - a[2]]) > 0);
};

const OPEN_SKY = [[0, 1, 0], [0.8, 0.6, 0], [-0.8, 0.6, 0], [0, 0.6, 0.8], [0, 0.6, -0.8]];

/**
 * How much light reaches a corner of the skin through the cloud, each from 0 to 1:
 * sun past the neighbouring billows, sun seeping through the body, sun shining through thin cloud,
 * then open sky, and sky shining through thin cloud.
 */
function lightAt(corner, outward, heap) {
  // Metres of cloud that dim the light to about a third: between billows, through the body, through thin cloud.
  const crisp = heap.cell * 1.4;
  const seep = Math.min(260, heap.size[1] * heap.cell * 0.35);
  const thin = 110;
  const start = corner.map((v, i) => v + outward[i] * heap.cell * 0.5);
  const cover = thickness(heap, start, SUN_DIR);
  const light = [Math.exp(-cover / crisp), Math.exp(-cover / seep), Math.exp(-cover / thin), 0, 0];
  for (const dir of OPEN_SKY) {
    const t = thickness(heap, start, dir);
    light[3] += (0.7 * Math.exp(-t / crisp) + 0.3 * Math.exp(-t / seep)) / OPEN_SKY.length;
    light[4] += Math.exp(-t / thin) / OPEN_SKY.length;
  }
  return light;
}

/** Colour every facet: how much sun, how much open sky, and a slight shade of its own, each from 0 to 1. */
function paint(triangles, heap, rand) {
  const { low, size, cell } = heap;
  const [wide, tall, deep] = size.map((n) => (n * cell) / 2);
  const airy = Math.exp(-tall / 250); // daylight shines through small clouds, not through grand ones
  const facing = triangles.map((t) => across(...t));
  const outward = new Map();
  triangles.forEach((triangle, n) => {
    for (const corner of triangle) {
      const sum = outward.get(corner) ?? outward.set(corner, [0, 0, 0]).get(corner);
      facing[n].forEach((v, i) => (sum[i] += v));
    }
  });
  const light = new Map();
  for (const [corner, sum] of outward) light.set(corner, lightAt(corner, unit(sum), heap));
  return triangles.map((triangle, n) => {
    const normal = unit(facing[n]);
    const [x, y, z] = middle(triangle);
    const [past, seeping, shining, open, through] = middle(triangle.map((corner) => light.get(corner)));
    // Light the whole cloud as one big form first, cooler towards its base, then its billows, the way a painter would.
    const form = dot(unit([(x - low[0]) / wide - 1, (y * 0.7) / tall - 0.35, (z - low[2]) / deep - 1]), SUN_DIR);
    const rise = clamp(y / tall, 0, 1);
    const toSun = Math.max(0, (dot(normal, SUN_DIR) + 0.08) / 1.08);
    const direct = toSun * (0.56 + 0.44 * form) * (0.55 + 0.45 * rise) * past;
    const sun = direct * direct + 0.16 * seeping + 0.32 * airy * (1 - toSun) * shining;
    const sky = open * (0.62 + 0.38 * normal[1]) * (0.55 + 0.45 * Math.min(1, rise * 1.4)) + 1.3 * airy * through * Math.max(0, -normal[1]);
    return [sun, sky, rand()];
  });
}

/**
 * Build one cloud with its base at about y = 0. `cell` is the size of a facet in metres.
 * Its shape comes from one of three: `row` as [width, height] for a large cloud, `tuft` as [width, height] for a
 * small one, or hand-placed `towers`, each [x, z, top, radius] from the middle.
 * Facets that cannot be seen from any of the points `seenFrom` are left out.
 * Returns loose triangles: `position` (9 numbers each) and `light` (3 bytes per corner: sun, sky, shade).
 */
export function buildCloud({ row, tuft, towers, cell, seed, seenFrom }) {
  const rand = random(seed);
  const plan = towers ?? (tuft ? tuftTowers(tuft, rand) : rowTowers(row, rand));
  const pressed = tuft ? 1.6 : 6; // small clouds hang rounder than large ones
  const heap = sampleHeap(growBlobs(plan, cell * 2, rand), pressed, cell, rand);
  const triangles = skin(heap).filter((t) => canBeSeen(t, seenFrom));
  const position = new Float32Array(triangles.length * 9);
  const light = new Uint8Array(triangles.length * 9);
  paint(triangles, heap, rand).forEach((facet, n) => {
    const bytes = facet.map((v) => Math.round(255 * clamp(v, 0, 1)));
    triangles[n].forEach((corner, i) => {
      position.set(corner, n * 9 + i * 3);
      light.set(bytes, n * 9 + i * 3);
    });
  });
  return { position, light };
}
