// Shapes the surface of the river, the streams and the lake as triangles. Runs without a browser.
//
// Every corner carries what the shader needs:
//   position  x, y, z
//   flow      place in the ripple pattern (along, across), then the downstream direction (x, z), zero on the lake
//   water     depth, how far ripples are stretched along the flow, how white it is (1 in rapids, more below a fall),
//             and how solid, from 0 to 1
//   layer     where two surfaces overlap, the higher layer is the one you see

import { outlineDistance } from '../world/curves.js';

/** Speed in m/s at which the ripple pattern moves. Where the water is faster the pattern is stretched to match. */
export const PACE = 1.6;

const UNDER_BANK = 2.2; // how far the surface runs on below the bank, so no gap can show
const ACROSS = [0, 0.3, 0.6, 0.82, 1]; // corners from the middle of a channel to its edge
const LAKE_CELL = 4;
const SKIRT = 6; // how far the edge of other water can reach past its shore, already see-through
const NO_SHORE = 0.3; // depth given to the edge where two waters meet, enough to keep shore foam away

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** One mesh for all still and flowing water. Lakes come first and streams last, so streams fade out on top. */
export function buildSurface(world) {
  const { channels, lakes, falls } = world.water;
  const { heightAt } = world;
  const sheet = { position: [], flow: [], water: [], layer: [], index: [] };
  const wide = (c) => c.points[c.points.length - 1].half;
  const flowing = [...channels].sort((a, b) => wide(b) - wide(a));

  // For every water, a function that gives its level at a spot, or -Infinity more than `margin` beside it.
  const levels = [
    ...lakes.map(({ level, outline }) => (x, z, margin) => (outlineDistance(outline, x, z) < margin ? level : -Infinity)),
    ...flowing.map(({ points }) => (x, z, margin) => channelLevel(points, x, z, margin)),
  ];
  const levelBelow = (own) => (x, z, margin) => levels.slice(0, own).reduce((y, levelAt) => Math.max(y, levelAt(x, z, margin)), -Infinity);
  const meets = (own) => (x, z) => levels.some((levelAt, i) => i !== own && levelAt(x, z, 2) > -Infinity);

  lakes.forEach((lake, i) => addLake(sheet, lake, heightAt, meets(i)));
  flowing.forEach(({ points }, i) => {
    const own = lakes.length + i;
    const fall = falls.find((f) => Math.hypot(f.x - points[0].x, f.z - points[0].z) < 100);
    const foam = fall ? Math.min(36, 0.9 * (fall.top - fall.bottom)) : 0; // metres of white water below it
    const end = points[points.length - 1];
    const lip = falls.find((f) => Math.hypot(f.x - end.x, f.z - end.z) < 0.5); // where it falls in its turn
    addChannel(sheet, { points, layer: i + 1, heightAt, levelBelow: levelBelow(own), meets: meets(own), foam, lip });
  });
  return sheet;
}

function corner(sheet, x, y, z, flow, water, layer) {
  sheet.position.push(x, y, z);
  sheet.flow.push(...flow);
  sheet.water.push(...water);
  sheet.layer.push(layer);
  return sheet.layer.length - 1;
}

function inside(outline, x, z) {
  let odd = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i];
    const b = outline[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
}

/** Level of a channel's water at a spot, or -Infinity more than `margin` beside it. */
function channelLevel(points, x, z, margin) {
  let near = Infinity;
  let level = -Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    const d = (a.x + dx * t - x) ** 2 + (a.z + dz * t - z) ** 2;
    if (d < near) {
      near = d;
      level = d < (a.half + margin) ** 2 ? a.y + (b.y - a.y) * t : -Infinity;
    }
  }
  return level;
}

/** How far a channel may reach to one side before another stretch of itself is nearer. Keeps tight bends from folding. */
function room(points, p, nx, nz) {
  let least = Infinity;
  for (const q of points) {
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const towards = dx * nx + dz * nz;
    if (towards > 1e-6) least = Math.min(least, (dx * dx + dz * dz) / (2 * towards));
  }
  return least * 0.97;
}

/** Between 0 and 1, one wet and the other dry, find where the ground meets the water. */
function shoreBetween(depthAt) {
  const startsWet = depthAt(0) > 0;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 6; i++) {
    const t = (lo + hi) / 2;
    if (depthAt(t) > 0 === startsWet) lo = t;
    else hi = t;
  }
  return (lo + hi) / 2;
}

/** A channel that does not come out of other water starts in a round pool, so its surface begins a little further up. */
function pool([p, q]) {
  const l = Math.hypot(q.x - p.x, q.z - p.z);
  return [1.15, 0.8, 0.4].map((k) => ({ ...p, x: p.x - ((q.x - p.x) / l) * p.half * k, z: p.z - ((q.z - p.z) / l) * p.half * k }));
}

function addChannel(sheet, { points: line, layer, heightAt, levelBelow, meets, foam, lip }) {
  const joins = (p) => levelBelow(p.x, p.z, 0) > -Infinity;
  const points = joins(line[0]) ? line : [...pool(line), ...line];
  const n = points.length;
  const at = (i) => clamp(i, 0, n - 1);
  const between = (i, j) => Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z);
  const dirs = points.map((_, i) => {
    const [up, down] = [points[at(i - 1)], points[at(i + 1)]];
    const l = between(at(i - 1), at(i + 1));
    return [(down.x - up.x) / l, (down.z - up.z) / l];
  });
  if (lip) dirs[n - 1] = lip.dir.map((v) => v / Math.hypot(...lip.dir)); // the last row lies along the edge of the rock
  /** Levels of other water from one bank to the other. */
  const others = (margin) => points.map((p, i) => [-1, -0.5, 0, 0.5, 1].map((k) => levelBelow(p.x - dirs[i][1] * p.half * k, p.z + dirs[i][0] * p.half * k, margin)));

  // Never hanging in the air above its bed, never lower than the water it joins, and never rising on the way down.
  const joined = others(SKIRT).map((row) => Math.max(...row));
  const y = points.map((p, i) => Math.max(Math.min(p.y, heightAt(p.x, p.z) + 1.5 * p.depth), joined[i] + 0.02));
  if (lip) y[n - 1] = lip.top;
  for (let i = n - 2; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1]);

  // Where a channel runs into other water, or out of it, it fades over the stretch they share from bank to bank.
  const shared = others(0).map((row) => Math.min(...row) > -Infinity);
  const first = Math.max(joins(points[0]) ? 1 : 0, shared.indexOf(false));
  const last = Math.min(joins(points[n - 1]) ? n - 2 : n - 1, shared.lastIndexOf(false));
  const fadeIn = (i) => (first > 0 ? smooth(0, Math.max(1, first - 1), i) : 1);
  const fadeOut = (i) => (last < n - 1 ? smooth(n - 1, Math.min(n - 2, last + 1), i) : 1);

  let along = 0;
  let before = null;
  points.forEach((p, i) => {
    const dir = dirs[i];
    const slope = Math.max(0, (y[at(i - 3)] - y[at(i + 3)]) / between(at(i - 3), at(i + 3)));
    const stretch = clamp(0.35 + 5.5 * Math.sqrt(slope), 0.5, 2.6);
    const white = Math.max(smooth(0.012, 0.1, slope), foam ? 2.4 * (1 - smooth(0, foam, Math.hypot(p.x - line[0].x, p.z - line[0].z))) : 0);
    const fade = fadeIn(i) * fadeOut(i);
    if (i) along += between(i, i - 1) / stretch;

    const row = [];
    for (const side of [-1, 1]) {
      const [nx, nz] = [-dir[1] * side, dir[0] * side];
      const depthAt = (w) => y[i] - heightAt(p.x + nx * w, p.z + nz * w);
      const reach = room(points, p, nx, nz);
      const put = (w, fade) => {
        const [x, z] = [p.x + nx * w, p.z + nz * w];
        let depth = Math.min(depthAt(w), p.depth * 1.3);
        if (depth < NO_SHORE && meets(x, z)) depth = NO_SHORE;
        return corner(sheet, x, y[i], z, [along, w * side, ...dir], [depth, stretch, white, fade], layer);
      };

      // Find the water's edge, coming from outside. If there is none, another water joins here.
      let edge = p.half + 1.5;
      const open = depthAt(edge) > 0;
      while (!open && edge > 0.5 && depthAt(edge) <= 0) edge -= 0.5;
      edge = open ? p.half : edge + 0.5 * shoreBetween((t) => depthAt(edge + 0.5 * t));
      let hidden = edge + 0.6;
      while (hidden < edge + UNDER_BANK && (open || depthAt(hidden + 0.4) < -0.05)) hidden += 0.4;

      const half = ACROSS.slice(side < 0 ? 0 : 1).map((f) => put(f * Math.min(edge, reach * 0.85), fade));
      half.push(put(Math.min(hidden, reach), open ? 0 : fade));
      row.push(...(side < 0 ? half.reverse() : half));
    }
    if (before) {
      for (let k = 0; k + 1 < row.length; k++) sheet.index.push(before[k], before[k + 1], row[k], before[k + 1], row[k + 1], row[k]);
    }
    before = row;
  });
}

/** The lake is a grid of squares, with the corners nearest the shore moved onto it. */
function addLake(sheet, { level, outline }, heightAt, meets) {
  const xs = outline.map((p) => p[0]);
  const zs = outline.map((p) => p[1]);
  const [x0, z0] = [Math.min(...xs) - LAKE_CELL * 2, Math.min(...zs) - LAKE_CELL * 2];
  const nx = Math.ceil((Math.max(...xs) - x0) / LAKE_CELL) + 3;
  const nz = Math.ceil((Math.max(...zs) - z0) / LAKE_CELL) + 3;

  const spots = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const [x, z] = [x0 + i * LAKE_CELL, z0 + j * LAKE_CELL];
      spots.push({ x, z, depth: level - heightAt(x, z), within: inside(outline, x, z), id: -1 });
    }
  }
  const wet = spots.map((s) => s.depth > 0);
  spots.forEach((s, k) => (s.near = [0, 1, -1, nx, -nx].some((step) => spots[k + step]?.within))); // in the lake, or one step from it
  spots.forEach((s, k) => {
    let least = 0.5;
    let move = null;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [i, j] = [(k % nx) + di, Math.floor(k / nx) + dj];
      if (i < 0 || j < 0 || i >= nx || j >= nz || wet[j * nx + i] === wet[k]) continue;
      const t = shoreBetween((w) => level - heightAt(s.x + di * LAKE_CELL * w, s.z + dj * LAKE_CELL * w));
      if (t < least) [least, move] = [t, [di, dj]];
    }
    if (move) [s.x, s.z, s.depth] = [s.x + move[0] * LAKE_CELL * least, s.z + move[1] * LAKE_CELL * least, 0];
  });

  const use = (s) => {
    if (s.id < 0) {
      const depth = s.depth < NO_SHORE && meets(s.x, s.z) ? NO_SHORE : s.depth;
      s.id = corner(sheet, s.x, level, s.z, [s.x, s.z, 0, 0], [depth, 1, 0, s.within || s.depth <= 0 ? 1 : 0], 0);
    }
    return s.id;
  };
  const triangle = (a, b, c) => {
    if (Math.max(a.depth, b.depth, c.depth) >= 0 && (a.near || b.near || c.near)) sheet.index.push(use(a), use(b), use(c));
  };
  for (let j = 0; j + 1 < nz; j++) {
    for (let i = 0; i + 1 < nx; i++) {
      const k = j * nx + i;
      const [a, b, c, d] = [spots[k], spots[k + 1], spots[k + nx], spots[k + nx + 1]];
      // Split the square along whichever diagonal follows the shore.
      if (Math.abs(a.depth) + Math.abs(d.depth) < Math.abs(b.depth) + Math.abs(c.depth)) {
        triangle(a, c, d);
        triangle(a, d, b);
      } else {
        triangle(a, c, b);
        triangle(b, c, d);
      }
    }
  }
}
