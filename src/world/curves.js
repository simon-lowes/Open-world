// Curves through the points of the map, and fast answers to "how far is this spot from that curve?"

import { clamp, lerp } from './noise.js';

/**
 * A smooth curve through control points, sampled about every `step` metres.
 * Each point is [x, z, ...more], and the extra numbers are blended along the way.
 */
export function smoothCurve(points, step, closed = false) {
  const n = points.length;
  const at = (i) => (closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)]);
  const out = [];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const count = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < count; k++) {
      const t = k / count;
      const bend = (c) =>
        0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t);
      const point = [bend(0), bend(1)];
      for (let c = 2; c < p1.length; c++) point.push(p1[c] === null || p2[c] === null ? null : lerp(p1[c], p2[c], t));
      out.push(point);
    }
  }
  if (!closed) out.push([...points[n - 1]]);
  return out;
}

/** Finds the nearest spot on a line made of points { x, z }, for places up to `reach` metres away. */
export class Track {
  constructor(points, reach) {
    this.points = points;
    this.reach = reach;
    this.cell = Math.max(16, reach / 2);
    this.bins = new Map();
    // Results of the last call to nearest().
    this.distance = Infinity;
    this.index = 0;
    this.t = 0;
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i];
      const b = points[i + 1];
      const x0 = Math.floor((Math.min(a.x, b.x) - reach) / this.cell);
      const x1 = Math.floor((Math.max(a.x, b.x) + reach) / this.cell);
      const z0 = Math.floor((Math.min(a.z, b.z) - reach) / this.cell);
      const z1 = Math.floor((Math.max(a.z, b.z) + reach) / this.cell);
      for (let cz = z0; cz <= z1; cz++) {
        for (let cx = x0; cx <= x1; cx++) {
          const key = cx * 65536 + cz;
          const bin = this.bins.get(key);
          if (bin) bin.push(i);
          else this.bins.set(key, [i]);
        }
      }
    }
  }

  /** Distance to the line, or Infinity when it is out of reach. Also sets `index` and `t`. */
  nearest(x, z) {
    const bin = this.bins.get(Math.floor(x / this.cell) * 65536 + Math.floor(z / this.cell));
    this.distance = Infinity;
    if (!bin) return Infinity;
    let best = this.reach * this.reach;
    let found = false;
    for (const i of bin) {
      const a = this.points[i];
      const b = this.points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const ex = a.x + dx * t - x;
      const ez = a.z + dz * t - z;
      const d = ex * ex + ez * ez;
      if (d < best) {
        best = d;
        this.index = i;
        this.t = t;
        found = true;
      }
    }
    if (found) this.distance = Math.sqrt(best);
    return this.distance;
  }

  /** How far (x, z) lies to the right of the line, for someone who walks along it past the spot found last. */
  side(x, z) {
    const a = this.points[this.index];
    const b = this.points[this.index + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    return (dx * (z - a.z) - dz * (x - a.x)) / Math.hypot(dx, dz);
  }

  /** A number stored on the points, blended at the spot found last. */
  value(key) {
    const a = this.points[this.index][key];
    return a + (this.points[this.index + 1][key] - a) * this.t;
  }
}

/** A grid of numbers over the map, read with smooth blending between its points. */
export class Grid {
  constructor(x0, z0, step, nx, nz) {
    Object.assign(this, { x0, z0, step, nx, nz });
    this.data = new Float32Array(nx * nz);
  }

  fill(f) {
    for (let j = 0, k = 0; j < this.nz; j++) {
      for (let i = 0; i < this.nx; i++, k++) this.data[k] = f(this.x0 + i * this.step, this.z0 + j * this.step);
    }
    return this;
  }

  at(x, z) {
    const gx = clamp((x - this.x0) / this.step, 0, this.nx - 1.001);
    const gz = clamp((z - this.z0) / this.step, 0, this.nz - 1.001);
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const k = j * this.nx + i;
    const d = this.data;
    return (d[k] * (1 - fx) + d[k + 1] * fx) * (1 - fz) + (d[k + this.nx] * (1 - fx) + d[k + this.nx + 1] * fx) * fz;
  }
}

/**
 * Turn a grid that is negative inside some shape and positive outside into true distances from the shape's edge.
 * Distances spread from the edge in sweeps across the grid, one from each corner, twice over.
 */
export function toDistance(grid) {
  const { nx, nz, step, data } = grid;
  const d = new Float32Array(data.length).fill(1e6);
  // Next to the edge, how far it is follows from how fast the numbers change.
  for (let j = 1; j < nz - 1; j++) {
    for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i;
      const here = data[k];
      const crosses = [k - 1, k + 1, k - nx, k + nx].some((n) => data[n] < 0 !== here < 0);
      if (crosses) d[k] = Math.min(step, Math.abs(here) / (Math.hypot(data[k + 1] - data[k - 1], data[k + nx] - data[k - nx]) / (2 * step) || 1));
    }
  }
  for (let sweep = 0; sweep < 8; sweep++) {
    const right = sweep & 1;
    const down = sweep & 2;
    for (let jj = 0; jj < nz; jj++) {
      const j = down ? jj : nz - 1 - jj;
      for (let ii = 0; ii < nx; ii++) {
        const i = right ? ii : nx - 1 - ii;
        const k = j * nx + i;
        const a = Math.min(i > 0 ? d[k - 1] : 1e6, i < nx - 1 ? d[k + 1] : 1e6);
        const b = Math.min(j > 0 ? d[k - nx] : 1e6, j < nz - 1 ? d[k + nx] : 1e6);
        const both = Math.abs(a - b) < step ? (a + b + Math.sqrt(2 * step * step - (a - b) ** 2)) / 2 : Math.min(a, b) + step;
        if (both < d[k]) d[k] = both;
      }
    }
  }
  for (let k = 0; k < d.length; k++) data[k] = data[k] < 0 ? -d[k] : d[k];
  return grid;
}

/** Signed distance from a closed outline, negative inside. */
export function outlineDistance(outline, x, z) {
  let best = Infinity;
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, az] = outline[j];
    const [bx, bz] = outline[i];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const dx = bx - ax;
    const dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
    if (d < best) best = d;
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}
