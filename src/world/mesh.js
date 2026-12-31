// Turns the shape of the land into triangles: small ones in the valley, growing with distance, with corners
// lined up along banks, paths and rims so their edges stay crisp. Also answers questions about the finished ground.

import Delaunator from '../../vendor/delaunator/delaunator.js';
import { GROUND, lin, PALETTE } from '../config.js';
import { BOUNDS, CASTLES, LEDGE, LEVELS, MOUNTAINS, PEAK } from '../layout.js';
import { Grid, outlineDistance } from './curves.js';
import { clamp, fbm, hash, lerp, noise, smooth } from './noise.js';
import { wearDown } from './mountains.js';

const HALF = 11264; // half the width of the whole world
const SEED = 5; // another number gives other mountains
const GORGE = 930; // east of here the river runs between sheer walls

/** Is this spot close enough to the valley for the valley's own detailed maps to cover it? */
const onMap = (x, z) => Math.abs(x) < 1490 && z > -2700 && z < 1780;

/** Distance from the valley for the lands around it, where a rough answer will do. */
const roughEdge = () => new Grid(-HALF, -HALF, 128, 177, 177).fill((x, z) => outlineDistance(BOUNDS, x, z));

/** Collects corners, refusing any that would sit too close to one placed before. */
class Corners {
  constructor() {
    this.xz = [];
    this.bins = new Map();
  }

  add(x, z, apart, check = true) {
    const cx = Math.floor(x / 6);
    const cz = Math.floor(z / 6);
    const reach = check ? Math.ceil(apart / 6) : -1;
    for (let i = cx - reach; i <= cx + reach; i++) {
      for (let j = cz - reach; j <= cz + reach; j++) {
        const bin = this.bins.get(i * 65536 + j);
        if (bin) for (const k of bin) if ((this.xz[k] - x) ** 2 + (this.xz[k + 1] - z) ** 2 < apart * apart) return;
      }
    }
    const key = cx * 65536 + cz;
    const bin = this.bins.get(key);
    if (bin) bin.push(this.xz.length);
    else this.bins.set(key, [this.xz.length]);
    this.xz.push(x, z);
  }
}

function placeCorners(valley, away) {
  const corners = new Corners();

  // Rows along a line, at the given distances to each side of it.
  const rows = (points, offsets, apart) => {
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = (b.z - a.z) / l;
      const nz = -(b.x - a.x) / l;
      for (const offset of offsets(p, i)) {
        corners.add(p.x + nx * offset, p.z + nz * offset, apart);
        if (offset) corners.add(p.x - nx * offset, p.z - nz * offset, apart);
      }
    }
  };
  for (const spot of valley.stepCorners) corners.add(...spot);
  for (const c of valley.channels) {
    const wide = c.points[c.points.length >> 1].half > 5;
    const apart = wide ? 3.6 : 2;
    // The middle comes first, and closely spaced. Otherwise a triangle could reach from bank to bank, over the water.
    const bed = c.points.flatMap((p, i) => {
      const next = c.points[i + 1];
      if (!next || Math.hypot(next.x - p.x, next.z - p.z) < 1.5 * p.half) return [p];
      return [p, { x: (p.x + next.x) / 2, z: (p.z + next.z) / 2 }];
    });
    rows(bed, () => [0], apart);
    rows(c.points.filter((p) => p.depth > 2), (p) => [p.half + 0.6, p.half - 1.4], 1.9);
    rows(c.points, (p, i) => {
      if (!wide) return [p.half, p.half + 2.6, p.half + 6];
      if (p.x < GORGE) return [p.half, p.half * 0.6, p.half + 4.5, p.half + 10];
      return i % 4 ? [p.half] : [p.half, p.half + 2 + 5 * hash(i, 61), p.half + 10 + 9 * hash(i, 62)]; // broad, uneven crags
    }, apart);
  }
  for (const { outline } of valley.yards) {
    outline.forEach(([ax, az], i) => {
      const [bx, bz] = outline[(i + 1) % outline.length];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.2));
      for (let k = 0; k < n; k++) corners.add(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, 1);
    });
  }
  for (const t of valley.trails) rows(t.points, () => [t.half, t.half + 4, t.half + 8], 2.2);
  rows(valley.ledgeRim, () => [0, 1.5, 3.4], 1.1);
  const ring = (outline, middle) => {
    rows(outline.map(([x, z]) => ({ x, z })), () => [0], 4);
    for (const grow of [-14, -6, 4.5]) {
      for (const [x, z] of outline) {
        const r = Math.hypot(x - middle[0], z - middle[1]);
        corners.add(x + ((x - middle[0]) / r) * grow, z + ((z - middle[1]) / r) * grow, 4);
      }
    }
  };
  ring(valley.lakeOutline, [-420, 405]);
  ring(valley.tarnOutline, [685, -2080]);
  for (const c of LEVELS) {
    for (const [grow, apart] of [[0, 7], [7, 6], [13, 7], [22, 8], [31, 9]]) {
      const r = c.radius + grow;
      const count = Math.round((Math.PI * 2 * r) / apart);
      for (let i = 0; i < count; i++) {
        const a = ((i + (grow % 2) / 2) / count) * Math.PI * 2;
        corners.add(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, apart * 0.6);
      }
    }
  }

  // Fill the rest from squares that keep splitting until they are small enough for the place.
  const wanted = (x, z, size) => {
    const slack = size * 0.71;
    if (!onMap(Math.max(0, Math.abs(x) - slack), z) || size > 400) {
      const far = Math.max(0, away.at(x, z) - slack);
      let most = z > 2600 ? 290 : 220;
      for (const [mx, mz, , radius] of MOUNTAINS) if (Math.hypot(x - mx, z - mz) - slack < radius) most = 108;
      return Math.min(13 + 0.028 * far, most) * (z > 1700 ? 1.4 : 1);
    }
    const ledge = Math.hypot(x - LEDGE.x, z - LEDGE.z - 8) - slack;
    if (ledge < 90) return Math.max(2.4, 2.4 + 0.12 * (ledge - 24));
    if (size > 24) return 12;
    const out = valley.edge(x, z);
    if (out > 0 && out < 90 + slack) return 16.5;
    const path = valley.toTrail(x, z);
    if (path < -2) return 4; // in the middle of a yard
    if (path < 12 + slack || Math.abs(valley.toWater(x, z)) < 14 + slack) return x > GORGE ? 13 : 7.5;
    if (Math.hypot(x - PEAK.x, z - PEAK.z) < PEAK.radius) return 9;
    return (z < -1500 ? 15.5 : 13.5) + 0.028 * Math.max(0, out - slack);
  };
  const cells = [[0, 0, HALF * 2]];
  while (cells.length) {
    const [x, z, size] = cells.pop();
    const want = wanted(x, z, size);
    if (size > want * (0.85 + 0.6 * hash((x | 0) + 77, z | 0))) {
      const q = size / 4;
      cells.push([x - q, z - q, size / 2], [x + q, z - q, size / 2], [x - q, z + q, size / 2], [x + q, z + q, size / 2]);
    } else {
      // Big squares keep their corners apart by themselves; small ones may meet the rows placed above.
      const loose = size < 24;
      const stray = size * (loose ? 0.8 : 0.66);
      corners.add(x + (hash(x | 0, z | 0) - 0.5) * stray, z + (hash(z | 0, (x | 0) + SEED) - 0.5) * stray, Math.min(size, want) * 0.55, loose);
    }
  }
  // A frame, so the world has a clean outer edge.
  for (let i = -8; i < 8; i++) {
    const v = (i / 8) * HALF;
    corners.add(v, -HALF, 1);
    corners.add(HALF, v, 1);
    corners.add(-v, HALF, 1);
    corners.add(-HALF, -v, 1);
  }
  return new Float64Array(corners.xz);
}

/** Neighbours of every corner, as two flat lists. */
function neighbours(triangles, count) {
  const start = new Int32Array(count + 1);
  for (let i = 0; i < triangles.length; i++) start[triangles[i] + 1] += 2;
  for (let i = 0; i < count; i++) start[i + 1] += start[i];
  const fill = start.slice(0, count);
  const near = new Int32Array(triangles.length * 2);
  for (let t = 0; t < triangles.length; t += 3) {
    const [a, b, c] = [triangles[t], triangles[t + 1], triangles[t + 2]];
    near[fill[a]++] = b;
    near[fill[a]++] = c;
    near[fill[b]++] = c;
    near[fill[b]++] = a;
    near[fill[c]++] = a;
    near[fill[c]++] = b;
  }
  return { start, near };
}

/** Heights for every corner: the valley as planned, the mountains by erosion. */
function shape(valley, away, xz, triangles) {
  const n = xz.length / 2;
  const x = new Float32Array(n);
  const z = new Float32Array(n);
  const height = new Float32Array(n);
  const fixed = new Uint8Array(n);
  const uplift = new Float32Array(n);
  const steepest = new Float32Array(n);
  const area = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    x[i] = xz[i * 2];
    z[i] = xz[i * 2 + 1];
    const inMap = onMap(x[i], z[i]);
    const out = inMap ? valley.edge(x[i], z[i]) : away.at(x[i], z[i]);
    const gorge = x[i] > GORGE && valley.toWater(x[i], z[i]) < 26;
    if ((inMap && out < valley.cliff(x[i], z[i]).wide + 6) || gorge) {
      height[i] = valley.ground(x[i], z[i]);
      fixed[i] = 1;
      continue;
    }
    if (Math.max(Math.abs(x[i]), Math.abs(z[i])) > HALF - 40) {
      height[i] = 120;
      fixed[i] = 1;
      continue;
    }
    // The land rises more the further it is from the valley, and most of all under the big peaks.
    let push = lerp(36, 56, smooth(0, 2600, out)) * (1 + 0.45 * fbm(x[i] / 1900, z[i] / 1900, 2));
    let hard = 0.62;
    for (const [mx, mz, tall, radius] of MOUNTAINS) {
      const d = Math.hypot(x[i] - mx, z[i] - mz) / radius;
      if (d > 1) continue;
      const k = (1 - d * d) ** 2;
      push += k * tall * 0.13;
      hard = Math.max(hard, 0.62 + 0.7 * k);
    }
    uplift[i] = push;
    steepest[i] = hard * (1 + 0.3 * noise(x[i] / 700, z[i] / 700));
    height[i] = 240 + 0.05 * out + 25 * fbm(x[i] / 800, z[i] / 800, 3);
  }
  for (let t = 0; t < triangles.length; t += 3) {
    const [a, b, c] = [triangles[t], triangles[t + 1], triangles[t + 2]];
    const third = Math.abs((x[b] - x[a]) * (z[c] - z[a]) - (x[c] - x[a]) * (z[b] - z[a])) / 6;
    area[a] += third;
    area[b] += third;
    area[c] += third;
  }
  const links = neighbours(triangles, n);
  wearDown({ x, z, height, fixed, ...links, area, uplift, steepest, rounds: 40 });

  // Stretch each big peak to the height the map asks for.
  const stretch = MOUNTAINS.map(([mx, mz, tall, radius]) => {
    let top = 0;
    for (let i = 0; i < n; i++) if (Math.hypot(x[i] - mx, z[i] - mz) < radius * 0.5) top = Math.max(top, height[i]);
    return (tall - 300) / (top - 300) - 1;
  });
  for (let i = 0; i < n; i++) {
    if (fixed[i] || height[i] < 300) continue;
    let by = 0;
    let weight = 1e-6;
    MOUNTAINS.forEach(([mx, mz, , radius], m) => {
      const k = (1 - smooth(0.35, 1.25, Math.hypot(x[i] - mx, z[i] - mz) / radius)) ** 2;
      by += stretch[m] * k * k;
      weight += k;
    });
    height[i] = 300 + (height[i] - 300) * (1 + by / Math.max(1, weight));
  }
  return { x, z, height };
}

const COLOR = Object.fromEntries(Object.entries(PALETTE).map(([name, hex]) => [name, lin(hex)]));

/**
 * Decide what kind of ground a triangle is, and its colour.
 * `slope` is the triangle's own; `broad` is that of the land around it, which keeps colours in calm shapes.
 */
function paint(valley, woods, x, y, z, slope, broad, wild, rgb) {
  const patch = noise(x / 140 + 3, z / 140);
  const speck = noise(x / 31, z / 31 + 5);
  const mix = (a, b, t) => {
    const k = clamp(t, 0, 1);
    for (let c = 0; c < 3; c++) rgb[c] = a[c] + (b[c] - a[c]) * k;
  };
  const over = (b, t) => mix(rgb.slice(), b, t);
  const rock = () => {
    // Bands of warmer and cooler stone, tilted a little, like real layers.
    const band = noise(y / 23 + x / 260, z / 420);
    mix(COLOR.rock, COLOR.rockWarm, 0.5 + 0.9 * band);
    over(COLOR.rockDark, smooth(1.3, 3.4, slope) * 0.45);
    return GROUND.rock;
  };

  if (wild) {
    const far = noise(x / 520, z / 520);
    const snowLine = 940 + 160 * far + 330 * smooth(0.8, 1.8, broad);
    if (y > snowLine) {
      mix(COLOR.snow, COLOR.rock, smooth(1.5, 2.3, slope) * 0.85);
      return GROUND.snow;
    }
    const treeLine = 640 + 110 * far;
    if (broad > 0.74 + 0.16 * far || y > treeLine + 330) return rock();
    mix(COLOR.fir, COLOR.grassDark, 0.42 + 0.7 * patch);
    over(COLOR.dryGrass, smooth(treeLine - 120, treeLine + 120, y) * 0.7);
    return y > treeLine ? GROUND.meadow : GROUND.forest;
  }

  const wet = valley.toWater(x, z);
  const water = wet < 12 ? valley.waterAt(x, z) : -Infinity;
  if (water > y + 0.12) {
    mix(COLOR.sand, COLOR.rockDark, 0.35 + 0.3 * speck + smooth(0.3, 2.5, water - y) * 0.4);
    return GROUND.bed;
  }
  const path = valley.toTrail(x, z);
  if (path < 0.35 && slope < 0.8) {
    mix(COLOR.path, COLOR.earth, 0.06 + 0.22 * speck);
    for (const c of CASTLES) if (c.yard) over(COLOR.dust, 0.5 * smooth(c.radius + 18, c.radius - 12, Math.hypot(x - c.x, z - c.z)));
    return GROUND.path;
  }
  const steep = 0.5 * (slope + broad) + 0.1 * speck;
  if (steep > 0.9) return rock();
  // Sand or grass, but never a mix of both between the first two rows of corners along a bank.
  if (wet < 3.4 && y < water + 3.2 && speck > -0.12) {
    mix(COLOR.sand, COLOR.rock, 0.3 + 0.5 * speck);
    return GROUND.shore;
  }
  const wood = woods(x, z);
  const dry = smooth(0.12, 0.5, noise(x / 210 + 40, z / 210) + 0.3 * speck) * smooth(6, 40, wet) * (1 - smooth(0.2, 0.42, wood));
  mix(COLOR.grassLow, COLOR.grassSun, 0.35 + 0.9 * patch);
  over(COLOR.dryGrass, dry * 0.85);
  over(COLOR.forestFloor, smooth(0.22, 0.5, wood) * 0.9);
  over(COLOR.rockWarm, smooth(0.6, 0.9, steep) * 0.6);
  return wood > 0.42 ? GROUND.forest : dry > 0.55 ? GROUND.meadow : GROUND.grass;
}

export function buildLand(valley, woods) {
  const away = roughEdge();
  const xz = placeCorners(valley, away);
  const { triangles, halfedges } = new Delaunator(xz);
  const { x, z, height } = shape(valley, away, xz, triangles);

  const count = triangles.length / 3;
  const normals = new Float32Array(count * 3);
  const lean = new Float32Array(x.length * 3); // sum of the normals around each corner, by area
  for (let t = 0; t < count; t++) {
    const a = triangles[t * 3];
    const b = triangles[t * 3 + 1];
    const c = triangles[t * 3 + 2];
    const [ux, uy, uz] = [x[b] - x[a], height[b] - height[a], z[b] - z[a]];
    const [vx, vy, vz] = [x[c] - x[a], height[c] - height[a], z[c] - z[a]];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    normals[t * 3] = nx / l;
    normals[t * 3 + 1] = ny / l;
    normals[t * 3 + 2] = nz / l;
    for (const corner of [a, b, c]) {
      lean[corner * 3] += nx;
      lean[corner * 3 + 1] += ny;
      lean[corner * 3 + 2] += nz;
    }
  }

  const colors = new Float32Array(count * 3);
  const kinds = new Uint8Array(count);
  const rgb = [0, 0, 0];
  for (let t = 0; t < count; t++) {
    let [mx, my, mz, lx, ly, lz] = [0, 0, 0, 0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const corner = triangles[t * 3 + k];
      mx += x[corner] / 3;
      my += height[corner] / 3;
      mz += z[corner] / 3;
      lx += lean[corner * 3];
      ly += lean[corner * 3 + 1];
      lz += lean[corner * 3 + 2];
    }
    const wild = !onMap(mx, mz) || valley.edge(mx, mz) > valley.cliff(mx, mz).wide + 8;
    const slope = Math.hypot(normals[t * 3], normals[t * 3 + 2]) / Math.max(normals[t * 3 + 1], 1e-3);
    kinds[t] = paint(valley, woods, mx, my, mz, slope, Math.hypot(lx, lz) / ly, wild, rgb);
    const shade = 0.955 + 0.09 * hash(t, 17);
    for (let c = 0; c < 3; c++) colors[t * 3 + c] = rgb[c] * shade;
  }
  return new Land({ x, z, height, triangles, halfedges, normals, colors, kinds });
}

/** The finished ground, made of flat triangles. */
export class Land {
  constructor(parts) {
    Object.assign(this, parts);
    this.count = this.triangles.length / 3;
    // One triangle for every patch of the valley, as a starting point for searches.
    this.hintStep = 12;
    this.hintW = 260;
    this.hintH = 390;
    this.hints = new Int32Array(this.hintW * this.hintH);
    let t = 0;
    for (let j = 0; j < this.hintH; j++) {
      for (let i = 0; i < this.hintW; i++) {
        const ii = j % 2 ? this.hintW - 1 - i : i; // back and forth, so each search starts next to the last
        t = this.walk(t, (ii + 0.5) * this.hintStep - 1560, (j + 0.5) * this.hintStep - 2800);
        this.hints[j * this.hintW + ii] = t;
      }
    }
  }

  /** Step from triangle to triangle until reaching the one that holds the spot. */
  walk(t, px, pz) {
    const { x, z, triangles, halfedges } = this;
    for (let steps = 0; steps < 4000; steps++) {
      let moved = false;
      for (let e = 0; e < 3; e++) {
        const a = triangles[t * 3 + e];
        const b = triangles[t * 3 + ((e + 1) % 3)];
        const c = triangles[t * 3 + ((e + 2) % 3)];
        const side = (x[b] - x[a]) * (pz - z[a]) - (z[b] - z[a]) * (px - x[a]);
        const inner = (x[b] - x[a]) * (z[c] - z[a]) - (z[b] - z[a]) * (x[c] - x[a]);
        if (side * inner < 0) {
          const next = halfedges[t * 3 + e];
          if (next < 0) return t;
          t = (next / 3) | 0;
          moved = true;
          break;
        }
      }
      if (!moved) return t;
    }
    return t;
  }

  /** The triangle under a spot. */
  find(px, pz) {
    const i = clamp(Math.floor((px + 1560) / this.hintStep), 0, this.hintW - 1);
    const j = clamp(Math.floor((pz + 2800) / this.hintStep), 0, this.hintH - 1);
    return this.walk(this.hints[j * this.hintW + i], px, pz);
  }

  heightOn(t, px, pz) {
    const a = this.triangles[t * 3];
    const n = t * 3;
    const { normals } = this;
    return this.height[a] - (normals[n] * (px - this.x[a]) + normals[n + 2] * (pz - this.z[a])) / normals[n + 1];
  }

  heightAt(px, pz) {
    return this.heightOn(this.find(px, pz), px, pz);
  }
}
