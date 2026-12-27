// The bridge: three arches that carry the path over the river. Above each pier the parapet opens into a bay on both sides,
// where people can step out of the way and look along the water.
//
// Heights count from the bed of the river. People cross from the front, at +z, to the back.

import { style as castle } from '../castles/near.js';
import { onSide, panels, rect, ring, run, sweep } from '../castles/walls.js';
import { clamp } from '../world/noise.js';

/** Built by the people of the near castle, of the same stone. */
export const style = { seed: 23, deep: 3, paints: castle.paints };

const LONG = 27; // metres from the middle to either end
const HALF = 2; // and from the middle to the parapet
const THICK = 0.42; // of the parapet
const RIM = 1; // its height
const OUT = HALF + THICK;
const PIER = 7; // from the middle of the bridge to the middle of either pier
const NOSE = { half: 1.25, long: 2 }; // the pointed ends of the piers that part the water
const BAY = { long: NOSE.long + THICK - THICK * (Math.hypot(NOSE.half, NOSE.long) / NOSE.half) }; // what the parapet leaves of them
BAY.half = (BAY.long * NOSE.half) / NOSE.long;

/** Where each arch has its middle, how high it springs from its piers, its radius, and the wall that belongs to it. */
const EDGE = [PIER + NOSE.half - 0.02, PIER - NOSE.half + 0.02]; // of the noses, and a little further
const ARCHES = [
  { middle: 12.9, spring: 0.35, r: 4.1, from: LONG, to: EDGE[0] },
  { middle: 0, spring: 0.1, r: 5.2, from: EDGE[1], to: -EDGE[1] },
  { middle: -12.9, spring: 0.35, r: 4.1, from: -EDGE[0], to: -LONG },
];
const BENDS = 10; // flat pieces in an arch
const STONES = 0.55; // width of the pale stones around it

/** Height of the way across. */
const deck = (z) => 4 + 2.4 * (1 - (z / LONG) ** 2);
const HIDDEN = 0.17; // the walls end this far below it, behind a string course
/** How far from the middle of the bridge the walls still reach a height. */
const wallReach = (y) => LONG * Math.sqrt(clamp(1 - (y + HIDDEN - 4) / 2.4, 0, 1));

/** Corner k of an arch, from its front foot over the top to its back foot, `grow` metres further out: [z, y]. */
function corner({ middle, spring, r }, k, grow = 0) {
  const angle = (k / BENDS) * Math.PI;
  return [middle + (r + grow) * Math.cos(angle), spring + (r + grow) * Math.sin(angle)];
}

export function draw(shape) {
  way(shape);
  solids(shape);
  for (const arch of ARCHES) vault(shape, arch);
  for (const turn of [0, 180]) shape.place([0, 0, 0], turn, () => side(shape));
}

/** Everything on the right side, seen from outside with the front on the left, and the front end. The rest is the same, turned round. */
function side(shape) {
  for (const arch of ARCHES) face(shape, arch);
  for (const z of [PIER, -PIER]) nose(shape, z);
  parapet(shape);
  for (const z of [LONG - 0.45, 0.45 - LONG]) shape.place([HALF + THICK / 2, 0, z], 0, () => post(shape, deck(z) + 1.45));
  const { stone } = shape.paints;
  const end = [-shape.deep, 2, deck(LONG)].map((y) => (u) => [u - OUT, y, LONG]);
  panels(shape, { length: 2 * OUT }, end, [{ paint: stone, light: 1 }, { paint: stone, size: 1.9, light: 1 }]);
}

/** What people walk on: rows of slabs over the hump of the bridge. */
function way(shape) {
  const stops = [LONG, PIER + BAY.half, PIER - BAY.half, BAY.half - PIER, -BAY.half - PIER, -LONG]; // the mouths of the bays need straight edges
  const lines = [];
  const rows = [];
  const line = (z) => lines.push((u) => [u - HALF, deck(z), z]);
  line(LONG);
  for (let i = 1; i < stops.length; i++) {
    const [from, to] = [stops[i - 1], stops[i]];
    const n = i % 2 ? Math.round((from - to) / 1.3) : 1;
    for (let k = 1; k <= n; k++) {
      line(k === n ? to : from + ((to - from) * k) / n);
      rows.push({ paint: shape.paints.floor, size: 1.7, light: 1.15 });
    }
  }
  panels(shape, { length: 2 * HALF }, lines, rows);
}

/** The solid ground under people's feet, in low steps. Above an arch it ends where the arch is, so that they can wade underneath. */
function solids(shape) {
  const piece = (a, b, from) => shape.upon(from, 0, () => shape.solidBox(0, (a + b) / 2, 2 * OUT, a - b, deck((a + b) / 2)));
  const masonry = (a, b, n) => {
    for (let i = 0; i < n; i++) piece(a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, -shape.deep);
  };
  let last = LONG;
  for (const arch of ARCHES) {
    const [front, back] = [arch.middle + arch.r, arch.middle - arch.r];
    masonry(last, front, last === LONG ? 15 : 4);
    for (let k = 0; k < BENDS; k++) {
      const [[a, ya], [b, yb]] = [corner(arch, k), corner(arch, k + 1)];
      piece(a, b, Math.min(ya, yb));
    }
    last = back;
  }
  masonry(last, -LONG, 15);
}

/** The inside of an arch, from its front foot over the top to its back foot. */
function vault(shape, arch) {
  const points = Array.from({ length: BENDS + 1 }, (_, k) => corner(arch, k));
  const path = [[points[0][0], -shape.deep], ...points, [points[BENDS][0], -shape.deep]];
  const lines = path.map(([z, y]) => (u) => [OUT - u, y, z]);
  panels(shape, { length: 2 * OUT }, lines, path.slice(1).map(() => ({ paint: shape.paints.stone, size: 1.7, light: 0.7 })));
}

/** The wall around one arch: the pale stones along its edge, and the courses on both sides of them. */
function face(shape, arch) {
  const { stone, trim } = shape.paints;
  const { middle, spring, r, from, to } = arch;
  const at = (z, y, dent = 0) => [OUT - dent, y, z];
  for (let k = 0; k < BENDS; k++) {
    const between = (grow, t) => {
      const [[z0, y0], [z1, y1]] = [corner(arch, k, grow), corner(arch, k + 1, grow)];
      return at(z0 + (z1 - z0) * t, y0 + (y1 - y0) * t);
    };
    for (const t of [0, 0.5]) shape.quad(between(STONES, t), between(0, t), between(0, t + 0.5), between(STONES, t + 0.5), shape.shade(trim, between(0, t)[1]));
  }
  for (const z of [middle + r + STONES, middle - r]) {
    shape.quad(at(z, -shape.deep), at(z - STONES, -shape.deep), at(z - STONES, spring), at(z, spring), shape.shade(trim, spring));
  }

  // Courses that meet the pale stones at their corners. The topmost one follows the way across.
  const curve = Array.from({ length: BENDS / 2 + 1 }, (_, k) => corner({ middle: 0, spring, r }, k, STONES));
  const heights = [-shape.deep, spring];
  for (let k = 1; k < curve.length; k++) {
    const [low, high] = [curve[k - 1][1], curve[k][1]];
    if (high - low > 1.25) heights.push((low + high) / 2);
    heights.push(high);
  }
  const crown = heights.at(-1);
  const beside = (y) => { // how far from the middle of the arch the wall begins at this height
    const k = Math.max(1, curve.findIndex((p) => p[1] >= y - 1e-9));
    const [[z0, y0], [z1, y1]] = [curve[k - 1], curve[k]];
    return z0 + (z1 - z0) * clamp((y - y0) / (y1 - y0), 0, 1);
  };
  const courses = (start, length, front, back) => {
    const line = (y) => (u, dent) => {
      const z = start - u;
      return z >= front(y) ? at(front(y), y) : z <= back(y) ? at(back(y), y) : at(z, y, dent);
    };
    const top = (u) => {
      const z = clamp(start - u, back(crown), front(crown));
      return at(z, deck(z) - HIDDEN);
    };
    panels(shape, { length }, [...heights.map(line), top], heights.map((_, i) => ({ paint: stone, size: i ? 1.9 : Infinity, light: 1 })));
  };
  courses(from, from - middle, (y) => Math.min(from, wallReach(y)), (y) => middle + beside(y));
  courses(middle, middle - to, (y) => middle - beside(y), (y) => Math.max(to, -wallReach(y)));
}

/** The pointed end of a pier, up to the floor of the bay that it carries. */
function nose(shape, z) {
  const { stone, floor } = shape.paints;
  const tip = [OUT + NOSE.long, z];
  for (const [a, b] of [[[OUT, z + NOSE.half], tip], [tip, [OUT, z - NOSE.half]]]) {
    const wall = run(a, b);
    const lines = [-shape.deep, 0.4, 1.5, 2.6, 3.7, 4.8].map((y) => (u, dent) => onSide(wall, u, y, y > 0.4 ? -dent : 0));
    lines.push((u) => {
      const [x, , zz] = onSide(wall, u, 0, 0);
      return [x, deck(zz) - HIDDEN, zz];
    });
    panels(shape, wall, lines, lines.slice(1).map((_, i) => ({ paint: stone, size: i ? 1.5 : Infinity, light: 1 })));
  }
  const at = (x, dz) => [HALF + x, deck(z + dz), z + dz];
  const [front, back] = [at(0, BAY.half), at(0, -BAY.half)];
  const middle = front.map((v, i) => (v + back[i]) / 2);
  shape.tri(front, at(BAY.long, 0), middle, shape.shade(floor, deck(z), 1.15));
  shape.tri(middle, at(BAY.long, 0), back, shape.shade(floor, deck(z), 1.15));
  shape.solidBox(OUT + 0.39, z, 0.78, 1.4, deck(z));
}

/** The parapet along the right side, on a string course. It runs around the bays. */
function parapet(shape) {
  const { stone, trim } = shape.paints;
  // Its cross-section, up on the outside and down on the inside: height above the way across, how far out, and the paint up to there.
  const section = [
    [-0.32, 0], [-0.32, 0.13, trim], [-0.02, 0.13, trim], [0.06, 0, trim], [RIM - 0.18, 0, stone],
    [RIM - 0.18, 0.09, trim], [RIM, 0.09, trim], [RIM, -THICK, trim], [RIM - 0.18, -THICK, trim], [-0.05, -THICK, stone],
  ];
  const bays = [PIER, -PIER].flatMap((z) => [[OUT, z + NOSE.half], [OUT + NOSE.long, z], [OUT, z - NOSE.half]]);
  const corners = [[OUT, LONG - 0.45], ...bays, [OUT, 0.45 - LONG]];
  const points = corners.slice(0, 1);
  for (let i = 1; i < corners.length; i++) {
    const [a, b] = [corners[i - 1], corners[i]];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.2));
    for (let k = 1; k <= n; k++) points.push(k === n ? b : a.map((v, c) => v + ((b[c] - v) * k) / n));
  }
  const walls = points.slice(1).map((p, i) => run(points[i], p));
  const at = (i, [up, out]) => {
    const [m, n] = [walls[Math.max(0, i - 1)].out, walls[Math.min(walls.length - 1, i)].out];
    const k = 1 + m[0] * n[0] + m[1] * n[1];
    const [x, z] = points[i].map((v, c) => v + ((m[c] + n[c]) / k) * out);
    return [x, deck(z) + up, z];
  };
  walls.forEach((wall, i) => {
    for (let s = 1; s < section.length; s++) {
      const [low, high] = [section[s - 1], section[s]];
      const light = s === 1 ? 0.6 : s === 5 ? 0.8 : 1;
      shape.quad(at(i, low), at(i + 1, low), at(i + 1, high), at(i, high), shape.shade(high[2], deck(wall.a[1]), light));
    }
    const [x, z] = [(wall.a[0] + wall.b[0]) / 2, (wall.a[1] + wall.b[1]) / 2];
    shape.place([x, 0, z], (Math.atan2(...wall.out) * 180) / Math.PI, () => {
      const solid = (longer) => shape.solidBox(0, -THICK / 2, wall.length + longer, THICK, deck(z) + RIM);
      if (wall.out[1] === 0) shape.upon(deck(z) - 0.5, 0, () => solid(THICK));
      else solid(0); // a nose is solid from the bed of the river up
    });
  });
}

/** One of the four posts at the ends of the parapets. */
function post(shape, top) {
  const { trim } = shape.paints;
  const wide = 0.95;
  sweep(shape, ring(rect(wide, wide)), [[-shape.deep, 0], [top, 0], [top, 0.12, trim], [top + 0.22, 0.12, trim], [top + 0.62, -wide / 2, trim]], { fine: 0.5 });
  shape.solidBox(0, 0, wide, wide, top + 0.6);
}
